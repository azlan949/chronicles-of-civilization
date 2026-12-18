import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  BattleObjective,
  CombatVector,
  GraphicsQuality,
  PlacedDivision,
  Point2D,
  SideId,
  SimulationSnapshot,
  TerrainFeature,
  TerrainType,
  WarZoneEra,
} from '../../../types/warzone';
import { getUnitById } from '../../../data/warzoneUnits';
import {
  FIELD_COLS,
  FIELD_ROWS,
  isPointInNavigableWater,
  validateDivisionPlacement,
} from '../../../services/warSimulationEngine';
import { MAP_HEIGHT, MAP_WIDTH } from '../../../data/warzoneScenarios';
import { DragUnitPayload } from '../UnitInventoryPanel';
import {
  checkWebGLAvailable,
  disposeObject3D,
  mapToWorld,
  QUALITY_PRESETS,
  WORLD_DEPTH,
  WORLD_WIDTH,
  worldToMap,
} from './warzone3dConfig';
import { buildTerrain3D, BuiltTerrain3D, createAtmosphericSkyDome, getTerrainHeightAtWorld } from './terrain3d';
import { animateUnitRig, buildDivisionFormation3D, Division3DHandle } from './unitModels3d';
import { VATCrowdRenderer } from './vatCrowdSystem';
import { DivisionChromeBatch } from './divisionChromeBatch';
import { SoldierCrowdSteerer } from './soldierCrowdSteerer';
import { BattlefieldGeographyMeta } from '../../../services/battleGeographyBuilder';
import { Camera, Check, Clock, Crosshair, Eye, Flag, MapPin, Navigation, RotateCcw, Sparkles, Undo2, X } from 'lucide-react';
import {
  createSharedSimulationClock,
  formatSimulatedClockLabel,
  getSimulatedDayHour,
  SharedSimulationClock,
} from '../../../utils/battleClock';
import {
  dampAngleShortest,
  interpolateBattleSnapshots,
  LiveSnapshotInterpolator,
} from '../../../utils/battleInterpolation';
import { createMutableEnvSnapshot, evaluateEnvironmentTimeLapse } from './environmentTimeLapse';

export type PathInteractionState = 'idle' | 'unit-selected' | 'path-drawing' | 'path-confirmed';

const MAX_POOLED_FX = 64;
const MAX_DUST_FX = 96;
const MAX_FRONTLINE_DOTS = 512;
const ARC_SEGMENTS = 12;

interface PooledFxSystem {
  arrowInst: THREE.InstancedMesh;
  cannonInst: THREE.InstancedMesh;
  smokeInst: THREE.InstancedMesh;
  dustInst: THREE.InstancedMesh;
  arcLines: THREE.Line[];
  slashLines: THREE.Line[];
}

interface DivisionVisualState {
  wx: number;
  wz: number;
  yaw: number;
  walkPhase: number;
  wheelAngle: number;
  speedNorm: number;
}

interface DivisionAnchorProxy {
  group: THREE.Group;
  rigs: THREE.Group[];
  sig: string;
}

// Reusable scratch objects outside requestAnimationFrame loop to eliminate GC churn
const _camFwd = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _camMove = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);
const _p0 = new THREE.Vector3();
const _p2 = new THREE.Vector3();
const _pMid = new THREE.Vector3();
const _curvePt = new THREE.Vector3();
const _fxDummy = new THREE.Object3D();
const _pickRaycaster = new THREE.Raycaster();
const _pickNdc = new THREE.Vector2();
const _pickPt = new THREE.Vector3();

export interface WarZone3DViewportProps {
  primaryTerrain: TerrainType;
  terrainFeatures: TerrainFeature[];
  objectives: BattleObjective[];
  divisions: PlacedDivision[];
  territoryField: number[];
  vectors?: CombatVector[];
  selectedDivisionId?: string | null;
  selectedDivisionIds?: string[];
  interactive?: boolean;
  interactionMode?: 'move' | 'draw_path' | 'select_box';
  onSelectDivision?: (divisionId: string | null) => void;
  onSelectDivisions?: (divisionIds: string[]) => void;
  onMoveDivision?: (divisionId: string, x: number, y: number) => void;
  onMoveDivisions?: (moves: Array<{ id: string; x: number; y: number }>) => void;
  onSetDivisionWaypoints?: (divisionId: string, waypoints: Point2D[]) => void;
  draggedUnitPayload?: DragUnitPayload | null;
  onDropUnit?: (unitTypeId: string, side: SideId, quantity: number, x: number, y: number) => void;
  onPlacementRejected?: (reason: string) => void;
  playbackSnapshots?: SimulationSnapshot[];
  playbackTurn?: number;
  isPlaying?: boolean;
  playbackSpeed?: number;
  onPlaybackTurnChange?: (turn: number) => void;
  onPlaybackComplete?: () => void;
  quality?: GraphicsQuality;
  allowCinematicReplay?: boolean;
  onWebGLUnavailable?: () => void;
  geographyMeta?: BattlefieldGeographyMeta;
  deploymentZoneHighlight?: 'red' | 'blue' | 'both' | null;
  enforcedDeploymentSide?: SideId | null;
  fogLastKnown?: Array<{ id: string; name: string; side: SideId; x: number; y: number }>;
  clickToPlacePayload?: DragUnitPayload | null;
  era?: WarZoneEra;
  regionHint?: string;
  sharedClockRef?: React.MutableRefObject<SharedSimulationClock>;
}

const SKY_BY_TERRAIN: Record<TerrainType, number> = {
  plains: 0x8fb8d6,
  hills: 0x89b0cb,
  mountains: 0x99b3c6,
  forest: 0x7ba1b7,
  river_crossing: 0x8db7d4,
  desert: 0xd9b88c,
  coastal: 0x7fb4d8,
  fortified_city: 0x8da6bf,
  mountain_pass: 0x94aec2,
};

const EMPTY_VECTORS: CombatVector[] = [];
const EMPTY_FOG_LAST_KNOWN: Array<{ id: string; name: string; side: SideId; x: number; y: number }> = [];

