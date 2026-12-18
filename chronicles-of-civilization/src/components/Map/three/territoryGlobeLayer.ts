import * as THREE from 'three';
import {
  CliopatriaFeatureProps,
  MapLayerState,
  Polity,
  PolityTerritory,
} from '../../../types';
import { POLITIES } from '../../../data/polities';
import {
  EARTH_RADIUS,
  buildCurvedGeoPolygonGeometry,
  buildSphericalLineSegmentsPositions,
  getGeoPolygonCentroid,
  getGeoPolygonSampleAnchors,
} from '../../../utils/sphericalGeometry';
import {
  colorForGlobeTerritory,
  inkForGlobeTerritory,
} from '../../../utils/atlasColors';
import {
  getCachedTerritoryGeometry,
  setCachedTerritoryGeometry,
} from '../../../services/threeAssetRegistry';
import { GlobeTheme } from './earthTextureBuilder';

export interface PickableTerritoryMeta {
  pickKind: 'cliopatria' | 'curated-territory';
  label: string;
  sublabel?: string;
  centroid?: [number, number];
  cliopatriaProps?: CliopatriaFeatureProps;
  curatedPolity?: Polity;
  curatedTerritory?: PolityTerritory;
}

export interface TerritoryLabelAnchor {
  id: string;
  name: string;
  coords: [number, number];
  color: string;
  areaKm2?: number;
}

export interface TerritoryGlobeBuildResult {
  pickables: THREE.Object3D[];
  labelAnchors: TerritoryLabelAnchor[];
  preservedGeometries: Set<THREE.BufferGeometry>;
  hasActiveTransitions: boolean;
}

interface TerritoryEntry {
  key: string;
  name: string;
  entityIds: string[];
  fillMesh: THREE.Mesh;
  fillMat: THREE.MeshStandardMaterial;
  borderPositions: Float32Array;
  baseFillColor: THREE.Color;
  baseInkColor: THREE.Color;
  isUncertain: boolean;
  isEmphasized: boolean;
  fadeState: 'active' | 'exiting';
  currentOpacity: number;
  baseFillOpacity: number;
  pickMeta: PickableTerritoryMeta;
  preservedGeometries: THREE.BufferGeometry[];
}

interface TerritoryGroupState {
  entries: Map<string, TerritoryEntry>;
  batchedBorderMesh: THREE.LineSegments | null;
  highlightBorderMesh: THREE.LineSegments | null;
}

const layerStateMap = new WeakMap<THREE.Group, TerritoryGroupState>();

const CERTAIN_UNCERTAIN_SET = new Set([
  'approximate',
  'reconstructed',
  'historically_debated',
  'evidence_uncertain',
]);

function getOrCreateLayerState(group: THREE.Group): TerritoryGroupState {
  let state = layerStateMap.get(group);
  if (!state) {
    state = {
      entries: new Map<string, TerritoryEntry>(),
      batchedBorderMesh: null,
      highlightBorderMesh: null,
    };
    layerStateMap.set(group, state);
  }
  return state;
}

function extractRings(geom: GeoJSON.Polygon | GeoJSON.MultiPolygon): number[][][] {
  if (geom.type === 'Polygon') return geom.coordinates;
  const all: number[][][] = [];
  for (const poly of geom.coordinates) {
    for (const ring of poly) all.push(ring);
  }
  return all;
}

function disposeEntry(targetGroup: THREE.Group, entry: TerritoryEntry): void {
  targetGroup.remove(entry.fillMesh);
  entry.fillMat.dispose();
}

