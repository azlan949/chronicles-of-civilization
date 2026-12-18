import * as THREE from 'three';
import {
  EarthTextureBundle,
  getOrCreateCachedEarthBundle,
} from '../../../services/threeAssetRegistry';
import { resolveAssetUrl } from '../../../utils/assetUrl';

export type GlobeTheme = 'parchment' | 'dark' | 'sepia';
export type GlobeTextureDetail = 'high' | 'medium' | 'low';

interface BasemapFeature {
  geometry?: {
    type?: string;
    coordinates?: unknown;
  };
}

interface BasemapFeatureCollection {
  features?: BasemapFeature[];
}

let cachedLandGeoJson: BasemapFeatureCollection | null = null;
let cachedLakesGeoJson: BasemapFeatureCollection | null = null;
let cachedRiversGeoJson: BasemapFeatureCollection | null = null;
let basemapLoadPromise: Promise<void> | null = null;

interface NasaImageAssets {
  atmos: HTMLImageElement | null;
  normal: HTMLImageElement | null;
  topology: HTMLImageElement | null;
  specular: HTMLImageElement | null;
  clouds: HTMLImageElement | null;
}

let nasaAssetsPromise: Promise<NasaImageAssets> | null = null;
let cachedHydroOverlay: HTMLCanvasElement | null = null;

