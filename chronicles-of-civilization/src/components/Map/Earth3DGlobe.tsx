import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import {
  Cloud,
  Compass,
  Globe,
  Maximize2,
  Map as MapIcon,
  Minus,
  Plus,
  Sun,
} from 'lucide-react';
import { YearSnapshot } from '../../services/historyEngine';
import {
  Battle,
  CapitalCity,
  CliopatriaFeatureProps,
  HistoricalEvent,
  MapLayerState,
  Polity,
  PolityTerritory,
  WikidataBattleRecord,
} from '../../types';
import { POLITIES } from '../../data/polities';
import { resolveAssetUrl } from '../../utils/assetUrl';
import {
  loadAwmcAqueductsCanalsGeoJson,
  loadAwmcRoadsGeoJson,
  loadAwmcWaterwaysGeoJson,
  loadCliopatriaTerritoriesForYear,
  loadCShapesBordersGeoJson,
  loadModernCountriesGeoJson,
  loadPleiadesGeoJson,
  loadWikidataBattles,
  peekCachedCliopatriaTerritories,
  preloadCliopatriaErasOnIdle,
} from '../../services/historicalDataService';
import {
  checkGlobeWebGLSupport,
  disposeSceneSubtree,
} from '../../services/threeAssetRegistry';
import {
  EARTH_RADIUS,
  getGeoPolygonSampleAnchors,
  latLonToSphere,
  orientObjectOnSphere,
  sphereToLatLon,
} from '../../utils/sphericalGeometry';
import { astroToYearString } from '../../utils/dateUtils';
import { AtlasBasemapTheme } from './HistoricalMap';
import { PolityFlagEmblem } from '../common/PolityFlagEmblem';
import { loadEarthTextures } from './three/earthTextureBuilder';
import { EarthCameraController } from './three/EarthCameraController';
import {
  buildCurvedGeoJsonLineLayer,
  PickableTerritoryMeta,
  stepTerritoryTransitions,
  syncTerritoryHighlightState,
  TerritoryLabelAnchor,
  updateHistoricalTerritoriesOnGlobe,
} from './three/territoryGlobeLayer';
import {
  buildPleiadesInstancedLayer,
  CapitalPickMeta,
  PleiadesPickMeta,
  updateCapitalsOnGlobe,
} from './three/citiesMonumentsLayer';
import {
  BattlePickMeta,
  updateBattlesEventsCampaignsOnGlobe,
  WikidataBattleInstancedMeta,
} from './three/battlesEventsGlobeLayer';

export type GlobeQuality = 'high' | 'medium' | 'low';

export interface AncientCivGlobePin {
  id: string;
  name: string;
  region: string;
  color: string;
  coords: [number, number];
  dateDisplay: string;
  selected?: boolean;
}

interface Earth3DGlobeProps {
  snapshot: YearSnapshot;
  activeLayers: MapLayerState;
  selectedEntityId?: string;
  selectedBattleCoords?: [number, number] | null;
  flyToCoords?: { coords: [number, number]; zoom: number; timestamp: number } | null;
  atlasTheme?: AtlasBasemapTheme;
  quality?: GlobeQuality;
  paused?: boolean;
  initialCenter?: { lat: number; lng: number; zoom: number };
  ancientCivPins?: AncientCivGlobePin[];
  onSelectAncientCivPin?: (civId: string) => void;
  onQualityChange?: (q: GlobeQuality) => void;
  onHoverTerritory: (
    territory: PolityTerritory,
    polity: Polity,
    event: { originalEvent: { clientX: number; clientY: number } }
  ) => void;
  onLeaveTerritory: () => void;
  onSelectTerritory: (polity: Polity) => void;
  onSelectCliopatriaPolity: (props: CliopatriaFeatureProps) => void;
  onSelectAncientPlace: (placeId: string) => void;
  onSelectBattle: (battle: Battle) => void;
  onSelectWikidataBattle: (battle: WikidataBattleRecord) => void;
  onSelectEvent: (event: HistoricalEvent) => void;
  onSelectCapital: (capital: CapitalCity) => void;
  onMapClickCoordinates: (lat: number, lng: number) => void;
  onSnapshotStatus?: (status: {
    activeCount: number;
    snapshotSourceYear: number;
    isApproximate: boolean;
  }) => void;
  onWebGLUnavailable?: () => void;
  onSwitchTo2DAtlas?: () => void;
}

interface LabelCandidate {
  id: string;
  text: string;
  kind: 'capital' | 'empire' | 'battle';
  coords: [number, number];
  color: string;
  priority: number;
}

function createAtmosphereMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uGlowColor: { value: new THREE.Color(0x60a5fa) },
      uSunDir: { value: new THREE.Vector3(0.75, 0.25, 0.55).normalize() },
      uDayNightMix: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vNormalWorld;
      varying vec3 vViewDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uGlowColor;
      uniform vec3 uSunDir;
      uniform float uDayNightMix;
      varying vec3 vNormalWorld;
      varying vec3 vViewDir;
      void main() {
        float rim = clamp(0.64 - dot(vNormalWorld, -vViewDir), 0.0, 1.0);
        float limb = pow(rim, 3.0);
        float sunDot = dot(normalize(vNormalWorld), normalize(uSunDir));
        float dayWeight = mix(0.88, smoothstep(-0.35, 0.55, sunDot), uDayNightMix);
        float twilightBand = exp(-pow((sunDot - 0.02) * 3.6, 2.0)) * uDayNightMix;
        vec3 twilightCol = vec3(0.95, 0.52, 0.24);
        vec3 scatterColor = mix(uGlowColor, twilightCol, twilightBand * 0.55);
        float intensity = limb * mix(0.68, 0.92, dayWeight) * (0.28 + 0.72 * max(0.22, dayWeight));
        gl_FragColor = vec4(scatterColor, clamp(intensity, 0.0, 0.82));
      }
    `,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
}

function createInnerAtmosphereMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uGlowColor: { value: new THREE.Color(0x93c5fd) },
      uSunDir: { value: new THREE.Vector3(0.75, 0.25, 0.55).normalize() },
      uDayNightMix: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vNormalWorld;
      varying vec3 vViewDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uGlowColor;
      uniform vec3 uSunDir;
      uniform float uDayNightMix;
      varying vec3 vNormalWorld;
      varying vec3 vViewDir;
      void main() {
        float ndotv = max(dot(normalize(vNormalWorld), normalize(vViewDir)), 0.0);
        float fresnel = pow(1.0 - ndotv, 4.4) * 0.28;
        float sunDot = dot(normalize(vNormalWorld), normalize(uSunDir));
        float dayWeight = mix(0.85, smoothstep(-0.25, 0.6, sunDot), uDayNightMix);
        gl_FragColor = vec4(uGlowColor, fresnel * dayWeight);
      }
    `,
    side: THREE.FrontSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
}

function createStarfieldPoints(): THREE.Points {
  const count = 1100;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    // Deterministic Fibonacci sphere distribution
    const t = i / count;
    const phi = Math.acos(1 - 2 * t);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const r = 750 + (i % 7) * 40;
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.cos(phi);
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xe2e8f0,
    size: 1.8,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0.48,
  });
  return new THREE.Points(geo, mat);
}