function rebuildBatchedBorders(targetGroup: THREE.Group, state: TerritoryGroupState, showBorders: boolean): void {
  if (!showBorders) {
    if (state.batchedBorderMesh) state.batchedBorderMesh.visible = false;
    if (state.highlightBorderMesh) state.highlightBorderMesh.visible = false;
    return;
  }

  let baseFloats = 0;
  let hlFloats = 0;
  for (const entry of state.entries.values()) {
    if (entry.fadeState === 'exiting') continue;
    if (entry.isEmphasized) hlFloats += entry.borderPositions.length;
    else baseFloats += entry.borderPositions.length;
  }

  if (baseFloats > 0) {
    const mergedPos = new Float32Array(baseFloats);
    const mergedCol = new Float32Array(baseFloats);
    let offset = 0;
    for (const entry of state.entries.values()) {
      if (entry.fadeState === 'exiting' || entry.isEmphasized) continue;
      const arr = entry.borderPositions;
      mergedPos.set(arr, offset);
      const r = entry.baseInkColor.r;
      const g = entry.baseInkColor.g;
      const b = entry.baseInkColor.b;
      for (let i = 0; i < arr.length; i += 3) {
        mergedCol[offset + i] = r;
        mergedCol[offset + i + 1] = g;
        mergedCol[offset + i + 2] = b;
      }
      offset += arr.length;
    }

    if (!state.batchedBorderMesh) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(mergedPos, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(mergedCol, 3));
      const mat = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.95,
      });
      const segs = new THREE.LineSegments(geo, mat);
      segs.renderOrder = 3;
      segs.frustumCulled = false;
      targetGroup.add(segs);
      state.batchedBorderMesh = segs;
    } else {
      const geo = state.batchedBorderMesh.geometry;
      geo.setAttribute('position', new THREE.BufferAttribute(mergedPos, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(mergedCol, 3));
      geo.computeBoundingSphere();
      state.batchedBorderMesh.visible = true;
    }
  } else if (state.batchedBorderMesh) {
    state.batchedBorderMesh.visible = false;
  }

  if (hlFloats > 0) {
    const hlPos = new Float32Array(hlFloats);
    let offset = 0;
    for (const entry of state.entries.values()) {
      if (entry.fadeState === 'exiting' || !entry.isEmphasized) continue;
      hlPos.set(entry.borderPositions, offset);
      offset += entry.borderPositions.length;
    }
    if (!state.highlightBorderMesh) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(hlPos, 3));
      const mat = new THREE.LineBasicMaterial({
        color: 0xfde68a,
        transparent: true,
        opacity: 0.98,
      });
      const segs = new THREE.LineSegments(geo, mat);
      segs.renderOrder = 5;
      segs.frustumCulled = false;
      targetGroup.add(segs);
      state.highlightBorderMesh = segs;
    } else {
      const geo = state.highlightBorderMesh.geometry;
      geo.setAttribute('position', new THREE.BufferAttribute(hlPos, 3));
      geo.computeBoundingSphere();
      state.highlightBorderMesh.visible = true;
    }
  } else if (state.highlightBorderMesh) {
    state.highlightBorderMesh.visible = false;
  }
}

function applyEntryVisualTarget(
  entry: TerritoryEntry,
  isSelected: boolean,
  isHovered: boolean,
  showTerritories: boolean
): void {
  if (entry.fadeState === 'exiting') return;
  entry.isEmphasized = isSelected || isHovered;
  entry.baseFillOpacity = showTerritories
    ? isSelected
      ? 0.80
      : isHovered
      ? 0.70
      : entry.isUncertain
      ? 0.42
      : 0.56
    : 0;

  if (isSelected) {
    entry.fillMat.emissive.copy(entry.baseFillColor).multiplyScalar(0.32);
    entry.fillMat.emissiveIntensity = 0.72;
  } else if (isHovered) {
    entry.fillMat.emissive.copy(entry.baseFillColor).multiplyScalar(0.22);
    entry.fillMat.emissiveIntensity = 0.52;
  } else {
    entry.fillMat.emissive.copy(entry.baseFillColor).multiplyScalar(0.11);
    entry.fillMat.emissiveIntensity = 0.28;
  }

  entry.fillMesh.visible = entry.baseFillOpacity > 0.005 || entry.currentOpacity > 0.005;
}