function loadImageSafe(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

async function ensureNasaEarthAssets(): Promise<NasaImageAssets> {
  if (!nasaAssetsPromise) {
    nasaAssetsPromise = Promise.all([
      loadImageSafe(resolveAssetUrl('/textures/earth/earth_atmos_2048.jpg')),
      loadImageSafe(resolveAssetUrl('/textures/earth/earth_normal_2048.jpg')),
      loadImageSafe(resolveAssetUrl('/textures/earth/earth-topology.png')),
      loadImageSafe(resolveAssetUrl('/textures/earth/earth_specular_2048.jpg')),
      loadImageSafe(resolveAssetUrl('/textures/earth/earth_clouds_1024.png')),
    ]).then(([atmos, normal, topology, specular, clouds]) => ({
      atmos,
      normal,
      topology,
      specular,
      clouds,
    }));
  }
  return nasaAssetsPromise;
}

async function ensureNaturalEarthHydroData(needLandFallback: boolean): Promise<void> {
  if (cachedLakesGeoJson && cachedRiversGeoJson && (!needLandFallback || cachedLandGeoJson)) return;
  if (!basemapLoadPromise) {
    basemapLoadPromise = Promise.all([
      needLandFallback ? fetch(resolveAssetUrl('/data/basemap/ne_50m_land.geojson')).then((r) => (r.ok ? r.json() : null)) : Promise.resolve(null),
      fetch(resolveAssetUrl('/data/basemap/ne_50m_lakes.geojson')).then((r) => (r.ok ? r.json() : null)),
      fetch(resolveAssetUrl('/data/basemap/ne_50m_rivers.geojson')).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([land, lakes, rivers]) => {
        if (land) cachedLandGeoJson = land;
        cachedLakesGeoJson = lakes;
        cachedRiversGeoJson = rivers;
      })
      .catch(() => {
        cachedLandGeoJson = null;
      });
  }
  await basemapLoadPromise;
  if (needLandFallback && !cachedLandGeoJson) {
    try {
      const r = await fetch(resolveAssetUrl('/data/basemap/ne_50m_land.geojson'));
      if (r.ok) cachedLandGeoJson = await r.json();
    } catch {}
  }
}

function lonToX(lon: number, width: number): number {
  return ((lon + 180) / 360) * width;
}

function latToY(lat: number, height: number): number {
  return ((90 - lat) / 180) * height;
}

function traceRingOnCanvas(ctx: CanvasRenderingContext2D, ring: number[][], width: number, height: number): void {
  if (ring.length < 2) return;
  let prevLon = ring[0][0];
  ctx.moveTo(lonToX(prevLon, width), latToY(ring[0][1], height));
  for (let i = 1; i < ring.length; i += 1) {
    const lon = ring[i][0];
    const lat = ring[i][1];
    if (Math.abs(lon - prevLon) > 180) {
      ctx.moveTo(lonToX(lon, width), latToY(lat, height));
    } else {
      ctx.lineTo(lonToX(lon, width), latToY(lat, height));
    }
    prevLon = lon;
  }
}

function traceFeatureCollectionPolygons(
  ctx: CanvasRenderingContext2D,
  fc: BasemapFeatureCollection | null,
  width: number,
  height: number
): void {
  if (!fc?.features) return;
  ctx.beginPath();
  for (const feat of fc.features) {
    const geom = feat.geometry;
    if (!geom) continue;
    if (geom.type === 'Polygon') {
      const rings = geom.coordinates as number[][][];
      for (const ring of rings) traceRingOnCanvas(ctx, ring, width, height);
    } else if (geom.type === 'MultiPolygon') {
      const polys = geom.coordinates as number[][][][];
      for (const poly of polys) {
        for (const ring of poly) traceRingOnCanvas(ctx, ring, width, height);
      }
    }
  }
}

function buildHydroOverlayCanvas(width: number, height: number): HTMLCanvasElement {
  if (cachedHydroOverlay && cachedHydroOverlay.width === width && cachedHydroOverlay.height === height) {
    return cachedHydroOverlay;
  }
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  // Natural Earth interior lakes in crisp cerulean-slate
  if (cachedLakesGeoJson) {
    traceFeatureCollectionPolygons(ctx, cachedLakesGeoJson, width, height);
    ctx.fillStyle = 'rgba(26, 76, 122, 0.72)';
    ctx.fill('evenodd');
    ctx.strokeStyle = 'rgba(62, 130, 178, 0.52)';
    ctx.lineWidth = Math.max(0.6, width / 2600);
    ctx.stroke();
  }

  // Major historical rivers (Nile, Tigris, Euphrates, Indus, Ganges, Yellow, Yangtze, Danube, Rhine)
  if (cachedRiversGeoJson?.features) {
    ctx.beginPath();
    for (const feat of cachedRiversGeoJson.features) {
      const geom = feat.geometry;
      if (!geom) continue;
      const lines =
        geom.type === 'LineString'
          ? [geom.coordinates as number[][]]
          : geom.type === 'MultiLineString'
          ? (geom.coordinates as number[][][])
          : [];
      for (const line of lines) traceRingOnCanvas(ctx, line, width, height);
    }
    ctx.strokeStyle = 'rgba(54, 124, 178, 0.56)';
    ctx.lineWidth = Math.max(0.65, width / 2300);
    ctx.stroke();
  }

  // Fine Natural Earth coastline rim highlight so borders align sharply with landmasses
  if (cachedLandGeoJson) {
    traceFeatureCollectionPolygons(ctx, cachedLandGeoJson, width, height);
    ctx.strokeStyle = 'rgba(132, 186, 214, 0.24)';
    ctx.lineWidth = Math.max(0.7, width / 2600);
    ctx.stroke();
  }

  cachedHydroOverlay = c;
  return c;
}

function getDetailDimensions(detail: GlobeTextureDetail): { width: number; height: number } {
  if (detail === 'high') return { width: 2048, height: 1024 };
  if (detail === 'low') return { width: 1024, height: 512 };
  return { width: 2048, height: 1024 };
}

function configureTexture(tex: THREE.Texture, isColor: boolean, maxAniso = 8): void {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = maxAniso;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
}

function buildThemeGradedColorCanvas(
  theme: GlobeTheme,
  detail: GlobeTextureDetail,
  assets: NasaImageAssets
): HTMLCanvasElement {
  const { width, height } = getDetailDimensions(detail);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  if (assets.atmos) {
    // Apply subtle natural historical cartographic color-grading per theme via GPU canvas filter
    if (theme === 'dark') {
      ctx.filter = 'brightness(1.06) contrast(1.08) saturate(1.14)';
    } else if (theme === 'sepia') {
      ctx.filter = 'brightness(1.12) contrast(1.04) sepia(0.28) saturate(0.95)';
    } else {
      ctx.filter = 'brightness(1.14) contrast(1.06) saturate(1.05)';
    }
    ctx.drawImage(assets.atmos, 0, 0, width, height);
    ctx.filter = 'none';

    // Deepen natural marine bathymetries subtly & avoid muddy over-darkening on oceans
    if (theme === 'parchment') {
      ctx.fillStyle = 'rgba(218, 198, 152, 0.14)';
      ctx.globalCompositeOperation = 'soft-light';
      ctx.fillRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'source-over';
    } else if (theme === 'sepia') {
      ctx.fillStyle = 'rgba(176, 134, 82, 0.16)';
      ctx.globalCompositeOperation = 'color';
      ctx.fillRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'source-over';
    }
  } else {
    // Fast procedural fallback only if offline asset missing
    const oceanGrad = ctx.createLinearGradient(0, 0, 0, height);
    oceanGrad.addColorStop(0, '#0c2340');
    oceanGrad.addColorStop(0.5, '#123862');
    oceanGrad.addColorStop(1, '#0c2340');
    ctx.fillStyle = oceanGrad;
    ctx.fillRect(0, 0, width, height);
    if (cachedLandGeoJson) {
      traceFeatureCollectionPolygons(ctx, cachedLandGeoJson, width, height);
      ctx.fillStyle = theme === 'dark' ? '#3d4f38' : '#7a7558';
      ctx.fill('evenodd');
    }
  }

  // Blend crisp cached Natural Earth river networks, lakes & subtle shoreline shelf highlight
  const hydro = buildHydroOverlayCanvas(width, height);
  ctx.drawImage(hydro, 0, 0);

  return canvas;
}

function buildRoughnessCanvas(
  specularImg: HTMLImageElement | null
): HTMLCanvasElement {
  const width = 1024;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  if (specularImg) {
    ctx.drawImage(specularImg, 0, 0, width, height);
    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const waterSignal = data[i] / 255;
      const rough = Math.round(226 - waterSignal * 158);
      data[i] = rough;
      data[i + 1] = rough;
      data[i + 2] = rough;
      data[i + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);
  } else {
    ctx.fillStyle = '#585858';
    ctx.fillRect(0, 0, width, height);
    if (cachedLandGeoJson) {
      traceFeatureCollectionPolygons(ctx, cachedLandGeoJson, width, height);
      ctx.fillStyle = '#dedede';
      ctx.fill('evenodd');
    }
  }
  return canvas;
}

let sharedCloudsTexture: THREE.Texture | null = null;
function buildCloudsCanvas(cloudsImg: HTMLImageElement | null): HTMLCanvasElement {
  const width = 1024;
  const height = 512;
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  if (cloudsImg) {
    ctx.drawImage(cloudsImg, 0, 0, width, height);
    const imgData = ctx.getImageData(0, 0, width, height);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const lum = Math.max(d[i], d[i + 1], d[i + 2]);
      const srcAlpha = d[i + 3] < 250 ? d[i + 3] / 255 : 1;
      const wisp = Math.pow((lum / 255) * srcAlpha, 1.08);
      d[i] = 248;
      d[i + 1] = 250;
      d[i + 2] = 255;
      d[i + 3] = Math.min(225, Math.round(wisp * 235));
    }
    ctx.putImageData(imgData, 0, 0);
    return c;
  }

  ctx.clearRect(0, 0, width, height);
  for (let i = 0; i < 90; i += 1) {
    const cx = ((i * 197.3) % 1) * width;
    const cy = (0.12 + ((i * 73.1) % 0.76)) * height;
    const rx = 28 + (i % 5) * 14;
    const ry = rx * 0.28;
    const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, rx);
    g.addColorStop(0, 'rgba(255,255,255,0.22)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, ((i % 7) - 3) * 0.14, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

export async function loadEarthTextures(
  theme: GlobeTheme,
  detail: GlobeTextureDetail = 'medium'
): Promise<EarthTextureBundle> {
  // High & Medium share full 2048x1024 NASA Blue Marble resolution (quality affects DPR & antialiasing)
  const texTier: GlobeTextureDetail = detail === 'low' ? 'low' : 'medium';
  const key = `nasa-ne-${theme}-${texTier}-v4`;
  return getOrCreateCachedEarthBundle(key, async () => {
    const assets = await ensureNasaEarthAssets();
    await ensureNaturalEarthHydroData(!assets.atmos);

    const colorCanvas = buildThemeGradedColorCanvas(theme, texTier, assets);
    const colorMap = new THREE.CanvasTexture(colorCanvas);
    configureTexture(colorMap, true, 8);

    const roughnessCanvas = buildRoughnessCanvas(assets.specular);
    const roughnessMap = new THREE.CanvasTexture(roughnessCanvas);
    configureTexture(roughnessMap, false, 4);

    let normalMap: THREE.Texture | null = null;
    if (assets.normal) {
      normalMap = new THREE.Texture(assets.normal);
      configureTexture(normalMap, false, 8);
    }

    let bumpMap: THREE.Texture;
    if (assets.topology) {
      bumpMap = new THREE.Texture(assets.topology);
      configureTexture(bumpMap, false, 4);
    } else {
      bumpMap = roughnessMap;
    }

    if (!sharedCloudsTexture) {
      sharedCloudsTexture = new THREE.CanvasTexture(buildCloudsCanvas(assets.clouds));
      configureTexture(sharedCloudsTexture, true, 4);
    }

    return {
      colorMap,
      normalMap,
      bumpMap,
      roughnessMap,
      cloudsMap: sharedCloudsTexture,
    };
  });
}
