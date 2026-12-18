import * as THREE from 'three';

export const GLOBAL_TEXTURE_CACHE_KEY = 'earth-globe-assets-v2';

export interface EarthTextureBundle {
  colorMap: THREE.Texture;
  normalMap: THREE.Texture | null;
  bumpMap: THREE.Texture;
  roughnessMap: THREE.Texture;
  cloudsMap: THREE.Texture;
}

const earthBundleCache = new Map<string, EarthTextureBundle>();
const earthBundleInflight = new Map<string, Promise<EarthTextureBundle>>();

// Large LRU geometry cache covering full Cliopatria multi-era timeline scrubbing without thrashing
const MAX_TERRITORY_GEO_CACHE = 1800;
const territoryGeometryCache = new Map<string, THREE.BufferGeometry>();

// Shared lightweight geometry & material pools for cities, capitals, battles, and events
const sharedGeometryPool = new Map<string, THREE.BufferGeometry>();
const sharedMaterialPool = new Map<string, THREE.Material>();

export function getOrCreateCachedEarthBundle(
  key: string,
  factory: () => Promise<EarthTextureBundle>
): Promise<EarthTextureBundle> {
  const existing = earthBundleCache.get(key);
  if (existing) return Promise.resolve(existing);

  const inflight = earthBundleInflight.get(key);
  if (inflight) return inflight;

  const created = factory().then((bundle) => {
    earthBundleCache.set(key, bundle);
    earthBundleInflight.delete(key);
    return bundle;
  }).catch((err) => {
    earthBundleInflight.delete(key);
    throw err;
  });

  earthBundleInflight.set(key, created);
  return created;
}

export function getCachedTerritoryGeometry(key: string): THREE.BufferGeometry | undefined {
  const geo = territoryGeometryCache.get(key);
  if (geo) {
    territoryGeometryCache.delete(key);
    territoryGeometryCache.set(key, geo);
  }
  return geo;
}

export function setCachedTerritoryGeometry(key: string, geo: THREE.BufferGeometry): void {
  if (territoryGeometryCache.has(key)) {
    const old = territoryGeometryCache.get(key);
    if (old && old !== geo) old.dispose();
    territoryGeometryCache.delete(key);
  } else if (territoryGeometryCache.size >= MAX_TERRITORY_GEO_CACHE) {
    const oldestKey = territoryGeometryCache.keys().next().value;
    if (oldestKey) {
      const oldestGeo = territoryGeometryCache.get(oldestKey);
      oldestGeo?.dispose();
      territoryGeometryCache.delete(oldestKey);
    }
  }
  territoryGeometryCache.set(key, geo);
}

export function getOrCreateSharedGeometry<T extends THREE.BufferGeometry>(
  key: string,
  factory: () => T
): T {
  const existing = sharedGeometryPool.get(key);
  if (existing) return existing as T;
  const created = factory();
  sharedGeometryPool.set(key, created);
  return created;
}

export function getOrCreateSharedMaterial<T extends THREE.Material>(
  key: string,
  factory: () => T
): T {
  const existing = sharedMaterialPool.get(key);
  if (existing) return existing as T;
  const created = factory();
  sharedMaterialPool.set(key, created);
  return created;
}

export function disposeSceneSubtree(
  root: THREE.Object3D,
  preserveGeometries?: Set<THREE.BufferGeometry>
): void {
  root.traverse((obj) => {
    const anyObj = obj as THREE.Mesh & { geometry?: THREE.BufferGeometry; material?: THREE.Material | THREE.Material[] };
    if (anyObj.geometry) {
      const isSharedGeo = Array.from(sharedGeometryPool.values()).includes(anyObj.geometry);
      if (!isSharedGeo && (!preserveGeometries || !preserveGeometries.has(anyObj.geometry))) {
        anyObj.geometry.dispose();
      }
    }
    if (anyObj.material) {
      const mats = Array.isArray(anyObj.material) ? anyObj.material : [anyObj.material];
      mats.forEach((m) => {
        if (!Array.from(sharedMaterialPool.values()).includes(m)) {
          m.dispose();
        }
      });
    }
  });
}

export function checkGlobeWebGLSupport(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext('webgl', { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext('experimental-webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}