export function syncTerritoryHighlightState(
  targetGroup: THREE.Group,
  selectedEntityId: string | undefined,
  hoveredName: string | null | undefined,
  activeLayers: MapLayerState
): void {
  const state = layerStateMap.get(targetGroup);
  if (!state) return;
  const hoverLower = hoveredName?.trim().toLowerCase() || null;
  const selectedPolityCore =
    selectedEntityId && POLITIES[selectedEntityId]
      ? POLITIES[selectedEntityId].name.toLowerCase().replace(/\s+empire$|\s+dynasty$/i, '')
      : null;

  for (const entry of state.entries.values()) {
    if (entry.fadeState === 'exiting') continue;
    const isSelected = Boolean(
      selectedEntityId &&
        (entry.entityIds.includes(selectedEntityId) ||
          (selectedPolityCore && entry.name.toLowerCase().includes(selectedPolityCore)))
    );
    const isHovered = Boolean(hoverLower && entry.name.toLowerCase() === hoverLower);
    applyEntryVisualTarget(entry, isSelected, isHovered, activeLayers.territories);
  }
  rebuildBatchedBorders(targetGroup, state, activeLayers.borders);
}

export function stepTerritoryTransitions(
  targetGroup: THREE.Group,
  dtSec: number,
  _preservedGeometries: Set<THREE.BufferGeometry>
): boolean {
  const state = layerStateMap.get(targetGroup);
  if (!state || state.entries.size === 0) return false;

  const alphaRate = 1 - Math.exp(-Math.max(0.005, dtSec) * 14);
  let anyActive = false;

  for (const [key, entry] of state.entries.entries()) {
    const targetFill = entry.fadeState === 'exiting' ? 0 : entry.baseFillOpacity;
    const nextOpacity = entry.currentOpacity + (targetFill - entry.currentOpacity) * alphaRate;

    if (Math.abs(nextOpacity - targetFill) > 0.005) {
      entry.currentOpacity = nextOpacity;
      anyActive = true;
    } else {
      entry.currentOpacity = targetFill;
    }

    entry.fillMat.opacity = entry.currentOpacity;
    entry.fillMesh.visible = entry.currentOpacity > 0.004;

    if (entry.fadeState === 'exiting' && entry.currentOpacity <= 0.008) {
      state.entries.delete(key);
      disposeEntry(targetGroup, entry);
    }
  }

  return anyActive;
}