export const Earth3DGlobe: React.FC<Earth3DGlobeProps> = ({
  snapshot,
  activeLayers,
  selectedEntityId,
  selectedBattleCoords,
  flyToCoords,
  atlasTheme = 'parchment',
  quality = 'medium',
  paused = false,
  initialCenter,
  ancientCivPins,
  onSelectAncientCivPin,
  onQualityChange,
  onHoverTerritory,
  onLeaveTerritory,
  onSelectTerritory,
  onSelectCliopatriaPolity,
  onSelectAncientPlace,
  onSelectBattle,
  onSelectWikidataBattle,
  onSelectEvent,
  onSelectCapital,
  onMapClickCoordinates,
  onSnapshotStatus,
  onWebGLUnavailable,
  onSwitchTo2DAtlas,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [sceneReady, setSceneReady] = useState(false);
  const [loadingTextures, setLoadingTextures] = useState(true);
  const [loadingBorders, setLoadingBorders] = useState(false);
  const [hoverInfo, setHoverInfo] = useState<{
    title: string;
    subtitle?: string;
    polityId?: string;
    polityName?: string;
    wikidataId?: string;
    year?: number;
  } | null>(null);
  const [screenLabelDefs, setScreenLabelDefs] = useState<LabelCandidate[]>([]);
  const [dayNightMode, setDayNightMode] = useState(false);
  const [showClouds, setShowClouds] = useState(true);
  const [fpsValue, setFpsValue] = useState<number>(60);
  const [renderCalls, setRenderCalls] = useState<number>(0);
  const [webglFailed, setWebglFailed] = useState(false);

  const globeWrapperRef = useRef<HTMLDivElement>(null);
  const touchPinchDistRef = useRef<number | null>(null);

  const cameraCtrlRef = useRef<EarthCameraController>(
    new EarthCameraController(
      initialCenter?.lat ?? 28,
      initialCenter?.lng ?? 24,
      initialCenter?.zoom ?? 2.1
    )
  );
  const ancientCivGroupRef = useRef<THREE.Group>(new THREE.Group());
  const ancientCivPickablesRef = useRef<THREE.Object3D[]>([]);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const earthMeshRef = useRef<THREE.Mesh | null>(null);
  const cloudMeshRef = useRef<THREE.Mesh | null>(null);
  const atmosMeshRef = useRef<THREE.Mesh | null>(null);
  const innerAtmosMeshRef = useRef<THREE.Mesh | null>(null);
  const earthNormalMapRef = useRef<THREE.Texture | null>(null);
  const starsRef = useRef<THREE.Points | null>(null);
  const keyLightRef = useRef<THREE.DirectionalLight | null>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);

  // Layer Three.js Groups
  const territoriesGroupRef = useRef<THREE.Group>(new THREE.Group());
  const capitalsGroupRef = useRef<THREE.Group>(new THREE.Group());
  const pleiadesGroupRef = useRef<THREE.Group>(new THREE.Group());
  const battlesGroupRef = useRef<THREE.Group>(new THREE.Group());
  const eventsGroupRef = useRef<THREE.Group>(new THREE.Group());
  const campaignsGroupRef = useRef<THREE.Group>(new THREE.Group());
  const roadsGroupRef = useRef<THREE.Group>(new THREE.Group());
  const infraGroupRef = useRef<THREE.Group>(new THREE.Group());
  const waterwaysGroupRef = useRef<THREE.Group>(new THREE.Group());
  const modernBordersGroupRef = useRef<THREE.Group>(new THREE.Group());
  const cshapesGroupRef = useRef<THREE.Group>(new THREE.Group());

  // Caching, Incremental Diff & Picking Refs
  const preservedTerritoryGeosRef = useRef<Set<THREE.BufferGeometry>>(new Set());
  const territoryPickablesRef = useRef<THREE.Object3D[]>([]);
  const capitalPickablesRef = useRef<THREE.Object3D[]>([]);
  const battleEventPickablesRef = useRef<THREE.Object3D[]>([]);
  const pleiadesPickableRef = useRef<THREE.InstancedMesh | null>(null);
  const labelElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const labelCandidatesRef = useRef<LabelCandidate[]>([]);
  const lastLabelSigRef = useRef<string>('');
  const clioSourceSigRef = useRef<string>('');
  const lastClioSourceYearRef = useRef<number | null>(null);
  const loadedTexKeyRef = useRef<string>('');
  const lastAppliedTerritorySigRef = useRef<string>('');
  const borderLoadTimerRef = useRef<number | null>(null);

  // Telemetry & Instrumentation Counters (exposed via window.__CHRONO_GLOBE_METRICS__)
  const perfStatsRef = useRef({
    mountCount: 0,
    territoryUpdateCount: 0,
    skippedTerritoryUpdates: 0,
    lastRebuildMs: 0,
    hasActiveTransitions: false,
  });

  const clioFeaturesRef = useRef<
    GeoJSON.Feature<GeoJSON.Polygon | GeoJSON.MultiPolygon, CliopatriaFeatureProps>[]
  >([]);
  const labelAnchorsRef = useRef<TerritoryLabelAnchor[]>([]);
  const campaignBeadsRef = useRef<
    Array<{ mesh: THREE.Mesh; curve: THREE.CatmullRomCurve3; phase: number }>
  >([]);
  const selectionHaloRef = useRef<THREE.Mesh | undefined>(undefined);
  const hoveredNameRef = useRef<string | null>(null);
  const requestSeqRef = useRef(0);
  const pleiadesLoadedRef = useRef(false);
  const roadsLoadedRef = useRef(false);
  const infraLoadedRef = useRef(false);
  const waterwaysLoadedRef = useRef(false);
  const modernLoadedRef = useRef(false);
  const cshapesRawRef = useRef<GeoJSON.FeatureCollection | null>(null);
  const wikidataBattlesRef = useRef<WikidataBattleRecord[]>([]);

  const dayNightRef = useRef(dayNightMode);
  dayNightRef.current = dayNightMode;
  const qualityRef = useRef(quality);
  qualityRef.current = quality;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const ancientCivPinsRef = useRef(ancientCivPins);
  ancientCivPinsRef.current = ancientCivPins;
  const onSelectAncientCivPinRef = useRef(onSelectAncientCivPin);
  onSelectAncientCivPinRef.current = onSelectAncientCivPin;

  const callbacksRef = useRef({
    onHoverTerritory,
    onLeaveTerritory,
    onSelectTerritory,
    onSelectCliopatriaPolity,
    onSelectAncientPlace,
    onSelectBattle,
    onSelectWikidataBattle,
    onSelectEvent,
    onSelectCapital,
    onMapClickCoordinates,
    onSnapshotStatus,
    onWebGLUnavailable,
  });
  useEffect(() => {
    callbacksRef.current = {
      onHoverTerritory,
      onLeaveTerritory,
      onSelectTerritory,
      onSelectCliopatriaPolity,
      onSelectAncientPlace,
      onSelectBattle,
      onSelectWikidataBattle,
      onSelectEvent,
      onSelectCapital,
      onMapClickCoordinates,
      onSnapshotStatus,
      onWebGLUnavailable,
    };
  });

  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;
  const activeLayersRef = useRef(activeLayers);
  activeLayersRef.current = activeLayers;

  const projectLabelsDirectRef = useRef<() => void>(() => {});
  const scratchCamDir = useRef(new THREE.Vector3());
  const scratchTmpVec = useRef(new THREE.Vector3());
  const scratchSurfNorm = useRef(new THREE.Vector3());

  const updateProjectedLabelsDirect = useCallback(() => {
    const cam = cameraRef.current;
    const el = containerRef.current;
    if (!cam || !el) return;
    const w = el.clientWidth;
    const h = el.clientHeight;
    if (w < 50 || h < 50) return;

    const candidates = labelCandidatesRef.current;
    const domMap = labelElsRef.current;
    if (candidates.length === 0) return;

    const camDir = scratchCamDir.current;
    const tmp = scratchTmpVec.current;
    const surfNorm = scratchSurfNorm.current;
    const placedBoxes: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
    let visibleCount = 0;

    // Sort candidates so points nearest the current camera look center win collisions when zoomed in tightly
    const curLat = cameraCtrlRef.current.current.lat;
    const curLng = cameraCtrlRef.current.current.lng;
    const isCloseZoom = cameraCtrlRef.current.current.altitude < 72;
    const ordered = isCloseZoom
      ? [...candidates].sort((a, b) => {
          const da = Math.hypot(a.coords[0] - curLat, a.coords[1] - curLng);
          const db = Math.hypot(b.coords[0] - curLat, b.coords[1] - curLng);
          return da - db;
        })
      : candidates;

    for (let i = 0; i < ordered.length; i += 1) {
      const c = ordered[i];
      const node = domMap.get(c.id);
      if (!node) continue;

      if (visibleCount >= 34) {
        node.style.visibility = 'hidden';
        continue;
      }

      latLonToSphere(c.coords[0], c.coords[1], EARTH_RADIUS + 1.4, tmp);
      surfNorm.copy(tmp).normalize();
      camDir.subVectors(cam.position, tmp).normalize();
      if (surfNorm.dot(camDir) < -0.02) {
        node.style.visibility = 'hidden';
        continue;
      }

      tmp.project(cam);
      if (tmp.z > 1) {
        node.style.visibility = 'hidden';
        continue;
      }
      const sx = (tmp.x * 0.5 + 0.5) * w;
      const sy = (-tmp.y * 0.5 + 0.5) * h;
      if (sx < 14 || sx > w - 14 || sy < 14 || sy > h - 14) {
        node.style.visibility = 'hidden';
        continue;
      }

      const boxW = Math.min(200, c.text.length * 6.8 + 26);
      const boxH = 26;
      const box = { x1: sx - boxW / 2, y1: sy - boxH / 2, x2: sx + boxW / 2, y2: sy + boxH / 2 };

      let collides = false;
      for (let j = 0; j < placedBoxes.length; j += 1) {
        const p = placedBoxes[j];
        if (!(box.x2 < p.x1 || box.x1 > p.x2 || box.y2 < p.y1 || box.y1 > p.y2)) {
          collides = true;
          break;
        }
      }
      if (collides) {
        node.style.visibility = 'hidden';
        continue;
      }

      placedBoxes.push(box);
      visibleCount += 1;
      node.style.visibility = 'visible';
      node.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, ${
        c.kind === 'capital' ? '-178%' : '-140%'
      })`;
    }
  }, []);
  projectLabelsDirectRef.current = updateProjectedLabelsDirect;

  const syncLabelCandidates = useCallback(() => {
    const candidates: LabelCandidate[] = [];

    if (activeLayersRef.current.capitals) {
      const seen = new Set<string>();
      for (const c of snapshotRef.current.activeCapitals.slice(0, 20)) {
        if (seen.has(c.capital.id)) continue;
        seen.add(c.capital.id);
        candidates.push({
          id: `cap_${c.capital.id}`,
          text: c.ancientName || c.capital.name,
          kind: 'capital',
          coords: c.capital.coordinates,
          color: '#facc15',
          priority: 100,
        });
      }
    }

    if (activeLayersRef.current.territories || activeLayersRef.current.borders) {
      const sorted = [...labelAnchorsRef.current]
        .sort((a, b) => (b.areaKm2 || 0) - (a.areaKm2 || 0))
        .slice(0, 72);
      for (const a of sorted) {
        candidates.push({
          id: a.id,
          text: a.name,
          kind: 'empire',
          coords: a.coords,
          color: a.color,
          priority: 80 + Math.min(25, Math.log10(Math.max(1000, a.areaKm2 || 10000))),
        });
      }
    }

    if (ancientCivPinsRef.current && ancientCivPinsRef.current.length > 0) {
      for (const civ of ancientCivPinsRef.current.slice(0, 45)) {
        candidates.push({
          id: `anc_pin_${civ.id}`,
          text: civ.name,
          kind: 'capital',
          coords: civ.coords,
          color: civ.selected ? '#fde047' : civ.color,
          priority: civ.selected ? 120 : 95,
        });
      }
    }

    if (activeLayersRef.current.battles) {
      for (const b of snapshotRef.current.activeBattles.slice(0, 8)) {
        candidates.push({
          id: `bat_${b.id}`,
          text: `⚔ ${b.name}`,
          kind: 'battle',
          coords: b.coordinates,
          color: '#fca5a5',
          priority: 90,
        });
      }
    }

    candidates.sort((a, b) => b.priority - a.priority);
    labelCandidatesRef.current = candidates;
    const sig = candidates.map((c) => `${c.id}:${c.text}:${c.color}`).join('|');
    if (sig !== lastLabelSigRef.current) {
      lastLabelSigRef.current = sig;
      setScreenLabelDefs(candidates);
    }
    requestAnimationFrame(() => updateProjectedLabelsDirect());
  }, [updateProjectedLabelsDirect]);

  // Initialize Three.js WebGL Globe once — NEVER re-mounts on quality, theme, or year step
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    if (!checkGlobeWebGLSupport()) {
      setWebglFailed(true);
      callbacksRef.current.onWebGLUnavailable?.();
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: qualityRef.current !== 'low',
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglFailed(true);
      callbacksRef.current.onWebGLUnavailable?.();
      return;
    }

    perfStatsRef.current.mountCount += 1;

    const initialDpr =
      qualityRef.current === 'high' ? 2 : qualityRef.current === 'medium' ? 1.5 : 1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, initialDpr));
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 600);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(atlasTheme === 'dark' ? 0x050911 : 0x0b1220);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(
      42,
      (container.clientWidth || 800) / Math.max(1, container.clientHeight || 600),
      0.5,
      2500
    );
    cameraRef.current = camera;

    // Balanced Sculpted Relief Lighting + Adjustable Key Sun
    const hemi = new THREE.HemisphereLight(0xf8fafc, 0x16243b, 0.88);
    scene.add(hemi);
    hemiLightRef.current = hemi;
    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.65);
    keyLight.position.set(220, 140, 180);
    scene.add(keyLight);
    keyLightRef.current = keyLight;

    const stars = createStarfieldPoints();
    scene.add(stars);
    starsRef.current = stars;

    // High-resolution Earth Sphere (UV-aligned 1:1 with latLonToSphere & NASA Natural Earth)
    const earthGeo = new THREE.SphereGeometry(EARTH_RADIUS, 128, 72);
    const earthMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.94,
      metalness: 0.04,
      bumpScale: 0.72,
      normalScale: new THREE.Vector2(1.15, 1.15),
    });
    const earthMesh = new THREE.Mesh(earthGeo, earthMat);
    earthMesh.name = 'earth-globe';
    earthMesh.renderOrder = 0;
    scene.add(earthMesh);
    earthMeshRef.current = earthMesh;

    // Translucent drifting NASA atmospheric cloud cover
    const cloudGeo = new THREE.SphereGeometry(EARTH_RADIUS * 1.018, 64, 36);
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      roughness: 0.96,
      metalness: 0,
    });
    const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
    cloudMesh.renderOrder = 7;
    scene.add(cloudMesh);
    cloudMeshRef.current = cloudMesh;

    // Outer BackSide Rayleigh atmosphere + Inner FrontSide Fresnel limb scatter
    const atmosGeo = new THREE.SphereGeometry(EARTH_RADIUS * 1.046, 56, 32);
    const atmosMat = createAtmosphereMaterial();
    const atmosMesh = new THREE.Mesh(atmosGeo, atmosMat);
    atmosMesh.renderOrder = 1;
    scene.add(atmosMesh);
    atmosMeshRef.current = atmosMesh;

    const innerAtmosGeo = new THREE.SphereGeometry(EARTH_RADIUS * 1.003, 56, 32);
    const innerAtmosMat = createInnerAtmosphereMaterial();
    const innerAtmosMesh = new THREE.Mesh(innerAtmosGeo, innerAtmosMat);
    innerAtmosMesh.renderOrder = 1;
    scene.add(innerAtmosMesh);
    innerAtmosMeshRef.current = innerAtmosMesh;

    // Mount persistent modular data groups
    scene.add(territoriesGroupRef.current);
    scene.add(waterwaysGroupRef.current);
    scene.add(roadsGroupRef.current);
    scene.add(infraGroupRef.current);
    scene.add(modernBordersGroupRef.current);
    scene.add(cshapesGroupRef.current);
    scene.add(pleiadesGroupRef.current);
    scene.add(capitalsGroupRef.current);
    scene.add(campaignsGroupRef.current);
    scene.add(eventsGroupRef.current);
    scene.add(battlesGroupRef.current);
    scene.add(ancientCivGroupRef.current);

    if (import.meta.env.DEV) {
      (window as unknown as Record<string, unknown>).__CHRONO_GLOBE__ = {
        cameraCtrl: cameraCtrlRef.current,
        renderer,
        scene,
        camera,
      };
    }
    setSceneReady(true);

    // ResizeObserver for seamless responsive desktop/tablet/mobile resizing
    const ro = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w > 0 && h > 0) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        projectLabelsDirectRef.current();
      }
    });
    ro.observe(container);

    // WebGL context-loss resilience
    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
      callbacksRef.current.onWebGLUnavailable?.();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const sunVecTmp = new THREE.Vector3();
    const camRightTmp = new THREE.Vector3();
    const camUpTmp = new THREE.Vector3();
    const camForwardTmp = new THREE.Vector3();
    let rafId = 0;
    let prevTs = performance.now();
    let labelAccum = 0;
    let fpsAccum = 0;
    let fpsFrames = 0;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dtSec = Math.min(0.05, Math.max(0.001, (now - prevTs) / 1000));
      prevTs = now;
      if (pausedRef.current) return;

      const camMoved = cameraCtrlRef.current.update(dtSec, camera);

      // Scale near clipping plane cleanly with altitude so close-up max zoom preserves 24-bit depth precision
      const alt = cameraCtrlRef.current.current.altitude;
      const desiredNear = Math.max(0.25, Math.min(2.5, alt * 0.04));
      if (Math.abs(camera.near - desiredNear) / camera.near > 0.12) {
        camera.near = desiredNear;
        camera.updateProjectionMatrix();
      }

      // Smooth territory enter/exit opacity cross-fades across historical epochs
      if (perfStatsRef.current.hasActiveTransitions) {
        perfStatsRef.current.hasActiveTransitions = stepTerritoryTransitions(
          territoriesGroupRef.current,
          dtSec,
          preservedTerritoryGeosRef.current
        );
      }

      // Update key light position: sculpted oblique relief in Museum mode, or Solar Day/Night terminator
      if (keyLightRef.current && hemiLightRef.current) {
        if (dayNightRef.current) {
          keyLightRef.current.position.set(202, 114, 288);
          hemiLightRef.current.intensity = 0.24;
          keyLightRef.current.intensity = 2.6;
          sunVecTmp.set(202, 114, 288).normalize();
        } else {
          // Angled off-axis upper-right solar key relative to camera so mountain relief sculpts cleanly
          camForwardTmp.copy(camera.position).normalize();
          camRightTmp.crossVectors(camUpTmp.set(0, 1, 0), camForwardTmp).normalize();
          camUpTmp.crossVectors(camForwardTmp, camRightTmp).normalize();
          keyLightRef.current.position
            .copy(camera.position)
            .multiplyScalar(1.35)
            .addScaledVector(camRightTmp, 130)
            .addScaledVector(camUpTmp, 115);
          hemiLightRef.current.intensity = 0.88;
          keyLightRef.current.intensity = 1.62;
          sunVecTmp.copy(keyLightRef.current.position).normalize();
        }

        const mixTarget = dayNightRef.current ? 1.0 : 0.0;
        if (atmosMeshRef.current) {
          const amat = atmosMeshRef.current.material as THREE.ShaderMaterial;
          amat.uniforms.uSunDir.value.copy(sunVecTmp);
          amat.uniforms.uDayNightMix.value += (mixTarget - amat.uniforms.uDayNightMix.value) * 0.14;
        }
        if (innerAtmosMeshRef.current) {
          const imat = innerAtmosMeshRef.current.material as THREE.ShaderMaterial;
          imat.uniforms.uSunDir.value.copy(sunVecTmp);
          imat.uniforms.uDayNightMix.value += (mixTarget - imat.uniforms.uDayNightMix.value) * 0.14;
        }
      }

      if (cloudMeshRef.current && cloudMeshRef.current.visible) {
        cloudMeshRef.current.rotation.y += dtSec * 0.011;
      }

      if (pleiadesGroupRef.current) {
        pleiadesGroupRef.current.visible = activeLayersRef.current.ancientPlaces;
      }

      for (const b of campaignBeadsRef.current) {
        b.phase = (b.phase + dtSec * 0.16) % 1;
        b.curve.getPointAt(b.phase, b.mesh.position);
      }

      if (selectionHaloRef.current && selectionHaloRef.current.visible) {
        const s = 1 + Math.sin(now * 0.005) * 0.16;
        selectionHaloRef.current.scale.set(s, s, s);
      }

      renderer.render(scene, camera);

      // Update label DOM positions directly via refs (0 React re-renders during motion!)
      labelAccum += dtSec;
      if (camMoved || labelAccum > 0.45) {
        labelAccum = 0;
        projectLabelsDirectRef.current();
      }

      fpsAccum += dtSec;
      fpsFrames += 1;
      if (fpsAccum >= 0.8) {
        const fps = Math.round(fpsFrames / fpsAccum);
        const calls = renderer.info.render.calls;
        setFpsValue((prev) => (Math.abs(prev - fps) >= 2 ? fps : prev));
        setRenderCalls((prev) => (prev !== calls ? calls : prev));
        (window as unknown as Record<string, unknown>).__CHRONO_GLOBE_METRICS__ = {
          fps,
          calls,
          triangles: renderer.info.render.triangles,
          mountCount: perfStatsRef.current.mountCount,
          territoryUpdateCount: perfStatsRef.current.territoryUpdateCount,
          skippedTerritoryUpdates: perfStatsRef.current.skippedTerritoryUpdates,
          lastRebuildMs: perfStatsRef.current.lastRebuildMs,
          lat: cameraCtrlRef.current.current.lat,
          lng: cameraCtrlRef.current.current.lng,
          altitude: cameraCtrlRef.current.current.altitude,
        };
        fpsAccum = 0;
        fpsFrames = 0;
      }
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      disposeSceneSubtree(scene, preservedTerritoryGeosRef.current);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      rendererRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
      setSceneReady(false);
    };
  }, []);

  // Update DPR & clouds imperatively when quality changes without tearing down scene
  useEffect(() => {
    if (!sceneReady || !rendererRef.current) return;
    const dprLimit = quality === 'high' ? 2 : quality === 'medium' ? 1.5 : 1;
    rendererRef.current.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprLimit));
    if (cloudMeshRef.current) {
      cloudMeshRef.current.visible = showClouds && quality !== 'low';
    }
  }, [quality, showClouds, sceneReady]);

  // Apply theme Earth textures cleanly without recreating WebGL context
  useEffect(() => {
    if (!sceneReady || !earthMeshRef.current || !sceneRef.current) return;
    let cancelled = false;

    sceneRef.current.background = new THREE.Color(
      atlasTheme === 'dark' ? 0x050911 : atlasTheme === 'sepia' ? 0x16120c : 0x0b1220
    );
    const glowHex = atlasTheme === 'dark' ? 0x38bdf8 : atlasTheme === 'sepia' ? 0xd97706 : 0x7dd3fc;
    if (atmosMeshRef.current) {
      (atmosMeshRef.current.material as THREE.ShaderMaterial).uniforms.uGlowColor.value.set(glowHex);
    }
    if (innerAtmosMeshRef.current) {
      (innerAtmosMeshRef.current.material as THREE.ShaderMaterial).uniforms.uGlowColor.value.set(glowHex);
    }

    const texTier = quality === 'low' ? 'low' : 'medium';
    const desiredTexKey = `${atlasTheme}:${texTier}`;
    if (loadedTexKeyRef.current === desiredTexKey) {
      setLoadingTextures(false);
      return;
    }

    if (!loadedTexKeyRef.current) {
      setLoadingTextures(true);
    }

    loadEarthTextures(atlasTheme, quality)
      .then((bundle) => {
        if (cancelled || !earthMeshRef.current) return;
        loadedTexKeyRef.current = desiredTexKey;
        earthNormalMapRef.current = bundle.normalMap;
        const mat = earthMeshRef.current.material as THREE.MeshStandardMaterial;
        mat.map = bundle.colorMap;
        mat.normalMap = bundle.normalMap;
        mat.bumpMap = bundle.bumpMap;
        mat.roughnessMap = bundle.roughnessMap;
        mat.needsUpdate = true;

        if (cloudMeshRef.current) {
          const cmat = cloudMeshRef.current.material as THREE.MeshStandardMaterial;
          cmat.map = bundle.cloudsMap;
          cmat.needsUpdate = true;
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingTextures(false);
      });

    return () => {
      cancelled = true;
    };
  }, [sceneReady, atlasTheme, quality]);

  // Handle Camera FlyTo events cleanly
  useEffect(() => {
    if (!flyToCoords) return;
    const [lat, lng] = flyToCoords.coords;
    cameraCtrlRef.current.flyTo(lat, lng, flyToCoords.zoom);
  }, [flyToCoords]);

  // Apply incremental historical territories only when polygons or layers genuinely changed
  const refreshTerritoriesScene = useCallback(
    (force = false) => {
      if (!sceneReady) return;
      const curatedSig = snapshotRef.current.territories
        .map((t) => `${t.polityId}:${t.id}`)
        .join(',');
      const layerSig = `${activeLayers.territories ? 1 : 0}${activeLayers.borders ? 1 : 0}`;
      const combinedSig = `${clioSourceSigRef.current}||${curatedSig}||${layerSig}||${atlasTheme}`;

      const flushPerfMetrics = () => {
        const w = window as unknown as Record<string, Record<string, unknown>>;
        const existing = w.__CHRONO_GLOBE_METRICS__ || {};
        w.__CHRONO_GLOBE_METRICS__ = {
          ...existing,
          mountCount: perfStatsRef.current.mountCount,
          territoryUpdateCount: perfStatsRef.current.territoryUpdateCount,
          skippedTerritoryUpdates: perfStatsRef.current.skippedTerritoryUpdates,
          lastRebuildMs: perfStatsRef.current.lastRebuildMs,
        };
      };

      if (!force && combinedSig === lastAppliedTerritorySigRef.current) {
        perfStatsRef.current.skippedTerritoryUpdates += 1;
        flushPerfMetrics();
        syncLabelCandidates();
        return;
      }
      lastAppliedTerritorySigRef.current = combinedSig;

      const t0 = performance.now();
      const resolvedTerritories = snapshotRef.current.territories
        .map((territory) => {
          const polity = POLITIES[territory.polityId];
          return polity ? { territory, polity } : null;
        })
        .filter((x): x is { territory: PolityTerritory; polity: Polity } => x !== null);

      const res = updateHistoricalTerritoriesOnGlobe(
        territoriesGroupRef.current,
        preservedTerritoryGeosRef.current,
        {
          activeTerritories: resolvedTerritories,
          cliopatriaFeatures: clioFeaturesRef.current,
          activeLayers,
          selectedEntityId,
          hoveredName: hoveredNameRef.current,
          theme: atlasTheme,
          normalMap: earthNormalMapRef.current,
        }
      );
      territoryPickablesRef.current = res.pickables;
      labelAnchorsRef.current = res.labelAnchors;
      preservedTerritoryGeosRef.current = res.preservedGeometries;
      perfStatsRef.current.hasActiveTransitions = res.hasActiveTransitions;
      perfStatsRef.current.territoryUpdateCount += 1;
      perfStatsRef.current.lastRebuildMs = Math.round((performance.now() - t0) * 100) / 100;
      flushPerfMetrics();
      syncLabelCandidates();
    },
    [sceneReady, activeLayers, selectedEntityId, atlasTheme, syncLabelCandidates]
  );

  // Fast highlight update when only selected entity changes (zero geometry rebuild)
  useEffect(() => {
    if (!sceneReady) return;
    syncTerritoryHighlightState(
      territoriesGroupRef.current,
      selectedEntityId,
      hoveredNameRef.current,
      activeLayers
    );
  }, [sceneReady, selectedEntityId, activeLayers]);

  // Preload immediate adjacent Cliopatria eras (±1 boundary, e.g. 1000->1001) silently after scene settles
  useEffect(() => {
    if (!sceneReady) return;
    const t = window.setTimeout(() => preloadCliopatriaErasOnIdle(snapshotRef.current.year), 900);
    return () => window.clearTimeout(t);
  }, [sceneReady, snapshot.year]);

  // Coalesced Cliopatria year loader — synchronous hit when cached, zero year-step flashing
  useEffect(() => {
    if (!sceneReady) return;
    if (!activeLayers.territories && !activeLayers.borders) {
      clioFeaturesRef.current = [];
      clioSourceSigRef.current = 'off';
      refreshTerritoriesScene();
      callbacksRef.current.onSnapshotStatus?.({
        activeCount: 0,
        snapshotSourceYear: snapshot.year,
        isApproximate: false,
      });
      return;
    }

    const applyCliopatriaResult = (res: {
      features: GeoJSON.Feature<GeoJSON.Polygon | GeoJSON.MultiPolygon, CliopatriaFeatureProps>[];
      snapshotSourceYear: number;
      isApproximate: boolean;
    }) => {
      // Hash exact polygon intervals so year 1000 -> 1001 with identical shapes skips rebuild cleanly!
      const intervalSig = res.features
        .map((f) => `${f.properties.id}:${f.properties.fromYear}:${f.properties.toYear}`)
        .join('|');
      lastClioSourceYearRef.current = res.snapshotSourceYear;
      clioSourceSigRef.current = intervalSig;
      clioFeaturesRef.current = res.features;
      refreshTerritoriesScene();
      callbacksRef.current.onSnapshotStatus?.({
        activeCount: res.features.length,
        snapshotSourceYear: res.snapshotSourceYear,
        isApproximate: res.isApproximate,
      });
    };

    const cached = peekCachedCliopatriaTerritories(snapshot.year);
    if (cached) {
      if (borderLoadTimerRef.current !== null) {
        window.clearTimeout(borderLoadTimerRef.current);
        borderLoadTimerRef.current = null;
      }
      setLoadingBorders(false);
      applyCliopatriaResult(cached);
      return;
    }

    // Clear stale distant-era polygons immediately when jumping >40 years across uncached epochs
    if (
      lastClioSourceYearRef.current !== null &&
      Math.abs(snapshot.year - lastClioSourceYearRef.current) > 40
    ) {
      clioFeaturesRef.current = [];
      clioSourceSigRef.current = `pending:${snapshot.year}`;
      refreshTerritoriesScene();
    }

    const reqId = ++requestSeqRef.current;
    // Only show slow network loader if an uncached multi-MB era bundle download exceeds 750ms
    if (borderLoadTimerRef.current !== null) {
      window.clearTimeout(borderLoadTimerRef.current);
    }
    borderLoadTimerRef.current = window.setTimeout(() => {
      if (reqId === requestSeqRef.current) setLoadingBorders(true);
    }, 750);

    loadCliopatriaTerritoriesForYear(snapshot.year)
      .then((res) => {
        if (reqId !== requestSeqRef.current) return;
        applyCliopatriaResult(res);
      })
      .catch((err) => console.error('Globe Cliopatria load error:', err))
      .finally(() => {
        if (reqId === requestSeqRef.current) {
          if (borderLoadTimerRef.current !== null) {
            window.clearTimeout(borderLoadTimerRef.current);
            borderLoadTimerRef.current = null;
          }
          setLoadingBorders(false);
        }
      });
  }, [sceneReady, snapshot.year, activeLayers.territories, activeLayers.borders, refreshTerritoriesScene]);

  // Update Capitals + Battles + Events + Campaigns incrementally per year / layer toggle
  useEffect(() => {
    if (!sceneReady) return;
    const capRes = updateCapitalsOnGlobe(
      capitalsGroupRef.current,
      snapshot,
      activeLayers.capitals
    );
    capitalPickablesRef.current = capRes.pickables;

    const runBattlesUpdate = (wdList: WikidataBattleRecord[]) => {
      const batRes = updateBattlesEventsCampaignsOnGlobe(
        battlesGroupRef.current,
        eventsGroupRef.current,
        campaignsGroupRef.current,
        {
          snapshot,
          wikidataBattles: wdList,
          showBattles: activeLayers.battles,
          showEvents: activeLayers.events,
          showCampaigns: activeLayers.campaigns,
          selectedBattleCoords,
        }
      );
      battleEventPickablesRef.current = batRes.pickables;
      campaignBeadsRef.current = batRes.animatedCampaignBeads;
      selectionHaloRef.current = batRes.selectionHalo;
      syncLabelCandidates();
    };

    if (activeLayers.battles) {
      if (wikidataBattlesRef.current.length > 0) {
        runBattlesUpdate(wikidataBattlesRef.current);
      } else {
        loadWikidataBattles().then((list) => {
          wikidataBattlesRef.current = list;
          runBattlesUpdate(list);
        });
      }
    } else {
      runBattlesUpdate([]);
    }
  }, [
    sceneReady,
    snapshot,
    activeLayers.capitals,
    activeLayers.battles,
    activeLayers.events,
    activeLayers.campaigns,
    selectedBattleCoords,
    syncLabelCandidates,
  ]);

  // Lazy GeoJSON Overlays (Pleiades, AWMC Roads/Aqueducts/Waterways, Modern Borders, CShapes)
  useEffect(() => {
    if (!sceneReady) return;
    pleiadesGroupRef.current.visible = activeLayers.ancientPlaces;
    if (activeLayers.ancientPlaces && !pleiadesLoadedRef.current) {
      pleiadesLoadedRef.current = true;
      loadPleiadesGeoJson()
        .then((fc) => {
          const built = buildPleiadesInstancedLayer(fc);
          if (built) {
            pleiadesGroupRef.current.clear();
            pleiadesGroupRef.current.add(built.mesh);
            pleiadesPickableRef.current = built.mesh;
          }
        })
        .catch(() => {
          pleiadesLoadedRef.current = false;
        });
    }
  }, [sceneReady, activeLayers.ancientPlaces]);

  useEffect(() => {
    if (!sceneReady) return;
    roadsGroupRef.current.visible = Boolean(activeLayers.ancientRoads);
    if (activeLayers.ancientRoads && !roadsLoadedRef.current) {
      roadsLoadedRef.current = true;
      loadAwmcRoadsGeoJson().then((fc) => {
        const line = buildCurvedGeoJsonLineLayer(fc, '#d97706', EARTH_RADIUS + 0.25, 0.78);
        if (line) roadsGroupRef.current.add(line);
      });
    }
  }, [sceneReady, activeLayers.ancientRoads]);

  useEffect(() => {
    if (!sceneReady) return;
    infraGroupRef.current.visible = Boolean(activeLayers.aqueductsCanals);
    if (activeLayers.aqueductsCanals && !infraLoadedRef.current) {
      infraLoadedRef.current = true;
      loadAwmcAqueductsCanalsGeoJson().then((fc) => {
        const line = buildCurvedGeoJsonLineLayer(fc, '#38bdf8', EARTH_RADIUS + 0.27, 0.85);
        if (line) infraGroupRef.current.add(line);
      });
    }
  }, [sceneReady, activeLayers.aqueductsCanals]);

  useEffect(() => {
    if (!sceneReady) return;
    waterwaysGroupRef.current.visible = Boolean(activeLayers.inlandWaterways);
    if (activeLayers.inlandWaterways && !waterwaysLoadedRef.current) {
      waterwaysLoadedRef.current = true;
      loadAwmcWaterwaysGeoJson().then((fc) => {
        const line = buildCurvedGeoJsonLineLayer(fc, '#60a5fa', EARTH_RADIUS + 0.22, 0.7);
        if (line) waterwaysGroupRef.current.add(line);
      });
    }
  }, [sceneReady, activeLayers.inlandWaterways]);

  useEffect(() => {
    if (!sceneReady) return;
    modernBordersGroupRef.current.visible = activeLayers.modernBorders;
    if (activeLayers.modernBorders && !modernLoadedRef.current) {
      modernLoadedRef.current = true;
      loadModernCountriesGeoJson().then((fc) => {
        const line = buildCurvedGeoJsonLineLayer(fc, '#7dd3fc', EARTH_RADIUS + 0.36, 0.55, true);
        if (line) modernBordersGroupRef.current.add(line);
      });
    }
  }, [sceneReady, activeLayers.modernBorders]);

  useEffect(() => {
    if (!sceneReady) return;
    cshapesGroupRef.current.visible = Boolean(activeLayers.cshapesBorders);
    if (!activeLayers.cshapesBorders) return;

    const applyCshapes = (fc: GeoJSON.FeatureCollection) => {
      disposeSceneSubtree(cshapesGroupRef.current);
      cshapesGroupRef.current.clear();
      const filtered: GeoJSON.FeatureCollection = {
        type: 'FeatureCollection',
        features: fc.features.filter((f) => {
          const p = f.properties as { fromYear?: number; toYear?: number } | null;
          return p && snapshot.year >= (p.fromYear ?? 1886) && snapshot.year <= (p.toYear ?? 2019);
        }),
      };
      const line = buildCurvedGeoJsonLineLayer(filtered, '#60a5fa', EARTH_RADIUS + 0.35, 0.85);
      if (line) cshapesGroupRef.current.add(line);
    };

    if (cshapesRawRef.current) {
      applyCshapes(cshapesRawRef.current);
    } else {
      loadCShapesBordersGeoJson().then((fc) => {
        cshapesRawRef.current = fc;
        applyCshapes(fc);
      });
    }
  }, [sceneReady, activeLayers.cshapesBorders, snapshot.year]);

  // Render Ancient Civilization Markers when embedded in the Ancient Civilizations Atlas view
  useEffect(() => {
    if (!sceneReady) return;
    const grp = ancientCivGroupRef.current;
    disposeSceneSubtree(grp);
    grp.clear();
    ancientCivPickablesRef.current = [];
    if (!ancientCivPins || ancientCivPins.length === 0) {
      syncLabelCandidates();
      return;
    }

    for (const civ of ancientCivPins) {
      const markerGrp = new THREE.Group();
      const baseColor = new THREE.Color(civ.color || '#d4af37');
      const plinth = new THREE.Mesh(
        new THREE.CylinderGeometry(civ.selected ? 1.15 : 0.72, civ.selected ? 1.35 : 0.85, 0.35, 10),
        new THREE.MeshStandardMaterial({
          color: baseColor,
          emissive: baseColor,
          emissiveIntensity: civ.selected ? 0.55 : 0.25,
          roughness: 0.45,
        })
      );
      plinth.position.y = 0.18;
      markerGrp.add(plinth);

      const beacon = new THREE.Mesh(
        new THREE.OctahedronGeometry(civ.selected ? 0.75 : 0.46, 0),
        new THREE.MeshStandardMaterial({
          color: civ.selected ? 0xfef08a : baseColor,
          emissive: civ.selected ? 0xf59e0b : baseColor,
          emissiveIntensity: civ.selected ? 0.75 : 0.38,
          metalness: 0.3,
          roughness: 0.25,
        })
      );
      beacon.position.y = civ.selected ? 1.05 : 0.72;
      markerGrp.add(beacon);

      const meta = {
        pickKind: 'ancient-civ-pin' as const,
        civId: civ.id,
        label: civ.name,
        sublabel: `${civ.region} · ${civ.dateDisplay}`,
      };
      markerGrp.traverse((o) => {
        o.userData = meta;
        o.renderOrder = 6;
      });
      orientObjectOnSphere(markerGrp, civ.coords[0], civ.coords[1], EARTH_RADIUS + 0.52);
      grp.add(markerGrp);
      ancientCivPickablesRef.current.push(markerGrp);
    }
    syncLabelCandidates();
  }, [sceneReady, ancientCivPins, syncLabelCandidates]);

  // Raycast Helper for Hover & Click Interactions
  const performRaycast = useCallback((clientX: number, clientY: number) => {
    const cam = cameraRef.current;
    const renderer = rendererRef.current;
    const earth = earthMeshRef.current;
    if (!cam || !renderer || !earth) return null;

    const rect = renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(ndc, cam);

    const tmpToCam = new THREE.Vector3();
    const tmpSurfNorm = new THREE.Vector3();
    const isFrontFacing = (pt: THREE.Vector3) => {
      tmpToCam.subVectors(cam.position, pt).normalize();
      tmpSurfNorm.copy(pt).normalize();
      return tmpToCam.dot(tmpSurfNorm) > -0.05;
    };

    // 0. Ancient Civilization Pins (highest click priority when shown)
    if (ancientCivPickablesRef.current.length > 0) {
      const acHits = raycaster.intersectObjects(ancientCivPickablesRef.current, true);
      const frontAc = acHits.find((h) => isFrontFacing(h.point));
      if (frontAc) return frontAc;
    }

    // 1. Battles & Events (highest click priority)
    const batHits = raycaster.intersectObjects(battleEventPickablesRef.current, true);
    const frontBat = batHits.find((h) => isFrontFacing(h.point));
    if (frontBat) return frontBat;

    // 2. Capitals & Monuments
    const capHits = raycaster.intersectObjects(capitalPickablesRef.current, true);
    const frontCap = capHits.find((h) => isFrontFacing(h.point));
    if (frontCap) return frontCap;

    // 3. Pleiades Ancient Cities
    if (pleiadesPickableRef.current && activeLayersRef.current.ancientPlaces) {
      const pHits = raycaster.intersectObject(pleiadesPickableRef.current, false);
      const frontPlace = pHits.find((h) => isFrontFacing(h.point));
      if (frontPlace) return frontPlace;
    }

    // 4. Historical Territories
    const terrHits = raycaster.intersectObjects(territoryPickablesRef.current, false);
    const frontTerr = terrHits.find((h) => isFrontFacing(h.point));
    if (frontTerr) return frontTerr;

    // 5. Base Earth Sphere coordinate click
    const earthHits = raycaster.intersectObject(earth, false);
    if (earthHits.length > 0) return earthHits[0];

    return null;
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    cameraCtrlRef.current.onPointerDown(e.clientX, e.clientY, e.button, e.shiftKey);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    cameraCtrlRef.current.onPointerMove(e.clientX, e.clientY);
    if (cameraCtrlRef.current.didDragMove) {
      setHoverInfo(null);
      return;
    }

    const hit = performRaycast(e.clientX, e.clientY);
    const el = rendererRef.current?.domElement;
    if (!hit) {
      if (el) el.style.cursor = 'grab';
      setHoverInfo(null);
      if (hoveredNameRef.current) {
        hoveredNameRef.current = null;
        syncTerritoryHighlightState(territoriesGroupRef.current, selectedEntityId, null, activeLayers);
        callbacksRef.current.onLeaveTerritory();
      }
      return;
    }

    const ud = hit.object.userData as
      | BattlePickMeta
      | WikidataBattleInstancedMeta
      | CapitalPickMeta
      | PleiadesPickMeta
      | PickableTerritoryMeta
      | { pickKind: 'ancient-civ-pin'; civId: string; label: string; sublabel: string }
      | undefined;

    if (ud && 'pickKind' in ud) {
      if (el) el.style.cursor = 'pointer';
      if (ud.pickKind === 'ancient-civ-pin') {
        setHoverInfo({ title: ud.label, subtitle: ud.sublabel });
        return;
      }
      if (ud.pickKind === 'wikidata-battle-instanced' && hit.instanceId !== undefined) {
        const rec = ud.battles[hit.instanceId]?.record;
        if (rec) {
          setHoverInfo({
            title: `⚔ ${rec.name} (${rec.yearText})`,
            subtitle: rec.winningSide ? `Victor: ${rec.winningSide}` : rec.location || rec.country,
          });
        }
        return;
      }
      if (ud.pickKind === 'ancient-place-instanced' && hit.instanceId !== undefined) {
        const pl = ud.places[hit.instanceId];
        if (pl) {
          setHoverInfo({ title: pl.title, subtitle: pl.placeType ? `Ancient ${pl.placeType}` : 'Pleiades Site' });
        }
        return;
      }
      if (ud.pickKind === 'curated-battle' || ud.pickKind === 'event' || ud.pickKind === 'capital') {
        setHoverInfo({ title: ud.label, subtitle: ud.sublabel });
        return;
      }
      if (ud.pickKind === 'curated-territory' || ud.pickKind === 'cliopatria') {
        setHoverInfo({
          title: ud.label,
          subtitle: ud.sublabel,
          polityId: ud.cliopatriaProps?.polityId || ud.curatedPolity?.id,
          polityName: ud.curatedPolity?.name || ud.cliopatriaProps?.name || ud.label,
          wikidataId: ud.cliopatriaProps?.wikidataId,
          year: snapshot.year,
        });
        if (hoveredNameRef.current !== ud.label) {
          hoveredNameRef.current = ud.label;
          syncTerritoryHighlightState(territoriesGroupRef.current, selectedEntityId, ud.label, activeLayers);
        }
        if (ud.pickKind === 'curated-territory' && ud.curatedPolity && ud.curatedTerritory) {
          callbacksRef.current.onHoverTerritory(ud.curatedTerritory, ud.curatedPolity, {
            originalEvent: { clientX: e.clientX, clientY: e.clientY },
          });
        }
        return;
      }
    }

    if (el) el.style.cursor = 'grab';
    setHoverInfo(null);
    if (hoveredNameRef.current) {
      hoveredNameRef.current = null;
      syncTerritoryHighlightState(territoriesGroupRef.current, selectedEntityId, null, activeLayers);
      callbacksRef.current.onLeaveTerritory();
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const wasDrag = cameraCtrlRef.current.didDragMove;
    cameraCtrlRef.current.onPointerUp();
    if (wasDrag) return;

    const hit = performRaycast(e.clientX, e.clientY);
    if (!hit) return;

    const ud = hit.object.userData as
      | BattlePickMeta
      | WikidataBattleInstancedMeta
      | CapitalPickMeta
      | PleiadesPickMeta
      | PickableTerritoryMeta
      | { pickKind: 'ancient-civ-pin'; civId: string; label: string; sublabel: string }
      | undefined;

    if (ud && 'pickKind' in ud) {
      if (ud.pickKind === 'ancient-civ-pin') {
        onSelectAncientCivPinRef.current?.(ud.civId);
        return;
      }
      if (ud.pickKind === 'curated-battle' && ud.battle) {
        cameraCtrlRef.current.flyTo(ud.battle.coordinates[0], ud.battle.coordinates[1], 6.4);
        callbacksRef.current.onSelectBattle(ud.battle);
        return;
      }
      if (ud.pickKind === 'wikidata-battle-instanced' && hit.instanceId !== undefined) {
        const item = ud.battles[hit.instanceId];
        if (item) {
          cameraCtrlRef.current.flyTo(item.dispCoords[0], item.dispCoords[1], 6.4);
          callbacksRef.current.onSelectWikidataBattle(item.record);
        }
        return;
      }
      if (ud.pickKind === 'event' && ud.event) {
        if (ud.event.coordinates) {
          cameraCtrlRef.current.flyTo(ud.event.coordinates[0], ud.event.coordinates[1], 5.8);
        }
        callbacksRef.current.onSelectEvent(ud.event);
        return;
      }
      if (ud.pickKind === 'capital' && ud.capital) {
        cameraCtrlRef.current.flyTo(ud.capital.coordinates[0], ud.capital.coordinates[1], 6.6);
        callbacksRef.current.onSelectCapital(ud.capital);
        return;
      }
      if (ud.pickKind === 'ancient-place-instanced' && hit.instanceId !== undefined) {
        const pl = ud.places[hit.instanceId];
        if (pl) {
          cameraCtrlRef.current.flyTo(pl.coords[0], pl.coords[1], 6.6);
          callbacksRef.current.onSelectAncientPlace(pl.id);
        }
        return;
      }
      if (ud.pickKind === 'curated-territory' && ud.curatedPolity) {
        if (ud.centroid) cameraCtrlRef.current.flyTo(ud.centroid[0], ud.centroid[1], 4.2);
        callbacksRef.current.onSelectTerritory(ud.curatedPolity);
        return;
      }
      if (ud.pickKind === 'cliopatria' && ud.cliopatriaProps) {
        if (ud.centroid) cameraCtrlRef.current.flyTo(ud.centroid[0], ud.centroid[1], 4.2);
        callbacksRef.current.onSelectCliopatriaPolity(ud.cliopatriaProps);
        return;
      }
    }

    // Clicked Earth globe background -> open historical summary for coordinates
    const { lat, lng } = sphereToLatLon(hit.point);
    callbacksRef.current.onMapClickCoordinates(lat, lng);
  };

  // Scope wheel & pinch zoom strictly to the 3D globe via non-passive listeners so browser viewport never zooms
  useEffect(() => {
    const wrapper = globeWrapperRef.current;
    if (!wrapper || webglFailed) return;

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const getGlobeHoverCoords = (clientX: number, clientY: number): { lat: number; lng: number } | null => {
      const container = containerRef.current;
      const cam = cameraRef.current;
      const earth = earthMeshRef.current;
      if (!container || !cam || !earth) return null;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, cam);
      const hits = raycaster.intersectObject(earth, false);
      if (!hits.length) return null;
      const p = hits[0].point.clone().normalize();
      const lat = THREE.MathUtils.radToDeg(Math.asin(Math.max(-1, Math.min(1, p.y))));
      const lng = THREE.MathUtils.radToDeg(Math.atan2(p.x, p.z));
      return { lat, lng };
    };

    const onNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const modeScale = e.deltaMode === 1 ? 28 : e.deltaMode === 2 ? 120 : 1;
      const pinchBoost = e.ctrlKey ? 2.6 : 1;
      const delta = e.deltaY * modeScale * pinchBoost;
      const focusCoords = delta < 0 ? getGlobeHoverCoords(e.clientX, e.clientY) : null;
      cameraCtrlRef.current.onWheel(delta, focusCoords);
    };

    const onNativeTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        e.preventDefault();
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        touchPinchDistRef.current = Math.hypot(dx, dy);
        cameraCtrlRef.current.onPointerUp();
      }
    };

    const onNativeTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && touchPinchDistRef.current !== null) {
        e.preventDefault();
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        if (dist > 0) {
          const ratio = touchPinchDistRef.current / dist;
          cameraCtrlRef.current.adjustZoomBy(ratio);
          touchPinchDistRef.current = dist;
        }
      }
    };

    const onNativeTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        touchPinchDistRef.current = null;
      }
    };

    const blockGesture = (e: Event) => {
      e.preventDefault();
    };

    wrapper.addEventListener('wheel', onNativeWheel, { passive: false });
    wrapper.addEventListener('touchstart', onNativeTouchStart, { passive: false });
    wrapper.addEventListener('touchmove', onNativeTouchMove, { passive: false });
    wrapper.addEventListener('touchend', onNativeTouchEnd);
    wrapper.addEventListener('gesturestart', blockGesture, { passive: false });
    wrapper.addEventListener('gesturechange', blockGesture, { passive: false });

    return () => {
      wrapper.removeEventListener('wheel', onNativeWheel);
      wrapper.removeEventListener('touchstart', onNativeTouchStart);
      wrapper.removeEventListener('touchmove', onNativeTouchMove);
      wrapper.removeEventListener('touchend', onNativeTouchEnd);
      wrapper.removeEventListener('gesturestart', blockGesture);
      wrapper.removeEventListener('gesturechange', blockGesture);
    };
  }, [webglFailed]);

  if (webglFailed) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-charcoal-950 text-parchment-200 p-6 text-center space-y-3">
        <Globe className="w-10 h-10 text-amber-400" />
        <div className="font-serif font-bold text-base">3D WebGL Context Unavailable</div>
        <p className="text-xs text-parchment-400 max-w-md">
          Your device or browser restricted WebGL acceleration. Switch seamlessly to the interactive 2D ChronoAtlas map with all datasets preserved.
        </p>
        {onSwitchTo2DAtlas && (
          <button
            type="button"
            onClick={onSwitchTo2DAtlas}
            className="px-4 py-2 rounded-lg bg-gold text-charcoal-950 font-serif font-bold text-xs hover:bg-gold-light"
          >
            Open 2D MapLibre Atlas
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      ref={globeWrapperRef}
      style={{ touchAction: 'none', overscrollBehavior: 'contain' }}
      className="relative w-full h-full overflow-hidden bg-charcoal-950 select-none touch-none"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={() => {
        cameraCtrlRef.current.onPointerUp();
        setHoverInfo(null);
        if (hoveredNameRef.current) {
          hoveredNameRef.current = null;
          syncTerritoryHighlightState(territoriesGroupRef.current, selectedEntityId, null, activeLayers);
        }
        callbacksRef.current.onLeaveTerritory();
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div ref={containerRef} className="absolute inset-0 w-full h-full" />

      {/* Crisp Direct-DOM Projected Geographic Labels (Zero React re-renders during motion) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden z-10">
        {screenLabelDefs.map((lbl) => (
          <div
            key={lbl.id}
            ref={(el) => {
              if (el) labelElsRef.current.set(lbl.id, el);
              else labelElsRef.current.delete(lbl.id);
            }}
            style={{
              visibility: 'hidden',
              borderColor: lbl.color,
            }}
            className={`absolute top-0 left-0 px-1.5 py-0.5 rounded border text-[10px] font-serif whitespace-nowrap shadow-md ${
              lbl.kind === 'battle'
                ? 'bg-red-950/90 text-red-100 font-semibold'
                : lbl.kind === 'capital'
                ? 'bg-charcoal-950/88 text-gold font-bold'
                : 'bg-charcoal-900/78 text-parchment-100/95 tracking-wide uppercase'
            }`}
          >
            {lbl.text}
          </div>
        ))}
      </div>

      {/* Hover Tooltip */}
      {hoverInfo && (
        <div className="pointer-events-none absolute top-3 left-3 z-20 px-3 py-1.5 rounded-lg bg-charcoal-950/92 border border-gold/45 text-xs font-serif text-parchment-100 shadow-xl backdrop-blur-sm flex items-center gap-2.5">
          {hoverInfo.polityName && (
            <PolityFlagEmblem
              polityName={hoverInfo.polityName}
              polityId={hoverInfo.polityId}
              wikidataId={hoverInfo.wikidataId}
              year={hoverInfo.year}
              size="sm"
            />
          )}
          <div>
            <div className="font-bold text-white">{hoverInfo.title}</div>
            {hoverInfo.subtitle && (
              <div className="text-[10px] text-parchment-300 mt-0.5">{hoverInfo.subtitle}</div>
            )}
          </div>
        </div>
      )}

      {/* Subtle Loading Pill only on cold initial boot or slow network era download (>280ms) */}
      {(loadingTextures || loadingBorders) && (
        <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-20 pl-1.5 pr-3.5 py-1 rounded-full bg-charcoal-950/95 border border-[#9a7b47]/60 text-[11px] font-serif text-[#e5d2ad] shadow-xl backdrop-blur-sm flex items-center gap-2">
          <img
            src={resolveAssetUrl('/images/chronicles-emblem-128.jpg')}
            alt=""
            className="w-5 h-5 rounded-full object-cover border border-[#8f7141]/70"
          />
          <span>
            {loadingTextures
              ? 'CHRONICLES OF CIVILIZATION — Loading Natural Earth 3D Globe…'
              : `Fetching Cliopatria archive for ${astroToYearString(snapshot.year)}…`}
          </span>
        </div>
      )}

      {/* Compact Floating 3D Globe HUD (Bottom Right, lifted clear of status pill on mobile) */}
      <div
        className="absolute bottom-12 right-2 sm:bottom-3 sm:right-3 z-20 flex flex-col items-end gap-1.5"
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-1 rounded-xl border border-gold/30 bg-charcoal-950/90 p-1 shadow-xl backdrop-blur-sm text-[10px]">
          <button
            type="button"
            onClick={() => cameraCtrlRef.current.adjustZoomBy(0.75)}
            title="Zoom In"
            className="p-1.5 rounded-lg hover:bg-charcoal-800 text-parchment-200 hover:text-gold"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => cameraCtrlRef.current.adjustZoomBy(1.33)}
            title="Zoom Out"
            className="p-1.5 rounded-lg hover:bg-charcoal-800 text-parchment-200 hover:text-gold"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => cameraCtrlRef.current.resetToGlobal()}
            title="Reset Camera to Global Earth View"
            className="px-2 py-1 rounded-lg hover:bg-charcoal-800 text-parchment-200 hover:text-gold flex items-center gap-1 font-serif"
          >
            <Maximize2 className="w-3 h-3" />
            <span className="hidden sm:inline">Global</span>
          </button>
          <button
            type="button"
            onClick={() =>
              cameraCtrlRef.current.setTilt(
                cameraCtrlRef.current.target.tiltRad > 0.25 ? 0.08 : 0.45
              )
            }
            title="Toggle Nadir vs 3D Oblique Horizon View (or Shift+Drag)"
            className="px-2 py-1 rounded-lg hover:bg-charcoal-800 text-parchment-200 hover:text-gold flex items-center gap-1 font-serif"
          >
            <Compass className="w-3 h-3" />
            <span className="hidden sm:inline">Tilt</span>
          </button>
          <button
            type="button"
            onClick={() => setDayNightMode((v) => !v)}
            title="Toggle Uniform Museum Lighting vs Solar Day/Night Terminator"
            className={`px-2 py-1 rounded-lg flex items-center gap-1 font-serif ${
              dayNightMode ? 'bg-amber-950/80 text-amber-300 border border-amber-500/40' : 'hover:bg-charcoal-800 text-parchment-300'
            }`}
          >
            <Sun className="w-3 h-3" />
            <span className="hidden md:inline">Solar</span>
          </button>
          <button
            type="button"
            onClick={() => setShowClouds((v) => !v)}
            title="Toggle Atmospheric Clouds"
            className={`px-2 py-1 rounded-lg flex items-center gap-1 font-serif ${
              showClouds && quality !== 'low' ? 'bg-sky-950/70 text-sky-300 border border-sky-500/30' : 'hover:bg-charcoal-800 text-parchment-400'
            }`}
          >
            <Cloud className="w-3 h-3" />
          </button>
          {onSwitchTo2DAtlas && (
            <button
              type="button"
              onClick={onSwitchTo2DAtlas}
              title="Switch to 2D MapLibre ChronoAtlas"
              className="px-2 py-1 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 text-parchment-200 border border-charcoal-700 flex items-center gap-1 font-serif"
            >
              <MapIcon className="w-3 h-3 text-sky-300" />
              <span>2D Map</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 rounded-lg border border-charcoal-700 bg-charcoal-950/85 px-2.5 py-1 text-[10px] text-parchment-400 font-mono">
          <span>3D Earth · {fpsValue} FPS · {renderCalls} DC</span>
          {onQualityChange && (
            <>
              <span>·</span>
              {(['low', 'medium', 'high'] as GlobeQuality[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onQualityChange(q)}
                  className={`px-1 rounded uppercase ${
                    quality === q ? 'bg-gold text-charcoal-950 font-bold' : 'hover:text-parchment-200'
                  }`}
                >
                  {q[0]}
                </button>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