export const WarZone3DViewport: React.FC<WarZone3DViewportProps> = ({
  primaryTerrain,
  terrainFeatures,
  objectives,
  divisions,
  territoryField,
  vectors = EMPTY_VECTORS,
  selectedDivisionId = null,
  selectedDivisionIds,
  interactive = false,
  interactionMode = 'draw_path',
  onSelectDivision,
  onSelectDivisions,
  onMoveDivision,
  onMoveDivisions,
  onSetDivisionWaypoints,
  draggedUnitPayload = null,
  onDropUnit,
  onPlacementRejected,
  playbackSnapshots,
  playbackTurn = 0,
  isPlaying = false,
  playbackSpeed = 1,
  onPlaybackTurnChange,
  onPlaybackComplete,
  quality = 'medium',
  allowCinematicReplay = false,
  onWebGLUnavailable,
  geographyMeta,
  deploymentZoneHighlight = null,
  enforcedDeploymentSide = null,
  fogLastKnown = EMPTY_FOG_LAST_KNOWN,
  clickToPlacePayload = null,
  era = 'medieval',
  regionHint,
  sharedClockRef,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const minimapCanvasRef = useRef<HTMLCanvasElement>(null);
  const [showGeoInfo, setShowGeoInfo] = useState(false);

  // Refs synced safely to latest props for RAF loop & pointer callbacks
  const propsRef = useRef({
    primaryTerrain,
    terrainFeatures,
    objectives,
    divisions,
    territoryField,
    vectors,
    interactive,
    interactionMode,
    playbackSnapshots,
    playbackTurn,
    isPlaying,
    playbackSpeed,
    onSelectDivision,
    onSelectDivisions,
    onMoveDivision,
    onMoveDivisions,
    onSetDivisionWaypoints,
    onPlaybackTurnChange,
    onPlaybackComplete,
    quality,
    era,
    regionHint,
  });
  propsRef.current = {
    primaryTerrain,
    terrainFeatures,
    objectives,
    divisions,
    territoryField,
    vectors,
    interactive,
    interactionMode,
    playbackSnapshots,
    playbackTurn,
    isPlaying,
    playbackSpeed,
    onSelectDivision,
    onSelectDivisions,
    onMoveDivision,
    onMoveDivisions,
    onSetDivisionWaypoints,
    onPlaybackTurnChange,
    onPlaybackComplete,
    quality,
    era,
    regionHint,
  };
  const fallbackClockRef = useRef<SharedSimulationClock>(
    createSharedSimulationClock(playbackTurn, playbackSpeed, Math.max(1, (playbackSnapshots?.length ?? 2) - 1))
  );
  const activeClockRef = sharedClockRef ?? fallbackClockRef;

  const selectedSet = useMemo(() => {
    const s = new Set<string>();
    if (selectedDivisionIds) {
      for (const id of selectedDivisionIds) s.add(id);
    }
    if (selectedDivisionId) s.add(selectedDivisionId);
    return s;
  }, [selectedDivisionIds, selectedDivisionId]);
  const selectedSetRef = useRef(selectedSet);
  selectedSetRef.current = selectedSet;
  const clickToPlaceRef = useRef(clickToPlacePayload);
  clickToPlaceRef.current = clickToPlacePayload;

  // UI overlays state (only updates on discrete events, never 60fps!)
  const [cinematicActive, setCinematicActive] = useState<boolean>(allowCinematicReplay);
  const cinematicRef = useRef(cinematicActive);
  cinematicRef.current = cinematicActive;

  const [dropOverlay, setDropOverlay] = useState<{ valid: boolean; reason: string; x: number; y: number } | null>(null);
  const [marqueeOverlay, setMarqueeOverlay] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const [fpsStats, setFpsStats] = useState<{ activeUnits: number; drawQuality: GraphicsQuality }>({
    activeUnits: divisions.length,
    drawQuality: quality,
  });

  // Core Three.js object refs
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const terrainBuildRef = useRef<BuiltTerrain3D | null>(null);
  const unitsLayerRef = useRef<THREE.Group | null>(null);
  const fxLayerRef = useRef<THREE.Group | null>(null);
  const fxPoolRef = useRef<PooledFxSystem | null>(null);
  const pathLayerRef = useRef<THREE.Group | null>(null);
  const livePathLayerRef = useRef<THREE.Group | null>(null);
  const ghostMeshRef = useRef<THREE.Mesh | null>(null);
  const frontLineGroupRef = useRef<THREE.Group | null>(null);
  const frontLineInstRef = useRef<THREE.InstancedMesh | null>(null);
  const minimapBackdropRef = useRef<{ key: string; canvas: HTMLCanvasElement } | null>(null);

  const divHandlesRef = useRef<Map<string, DivisionAnchorProxy>>(new Map());
  const lod0HandlesRef = useRef<Map<string, Division3DHandle & { sig: string }>>(new Map());
  const divLodTierRef = useRef<Map<string, 0 | 1 | 2>>(new Map());
  const vatCrowdRef = useRef<VATCrowdRenderer | null>(null);
  const chromeBatchRef = useRef<DivisionChromeBatch | null>(null);
  const steererRef = useRef<SoldierCrowdSteerer>(new SoldierCrowdSteerer());
  const headingsRef = useRef<Map<string, number>>(new Map());
  const headings2DRef = useRef<Map<string, number>>(new Map());
  const visualMotionRef = useRef<Map<string, DivisionVisualState>>(new Map());
  const liveInterpRef = useRef<LiveSnapshotInterpolator>(new LiveSnapshotInterpolator(200));
  const lastRenderedDivsRef = useRef<
    Array<{
      id: string;
      x: number;
      y: number;
      wx: number;
      wz: number;
      yaw: number;
      worldSpeed: number;
      speedNorm: number;
      walkPhase: number;
      legL: number;
      currentIntegrity: number;
      status: string;
    }>
  >([]);
  const perfCountersRef = useRef({
    frontLineGpuRebuilds: 0,
    minimapFullRepaints: 0,
    unitHandleRebuilds: 0,
  });
  const camFocusGoalRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const skyDomeRef = useRef<THREE.Mesh | null>(null);
  const sunLightRef = useRef<THREE.DirectionalLight | null>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);
  const fillLightRef = useRef<THREE.DirectionalLight | null>(null);
  const envSnapRef = useRef(createMutableEnvSnapshot());
  const clockHudRef = useRef<HTMLSpanElement | null>(null);
  const perfHudRef = useRef<HTMLSpanElement | null>(null);
  const lastHudStampRef = useRef<number>(0);

  const animTurnRef = useRef<number>(activeClockRef.current.continuousTurn);
  const lastEmitTurnRef = useRef<number>(Math.floor(activeClockRef.current.continuousTurn));
  const keysDownRef = useRef<Set<string>>(new Set());
  const objFocusIdxRef = useRef<number>(0);

  // Explicit path interaction state machine (zero overlap with map pan/orbit)
  const [pathState, setPathState] = useState<PathInteractionState>('idle');
  const [pathTargetId, setPathTargetId] = useState<string | null>(null);
  const [draftPath, setDraftPath] = useState<Point2D[]>([]);

  // Interaction pointer tracking refs
  const draggingDivIdRef = useRef<string | null>(null);
  const dragLastMapPtRef = useRef<Point2D | null>(null);
  const marqueeStartRef = useRef<{ x: number; y: number } | null>(null);
  const isTracingDraftRef = useRef<boolean>(false);
  const draftPathRef = useRef<Point2D[]>([]);
  draftPathRef.current = draftPath;
  const pathStateRef = useRef<PathInteractionState>(pathState);
  pathStateRef.current = pathState;
  const pathTargetIdRef = useRef<string | null>(pathTargetId);
  pathTargetIdRef.current = pathTargetId;

  useEffect(() => {
    const clk = activeClockRef.current;
    clk.targetSpeed = Math.max(0.25, playbackSpeed);
  }, [playbackSpeed]);

  useEffect(() => {
    const clk = activeClockRef.current;
    if (clk.lastAppliedSeekVersion !== clk.seekVersion) {
      clk.lastAppliedSeekVersion = clk.seekVersion;
      animTurnRef.current = clk.continuousTurn;
      lastEmitTurnRef.current = Math.floor(clk.continuousTurn);
    } else if (!sharedClockRef && (!isPlaying || Math.abs(animTurnRef.current - playbackTurn) >= 1.85)) {
      clk.continuousTurn = playbackTurn;
      animTurnRef.current = playbackTurn;
      lastEmitTurnRef.current = playbackTurn;
    }
  }, [playbackTurn, isPlaying, sharedClockRef]);

  // O(1) bilinear terrain height lookup once terrain grid is baked (fallback to analytical before mount)
  const sampleGroundFast = (wx: number, wz: number): number => {
    if (terrainBuildRef.current) {
      return terrainBuildRef.current.sampleHeightFast(wx, wz);
    }
    return getTerrainHeightAtWorld(wx, wz, propsRef.current.primaryTerrain, propsRef.current.terrainFeatures);
  };

  // Sync lightweight crowd steering state & zero-mesh anchor proxies lazily (ZERO eager 3,000+ mesh build!)
  const rebuildUnitHandles = (
    divs: PlacedDivision[],
    _castShadows: boolean,
    subUnitsScale: number
  ) => {
    const layer = unitsLayerRef.current;
    const steerer = steererRef.current;

    const activeIds = new Set<string>();
    for (const d of divs) {
      activeIds.add(d.id);
      const sig = `${d.unitTypeId}_${d.side}_${d.quantity}_${d.formation || 'line'}_${subUnitsScale}`;
      const { wx, wz } = mapToWorld(d.x, d.y);
      const initYaw = d.side === 'red' ? Math.PI / 2 : -Math.PI / 2;

      steerer.syncDivision(d, wx, wz, initYaw, subUnitsScale);
      const crowdDiv = steerer.getDivision(d.id);
      if (crowdDiv && vatCrowdRef.current) {
        vatCrowdRef.current.prewarmArchetype(crowdDiv.archetype, _castShadows);
      }

      // Invalidate any mounted LOD0 detailed rig if structure/type/count changed
      const existingLod0 = lod0HandlesRef.current.get(d.id);
      if (existingLod0 && existingLod0.sig !== sig) {
        if (layer) layer.remove(existingLod0.group);
        disposeObject3D(existingLod0.group);
        lod0HandlesRef.current.delete(d.id);
      }

      let anchor = divHandlesRef.current.get(d.id);
      if (!anchor) {
        const g = new THREE.Group();
        g.name = `division_anchor_${d.id}`;
        g.userData.divisionId = d.id;
        const rawGy = sampleGroundFast(wx, wz);
        const unitMeta = getUnitById(d.unitTypeId);
        const gy = unitMeta?.category === 'naval' ? Math.max(-0.22, rawGy) : rawGy;
        g.position.set(wx, gy, wz);
        g.rotation.y = initYaw;
        anchor = { group: g, rigs: [], sig };
        divHandlesRef.current.set(d.id, anchor);
        headingsRef.current.set(d.id, initYaw);
        perfCountersRef.current.unitHandleRebuilds += 1;
      } else if (anchor.sig !== sig) {
        anchor.sig = sig;
        perfCountersRef.current.unitHandleRebuilds += 1;
      }

      if (!visualMotionRef.current.has(d.id)) {
        visualMotionRef.current.set(d.id, {
          wx,
          wz,
          yaw: initYaw,
          walkPhase: divHandlesRef.current.size * 0.45,
          wheelAngle: 0,
          speedNorm: 0,
        });
      }
    }

    // Prune deleted units cleanly across anchor proxies, LOD0 cache, LOD state & Yuka steerer
    for (const id of Array.from(divHandlesRef.current.keys())) {
      if (!activeIds.has(id)) {
        divHandlesRef.current.delete(id);
        visualMotionRef.current.delete(id);
        divLodTierRef.current.delete(id);
      }
    }
    for (const [id, lod0] of lod0HandlesRef.current.entries()) {
      if (!activeIds.has(id)) {
        if (layer) layer.remove(lod0.group);
        disposeObject3D(lod0.group);
        lod0HandlesRef.current.delete(id);
      }
    }
    steerer.pruneMissing(activeIds);

    const nextActive = divs.filter((x) => x.currentIntegrity > 0).length;
    setFpsStats((prev) =>
      prev.activeUnits === nextActive && prev.drawQuality === propsRef.current.quality
        ? prev
        : {
            activeUnits: nextActive,
            drawQuality: propsRef.current.quality,
          }
    );
  };

  // Rebuild Planned Waypoints + Tactical Command Indicators
  const rebuildPlannedPaths = (divs: PlacedDivision[]) => {
    const pLayer = pathLayerRef.current;
    if (!pLayer) return;
    while (pLayer.children.length > 0) {
      const ch = pLayer.children.pop()!;
      disposeObject3D(ch);
    }
    const { primaryTerrain: pt, terrainFeatures: tf, interactive: isInter } = propsRef.current;

    for (const d of divs) {
      if (d.currentIntegrity <= 0) continue;
      const col = d.side === 'red' ? 0xef4444 : 0x3b82f6;
      const pts3d: THREE.Vector3[] = [];
      const startW = mapToWorld(d.x, d.y);
      const startY = getTerrainHeightAtWorld(startW.wx, startW.wz, pt, tf) + 0.38;

      if (d.waypoints.length > 0) {
        pts3d.push(new THREE.Vector3(startW.wx, startY, startW.wz));
        for (const wp of d.waypoints) {
          const w = mapToWorld(wp.x, wp.y);
          const wy = getTerrainHeightAtWorld(w.wx, w.wz, pt, tf) + 0.38;
          pts3d.push(new THREE.Vector3(w.wx, wy, w.wz));
        }
      } else if (isInter && selectedSetRef.current.has(d.id)) {
        const dir = d.side === 'red' ? 1 : -1;
        const targetPt =
          d.stance === 'retreat_regroup' || d.stance === 'withdraw'
            ? { x: d.x - dir * 55, y: d.y }
            : d.stance === 'flank_left'
            ? { x: d.x + dir * 75, y: d.y - 55 }
            : d.stance === 'flank_right'
            ? { x: d.x + dir * 75, y: d.y + 55 }
            : { x: d.x + dir * 55, y: d.y };
        const endW = mapToWorld(targetPt.x, targetPt.y);
        const endY = getTerrainHeightAtWorld(endW.wx, endW.wz, pt, tf) + 0.38;
        pts3d.push(new THREE.Vector3(startW.wx, startY, startW.wz));
        pts3d.push(new THREE.Vector3(endW.wx, endY, endW.wz));
      }

      if (pts3d.length >= 2) {
        const colorHex = d.waypoints.length > 0 ? col : 0xfacc15;
        const lineGeo = new THREE.BufferGeometry().setFromPoints(pts3d);
        const lineMat = new THREE.LineBasicMaterial({ color: colorHex });
        const line = new THREE.Line(lineGeo, lineMat);
        pLayer.add(line);

        // Render discrete waypoint pin markers for confirmed paths
        if (d.waypoints.length > 0) {
          for (let wi = 1; wi < pts3d.length - 1; wi++) {
            const wpPin = new THREE.Mesh(
              new THREE.SphereGeometry(0.18, 6, 6),
              new THREE.MeshBasicMaterial({ color: colorHex })
            );
            wpPin.position.copy(pts3d[wi]);
            pLayer.add(wpPin);
          }
          // Subtle glowing ground ring at final destination
          const destRing = new THREE.Mesh(
            new THREE.RingGeometry(0.5, 0.72, 16),
            new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
          );
          destRing.rotation.x = -Math.PI / 2;
          const destPt = pts3d[pts3d.length - 1];
          destRing.position.set(destPt.x, destPt.y - 0.2, destPt.z);
          pLayer.add(destRing);
        }

        const last = pts3d[pts3d.length - 1];
        const prev = pts3d[pts3d.length - 2];
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(0.32, 0.85, 6),
          new THREE.MeshBasicMaterial({ color: colorHex })
        );
        cone.position.copy(last);
        const dirV = new THREE.Vector3().subVectors(last, prev).normalize();
        if (dirV.lengthSq() > 0.0001) {
          cone.quaternion.setFromUnitVectors(_upVec, dirV);
        }
        pLayer.add(cone);
      }
    }
  };

  // Render live interactive draft path (golden polyline + waypoint nodes + destination beacon)
  const rebuildLiveDraftPath = (targetId: string | null, draftPts: Point2D[], activeDrawing: boolean) => {
    const lLayer = livePathLayerRef.current;
    if (!lLayer) return;
    while (lLayer.children.length > 0) {
      const ch = lLayer.children.pop()!;
      disposeObject3D(ch);
    }
    if (!activeDrawing || !targetId) return;
    const div = propsRef.current.divisions.find((d) => d.id === targetId && d.currentIntegrity > 0);
    if (!div || draftPts.length === 0) return;

    const { primaryTerrain: pt, terrainFeatures: tf } = propsRef.current;
    const allPts = [{ x: div.x, y: div.y }, ...draftPts];
    const pts3d: THREE.Vector3[] = allPts.map((p) => {
      const w = mapToWorld(p.x, p.y);
      const wy = getTerrainHeightAtWorld(w.wx, w.wz, pt, tf) + 0.46;
      return new THREE.Vector3(w.wx, wy, w.wz);
    });

    if (pts3d.length >= 2) {
      const lineGeo = new THREE.BufferGeometry().setFromPoints(pts3d);
      const lineMat = new THREE.LineBasicMaterial({ color: 0xfbbf24 });
      lLayer.add(new THREE.Line(lineGeo, lineMat));

      const curve = new THREE.CatmullRomCurve3(pts3d);
      const tubeGeo = new THREE.TubeGeometry(curve, Math.max(8, pts3d.length * 4), 0.14, 5, false);
      const tubeMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.78 });
      lLayer.add(new THREE.Mesh(tubeGeo, tubeMat));
    }

    for (let i = 1; i < pts3d.length; i++) {
      const isEnd = i === pts3d.length - 1;
      const bead = new THREE.Mesh(
        new THREE.SphereGeometry(isEnd ? 0.34 : 0.22, 8, 8),
        new THREE.MeshBasicMaterial({ color: isEnd ? 0x10b981 : 0xfef08a })
      );
      bead.position.copy(pts3d[i]);
      lLayer.add(bead);
    }
  };

  useEffect(() => {
    rebuildLiveDraftPath(pathTargetId, draftPath, pathState === 'path-drawing');
  }, [pathTargetId, draftPath, pathState, divisions]);

  // Keep path interaction state synced with unit selection & exit cleanly when deselected
  useEffect(() => {
    if (!interactive) {
      setPathState('idle');
      setPathTargetId(null);
      setDraftPath([]);
      return;
    }
    if (selectedSet.size === 0) {
      setPathState('idle');
      setPathTargetId(null);
      setDraftPath([]);
      return;
    }
    const primaryId = selectedDivisionId || Array.from(selectedSet)[0] || null;
    if (pathState === 'path-drawing' && pathTargetId && selectedSet.has(pathTargetId)) {
      return;
    }
    if (primaryId) {
      setPathTargetId(primaryId);
      setPathState((prev) => (prev === 'path-confirmed' && pathTargetId === primaryId ? 'path-confirmed' : 'unit-selected'));
      setDraftPath([]);
    }
  }, [interactive, selectedDivisionId, selectedSet]);

  // If user switches tools away from Draw Path while drafting, cleanly exit path-drawing so Move/Box tools work
  useEffect(() => {
    if (interactionMode !== 'draw_path' && pathState === 'path-drawing') {
      setDraftPath([]);
      setPathState(selectedSet.size > 0 ? 'unit-selected' : 'idle');
      isTracingDraftRef.current = false;
    }
  }, [interactionMode]);

  const enterPathDrawingFor = (divisionId: string) => {
    setPathTargetId(divisionId);
    setDraftPath([]);
    setPathState('path-drawing');
  };

  const commitDraftPath = () => {
    if (pathTargetId && draftPathRef.current.length > 0) {
      const targetDiv = divisions.find((d) => d.id === pathTargetId);
      const unitCat = targetDiv ? getUnitById(targetDiv.unitTypeId)?.category : undefined;
      let pts = draftPathRef.current;
      if (unitCat === 'naval') {
        pts = pts.filter((p) => isPointInNavigableWater(p.x, p.y, terrainFeatures));
        if (pts.length === 0) {
          onPlacementRejected?.('Naval fleet routes must remain inside navigable sea or lake waters.');
          setDraftPath([]);
          return;
        }
      }
      onSetDivisionWaypoints?.(pathTargetId, pts);
      setPathState('path-confirmed');
      setDraftPath([]);
    }
  };

  const cancelPathDrawing = () => {
    setDraftPath([]);
    setPathState(selectedSet.size > 0 ? 'unit-selected' : 'idle');
    isTracingDraftRef.current = false;
  };

  const undoLastDraftPoint = () => {
    setDraftPath((prev) => prev.slice(0, -1));
  };

  // Sync OrbitControls mouse bindings so Left-click path drawing NEVER triggers accidental map pan!
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const lockLeftForPathOrPlace =
      interactive &&
      (pathState === 'path-drawing' ||
        (interactionMode === 'draw_path' && selectedSet.size > 0) ||
        interactionMode === 'select_box' ||
        Boolean(clickToPlacePayload));

    controls.mouseButtons = {
      LEFT: (lockLeftForPathOrPlace ? null : THREE.MOUSE.PAN) as THREE.MOUSE,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.ROTATE,
    };
    controls.screenSpacePanning = false;
  }, [interactive, pathState, interactionMode, selectedSet, clickToPlacePayload]);

  // Enter / Escape shortcuts while actively drawing a path
  useEffect(() => {
    if (pathState !== 'path-drawing') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        cancelPathDrawing();
      } else if (e.key === 'Enter' && draftPathRef.current.length > 0) {
        e.preventDefault();
        commitDraftPath();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pathState, pathTargetId]);

  // Initialize Three.js WebGLRenderer, Lights, Camera & OrbitControls ONCE
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    if (!checkWebGLAvailable()) {
      onWebGLUnavailable?.();
      return;
    }

    const preset = QUALITY_PRESETS[quality];
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: quality !== 'low',
        powerPreference: 'high-performance',
      });
    } catch {
      onWebGLUnavailable?.();
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.maxPixelRatio));
    renderer.setSize(container.clientWidth || 900, container.clientHeight || 540);
    renderer.shadowMap.enabled = preset.shadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.setAttribute('data-testid', 'warzone-3d-canvas');
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    const skyHex = SKY_BY_TERRAIN[primaryTerrain] || 0x8fb8d6;
    const zenithHex = primaryTerrain === 'desert' ? 0x6f98bd : 0x3b719f;
    scene.background = new THREE.Color(skyHex);
    scene.fog = new THREE.FogExp2(skyHex, Math.max(0.0042, preset.fogDensity));
    const skyDome = createAtmosphericSkyDome(skyHex, zenithHex);
    skyDome.name = 'sky_dome';
    scene.add(skyDome);
    skyDomeRef.current = skyDome;
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(
      46,
      (container.clientWidth || 900) / Math.max(1, container.clientHeight || 540),
      0.5,
      460
    );
    camera.position.set(0, 40, 48);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.42;
    controls.minPolarAngle = 0.22;
    controls.minDistance = 8;
    controls.maxDistance = 88;
    controls.target.set(0, 0.5, 0);
    controls.mouseButtons = {
      LEFT: THREE.MOUSE.PAN,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.ROTATE,
    };
    controls.screenSpacePanning = false;
    controlsRef.current = controls;

    // Prevent trackpad ctrl+wheel pinch or gesture pinch inside 3D battle arena from zooming the page viewport
    const blockViewportPinch = (ev: WheelEvent) => {
      if (ev.ctrlKey) {
        ev.preventDefault();
        ev.stopPropagation();
      }
    };
    container.addEventListener('wheel', blockViewportPinch, { passive: false, capture: true });

    // Three-point outdoor lighting + hemisphere sky fill
    const hemi = new THREE.HemisphereLight(0xfff8eb, 0x3b4a33, 1.0);
    const sun = new THREE.DirectionalLight(0xfff2d6, 1.9);
    sun.position.set(38, 56, 32);
    sun.castShadow = preset.shadows;
    sun.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.025;
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 160;
    sun.shadow.camera.left = -62;
    sun.shadow.camera.right = 62;
    sun.shadow.camera.top = 45;
    sun.shadow.camera.bottom = -45;
    const fillLight = new THREE.DirectionalLight(0x9bc5e8, 0.58);
    fillLight.position.set(-40, 25, -30);
    scene.add(hemi, sun, fillLight);
    hemiLightRef.current = hemi;
    sunLightRef.current = sun;
    fillLightRef.current = fillLight;

    // Groups hierarchy
    const unitsLayer = new THREE.Group();
    unitsLayer.name = 'units';
    const fxLayer = new THREE.Group();
    const pathLayer = new THREE.Group();
    const livePathLayer = new THREE.Group();
    const frontGroup = new THREE.Group();
    const vatCrowd = new VATCrowdRenderer();
    const chromeBatch = new DivisionChromeBatch();
    scene.add(unitsLayer, vatCrowd.group, chromeBatch.group, fxLayer, pathLayer, livePathLayer, frontGroup);
    unitsLayerRef.current = unitsLayer;
    vatCrowdRef.current = vatCrowd;
    chromeBatchRef.current = chromeBatch;
    fxLayerRef.current = fxLayer;
    pathLayerRef.current = pathLayer;
    livePathLayerRef.current = livePathLayer;
    frontLineGroupRef.current = frontGroup;

    // Pre-allocate pooled InstancedMesh for front-line contour markers (ZERO per-turn GPU alloc/dispose)
    const frontLineInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.45, 0.25, 0.45),
      new THREE.MeshBasicMaterial({ color: 0xfef3c7, transparent: true, opacity: 0.75 }),
      MAX_FRONTLINE_DOTS
    );
    frontLineInst.count = 0;
    frontLineInst.frustumCulled = false;
    frontGroup.add(frontLineInst);
    frontLineInstRef.current = frontLineInst;
    perfCountersRef.current.frontLineGpuRebuilds += 1;

    // Pre-allocate pooled 60fps FX InstancedMeshes & reusable lines (ZERO allocation per frame!)
    const arrowInst = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.16, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xfef08a }),
      MAX_POOLED_FX
    );
    const cannonInst = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.34, 7, 7),
      new THREE.MeshBasicMaterial({ color: 0xf97316 }),
      MAX_POOLED_FX
    );
    const smokeInst = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.55, 7, 6),
      new THREE.MeshBasicMaterial({ color: 0xd6d3d1, transparent: true, opacity: 0.38 }),
      MAX_POOLED_FX
    );
    const dustInst = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(0.28, 0),
      new THREE.MeshBasicMaterial({ color: 0xd6c3a5, transparent: true, opacity: 0.28 }),
      MAX_DUST_FX
    );
    arrowInst.count = 0;
    cannonInst.count = 0;
    smokeInst.count = 0;
    dustInst.count = 0;
    arrowInst.frustumCulled = false;
    cannonInst.frustumCulled = false;
    smokeInst.frustumCulled = false;
    dustInst.frustumCulled = false;
    fxLayer.add(arrowInst, cannonInst, smokeInst, dustInst);

    const arcMat = new THREE.LineBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.45 });
    const slashMat = new THREE.LineBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.72 });
    const arcLines: THREE.Line[] = [];
    const slashLines: THREE.Line[] = [];
    for (let i = 0; i < MAX_POOLED_FX; i++) {
      const arcBuf = new THREE.BufferGeometry();
      arcBuf.setAttribute('position', new THREE.BufferAttribute(new Float32Array((ARC_SEGMENTS + 1) * 3), 3));
      const arcLine = new THREE.Line(arcBuf, arcMat);
      arcLine.visible = false;
      arcLine.frustumCulled = false;
      fxLayer.add(arcLine);
      arcLines.push(arcLine);

      const slashBuf = new THREE.BufferGeometry();
      slashBuf.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      const slashLine = new THREE.Line(slashBuf, slashMat);
      slashLine.visible = false;
      slashLine.frustumCulled = false;
      fxLayer.add(slashLine);
      slashLines.push(slashLine);
    }
    fxPoolRef.current = { arrowInst, cannonInst, smokeInst, dustInst, arcLines, slashLines };

    // Drag-over ghost placement ring
    const ghostGeo = new THREE.RingGeometry(1.4, 2.05, 28);
    ghostGeo.rotateX(-Math.PI / 2);
    const ghostMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
    });
    const ghost = new THREE.Mesh(ghostGeo, ghostMat);
    ghost.visible = false;
    scene.add(ghost);
    ghostMeshRef.current = ghost;

    // Build initial seamless horizon terrain + divisions
    const built = buildTerrain3D(primaryTerrain, terrainFeatures, objectives, preset, {
      highlightZones: deploymentZoneHighlight,
      era,
      regionHint,
    });
    terrainBuildRef.current = built;
    scene.add(built.group);

    rebuildUnitHandles(divisions, preset.shadows, preset.subUnitsScale);
    rebuildPlannedPaths(divisions);

    const motionLogRef = {
      active: false,
      targetId: '' as string,
      frames: [] as Array<{
        ts: number;
        turn: number;
        wx: number;
        wz: number;
        yaw: number;
        worldSpeed: number;
        speedNorm: number;
        walkPhase: number;
        legL: number;
      }>,
    };

    const benchWindowRef = {
      active: false,
      frameTimesMs: [] as number[],
      cpuWorkMs: [] as number[],
      drawCalls: [] as number[],
      triangles: [] as number[],
      soldiersRendered: 0,
      nearCount: 0,
      mediumCount: 0,
      farCount: 0,
      lastRenderCalls: 0,
      lastTriangles: 0,
      lastFrameMs: 16.7,
    };

    // Expose debug handle on dev window cleanly
    if (import.meta.env.DEV) {
      (window as unknown as Record<string, unknown>).__WARZONE_3D__ = {
        scene,
        camera,
        controls,
        divHandles: divHandlesRef.current,
        visualMotion: visualMotionRef.current,
        getFortStyle: () => terrainBuildRef.current?.fortStyle,
        getAnimTurn: () => activeClockRef.current.continuousTurn,
        getClock: () => ({ ...activeClockRef.current }),
        getPerfCounters: () => ({ ...perfCountersRef.current }),
        getDivisionCrowdSlots: (divisionId: string) => {
          const cd = steererRef.current.getDivision(divisionId);
          return cd
            ? cd.slots.map((s) => ({
                wx: Number(s.vehicle.position.x.toFixed(3)),
                wz: Number(s.vehicle.position.z.toFixed(3)),
                yaw: Number(s.yaw.toFixed(3)),
                walkPhase: Number(s.walkPhase.toFixed(3)),
              }))
            : [];
        },
        getRenderedState: () => ({
          turn: animTurnRef.current,
          clock: { ...activeClockRef.current },
          divisions: lastRenderedDivsRef.current.map((d) => ({ ...d })),
        }),
        getLighting: () => ({
          dayHour: Number(envSnapRef.current.dayHour.toFixed(2)),
          sunIntensity: Number((sunLightRef.current?.intensity ?? 0).toFixed(3)),
          sunY: Number((sunLightRef.current?.position.y ?? 0).toFixed(2)),
          sunX: Number((sunLightRef.current?.position.x ?? 0).toFixed(2)),
          skyHex: scene.background instanceof THREE.Color ? scene.background.getHexString() : '',
        }),
        getBenchSnapshot: () => {
          let skinnedMeshes = 0;
          let individualMeshes = 0;
          let instancedOrVatDraws = 0;
          scene.traverse((obj) => {
            if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
              skinnedMeshes++;
            } else if ((obj as THREE.InstancedMesh).isInstancedMesh || (obj as THREE.Mesh).geometry instanceof THREE.InstancedBufferGeometry) {
              instancedOrVatDraws++;
            } else if ((obj as THREE.Mesh).isMesh) {
              individualMeshes++;
            }
          });
          return {
            frameMs: Number(benchWindowRef.lastFrameMs.toFixed(2)),
            fps: Number((1000 / Math.max(0.5, benchWindowRef.lastFrameMs)).toFixed(1)),
            drawCalls: renderer.info.render.calls,
            triangles: renderer.info.render.triangles,
            geometries: renderer.info.memory.geometries,
            textures: renderer.info.memory.textures,
            activeDivisions: divHandlesRef.current.size,
            activeSoldiers: benchWindowRef.soldiersRendered,
            lodBreakdown: {
              near: benchWindowRef.nearCount,
              medium: benchWindowRef.mediumCount,
              far: benchWindowRef.farCount,
            },
            individualMeshes,
            instancedOrVatDraws,
            skinnedMeshes,
            animationMixers: 0,
            shadowsEnabled: renderer.shadowMap.enabled,
          };
        },
        startBenchWindow: () => {
          benchWindowRef.frameTimesMs = [];
          benchWindowRef.cpuWorkMs = [];
          benchWindowRef.drawCalls = [];
          benchWindowRef.triangles = [];
          benchWindowRef.active = true;
        },
        stopBenchWindow: () => {
          benchWindowRef.active = false;
          const ft = benchWindowRef.frameTimesMs.slice();
          const sorted = [...ft].sort((a, b) => a - b);
          const avg = (arr: number[]) =>
            arr.length > 0 ? arr.reduce((s, v) => s + v, 0) / arr.length : 0;
          const avgFrameMs = avg(ft);
          const p95FrameMs =
            sorted.length > 0 ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] : 0;
          const maxFrameMs = sorted.length > 0 ? sorted[sorted.length - 1] : 0;
          const longFramesOver50ms = ft.filter((v) => v > 50).length;
          return {
            sampleFrames: ft.length,
            avgFps: Number((avgFrameMs > 0 ? 1000 / avgFrameMs : 0).toFixed(1)),
            avgFrameMs: Number(avgFrameMs.toFixed(2)),
            p95FrameMs: Number(p95FrameMs.toFixed(2)),
            maxFrameMs: Number(maxFrameMs.toFixed(2)),
            longFramesOver50ms,
            avgCpuWorkMs: Number(avg(benchWindowRef.cpuWorkMs).toFixed(2)),
            avgDrawCalls: Math.round(avg(benchWindowRef.drawCalls)),
            avgTriangles: Math.round(avg(benchWindowRef.triangles)),
            geometries: renderer.info.memory.geometries,
            textures: renderer.info.memory.textures,
            activeDivisions: divHandlesRef.current.size,
            activeSoldiers: benchWindowRef.soldiersRendered,
            lodBreakdown: {
              near: benchWindowRef.nearCount,
              medium: benchWindowRef.mediumCount,
              far: benchWindowRef.farCount,
            },
            shadowsEnabled: renderer.shadowMap.enabled,
          };
        },
        startMotionLog: (divisionId: string) => {
          motionLogRef.targetId = divisionId;
          motionLogRef.frames = [];
          motionLogRef.active = true;
        },
        stopMotionLog: () => {
          motionLogRef.active = false;
          return motionLogRef.frames.slice();
        },
      };
    }

    // ResizeObserver for crisp container tracking
    const ro = new ResizeObserver(() => {
      if (!container || !rendererRef.current || !cameraRef.current) return;
      const w = container.clientWidth || 900;
      const h = Math.max(1, container.clientHeight || 540);
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
    });
    ro.observe(container);

    // Capture-phase Left-click gate BEFORE OrbitControls receives pointerdown so custom
    // tools never fight OrbitControls over setPointerCapture(pointerId=1)!
    const onCapturePointerDown = (ev: PointerEvent) => {
      if (ev.button !== 0 || !propsRef.current.interactive) {
        controls.enabled = true;
        return;
      }
      // If pointer starts on an interactive HTML overlay control, leave OrbitControls disabled
      if (ev.target instanceof HTMLElement && ev.target !== renderer.domElement) {
        return;
      }
      const mode = propsRef.current.interactionMode;
      const inPathDraw = pathStateRef.current === 'path-drawing';
      const clickPlace = Boolean(clickToPlaceRef.current);
      const drawWithSel = mode === 'draw_path' && selectedSetRef.current.size > 0;
      const boxMode = mode === 'select_box' || ev.shiftKey;

      let hitUnit = false;
      if (divHandlesRef.current.size > 0) {
        const rect = renderer.domElement.getBoundingClientRect();
        _pickNdc.set(
          ((ev.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
          -((ev.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1
        );
        _pickRaycaster.setFromCamera(_pickNdc, camera);
        for (const [divId, anchor] of divHandlesRef.current.entries()) {
          if (!anchor.group.visible) continue;
          const motion = visualMotionRef.current.get(divId);
          if (!motion) continue;
          _pickPt.set(motion.wx, anchor.group.position.y + 0.85, motion.wz);
          if (_pickRaycaster.ray.distanceSqToPoint(_pickPt) <= 7.2) {
            hitUnit = true;
            break;
          }
        }
      }

      if (inPathDraw || clickPlace || drawWithSel || boxMode || hitUnit) {
        controls.enabled = false;
      } else {
        controls.enabled = true;
      }
    };
    container.addEventListener('pointerdown', onCapturePointerDown, true);

    // Keyboard WASD / Arrows panning
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      keysDownRef.current.add(e.key.toLowerCase());
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysDownRef.current.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    // Main continuous 60 FPS animation loop (zero React re-renders!)
    let rafId = 0;
    let lastNow = performance.now();
    let elapsedTotal = 0;
    let lastPerfHudMs = 0;
    lastHudStampRef.current = -1;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      if (typeof document !== 'undefined' && document.hidden) {
        lastNow = now;
        return;
      }

      const rawFrameDeltaMs = Math.max(0.5, now - lastNow);
      const dt = Math.min(0.05, Math.max(0.001, rawFrameDeltaMs / 1000));
      lastNow = now;
      elapsedTotal += dt;
      const cpuWorkStart = performance.now();

      const curProps = propsRef.current;

      // Keyboard WASD camera pan (using pre-allocated scratch vectors)
      if (keysDownRef.current.size > 0 && pathStateRef.current !== 'path-drawing') {
        const panSpd = 32 * dt;
        camera.getWorldDirection(_camFwd);
        _camFwd.y = 0;
        _camFwd.normalize();
        _camRight.crossVectors(_camFwd, _upVec).normalize();

        _camMove.set(0, 0, 0);
        if (keysDownRef.current.has('w') || keysDownRef.current.has('arrowup')) _camMove.add(_camFwd);
        if (keysDownRef.current.has('s') || keysDownRef.current.has('arrowdown')) _camMove.sub(_camFwd);
        if (keysDownRef.current.has('d') || keysDownRef.current.has('arrowright')) _camMove.add(_camRight);
        if (keysDownRef.current.has('a') || keysDownRef.current.has('arrowleft')) _camMove.sub(_camRight);
        if (_camMove.lengthSq() > 0) {
          _camMove.normalize().multiplyScalar(panSpd);
          camera.position.add(_camMove);
          controls.target.add(_camMove);
        }
      }

      // Smooth scripted camera focus lerp (Reset / Focus Unit / Focus Objective)
      if (camFocusGoalRef.current) {
        camera.position.lerp(camFocusGoalRef.current.pos, 0.1);
        controls.target.lerp(camFocusGoalRef.current.target, 0.1);
        if (camera.position.distanceTo(camFocusGoalRef.current.pos) < 0.35) {
          camFocusGoalRef.current = null;
        }
      } else if (curProps.isPlaying && cinematicRef.current && !curProps.interactive) {
        // Gentle orbital sweep during Historical War Replay cinematic mode
        const angle = elapsedTotal * 0.12;
        const targetX = Math.sin(angle) * 6;
        controls.target.x = THREE.MathUtils.lerp(controls.target.x, targetX, 0.02);
        camera.position.x = THREE.MathUtils.lerp(camera.position.x, targetX * 1.4, 0.015);
      }

      controls.update();
      // Keep camera focus inside tactical landscape valley so horizon boundaries never break
      controls.target.x = THREE.MathUtils.clamp(controls.target.x, -48, 48);
      controls.target.z = THREE.MathUtils.clamp(controls.target.z, -28, 28);

      // Prevent camera from ever clipping beneath terrain surface using O(1) heightfield lookup
      const camGroundY = sampleGroundFast(camera.position.x, camera.position.z);
      if (camera.position.y < camGroundY + 3.0) {
        camera.position.y = camGroundY + 3.0;
      }

      // Advance continuous turn progress using single shared clock + trajectory engine
      const nowPerfMs = performance.now();
      const snaps = curProps.playbackSnapshots;
      const hasPlayback = Boolean(snaps && snaps.length >= 2);
      let renderDivs = curProps.divisions;
      let renderObjs = curProps.objectives;
      let renderVectors = curProps.vectors;
      let projectileFrac = 0.65;
      let movingSet = new Set<string>();
      let interpMapSpeeds = new Map<string, number>();
      let interpHeadings2D: Map<string, number> | null = null;
      let liveActiveSegment = false;

      const clk = activeClockRef.current;
      // Smoothly slew speed multiplier so 0.5x <-> 8x speed switches feel fluid with zero velocity snapping
      clk.effectiveSpeed = THREE.MathUtils.damp(clk.effectiveSpeed, Math.max(0.25, curProps.playbackSpeed), 8.0, dt);
      const isPausedPlayback = Boolean(hasPlayback && !curProps.isPlaying && clk.glideTargetTurn === null);
      const effectiveTurnsPerSec = curProps.isPlaying && clk.glideTargetTurn === null ? 0.85 * clk.effectiveSpeed : 0;

      if (hasPlayback && snaps) {
        const maxTurnIdx = snaps.length - 1;
        if (clk.glideTargetTurn !== null) {
          const targetT = Math.max(0, Math.min(maxTurnIdx, clk.glideTargetTurn));
          clk.continuousTurn = THREE.MathUtils.damp(clk.continuousTurn, targetT, 11.5, dt);
          if (Math.abs(clk.continuousTurn - targetT) <= 0.015) {
            clk.continuousTurn = targetT;
            clk.glideTargetTurn = null;
          }
          animTurnRef.current = clk.continuousTurn;
          const intTurn = Math.min(maxTurnIdx, Math.floor(animTurnRef.current + 0.0001));
          if (intTurn !== lastEmitTurnRef.current) {
            lastEmitTurnRef.current = intTurn;
            curProps.onPlaybackTurnChange?.(intTurn);
          }
        } else if (curProps.isPlaying) {
          const turnsPerSec = 0.85 * clk.effectiveSpeed;
          clk.continuousTurn = Math.min(maxTurnIdx, clk.continuousTurn + dt * turnsPerSec);
          animTurnRef.current = clk.continuousTurn;

          const intTurn = Math.min(maxTurnIdx, Math.floor(animTurnRef.current + 0.0001));
          if (intTurn !== lastEmitTurnRef.current) {
            lastEmitTurnRef.current = intTurn;
            curProps.onPlaybackTurnChange?.(intTurn);
          }
          if (animTurnRef.current >= maxTurnIdx - 0.0001) {
            curProps.onPlaybackComplete?.();
          }
        } else {
          animTurnRef.current = clk.continuousTurn;
        }

        // Update gradual time-of-day sky dome, sun arc & shadows strictly from simulation hours
        const env = evaluateEnvironmentTimeLapse(
          getSimulatedDayHour(clk),
          curProps.primaryTerrain,
          envSnapRef.current
        );
        if (skyDomeRef.current?.material instanceof THREE.ShaderMaterial) {
          skyDomeRef.current.material.uniforms.topColor.value.copy(env.skyTopColor);
          skyDomeRef.current.material.uniforms.bottomColor.value.copy(env.skyHorizonColor);
        }
        if (scene.background instanceof THREE.Color) {
          scene.background.copy(env.skyHorizonColor);
        }
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.copy(env.fogColor);
        }
        if (sunLightRef.current) {
          sunLightRef.current.position.copy(env.sunPos);
          sunLightRef.current.color.copy(env.sunColor);
          sunLightRef.current.intensity = env.sunIntensity;
        }
        if (hemiLightRef.current) {
          hemiLightRef.current.color.copy(env.hemiSkyColor);
          hemiLightRef.current.groundColor.copy(env.hemiGroundColor);
          hemiLightRef.current.intensity = env.hemiIntensity;
        }
        if (fillLightRef.current) {
          fillLightRef.current.intensity = env.fillIntensity;
        }

        // Lightweight throttled DOM time badge (~6 Hz, zero React re-renders!)
        if (clockHudRef.current && elapsedTotal - lastHudStampRef.current >= 0.15) {
          lastHudStampRef.current = elapsedTotal;
          const lbl = formatSimulatedClockLabel(env.dayHour);
          clockHudRef.current.textContent = `${lbl.clockText} ${lbl.periodLabel} · ${clk.effectiveSpeed.toFixed(1)}x`;
        }

        const clampedT = Math.max(0, Math.min(maxTurnIdx, animTurnRef.current));
        const idx0 = Math.floor(clampedT);
        const idx1 = Math.min(maxTurnIdx, idx0 + 1);
        const idxPrev = Math.max(0, idx0 - 1);
        const idxNext = Math.min(maxTurnIdx, idx1 + 1);
        const alphaRaw = clampedT - idx0;

        const interp = interpolateBattleSnapshots(
          snaps[idx0],
          snaps[idx1],
          alphaRaw,
          headings2DRef.current,
          snaps[idxPrev],
          snaps[idxNext],
          effectiveTurnsPerSec
        );
        headings2DRef.current = interp.headings;
        interpHeadings2D = interp.headings;
        interpMapSpeeds = interp.mapSpeeds;
        movingSet = interp.movingIds;
        renderDivs = interp.divisions;
        renderObjs = interp.objectives;
        renderVectors = interp.vectors;
        projectileFrac = interp.projectileProgress;
      } else {
        const skipSet = draggingDivIdRef.current ? new Set([draggingDivIdRef.current]) : undefined;
        const sampled = liveInterpRef.current.sampleDivisions(curProps.divisions, nowPerfMs, skipSet);
        renderDivs = sampled.divisions;
        interpMapSpeeds = sampled.mapSpeeds;
        liveActiveSegment = sampled.active;
      }

      // Sync every 3D division squad: Yuka fixed-step crowd steering + 3-Tier LOD + GPU VAT Instancing + Batched Chrome
      let dustCount = 0;
      const dustPool = fxPoolRef.current?.dustInst;
      const particlesOn = QUALITY_PRESETS[curProps.quality].particles;
      const preset = QUALITY_PRESETS[curProps.quality];
      const renderedTelemetry: typeof lastRenderedDivsRef.current = [];
      const worldPerMapUnit = WORLD_WIDTH / MAP_WIDTH;
      const steerer = steererRef.current;
      const vatCrowd = vatCrowdRef.current;
      const chromeBatch = chromeBatchRef.current;

      const steerInputs: Array<{
        div: PlacedDivision;
        wx: number;
        wz: number;
        yaw: number;
        speedNorm: number;
        status: PlacedDivision['status'];
        isMoving: boolean;
      }> = [];
      const evalDivs: Array<{
        idx: number;
        d: PlacedDivision;
        nextWx: number;
        nextWz: number;
        gy: number;
        vis: DivisionVisualState;
        worldSpeed: number;
        isMoving: boolean;
        camDist: number;
        lodTier: 0 | 1 | 2;
      }> = [];

      for (let idx = 0; idx < renderDivs.length; idx++) {
        const d = renderDivs[idx];
        const anchor = divHandlesRef.current.get(d.id);

        if (d.currentIntegrity <= 0) {
          if (anchor) anchor.group.visible = false;
          const staleLod0 = lod0HandlesRef.current.get(d.id);
          if (staleLod0) staleLod0.group.visible = false;
          renderedTelemetry.push({
            id: d.id,
            x: d.x,
            y: d.y,
            wx: anchor?.group.position.x ?? 0,
            wz: anchor?.group.position.z ?? 0,
            yaw: anchor?.group.rotation.y ?? 0,
            worldSpeed: 0,
            speedNorm: 0,
            walkPhase: 0,
            legL: 0,
            currentIntegrity: 0,
            status: d.status,
          });
          continue;
        }
        if (anchor) anchor.group.visible = true;

        const targetW = mapToWorld(d.x, d.y);
        let vis = visualMotionRef.current.get(d.id);
        if (!vis) {
          const defYaw = d.side === 'red' ? Math.PI / 2 : -Math.PI / 2;
          vis = {
            wx: targetW.wx,
            wz: targetW.wz,
            yaw: defYaw,
            walkPhase: idx * 0.55,
            wheelAngle: 0,
            speedNorm: 0,
          };
          visualMotionRef.current.set(d.id, vis);
        }

        const nextWx = targetW.wx;
        const nextWz = targetW.wz;
        const moveDx = nextWx - vis.wx;
        const moveDz = nextWz - vis.wz;
        const stepDistWorld = Math.hypot(moveDx, moveDz);

        const analyticalMapSpeed = interpMapSpeeds.get(d.id) ?? 0;
        const analyticalSpeedWorld = analyticalMapSpeed * worldPerMapUnit;
        const worldSpeed = isPausedPlayback
          ? 0
          : analyticalSpeedWorld > 0.001
          ? analyticalSpeedWorld
          : dt > 0.0005
          ? stepDistWorld / dt
          : 0;

        if (!isPausedPlayback) {
          const isActivelyTravelling =
            (curProps.isPlaying && (movingSet.has(d.id) || analyticalSpeedWorld > 0.04)) ||
            (!hasPlayback && (liveActiveSegment || stepDistWorld > 0.004));
          const targetSpeedNorm = isActivelyTravelling ? Math.min(1.5, Math.max(0.18, worldSpeed / 2.6)) : 0;
          vis.speedNorm = THREE.MathUtils.damp(vis.speedNorm, targetSpeedNorm, 12, dt);

          const heading2D = interpHeadings2D?.get(d.id);
          if (typeof heading2D === 'number' && (movingSet.has(d.id) || analyticalSpeedWorld > 0.08)) {
            const desiredYaw = Math.PI / 2 - heading2D;
            vis.yaw = dampAngleShortest(vis.yaw, desiredYaw, 10.0, dt);
          } else if (stepDistWorld > 0.0025) {
            const desiredYaw = Math.atan2(moveDx, moveDz);
            vis.yaw = dampAngleShortest(vis.yaw, desiredYaw, 10.0, dt);
          } else if (typeof d.facingDeg === 'number' && !curProps.isPlaying) {
            vis.yaw = dampAngleShortest(vis.yaw, (d.facingDeg * Math.PI) / 180, 9.0, dt);
          }

          if (stepDistWorld > 0.0004) {
            const maxVisualStep = 28 * dt;
            vis.walkPhase += Math.min(stepDistWorld * 3.4, maxVisualStep);
            vis.wheelAngle += Math.min(stepDistWorld * 2.2, maxVisualStep * 0.7);
          } else if (d.status === 'engaging') {
            vis.walkPhase += dt * 2.2;
          }
        }

        vis.wx = nextWx;
        vis.wz = nextWz;
        headingsRef.current.set(d.id, vis.yaw);

        const rawGy = sampleGroundFast(nextWx, nextWz);
        const unitMeta = getUnitById(d.unitTypeId);
        const gy =
          unitMeta?.category === 'naval'
            ? Math.max(-0.22 + Math.sin(elapsedTotal * 2.1 + idx) * 0.04, rawGy)
            : rawGy;
        if (anchor) {
          anchor.group.position.set(nextWx, gy, nextWz);
          anchor.group.rotation.y = vis.yaw;
          anchor.group.userData.worldSpeed = worldSpeed;
          anchor.group.userData.speedNorm = vis.speedNorm;
          anchor.group.userData.walkPhase = vis.walkPhase;
          anchor.group.userData.yaw = vis.yaw;
          anchor.group.userData.mapX = d.x;
          anchor.group.userData.mapY = d.y;
        }

        const isMoving =
          vis.speedNorm > 0.08 ||
          (curProps.isPlaying &&
            (movingSet.has(d.id) || d.status === 'advancing' || d.status === 'flanking' || d.status === 'retreating'));

        steerer.syncDivision(d, nextWx, nextWz, vis.yaw, preset.subUnitsScale);
        steerInputs.push({
          div: d,
          wx: nextWx,
          wz: nextWz,
          yaw: vis.yaw,
          speedNorm: vis.speedNorm,
          status: d.status,
          isMoving,
        });

        const camDist = Math.hypot(
          nextWx - camera.position.x,
          gy - camera.position.y,
          nextWz - camera.position.z
        );
        evalDivs.push({
          idx,
          d,
          nextWx,
          nextWz,
          gy,
          vis,
          worldSpeed,
          isMoving,
          camDist,
          lodTier: 1,
        });
      }

      // Advance Yuka soldier-slot steering & anti-overlap separation
      steerer.stepDivisions(steerInputs, dt, isPausedPlayback);

      // Multi-Level Distance LOD assignment with hysteresis (Near LOD0 articulated, Medium LOD1 GPU VAT, Far LOD2 low-poly VAT)
      const lod0MaxDivs = curProps.quality === 'high' ? 4 : curProps.quality === 'medium' ? 2 : 0;
      const lod0EnterDist = curProps.quality === 'high' ? 36 : 30;
      const lod0ExitDist = curProps.quality === 'high' ? 42 : 35;
      const medVatSoldierBudget = curProps.quality === 'high' ? 140 : curProps.quality === 'medium' ? 85 : 30;
      const lod2EnterDist = curProps.quality === 'high' ? 76 : curProps.quality === 'medium' ? 68 : 48;
      const lod2ExitDist = curProps.quality === 'high' ? 70 : curProps.quality === 'medium' ? 62 : 42;

      const sortedByCam = [...evalDivs].sort((a, b) => a.camDist - b.camDist);
      let lod0Assigned = 0;
      let medVatAssignedSoldiers = 0;
      for (let i = 0; i < sortedByCam.length; i++) {
        const entry = sortedByCam[i];
        const prevTier = divLodTierRef.current.get(entry.d.id) ?? 1;
        const slotCount = steerer.getDivision(entry.d.id)?.slots.length ?? 6;
        const allowLod0 = prevTier === 0 ? entry.camDist < lod0ExitDist : entry.camDist < lod0EnterDist;
        const isFarDist = prevTier === 2 ? entry.camDist > lod2ExitDist : entry.camDist > lod2EnterDist;

        if (lod0Assigned < lod0MaxDivs && allowLod0) {
          entry.lodTier = 0;
          lod0Assigned++;
        } else if (!isFarDist && medVatAssignedSoldiers < medVatSoldierBudget) {
          entry.lodTier = 1;
          medVatAssignedSoldiers += slotCount;
        } else {
          entry.lodTier = 2;
        }
        divLodTierRef.current.set(entry.d.id, entry.lodTier);
      }

      if (vatCrowd) vatCrowd.beginFrame();
      if (chromeBatch) chromeBatch.beginFrame();

      let nearRendered = 0;
      let newLod0BuiltThisFrame = 0;

      for (let i = 0; i < evalDivs.length; i++) {
        const ev = evalDivs[i];
        const { idx, d, nextWx, nextWz, gy, vis, worldSpeed, isMoving, lodTier } = ev;
        const anchor = divHandlesRef.current.get(d.id);
        const crowdDiv = steerer.getDivision(d.id);
        const slots = crowdDiv?.slots || [];

        const flutter = Math.sin(elapsedTotal * (4.2 + vis.speedNorm * 3.0) + idx) * 0.22;
        const isSel = selectedSetRef.current.has(d.id);

        // Batch ALL division ground rings, facing chevrons, poles, banners & HP bars into 6 draw calls
        if (chromeBatch) {
          chromeBatch.pushDivision(nextWx, gy, nextWz, vis.yaw, d.side, isSel, d.currentIntegrity, flutter);
        }

        // Subtle marching & cavalry dust puffs kicked up behind active moving divisions
        if (particlesOn && dustPool && vis.speedNorm > 0.35 && dustCount + 2 < MAX_DUST_FX) {
          const backX = -Math.sin(vis.yaw);
          const backZ = -Math.cos(vis.yaw);
          for (let dp = 0; dp < 2; dp++) {
            const pLife = ((elapsedTotal * (1.8 + vis.speedNorm) + idx * 0.37 + dp * 0.5) % 1);
            const drift = 0.45 + pLife * 1.15;
            const spread = (dp === 0 ? 1 : -1) * (0.28 + pLife * 0.32);
            _fxDummy.position.set(
              nextWx + backX * drift - backZ * spread,
              gy + 0.16 + pLife * 0.52,
              nextWz + backZ * drift + backX * spread
            );
            const sc = (0.55 + pLife * 1.05) * Math.min(1.2, vis.speedNorm);
            _fxDummy.scale.set(sc, sc * 0.72, sc);
            _fxDummy.updateMatrix();
            dustPool.setMatrixAt(dustCount++, _fxDummy.matrix);
          }
        }

        let lod0Handle = lod0HandlesRef.current.get(d.id);
        const desiredSig = anchor?.sig || '';

        if (lodTier === 0 && !lod0Handle && newLod0BuiltThisFrame < 1) {
          const unit = getUnitById(d.unitTypeId);
          const built = buildDivisionFormation3D(d, unit, preset.shadows, preset.subUnitsScale, false);
          lod0Handle = { ...built, sig: desiredSig };
          lod0HandlesRef.current.set(d.id, lod0Handle);
          unitsLayer.add(lod0Handle.group);
          newLod0BuiltThisFrame++;
        }

        let legAngleSample = 0;

        if (lodTier === 0 && lod0Handle && lod0Handle.sig === desiredSig) {
          lod0Handle.group.visible = true;
          lod0Handle.group.position.set(nextWx, gy, nextWz);
          lod0Handle.group.rotation.y = vis.yaw;
          const sinY = Math.sin(vis.yaw);
          const cosY = Math.cos(vis.yaw);

          for (let rIdx = 0; rIdx < lod0Handle.rigs.length; rIdx++) {
            const rig = lod0Handle.rigs[rIdx];
            const slot = slots[rIdx];
            if (slot) {
              const sWx = slot.vehicle.position.x;
              const sWz = slot.vehicle.position.z;
              const sRawGy = sampleGroundFast(sWx, sWz);
              const sGy =
                getUnitById(d.unitTypeId)?.category === 'naval'
                  ? Math.max(-0.22 + Math.sin(elapsedTotal * 2.1 + idx + rIdx * 0.5) * 0.04, sRawGy)
                  : sRawGy;
              const dx = sWx - nextWx;
              const dz = sWz - nextWz;
              // Inverse Y-rotation into division group local frame
              rig.position.set(cosY * dx - sinY * dz, sGy - gy, sinY * dx + cosY * dz);
              rig.rotation.y = slot.yaw - vis.yaw;
            }
            const phaseForRig = slot ? slot.walkPhase : vis.walkPhase;
            const wheelForRig = slot ? slot.wheelAngle : vis.wheelAngle;
            const spdForRig = isMoving ? Math.max(0.32, vis.speedNorm) : vis.speedNorm;
            animateUnitRig(rig, elapsedTotal, idx + rIdx * 0.35, d.status, isMoving, {
              walkPhase: phaseForRig,
              wheelAngle: wheelForRig,
              speedNorm: spdForRig,
              dt,
              paused: isPausedPlayback,
            });
          }
          if (anchor) anchor.rigs = lod0Handle.rigs;
          nearRendered += lod0Handle.rigs.length;
          const legLObj = (lod0Handle.rigs[0]?.userData?.animParts as { legL?: THREE.Object3D } | undefined)?.legL;
          legAngleSample = legLObj ? legLObj.rotation.x : Math.sin(vis.walkPhase) * 0.42 * Math.min(1, vis.speedNorm);
        } else {
          if (lod0Handle) {
            lod0Handle.group.visible = false;
          }
          if (anchor && anchor.rigs.length > 0) {
            anchor.rigs = [];
          }
          // Render through GPU-Instanced VAT (LOD1 full silhouette OR LOD2 low-poly crowd)
          if (vatCrowd && crowdDiv) {
            const isFar = lodTier === 2;
            const invTwoPi = 1 / (Math.PI * 2);
            for (let sIdx = 0; sIdx < slots.length; sIdx++) {
              const slot = slots[sIdx];
              const sWx = slot.vehicle.position.x;
              const sWz = slot.vehicle.position.z;
              const sRawGy = sampleGroundFast(sWx, sWz);
              const sGy =
                getUnitById(d.unitTypeId)?.category === 'naval'
                  ? Math.max(-0.22 + Math.sin(elapsedTotal * 2.1 + idx + sIdx * 0.4) * 0.04, sRawGy)
                  : sRawGy;
              const phase01 = (((slot.walkPhase + sIdx * 0.35) * invTwoPi) % 1 + 1) % 1;
              vatCrowd.pushSoldier(
                crowdDiv.archetype,
                isFar,
                sWx,
                sGy,
                sWz,
                slot.yaw,
                slot.clipIdx,
                phase01,
                slot.scale,
                slot.prevClipIdx,
                slot.blendWeight,
                slot.routWeight,
                d.side,
                preset.shadows
              );
            }
          }
          legAngleSample = Math.sin(vis.walkPhase) * 0.44 * Math.min(1, vis.speedNorm);
        }

        renderedTelemetry.push({
          id: d.id,
          x: d.x,
          y: d.y,
          wx: nextWx,
          wz: nextWz,
          yaw: vis.yaw,
          worldSpeed,
          speedNorm: vis.speedNorm,
          walkPhase: vis.walkPhase,
          legL: legAngleSample,
          currentIntegrity: d.currentIntegrity,
          status: d.status,
        });
      }

      const vatStats = vatCrowd ? vatCrowd.commitFrame(preset.shadows) : { medCount: 0, farCount: 0, activePools: 0 };
      if (chromeBatch) chromeBatch.commitFrame();

      lastRenderedDivsRef.current = renderedTelemetry;
      if (dustPool) {
        dustPool.count = dustCount;
        dustPool.instanceMatrix.needsUpdate = dustCount > 0;
      }

      if (motionLogRef.active && motionLogRef.frames.length < 600) {
        const mh = divHandlesRef.current.get(motionLogRef.targetId);
        const mVis = visualMotionRef.current.get(motionLogRef.targetId);
        const tel = renderedTelemetry.find((t) => t.id === motionLogRef.targetId);
        if (mh && mVis) {
          motionLogRef.frames.push({
            ts: performance.now(),
            turn: animTurnRef.current,
            wx: mVis.wx,
            wz: mVis.wz,
            yaw: mVis.yaw,
            worldSpeed: Number((mh.group.userData.worldSpeed as number) || 0),
            speedNorm: mVis.speedNorm,
            walkPhase: mVis.walkPhase,
            legL: tel?.legL ?? Math.sin(mVis.walkPhase) * 0.42 * Math.min(1, mVis.speedNorm),
          });
        }
      }

      // Update Objective Flag Colors & Wind Wave
      if (terrainBuildRef.current) {
        if (terrainBuildRef.current.waterMesh) {
          terrainBuildRef.current.waterMesh.position.y = -0.22 + Math.sin(elapsedTotal * 1.8) * 0.035;
        }
        for (const oflag of terrainBuildRef.current.objectiveFlags) {
          const obj = renderObjs.find((o) => o.id === oflag.id);
          const col = obj?.owner === 'red' ? 0xef4444 : obj?.owner === 'blue' ? 0x3b82f6 : 0xf59e0b;
          (oflag.flagMesh.material as THREE.MeshLambertMaterial).color.setHex(col);
          (oflag.ringMesh.material as THREE.MeshBasicMaterial).color.setHex(col);
          oflag.flagMesh.rotation.y = Math.sin(elapsedTotal * 3.8 + oflag.baseX) * 0.2;
        }
        const cfList = terrainBuildRef.current.campfires;
        const cfBoost = hasPlayback ? envSnapRef.current.campfireBoost : 1;
        for (let ci = 0; ci < cfList.length; ci++) {
          const sc = (0.86 + Math.sin(elapsedTotal * 7.8 + ci * 1.7) * 0.2) * cfBoost;
          cfList[ci].scale.set(sc, sc * 1.15, sc);
        }
        const cbList = terrainBuildRef.current.citadelBanners;
        for (let bi = 0; bi < cbList.length; bi++) {
          cbList[bi].rotation.y = Math.sin(elapsedTotal * 3.5 + bi) * 0.16;
        }
      }

      // Update Pooled 3D Projectiles, Smoke & Combat Arcs (ZERO heap/geometry allocations per frame)
      const fxPool = fxPoolRef.current;
      if (fxPool) {
        const ptT = curProps.isPlaying ? projectileFrac : 0.65;
        let arrowCount = 0;
        let cannonCount = 0;
        let smokeCount = 0;
        let arcIdx = 0;
        let slashIdx = 0;
        const particlesOn = QUALITY_PRESETS[curProps.quality].particles;

        for (let vi = 0; vi < renderVectors.length; vi++) {
          const vec = renderVectors[vi];
          const wFrom = mapToWorld(vec.fromX, vec.fromY);
          const wTo = mapToWorld(vec.toX, vec.toY);
          const yFrom = sampleGroundFast(wFrom.wx, wFrom.wz) + 1.0;
          const yTo = sampleGroundFast(wTo.wx, wTo.wz) + 0.9;

          if (vec.kind === 'artillery' || vec.kind === 'arrow') {
            _p0.set(wFrom.wx, yFrom, wFrom.wz);
            _p2.set(wTo.wx, yTo, wTo.wz);
            _pMid.addVectors(_p0, _p2).multiplyScalar(0.5);
            _pMid.y += vec.kind === 'artillery' ? 6.5 : 3.2;

            const omt = 1 - ptT;
            const px = omt * omt * _p0.x + 2 * omt * ptT * _pMid.x + ptT * ptT * _p2.x;
            const py = omt * omt * _p0.y + 2 * omt * ptT * _pMid.y + ptT * ptT * _p2.y;
            const pz = omt * omt * _p0.z + 2 * omt * ptT * _pMid.z + ptT * ptT * _p2.z;

            _fxDummy.position.set(px, py, pz);
            _fxDummy.scale.set(1, 1, 1);
            _fxDummy.updateMatrix();
            if (vec.kind === 'artillery' && cannonCount < MAX_POOLED_FX) {
              fxPool.cannonInst.setMatrixAt(cannonCount++, _fxDummy.matrix);
              if (particlesOn && smokeCount < MAX_POOLED_FX) {
                const sc = 0.76 + ptT * 1.15;
                _fxDummy.position.set(wFrom.wx, yFrom + 0.35 + ptT * 1.1, wFrom.wz);
                _fxDummy.scale.set(sc, sc, sc);
                _fxDummy.updateMatrix();
                fxPool.smokeInst.setMatrixAt(smokeCount++, _fxDummy.matrix);
              }
            } else if (vec.kind === 'arrow' && arrowCount < MAX_POOLED_FX) {
              fxPool.arrowInst.setMatrixAt(arrowCount++, _fxDummy.matrix);
            }

            if (arcIdx < MAX_POOLED_FX) {
              const arcLine = fxPool.arcLines[arcIdx++];
              const posAttr = arcLine.geometry.getAttribute('position') as THREE.BufferAttribute;
              for (let s = 0; s <= ARC_SEGMENTS; s++) {
                const st = s / ARC_SEGMENTS;
                const somt = 1 - st;
                _curvePt.set(
                  somt * somt * _p0.x + 2 * somt * st * _pMid.x + st * st * _p2.x,
                  somt * somt * _p0.y + 2 * somt * st * _pMid.y + st * st * _p2.y,
                  somt * somt * _p0.z + 2 * somt * st * _pMid.z + st * st * _p2.z
                );
                posAttr.setXYZ(s, _curvePt.x, _curvePt.y, _curvePt.z);
              }
              posAttr.needsUpdate = true;
              arcLine.visible = true;
            }
          } else if (slashIdx < MAX_POOLED_FX) {
            const slashLine = fxPool.slashLines[slashIdx++];
            const posAttr = slashLine.geometry.getAttribute('position') as THREE.BufferAttribute;
            posAttr.setXYZ(0, wFrom.wx, yFrom, wFrom.wz);
            posAttr.setXYZ(1, wTo.wx, yTo, wTo.wz);
            posAttr.needsUpdate = true;
            slashLine.visible = true;
          }
        }

        fxPool.arrowInst.count = arrowCount;
        fxPool.cannonInst.count = cannonCount;
        fxPool.smokeInst.count = smokeCount;
        fxPool.arrowInst.instanceMatrix.needsUpdate = arrowCount > 0;
        fxPool.cannonInst.instanceMatrix.needsUpdate = cannonCount > 0;
        fxPool.smokeInst.instanceMatrix.needsUpdate = smokeCount > 0;
        for (let i = arcIdx; i < MAX_POOLED_FX; i++) fxPool.arcLines[i].visible = false;
        for (let i = slashIdx; i < MAX_POOLED_FX; i++) fxPool.slashLines[i].visible = false;
      }

      renderer.render(scene, camera);

      const cpuWorkMs = performance.now() - cpuWorkStart;
      const totalActiveSoldiers = nearRendered + vatStats.medCount + vatStats.farCount;
      benchWindowRef.soldiersRendered = totalActiveSoldiers;
      benchWindowRef.nearCount = nearRendered;
      benchWindowRef.mediumCount = vatStats.medCount;
      benchWindowRef.farCount = vatStats.farCount;
      benchWindowRef.lastRenderCalls = renderer.info.render.calls;
      benchWindowRef.lastTriangles = renderer.info.render.triangles;
      benchWindowRef.lastFrameMs = benchWindowRef.lastFrameMs * 0.8 + rawFrameDeltaMs * 0.2;

      if (benchWindowRef.active && benchWindowRef.frameTimesMs.length < 1800) {
        benchWindowRef.frameTimesMs.push(rawFrameDeltaMs);
        benchWindowRef.cpuWorkMs.push(cpuWorkMs);
        benchWindowRef.drawCalls.push(renderer.info.render.calls);
        benchWindowRef.triangles.push(renderer.info.render.triangles);
      }

      if (perfHudRef.current && now - lastPerfHudMs >= 220) {
        lastPerfHudMs = now;
        const smoothFps = Math.round(1000 / Math.max(0.5, benchWindowRef.lastFrameMs));
        perfHudRef.current.textContent = `3D WebGL (${curProps.quality.toUpperCase()}) · ${smoothFps} FPS · ${benchWindowRef.lastFrameMs.toFixed(1)}ms · ${renderer.info.render.calls} DC · ${totalActiveSoldiers} Soldiers (N:${nearRendered}/V:${vatStats.medCount}/F:${vatStats.farCount})`;
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      container.removeEventListener('pointerdown', onCapturePointerDown, true);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      container.removeEventListener('wheel', blockViewportPinch, { capture: true } as EventListenerOptions);
      controls.dispose();

      // Dispose VAT pools + Chrome batch BEFORE scene traversal so shared archetype GPU assets are never corrupted
      vatCrowd.dispose();
      vatCrowdRef.current = null;
      chromeBatch.dispose();
      chromeBatchRef.current = null;
      for (const h of lod0HandlesRef.current.values()) {
        unitsLayer.remove(h.group);
        disposeObject3D(h.group);
      }
      lod0HandlesRef.current.clear();

      // Dispose full scene GPU geometries & materials cleanly
      disposeObject3D(scene);
      frontLineInstRef.current = null;
      divHandlesRef.current.clear();
      divLodTierRef.current.clear();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      rendererRef.current = null;
      sceneRef.current = null;
    };
  }, [quality, primaryTerrain]); // Rebuild renderer/terrain cleanly on quality or primary terrain changes

  // Feed live discrete updates (e.g. Online 1v1 200ms ticks) into shared constant-velocity segment interpolator
  useEffect(() => {
    const hasPlaybackProp = Boolean(playbackSnapshots && playbackSnapshots.length >= 2);
    if (!hasPlaybackProp) {
      const skip = draggingDivIdRef.current ? new Set([draggingDivIdRef.current]) : undefined;
      liveInterpRef.current.pushDivisions(divisions, performance.now(), skip);
    } else {
      liveInterpRef.current.reset();
    }
  }, [playbackSnapshots, divisions]);

  // Rebuild terrain features & objective posts when terrainFeatures change dynamically
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (terrainBuildRef.current) {
      scene.remove(terrainBuildRef.current.group);
      disposeObject3D(terrainBuildRef.current.group);
    }
    const preset = QUALITY_PRESETS[quality];
    const built = buildTerrain3D(primaryTerrain, terrainFeatures, objectives, preset, {
      highlightZones: deploymentZoneHighlight,
      era,
      regionHint,
    });
    terrainBuildRef.current = built;
    scene.add(built.group);

    const skyHex = SKY_BY_TERRAIN[primaryTerrain] || 0x8fb8d6;
    scene.background = new THREE.Color(skyHex);
    scene.fog = new THREE.FogExp2(skyHex, Math.max(0.0042, preset.fogDensity));
  }, [primaryTerrain, terrainFeatures, objectives, quality, deploymentZoneHighlight, era, regionHint]);

  // Sync divisions + pooled front line markers + cached minimap (ZERO per-turn GPU alloc/dispose)
  useEffect(() => {
    const preset = QUALITY_PRESETS[quality];
    rebuildUnitHandles(divisions, preset.shadows, preset.subUnitsScale);
    if (interactive || !isPlaying) {
      rebuildPlannedPaths(divisions);
    }

    // Update pooled front-line InstancedMesh in place (no BoxGeometry/Material churn on turn ticks)
    const frontInst = frontLineInstRef.current;
    if (frontInst) {
      let count = 0;
      if (territoryField.length === FIELD_COLS * FIELD_ROWS) {
        _fxDummy.scale.set(1, 1, 1);
        _fxDummy.rotation.set(0, 0, 0);
        for (let r = 0; r < FIELD_ROWS - 1 && count < MAX_FRONTLINE_DOTS; r++) {
          for (let c = 0; c < FIELD_COLS - 1 && count < MAX_FRONTLINE_DOTS; c++) {
            const v0 = territoryField[r * FIELD_COLS + c];
            const v1 = territoryField[r * FIELD_COLS + (c + 1)];
            if ((v0 >= 0 && v1 < 0) || (v0 < 0 && v1 >= 0)) {
              const t = Math.abs(v0) / (Math.abs(v0) + Math.abs(v1) + 1e-6);
              const mx = ((c + 0.5 + t) / FIELD_COLS) * MAP_WIDTH;
              const my = ((r + 0.5) / FIELD_ROWS) * MAP_HEIGHT;
              const p = mapToWorld(mx, my);
              const gy = sampleGroundFast(p.wx, p.wz);
              _fxDummy.position.set(p.wx, Math.max(0.15, gy + 0.18), p.wz);
              _fxDummy.updateMatrix();
              frontInst.setMatrixAt(count++, _fxDummy.matrix);
            }
          }
        }
      }
      frontInst.count = count;
      frontInst.instanceMatrix.needsUpdate = count > 0;
    }

    // Update synchronized tactical minimap using cached static terrain backdrop (<0.05ms per turn)
    const mm = minimapCanvasRef.current;
    if (mm) {
      const mctx = mm.getContext('2d');
      if (mctx) {
        const mw = mm.width;
        const mh = mm.height;
        const backdropKey = `${primaryTerrain}_${terrainFeatures.length}_${mw}x${mh}`;
        let cached = minimapBackdropRef.current;
        if (!cached || cached.key !== backdropKey) {
          const off = document.createElement('canvas');
          off.width = mw;
          off.height = mh;
          const octx = off.getContext('2d');
          if (octx) {
            octx.fillStyle = '#253226';
            octx.fillRect(0, 0, mw, mh);

            for (const f of terrainFeatures) {
              octx.fillStyle =
                f.kind === 'river' || f.kind === 'coast' || f.kind === 'lake'
                  ? '#2e6f95'
                  : f.terrain === 'mountains'
                  ? '#78716c'
                  : f.terrain === 'forest'
                  ? '#26532b'
                  : 'rgba(180,160,115,0.45)';
              if (f.kind === 'river' && f.points.length >= 2) {
                octx.strokeStyle = '#3885b2';
                octx.lineWidth = 3;
                octx.beginPath();
                f.points.forEach((p, idx) =>
                  idx === 0
                    ? octx.moveTo((p.x / MAP_WIDTH) * mw, (p.y / MAP_HEIGHT) * mh)
                    : octx.lineTo((p.x / MAP_WIDTH) * mw, (p.y / MAP_HEIGHT) * mh)
                );
                octx.stroke();
              } else if (f.points.length >= 3) {
                octx.beginPath();
                f.points.forEach((p, idx) =>
                  idx === 0
                    ? octx.moveTo((p.x / MAP_WIDTH) * mw, (p.y / MAP_HEIGHT) * mh)
                    : octx.lineTo((p.x / MAP_WIDTH) * mw, (p.y / MAP_HEIGHT) * mh)
                );
                octx.closePath();
                octx.fill();
              }
            }
          }
          cached = { key: backdropKey, canvas: off };
          minimapBackdropRef.current = cached;
          perfCountersRef.current.minimapFullRepaints += 1;
        }
        mctx.drawImage(cached.canvas, 0, 0);

        // Fog of War last-known enemy markers
        for (const lk of fogLastKnown) {
          mctx.strokeStyle = '#facc15';
          mctx.lineWidth = 1.2;
          mctx.beginPath();
          mctx.arc((lk.x / MAP_WIDTH) * mw, (lk.y / MAP_HEIGHT) * mh, 3.2, 0, Math.PI * 2);
          mctx.stroke();
        }

        // Objectives
        for (const o of objectives) {
          mctx.fillStyle = o.owner === 'red' ? '#ef4444' : o.owner === 'blue' ? '#3b82f6' : '#f59e0b';
          mctx.fillRect((o.x / MAP_WIDTH) * mw - 2, (o.y / MAP_HEIGHT) * mh - 2, 4, 4);
        }

        // Active Divisions
        for (const d of divisions) {
          if (d.currentIntegrity <= 0) continue;
          mctx.fillStyle = d.side === 'red' ? '#f87171' : '#60a5fa';
          mctx.beginPath();
          mctx.arc((d.x / MAP_WIDTH) * mw, (d.y / MAP_HEIGHT) * mh, 2.8, 0, Math.PI * 2);
          mctx.fill();
        }
      }
    }
  }, [divisions, selectedDivisionIds, selectedDivisionId, interactionMode, territoryField, quality, primaryTerrain, terrainFeatures, objectives, fogLastKnown]);

  // Raycast helpers against groundMesh & unit groups
  const getNDC = (clientX: number, clientY: number): THREE.Vector2 => {
    const dom = rendererRef.current?.domElement;
    if (!dom) return new THREE.Vector2();
    const rect = dom.getBoundingClientRect();
    return new THREE.Vector2(
      ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
      -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1
    );
  };

  const raycastGround = (clientX: number, clientY: number): { wx: number; wz: number; point2D: Point2D } | null => {
    const cam = cameraRef.current;
    const ground = terrainBuildRef.current?.groundMesh;
    if (!cam || !ground) return null;
    const rc = new THREE.Raycaster();
    rc.setFromCamera(getNDC(clientX, clientY), cam);
    const hits = rc.intersectObject(ground, false);
    if (hits.length === 0) return null;
    const p = hits[0].point;
    const wx = Math.max(-WORLD_WIDTH / 2 + 1, Math.min(WORLD_WIDTH / 2 - 1, p.x));
    const wz = Math.max(-WORLD_DEPTH / 2 + 1, Math.min(WORLD_DEPTH / 2 - 1, p.z));
    return { wx, wz, point2D: worldToMap(wx, wz) };
  };

  const raycastDivision = (clientX: number, clientY: number): string | null => {
    const cam = cameraRef.current;
    const dom = rendererRef.current?.domElement;
    if (!cam || !dom || divHandlesRef.current.size === 0) return null;
    const rect = dom.getBoundingClientRect();
    _pickNdc.set(
      ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
      -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1
    );
    _pickRaycaster.setFromCamera(_pickNdc, cam);

    let bestId: string | null = null;
    let bestDistSq = 7.8; // ~2.8 world units pick radius across LOD0/LOD1/LOD2
    for (const [divId, anchor] of divHandlesRef.current.entries()) {
      if (!anchor.group.visible) continue;
      const motion = visualMotionRef.current.get(divId);
      if (!motion) continue;
      _pickPt.set(motion.wx, anchor.group.position.y + 0.85, motion.wz);
      const d2 = _pickRaycaster.ray.distanceSqToPoint(_pickPt);
      if (d2 <= bestDistSq) {
        bestDistSq = d2;
        bestId = divId;
      }
    }
    return bestId;
  };

  const applySelection = (ids: string[]) => {
    onSelectDivisions?.(ids);
    onSelectDivision?.(ids[0] ?? null);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive || e.button !== 0) return;

    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();

    const capturePointerSafely = () => {
      try {
        container.setPointerCapture(e.pointerId);
      } catch {
        // Synthetic headless/test events may lack active pointerId registration
      }
    };

    // Priority 1: Explicit Click-to-Place unit deployment
    if (clickToPlacePayload) {
      if (controlsRef.current) controlsRef.current.enabled = false;
      const g = raycastGround(e.clientX, e.clientY);
      if (!g) return;
      const unit = getUnitById(clickToPlacePayload.unitTypeId);
      let check = validateDivisionPlacement(
        g.point2D.x,
        g.point2D.y,
        unit?.category || 'infantry',
        terrainFeatures,
        primaryTerrain,
        divisions
      );
      if (check.valid && enforcedDeploymentSide) {
        if (enforcedDeploymentSide === 'red' && g.point2D.x > 430) {
          check = { ...check, valid: false, reason: 'Blocked: Outside Red West deployment zone' };
        } else if (enforcedDeploymentSide === 'blue' && g.point2D.x < 570) {
          check = { ...check, valid: false, reason: 'Blocked: Outside Blue East deployment zone' };
        }
      }
      if (!check.valid) {
        onPlacementRejected?.(check.reason);
      } else {
        onDropUnit?.(
          clickToPlacePayload.unitTypeId,
          clickToPlacePayload.side,
          clickToPlacePayload.quantity,
          g.point2D.x,
          g.point2D.y
        );
      }
      if (controlsRef.current) controlsRef.current.enabled = true;
      return;
    }

    // Priority 2: Active explicit path-drawing mode -> NEVER pans camera; adds click/drag waypoints cleanly
    if (pathStateRef.current === 'path-drawing' && pathTargetIdRef.current) {
      if (controlsRef.current) controlsRef.current.enabled = false;
      capturePointerSafely();
      const g = raycastGround(e.clientX, e.clientY);
      if (g) {
        const tDiv = divisions.find((d) => d.id === pathTargetIdRef.current);
        const uCat = tDiv ? getUnitById(tDiv.unitTypeId)?.category : undefined;
        if (uCat === 'naval' && !isPointInNavigableWater(g.point2D.x, g.point2D.y, terrainFeatures)) {
          onPlacementRejected?.('Naval fleet waypoints must stay inside navigable sea or lake waters.');
          if (controlsRef.current) controlsRef.current.enabled = true;
          return;
        }
        isTracingDraftRef.current = true;
        setDraftPath((prev) => {
          const last = prev[prev.length - 1];
          if (!last || Math.hypot(g.point2D.x - last.x, g.point2D.y - last.y) >= 10) {
            return [...prev, g.point2D];
          }
          return prev;
        });
      }
      return;
    }

    // Priority 3: Marquee selection mode (or Shift + Drag on open field)
    const hitDivId = raycastDivision(e.clientX, e.clientY);
    if (interactionMode === 'select_box' || (e.shiftKey && !hitDivId)) {
      if (controlsRef.current) controlsRef.current.enabled = false;
      capturePointerSafely();
      marqueeStartRef.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      setMarqueeOverlay({ left: marqueeStartRef.current.x, top: marqueeStartRef.current.y, width: 0, height: 0 });
      return;
    }

    // Priority 4: Selecting or dragging a division
    if (hitDivId) {
      if (controlsRef.current) controlsRef.current.enabled = false;
      capturePointerSafely();
      if (e.shiftKey) {
        const next = new Set(selectedSet);
        if (next.has(hitDivId)) next.delete(hitDivId);
        else next.add(hitDivId);
        applySelection(Array.from(next));
      } else if (!selectedSet.has(hitDivId)) {
        applySelection([hitDivId]);
      }

      if (interactionMode === 'draw_path') {
        // Selecting / clicking unit in Draw Path enters explicit path-drawing mode cleanly without accidental map pan
        enterPathDrawingFor(hitDivId);
        isTracingDraftRef.current = true;
        return;
      }

      draggingDivIdRef.current = hitDivId;
      const g = raycastGround(e.clientX, e.clientY);
      dragLastMapPtRef.current = g?.point2D || null;
      return;
    }

    // Priority 5: Clicking terrain when Draw Path is active & a unit is selected enters explicit path-drawing immediately
    const g = raycastGround(e.clientX, e.clientY);
    if (!g) return;

    if (selectedSet.size > 0 && interactionMode === 'draw_path') {
      if (controlsRef.current) controlsRef.current.enabled = false;
      capturePointerSafely();
      const targetId = selectedDivisionId || Array.from(selectedSet)[0];
      setPathTargetId(targetId);
      setPathState('path-drawing');
      setDraftPath([g.point2D]);
      isTracingDraftRef.current = true;
      return;
    }

    // In Move Units mode, clicking/dragging empty ground leaves OrbitControls enabled so Left-drag pans the map smoothly!
    // Users move a division directly by grabbing/dragging that division (`hitDivId`).
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const container = containerRef.current;
    if (!container) return;

    if (marqueeStartRef.current) {
      const rect = container.getBoundingClientRect();
      const curX = e.clientX - rect.left;
      const curY = e.clientY - rect.top;
      setMarqueeOverlay({
        left: Math.min(marqueeStartRef.current.x, curX),
        top: Math.min(marqueeStartRef.current.y, curY),
        width: Math.abs(curX - marqueeStartRef.current.x),
        height: Math.abs(curY - marqueeStartRef.current.y),
      });
      return;
    }

    if (!interactive) return;

    // Continuous path tracing when pointer is pressed in path-drawing state
    if (pathStateRef.current === 'path-drawing' && isTracingDraftRef.current) {
      const g = raycastGround(e.clientX, e.clientY);
      if (!g) return;
      const tDiv = pathTargetIdRef.current ? divisions.find((d) => d.id === pathTargetIdRef.current) : null;
      const uCat = tDiv ? getUnitById(tDiv.unitTypeId)?.category : undefined;
      if (uCat === 'naval' && !isPointInNavigableWater(g.point2D.x, g.point2D.y, terrainFeatures)) {
        return;
      }
      setDraftPath((prev) => {
        const last = prev[prev.length - 1];
        if (!last || Math.hypot(g.point2D.x - last.x, g.point2D.y - last.y) >= 22) {
          return [...prev, g.point2D];
        }
        return prev;
      });
      return;
    }

    if (!draggingDivIdRef.current) return;
    const g = raycastGround(e.clientX, e.clientY);
    if (!g) return;

    if (interactionMode === 'move') {
      if (selectedSet.size > 1 && selectedSet.has(draggingDivIdRef.current) && dragLastMapPtRef.current) {
        const dx = g.point2D.x - dragLastMapPtRef.current.x;
        const dy = g.point2D.y - dragLastMapPtRef.current.y;
        dragLastMapPtRef.current = g.point2D;
        const selectedDivs = divisions.filter((d) => selectedSet.has(d.id) && d.currentIntegrity > 0);
        const moves = selectedDivs
          .map((d) => ({
            div: d,
            x: Math.max(26, Math.min(MAP_WIDTH - 26, Math.round(d.x + dx))),
            y: Math.max(26, Math.min(MAP_HEIGHT - 26, Math.round(d.y + dy))),
          }))
          .filter((m) =>
            validateDivisionPlacement(
              m.x,
              m.y,
              getUnitById(m.div.unitTypeId)?.category || 'infantry',
              terrainFeatures,
              primaryTerrain,
              divisions,
              m.div.id
            ).valid
          )
          .map(({ div, x, y }) => ({ id: div.id, x, y }));
        if (moves.length > 0 && onMoveDivisions) onMoveDivisions(moves);
      } else {
        const dragged = divisions.find((d) => d.id === draggingDivIdRef.current);
        const chk = validateDivisionPlacement(
          g.point2D.x,
          g.point2D.y,
          dragged ? getUnitById(dragged.unitTypeId)?.category || 'infantry' : 'infantry',
          terrainFeatures,
          primaryTerrain,
          divisions,
          draggingDivIdRef.current
        );
        if (chk.valid) {
          onMoveDivision?.(draggingDivIdRef.current, g.point2D.x, g.point2D.y);
        }
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore synthetic events
    }

    if (marqueeStartRef.current && marqueeOverlay && containerRef.current && cameraRef.current) {
      if (marqueeOverlay.width >= 8 || marqueeOverlay.height >= 8) {
        const w = containerRef.current.clientWidth || 900;
        const h = containerRef.current.clientHeight || 540;
        const cam = cameraRef.current;
        const captured: string[] = [];

        for (const d of divisions) {
          if (d.currentIntegrity <= 0) continue;
          const pos3 = mapToWorld(d.x, d.y);
          const gy = getTerrainHeightAtWorld(pos3.wx, pos3.wz, primaryTerrain, terrainFeatures);
          const v = new THREE.Vector3(pos3.wx, gy + 0.5, pos3.wz).project(cam);
          const sx = (v.x * 0.5 + 0.5) * w;
          const sy = (-v.y * 0.5 + 0.5) * h;
          if (
            sx >= marqueeOverlay.left &&
            sx <= marqueeOverlay.left + marqueeOverlay.width &&
            sy >= marqueeOverlay.top &&
            sy <= marqueeOverlay.top + marqueeOverlay.height
          ) {
            captured.push(d.id);
          }
        }
        applySelection(captured);
      }
      marqueeStartRef.current = null;
      setMarqueeOverlay(null);
      if (controlsRef.current) controlsRef.current.enabled = true;
      return;
    }

    if (pathStateRef.current === 'path-drawing') {
      isTracingDraftRef.current = false;
      // Keep OrbitControls re-enabled ONLY for Right-drag Orbit & Wheel Zoom; Left stays locked via mouseButtons.LEFT=null
      if (controlsRef.current) controlsRef.current.enabled = true;
      return;
    }

    if (controlsRef.current) controlsRef.current.enabled = true;
    draggingDivIdRef.current = null;
    dragLastMapPtRef.current = null;
    isTracingDraftRef.current = false;
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    // Prevent native double-click zoom / text selection that previously collided with dragging paths
    e.preventDefault();
    e.stopPropagation();
    if (!interactive) return;
    const hitDivId = raycastDivision(e.clientX, e.clientY);
    if (hitDivId) {
      applySelection([hitDivId]);
      enterPathDrawingFor(hitDivId);
    } else if (pathStateRef.current === 'path-drawing' && draftPathRef.current.length > 0) {
      // Double-click finishes and confirms active path cleanly
      commitDraftPath();
    }
  };

  // Drag-and-Drop from Inventory onto 3D Terrain Mesh
  const readDragPayload = (e: React.DragEvent<HTMLDivElement>): DragUnitPayload | null => {
    try {
      const raw = e.dataTransfer?.getData('application/x-warzone-unit');
      if (raw) return JSON.parse(raw) as DragUnitPayload;
    } catch {}
    return draggedUnitPayload;
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (!interactive) return;
    const payload = readDragPayload(e);
    if (!payload) return;
    e.preventDefault();

    const g = raycastGround(e.clientX, e.clientY);
    if (!g) return;
    const unit = getUnitById(payload.unitTypeId);
    let check = validateDivisionPlacement(
      g.point2D.x,
      g.point2D.y,
      unit?.category || 'infantry',
      terrainFeatures,
      primaryTerrain,
      divisions
    );
    if (check.valid && enforcedDeploymentSide) {
      if (enforcedDeploymentSide === 'red' && g.point2D.x > 430) {
        check = { ...check, valid: false, reason: 'Blocked: Outside Red West deployment zone' };
      } else if (enforcedDeploymentSide === 'blue' && g.point2D.x < 570) {
        check = { ...check, valid: false, reason: 'Blocked: Outside Blue East deployment zone' };
      }
    }
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = check.valid ? 'copy' : 'none';
    }

    if (ghostMeshRef.current) {
      const rawGy = getTerrainHeightAtWorld(g.wx, g.wz, primaryTerrain, terrainFeatures);
      const gy = unit?.category === 'naval' ? Math.max(-0.22, rawGy) : rawGy;
      ghostMeshRef.current.position.set(g.wx, gy + 0.25, g.wz);
      ghostMeshRef.current.visible = true;
      (ghostMeshRef.current.material as THREE.MeshBasicMaterial).color.setHex(
        check.valid ? 0x10b981 : 0xef4444
      );
    }

    const rect = containerRef.current?.getBoundingClientRect();
    setDropOverlay({
      valid: check.valid,
      reason: check.reason,
      x: rect ? e.clientX - rect.left : 200,
      y: rect ? e.clientY - rect.top : 200,
    });
  };

  const handleDragLeave = () => {
    if (ghostMeshRef.current) ghostMeshRef.current.visible = false;
    setDropOverlay(null);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    if (!interactive) return;
    e.preventDefault();
    if (ghostMeshRef.current) ghostMeshRef.current.visible = false;
    setDropOverlay(null);
    const payload = readDragPayload(e);
    if (!payload) return;

    const g = raycastGround(e.clientX, e.clientY);
    if (!g) return;
    const unit = getUnitById(payload.unitTypeId);
    let check = validateDivisionPlacement(
      g.point2D.x,
      g.point2D.y,
      unit?.category || 'infantry',
      terrainFeatures,
      primaryTerrain,
      divisions
    );
    if (check.valid && enforcedDeploymentSide) {
      if (enforcedDeploymentSide === 'red' && g.point2D.x > 430) {
        check = { ...check, valid: false, reason: 'Blocked: Outside Red West deployment zone' };
      } else if (enforcedDeploymentSide === 'blue' && g.point2D.x < 570) {
        check = { ...check, valid: false, reason: 'Blocked: Outside Blue East deployment zone' };
      }
    }
    if (!check.valid) {
      onPlacementRejected?.(check.reason);
      return;
    }
    onDropUnit?.(payload.unitTypeId, payload.side, payload.quantity, g.point2D.x, g.point2D.y);
  };

  // Camera Presets
  const setCameraPreset = (presetMode: 'overview' | 'top' | 'closeup' | 'focus_unit' | 'focus_obj') => {
    if (presetMode === 'overview') {
      camFocusGoalRef.current = { pos: new THREE.Vector3(0, 44, 52), target: new THREE.Vector3(0, 0.5, 0) };
    } else if (presetMode === 'top') {
      camFocusGoalRef.current = { pos: new THREE.Vector3(0, 74, 8), target: new THREE.Vector3(0, 0, 0) };
    } else if (presetMode === 'closeup') {
      const sel = divisions.find((d) => selectedSet.has(d.id)) || divisions[0];
      if (sel) {
        const w = mapToWorld(sel.x, sel.y);
        const gy = getTerrainHeightAtWorld(w.wx, w.wz, primaryTerrain, terrainFeatures);
        camFocusGoalRef.current = {
          pos: new THREE.Vector3(w.wx - 6, gy + 7, w.wz + 12),
          target: new THREE.Vector3(w.wx, gy + 0.8, w.wz),
        };
      }
    } else if (presetMode === 'focus_unit') {
      const sel = divisions.find((d) => selectedSet.has(d.id)) || divisions[0];
      if (sel) {
        const w = mapToWorld(sel.x, sel.y);
        const gy = getTerrainHeightAtWorld(w.wx, w.wz, primaryTerrain, terrainFeatures);
        camFocusGoalRef.current = {
          pos: new THREE.Vector3(w.wx, gy + 16, w.wz + 20),
          target: new THREE.Vector3(w.wx, gy + 0.6, w.wz),
        };
      }
    } else if (presetMode === 'focus_obj' && objectives.length > 0) {
      const obj = objectives[objFocusIdxRef.current % objectives.length];
      objFocusIdxRef.current++;
      const w = mapToWorld(obj.x, obj.y);
      const gy = getTerrainHeightAtWorld(w.wx, w.wz, primaryTerrain, terrainFeatures);
      camFocusGoalRef.current = {
        pos: new THREE.Vector3(w.wx, gy + 18, w.wz + 22),
        target: new THREE.Vector3(w.wx, gy + 0.8, w.wz),
      };
    }
  };

  const activePathDivision = pathTargetId ? divisions.find((d) => d.id === pathTargetId) : null;

  return (
    <div
      ref={containerRef}
      data-testid="warzone-3d-viewport"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onDoubleClick={handleDoubleClick}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      style={{ touchAction: 'none' }}
      className={`relative w-full shrink-0 aspect-[5/3] min-h-[360px] sm:min-h-[420px] rounded-xl overflow-hidden border border-gold/50 bg-[#0d1520] shadow-2xl select-none ${
        pathState === 'path-drawing' ? 'cursor-crosshair' : ''
      }`}
    >
      {/* Top Overlay Stack: Camera Strip + Geography Badge + Path Drawing HUD (auto-stacked, zero overlap) */}
      <div
        className="absolute top-2.5 left-2.5 right-2.5 z-10 flex flex-col gap-1.5 pointer-events-none"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1 bg-charcoal-950/85 backdrop-blur-sm border border-charcoal-700/90 rounded-lg px-2 py-1 pointer-events-auto text-[10px]">
            <span className="text-[#E6EAF0] font-serif font-bold uppercase mr-1 flex items-center gap-1">
              <Camera className="w-3 h-3 text-gold" /> 3D Cam:
            </span>
            <button
              type="button"
              onClick={() => setCameraPreset('overview')}
              className="px-1.5 py-0.5 rounded hover:bg-charcoal-800 text-parchment-200 inline-flex items-center gap-0.5"
              title="Reset Elevated Tactical View"
            >
              <RotateCcw className="w-2.5 h-2.5" /> Reset
            </button>
            <button
              type="button"
              onClick={() => setCameraPreset('top')}
              className="px-1.5 py-0.5 rounded hover:bg-charcoal-800 text-parchment-200"
              title="Overhead Strategic Command Angle"
            >
              Overhead
            </button>
            <button
              type="button"
              onClick={() => setCameraPreset('closeup')}
              className="px-1.5 py-0.5 rounded hover:bg-charcoal-800 text-parchment-200 inline-flex items-center gap-0.5"
              title="Zoom Close to Inspect 3D Soldiers & Equipment"
            >
              <Eye className="w-2.5 h-2.5" /> Inspect
            </button>
            <button
              type="button"
              onClick={() => setCameraPreset('focus_unit')}
              className="px-1.5 py-0.5 rounded hover:bg-charcoal-800 text-parchment-200 inline-flex items-center gap-0.5"
              title="Center on Selected Division"
            >
              <Crosshair className="w-2.5 h-2.5" /> Unit
            </button>
            {objectives.length > 0 && (
              <button
                type="button"
                onClick={() => setCameraPreset('focus_obj')}
                className="px-1.5 py-0.5 rounded hover:bg-charcoal-800 text-parchment-200 inline-flex items-center gap-0.5"
                title="Cycle Focus Across Battle Objectives"
              >
                <Flag className="w-2.5 h-2.5" /> Objective
              </button>
            )}
            {!interactive && (
              <button
                type="button"
                onClick={() => setCinematicActive((v) => !v)}
                className={`px-1.5 py-0.5 rounded inline-flex items-center gap-0.5 ${
                  cinematicActive
                    ? 'bg-amber-500/25 text-amber-300 border border-amber-400/50'
                    : 'text-parchment-400 hover:text-parchment-200'
                }`}
                title="Toggle Gentle Cinematic Camera Orbit During Replay"
              >
                <Sparkles className="w-2.5 h-2.5" /> Cinematic
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 pointer-events-auto">
            {geographyMeta && (
              <button
                type="button"
                onClick={() => setShowGeoInfo((v) => !v)}
                data-testid="toggle-geo-info"
                className={`px-2 py-1 rounded-lg border text-[10px] font-serif inline-flex items-center gap-1 transition-colors ${
                  showGeoInfo
                    ? 'bg-gold text-charcoal-950 border-gold font-bold'
                    : 'bg-charcoal-950/85 border-charcoal-700/80 text-parchment-200 hover:border-gold/50'
                }`}
                title="Inspect Real Geographical Location, Coordinates & Elevation Profile"
              >
                <MapPin className="w-3 h-3" />
                <span>Location &amp; Geography</span>
              </button>
            )}
            {playbackSnapshots && playbackSnapshots.length >= 2 && (
              <div
                data-testid="warzone-3d-sim-clock"
                className="px-2 py-1 rounded-lg bg-charcoal-950/85 border border-amber-500/40 text-[10px] text-amber-200 font-mono inline-flex items-center gap-1 pointer-events-none"
                title="Simulated Daylight Progression & Effective Speed"
              >
                <Clock className="w-3 h-3 text-amber-400" />
                <span ref={clockHudRef}>08:00 Morning · {playbackSpeed.toFixed(1)}x</span>
              </div>
            )}
            <div
              data-testid="warzone-3d-perf-hud"
              className="px-2 py-1 rounded-lg bg-charcoal-950/80 border border-charcoal-700/80 text-[10px] text-parchment-300 font-mono pointer-events-none"
            >
              <span ref={perfHudRef}>
                3D WebGL ({quality.toUpperCase()}) · {fpsStats.activeUnits} Formations
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Explicit Path Interaction Controls anchored cleanly above bottom hint bar (keeps upper field 100% open) */}
      {interactive && pathState === 'path-drawing' && activePathDivision && (
        <div
          data-testid="path-drawing-hud"
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute bottom-10 left-2.5 z-20 px-3 py-1.5 rounded-xl bg-charcoal-950/95 border border-amber-400/70 shadow-2xl flex flex-wrap items-center gap-2 text-[11px] backdrop-blur-md"
        >
          <span className="inline-flex items-center gap-1.5 font-serif font-bold text-[#E6EAF0]">
            <Navigation className="w-3.5 h-3.5 text-amber-300 animate-pulse" />
            Drawing Path: {activePathDivision.name} ({draftPath.length} pts)
          </span>
          <span className="text-[10px] text-parchment-400">
            Click or drag on map (pan locked)
          </span>
          <div className="flex items-center gap-1.5 ml-1">
            <button
              type="button"
              data-testid="undo-path-point-btn"
              disabled={draftPath.length === 0}
              onClick={undoLastDraftPoint}
              className="px-2 py-0.5 rounded bg-charcoal-800 hover:bg-charcoal-700 text-parchment-200 border border-charcoal-600 inline-flex items-center gap-1 disabled:opacity-40"
            >
              <Undo2 className="w-3 h-3" /> Undo
            </button>
            <button
              type="button"
              data-testid="cancel-path-btn"
              onClick={cancelPathDrawing}
              className="px-2 py-0.5 rounded bg-red-950/70 hover:bg-red-900/70 text-red-200 border border-red-500/40 inline-flex items-center gap-1"
            >
              <X className="w-3 h-3" /> Cancel
            </button>
            <button
              type="button"
              data-testid="confirm-path-btn"
              disabled={draftPath.length === 0}
              onClick={commitDraftPath}
              className="px-2.5 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold inline-flex items-center gap-1 disabled:opacity-40"
            >
              <Check className="w-3 h-3" /> Confirm Path
            </button>
          </div>
        </div>
      )}

      {interactive && pathState !== 'path-drawing' && activePathDivision && !clickToPlacePayload && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute bottom-10 left-2.5 z-20 px-2.5 py-1 rounded-xl bg-charcoal-950/90 border border-charcoal-700/90 shadow-lg flex items-center gap-2 text-[10px] backdrop-blur-sm"
        >
          <span className="text-parchment-300 font-semibold truncate max-w-[140px]">
            {activePathDivision.name}
          </span>
          <button
            type="button"
            data-testid="enter-path-drawing-btn"
            onClick={() => enterPathDrawingFor(activePathDivision.id)}
            className="px-2 py-0.5 rounded bg-amber-500 hover:bg-amber-400 text-charcoal-950 font-bold inline-flex items-center gap-1"
          >
            <Navigation className="w-3 h-3" />
            {activePathDivision.waypoints.length > 0 ? 'Replace Path' : 'Draw Path'}
          </button>
          {activePathDivision.waypoints.length > 0 && (
            <button
              type="button"
              data-testid="clear-confirmed-path-btn"
              onClick={() => {
                onSetDivisionWaypoints?.(activePathDivision.id, []);
                setPathState('unit-selected');
              }}
              className="px-2 py-0.5 rounded bg-charcoal-800 hover:bg-charcoal-700 text-parchment-300 border border-charcoal-600"
            >
              Clear ({activePathDivision.waypoints.length})
            </button>
          )}
        </div>
      )}

      {/* Real Geographical Battle Location Panel (Part 8 #33) */}
      {showGeoInfo && geographyMeta && (
        <div
          className="absolute top-12 right-2.5 z-20 w-72 p-3 rounded-xl bg-charcoal-950/95 border border-gold/50 shadow-2xl text-[11px] space-y-1.5 backdrop-blur-md"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between">
            <span className="font-serif font-bold text-[#E6EAF0] uppercase text-[10px]">
              {geographyMeta.confidence}
            </span>
            <button type="button" onClick={() => setShowGeoInfo(false)} className="text-[10px] text-parchment-400 hover:text-white">
              Close
            </button>
          </div>
          <div className="font-serif font-bold text-white text-xs">{geographyMeta.locationName}</div>
          <div className="text-parchment-300">Region: <span className="capitalize">{geographyMeta.regionLabel}</span></div>
          {geographyMeta.coordinates && (
            <div className="font-mono text-amber-300 text-[10px]">
              Coords: {geographyMeta.coordinates[0].toFixed(2)}°, {geographyMeta.coordinates[1].toFixed(2)}°
            </div>
          )}
          {geographyMeta.modernReference && (
            <div className="text-parchment-400 text-[10px]">Modern Ref: {geographyMeta.modernReference}</div>
          )}
          <div className="text-parchment-300 text-[10px] leading-snug">
            <strong>Terrain &amp; Elevation:</strong> {geographyMeta.elevationNote}
          </div>
          <div className="flex flex-wrap gap-1 pt-0.5">
            {geographyMeta.nearbyFeatures.map((nf, i) => (
              <span key={i} className="px-1.5 py-0.5 rounded bg-charcoal-900 border border-charcoal-700 text-[9px] text-parchment-200">
                {nf}
              </span>
            ))}
          </div>
          <div className="text-[9px] text-parchment-500 pt-1 border-t border-charcoal-800">
            Sources: {geographyMeta.dataSources.join(', ')}
          </div>
        </div>
      )}

      {/* Marquee Selection Box Overlay */}
      {marqueeOverlay && (
        <div
          className="absolute z-20 border-2 border-dashed border-amber-400 bg-amber-400/15 pointer-events-none"
          style={{
            left: marqueeOverlay.left,
            top: marqueeOverlay.top,
            width: marqueeOverlay.width,
            height: marqueeOverlay.height,
          }}
        />
      )}

      {/* Drag-and-Drop Validity Tooltip Overlay */}
      {dropOverlay && (
        <div
          className={`absolute z-20 px-2.5 py-1 rounded text-[11px] font-semibold pointer-events-none shadow-lg ${
            dropOverlay.valid
              ? 'bg-emerald-950/90 border border-emerald-400 text-emerald-100'
              : 'bg-red-950/95 border border-red-400 text-red-100'
          }`}
          style={{ left: Math.max(10, dropOverlay.x - 65), top: Math.max(10, dropOverlay.y - 38) }}
        >
          {dropOverlay.valid ? '✓ ' : '✕ '}
          {dropOverlay.reason}
        </div>
      )}

      {/* Bottom Hint Bar + Synchronized Tactical Minimap */}
      <div className="absolute bottom-2 left-2.5 z-10 px-2.5 py-1 rounded bg-charcoal-950/80 border border-charcoal-700/80 text-[10px] text-parchment-300 flex items-center gap-3 pointer-events-none flex-wrap">
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block" /> Red Coalition
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block" /> Blue Coalition
        </span>
        <span>Orbit: Right-Drag · Pan: Left-Drag (locked in Draw Path) · Zoom: Wheel · WASD</span>
      </div>

      <div
        className="absolute bottom-2 right-2.5 z-10 rounded-lg overflow-hidden border border-gold/50 bg-charcoal-950/90 shadow-lg pointer-events-none"
        title="Synchronized Tactical Minimap"
      >
        <canvas ref={minimapCanvasRef} width={144} height={86} className="block" data-testid="warzone-minimap" />
      </div>
    </div>
  );
};