export function updateHistoricalTerritoriesOnGlobe(
  targetGroup: THREE.Group,
  previousPreserved: Set<THREE.BufferGeometry>,
  params: {
    activeTerritories: Array<{ territory: PolityTerritory; polity: Polity }>;
    cliopatriaFeatures: Array<{ geometry: GeoJSON.Polygon | GeoJSON.MultiPolygon; properties: CliopatriaFeatureProps }>;
    activeLayers: MapLayerState;
    selectedEntityId?: string;
    hoveredName?: string | null;
    theme: GlobeTheme;
    normalMap?: THREE.Texture | null;
  }
): TerritoryGlobeBuildResult {
  const { activeTerritories, cliopatriaFeatures, activeLayers, selectedEntityId, hoveredName, normalMap } = params;
  const state = getOrCreateLayerState(targetGroup);
  const entries = state.entries;
  const isColdMount = entries.size === 0;

  if (!activeLayers.territories && !activeLayers.borders) {
    targetGroup.visible = false;
    return {
      pickables: [],
      labelAnchors: [],
      preservedGeometries: previousPreserved,
      hasActiveTransitions: false,
    };
  }
  targetGroup.visible = true;

  const pickables: THREE.Object3D[] = [];
  const labelAnchors: TerritoryLabelAnchor[] = [];
  const preservedGeometries = new Set<THREE.BufferGeometry>();
  const seenKeys = new Set<string>();
  const hoverLower = hoveredName?.trim().toLowerCase() || null;
  const selectedPolityCore =
    selectedEntityId && POLITIES[selectedEntityId]
      ? POLITIES[selectedEntityId].name.toLowerCase().replace(/\s+empire$|\s+dynasty$/i, '')
      : null;

  // 1. Cliopatria historical polity polygons (diffed & cached incrementally)
  const sortedClio = [...cliopatriaFeatures].sort(
    (a, b) => (b.properties.areaKm2 || 0) - (a.properties.areaKm2 || 0)
  );
  const clioOccCounter = new Map<string, number>();

  for (let idx = 0; idx < sortedClio.length; idx += 1) {
    const feat = sortedClio[idx];
    const props = feat.properties;
    const baseKey = `cp:${props.id}:${props.fromYear}:${props.toYear}`;
    const occ = clioOccCounter.get(baseKey) ?? 0;
    clioOccCounter.set(baseKey, occ + 1);
    const stableKey = `${baseKey}:${occ}`;
    seenKeys.add(stableKey);

    const fillHex = colorForGlobeTerritory(props.name);
    const inkHex = inkForGlobeTerritory(props.name);
    const centroid = getGeoPolygonCentroid(feat.geometry);
    const areaKm2 = props.areaKm2 ?? 0;
    const sampleAnchors =
      areaKm2 > 600000
        ? getGeoPolygonSampleAnchors(feat.geometry, 3)
        : centroid
        ? [centroid]
        : [];
    for (let sIdx = 0; sIdx < sampleAnchors.length; sIdx++) {
      if (areaKm2 > 5000 || sortedClio.length < 35) {
        labelAnchors.push({
          id: sIdx === 0 ? props.id : `${props.id}_p${sIdx}`,
          name: props.name,
          coords: sampleAnchors[sIdx],
          color: fillHex,
          areaKm2: sIdx === 0 ? areaKm2 : Math.round(areaKm2 * 0.45),
        });
      }
    }

    const isSelected = Boolean(
      selectedEntityId &&
        (props.curatedPolityId === selectedEntityId ||
          props.polityId === selectedEntityId ||
          props.id === selectedEntityId ||
          (selectedPolityCore && props.name.toLowerCase().includes(selectedPolityCore)))
    );
    const isHovered = Boolean(hoverLower && props.name.toLowerCase() === hoverLower);
    const entityIds = [props.id, props.polityId, props.curatedPolityId].filter((x): x is string => Boolean(x));

    const existing = entries.get(stableKey);
    if (existing) {
      existing.fadeState = 'active';
      existing.fillMesh.userData = existing.pickMeta;
      existing.preservedGeometries.forEach((g) => preservedGeometries.add(g));
      applyEntryVisualTarget(existing, isSelected, isHovered, activeLayers.territories);
      pickables.push(existing.fillMesh);
      continue;
    }

    // Strictly monotonic radius by sorted area so smaller enclaves/inner polities never z-fight or get buried
    const radiusOffset = EARTH_RADIUS + 0.34 + idx * 0.0022;
    const geoCacheKey = `clio4:${props.id}:${props.fromYear}:${props.toYear}:${occ}:${Math.round(radiusOffset * 1000)}`;
    let fillGeo = getCachedTerritoryGeometry(geoCacheKey);
    if (!fillGeo) {
      const built = buildCurvedGeoPolygonGeometry(feat.geometry, radiusOffset, 2.6, 24000);
      if (!built) continue;
      fillGeo = built;
      setCachedTerritoryGeometry(geoCacheKey, fillGeo);
    }
    preservedGeometries.add(fillGeo);

    const baseFillColor = new THREE.Color(fillHex);
    const baseInkColor = new THREE.Color(inkHex);

    const fillMat = new THREE.MeshStandardMaterial({
      color: baseFillColor,
      roughness: 0.84,
      metalness: 0.04,
      normalMap: normalMap ?? null,
      normalScale: new THREE.Vector2(0.42, 0.42),
      transparent: true,
      opacity: isColdMount ? 0.56 : 0.01,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });

    const pickMeta: PickableTerritoryMeta = {
      pickKind: 'cliopatria',
      label: props.name,
      sublabel: `${props.fromYear < 0 ? `${Math.abs(props.fromYear)} BCE` : `${props.fromYear} CE`} – ${
        props.toYear < 0 ? `${Math.abs(props.toYear)} BCE` : `${props.toYear} CE`
      }`,
      centroid: centroid ?? undefined,
      cliopatriaProps: { ...props, fillColor: fillHex, inkColor: inkHex },
    };

    const fillMesh = new THREE.Mesh(fillGeo, fillMat);
    fillMesh.userData = pickMeta;
    fillMesh.renderOrder = 2 + Math.min(200, idx) * 0.005;
    fillMesh.frustumCulled = false;
    targetGroup.add(fillMesh);
    pickables.push(fillMesh);

    const rings = extractRings(feat.geometry);
    const borderPositions = buildSphericalLineSegmentsPositions(rings, radiusOffset + 0.09, 2.4, true);

    const newEntry: TerritoryEntry = {
      key: stableKey,
      name: props.name,
      entityIds,
      fillMesh,
      fillMat,
      borderPositions,
      baseFillColor,
      baseInkColor,
      isUncertain: false,
      isEmphasized: isSelected || isHovered,
      fadeState: 'active',
      currentOpacity: isColdMount ? (isSelected ? 0.72 : 0.48) : 0.01,
      baseFillOpacity: isSelected ? 0.72 : 0.48,
      pickMeta,
      preservedGeometries: [fillGeo],
    };
    applyEntryVisualTarget(newEntry, isSelected, isHovered, activeLayers.territories);
    if (isColdMount) {
      newEntry.currentOpacity = newEntry.baseFillOpacity;
      newEntry.fillMat.opacity = newEntry.baseFillOpacity;
    }
    entries.set(stableKey, newEntry);
  }

  // 2. Curated Chronicles territories
  const hasCliopatriaOverlay = sortedClio.length > 0;
  for (let i = 0; i < activeTerritories.length; i += 1) {
    const { territory, polity } = activeTerritories[i];
    if (hasCliopatriaOverlay && polity.id === territory.polityId) continue;
    const stableKey = `cur:${polity.id}:${territory.id}`;
    seenKeys.add(stableKey);

    const geom = territory.geometry as GeoJSON.Polygon | GeoJSON.MultiPolygon;
    const fillHex = colorForGlobeTerritory(polity.name);
    const inkHex = inkForGlobeTerritory(polity.name);
    const isSelected = Boolean(selectedEntityId && selectedEntityId === polity.id);
    const isHovered = Boolean(hoverLower && polity.name.toLowerCase() === hoverLower);
    const isUncertain =
      territory.certainty !== undefined && CERTAIN_UNCERTAIN_SET.has(territory.certainty);

    const centroid = getGeoPolygonCentroid(geom);
    if (centroid && !hasCliopatriaOverlay) {
      labelAnchors.push({
        id: polity.id,
        name: polity.name,
        coords: centroid,
        color: fillHex,
      });
    }

    const existing = entries.get(stableKey);
    if (existing) {
      existing.fadeState = 'active';
      existing.fillMesh.userData = existing.pickMeta;
      existing.preservedGeometries.forEach((g) => preservedGeometries.add(g));
      applyEntryVisualTarget(existing, isSelected, isHovered, activeLayers.territories);
      pickables.push(existing.fillMesh);
      continue;
    }

    const radiusOffset = EARTH_RADIUS + 0.48 + ((i % 8) * 0.012);
    const geoCacheKey = `curated3:${territory.id}:${Math.round(radiusOffset * 1000)}`;
    let fillGeo = getCachedTerritoryGeometry(geoCacheKey);
    if (!fillGeo) {
      const built = buildCurvedGeoPolygonGeometry(geom, radiusOffset, 2.6, 16000);
      if (!built) continue;
      fillGeo = built;
      setCachedTerritoryGeometry(geoCacheKey, fillGeo);
    }
    preservedGeometries.add(fillGeo);

    const baseFillColor = new THREE.Color(fillHex);
    const baseInkColor = new THREE.Color(inkHex);
    const fillMat = new THREE.MeshStandardMaterial({
      color: baseFillColor,
      roughness: 0.84,
      metalness: 0.04,
      normalMap: normalMap ?? null,
      normalScale: new THREE.Vector2(0.42, 0.42),
      transparent: true,
      opacity: isColdMount ? 0.5 : 0.01,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });

    const pickMeta: PickableTerritoryMeta = {
      pickKind: 'curated-territory',
      label: polity.name,
      sublabel: territory.notes || polity.capitalName,
      centroid: centroid ?? polity.capitalCoords,
      curatedPolity: polity,
      curatedTerritory: territory,
    };

    const fillMesh = new THREE.Mesh(fillGeo, fillMat);
    fillMesh.userData = pickMeta;
    fillMesh.renderOrder = 3;
    fillMesh.frustumCulled = false;
    targetGroup.add(fillMesh);
    pickables.push(fillMesh);

    const rings = extractRings(geom);
    const borderPositions = buildSphericalLineSegmentsPositions(rings, radiusOffset + 0.08, 2.2, true);

    const newEntry: TerritoryEntry = {
      key: stableKey,
      name: polity.name,
      entityIds: [polity.id],
      fillMesh,
      fillMat,
      borderPositions,
      baseFillColor,
      baseInkColor,
      isUncertain,
      isEmphasized: isSelected || isHovered,
      fadeState: 'active',
      currentOpacity: isColdMount ? 0.5 : 0.01,
      baseFillOpacity: isSelected ? 0.72 : 0.48,
      pickMeta,
      preservedGeometries: [fillGeo],
    };
    applyEntryVisualTarget(newEntry, isSelected, isHovered, activeLayers.territories);
    if (isColdMount) {
      newEntry.currentOpacity = newEntry.baseFillOpacity;
      newEntry.fillMat.opacity = newEntry.baseFillOpacity;
    }
    entries.set(stableKey, newEntry);
  }

  let hasActiveTransitions = false;
  for (const entry of entries.values()) {
    if (!seenKeys.has(entry.key)) {
      entry.fadeState = 'exiting';
      entry.fillMesh.userData = {};
      hasActiveTransitions = true;
    } else if (Math.abs(entry.currentOpacity - entry.baseFillOpacity) > 0.01) {
      hasActiveTransitions = true;
    }
  }

  // Batch all active borders into at most 2 draw calls instead of 250+ separate LineSegments!
  rebuildBatchedBorders(targetGroup, state, activeLayers.borders);

  return {
    pickables,
    labelAnchors,
    preservedGeometries,
    hasActiveTransitions,
  };
}

export function buildCurvedGeoJsonLineLayer(
  fc: GeoJSON.FeatureCollection,
  color: string,
  radiusOffset: number,
  opacity: number,
  dashed = false
): THREE.LineSegments {
  const allLines: number[][][] = [];
  for (const feat of fc.features) {
    const g = feat.geometry;
    if (!g) continue;
    if (g.type === 'LineString') {
      allLines.push(g.coordinates as number[][]);
    } else if (g.type === 'MultiLineString') {
      for (const l of g.coordinates) allLines.push(l as number[][]);
    } else if (g.type === 'Polygon') {
      for (const ring of g.coordinates) allLines.push(ring as number[][]);
    } else if (g.type === 'MultiPolygon') {
      for (const poly of g.coordinates) {
        for (const ring of poly) allLines.push(ring as number[][]);
      }
    }
  }
  const pos = buildSphericalLineSegmentsPositions(allLines, radiusOffset, 2.5, false);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = dashed
    ? new THREE.LineDashedMaterial({ color, transparent: true, opacity, dashSize: 0.7, gapSize: 0.45 })
    : new THREE.LineBasicMaterial({ color, transparent: true, opacity });
  const seg = new THREE.LineSegments(geo, mat);
  if (dashed) seg.computeLineDistances();
  return seg;
}
