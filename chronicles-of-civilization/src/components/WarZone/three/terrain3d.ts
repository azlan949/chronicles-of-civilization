import * as THREE from 'three';
import { BattleObjective, Point2D, TerrainFeature, TerrainType, WarZoneEra } from '../../../types/warzone';
import { MAP_WIDTH } from '../../../data/warzoneScenarios';
import { mapToWorld, QualityPreset, WORLD_DEPTH, WORLD_WIDTH, worldToMap } from './warzone3dConfig';
import {
  buildBattlefieldScenery3D,
  buildFortifiedCity3D,
  BuiltFortificationsOutput,
  FortificationStyle,
  resolveFortificationStyle,
} from './fortifications3d';

export const HORIZON_SPAN = 420; // Seamless 420x420 landscape extending into atmospheric fog

function pointInPoly2D(x: number, y: number, poly: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y;
    const xj = poly[j].x, yj = poly[j].y;
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distToPolyEdge(x: number, y: number, poly: Point2D[]): number {
  let minD = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / l2));
    const d = Math.hypot(x - (a.x + t * dx), y - (a.y + t * dy));
    if (d < minD) minD = d;
  }
  return minD;
}

function distToRiver(x: number, y: number, pts: Point2D[]): number {
  let minD = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const dx = b.x - a.x, dy = b.y - a.y;
    const l2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / l2));
    const d = Math.hypot(x - (a.x + t * dx), y - (a.y + t * dy));
    if (d < minD) minD = d;
  }
  return minD;
}

function pseudoNoise(wx: number, wz: number): number {
  return (
    Math.sin(wx * 0.16) * Math.cos(wz * 0.15) * 0.42 +
    Math.sin(wx * 0.43 + wz * 0.37) * 0.16 +
    Math.cos(wx * 0.055 - wz * 0.048) * 0.65
  );
}

/**
 * Continuous seamless heightmap covering BOTH the central tactical theater ([-50..50] x [-30..30])
 * AND the surrounding 420x420 geographical valley & horizon mountain backdrop.
 */
export function getTerrainHeightAtWorld(
  wx: number,
  wz: number,
  primaryTerrain: TerrainType,
  features: TerrainFeature[]
): number {
  const amp = primaryTerrain === 'hills' ? 1.55 : primaryTerrain === 'plains' || primaryTerrain === 'desert' ? 0.65 : 0.95;
  let h = 0.4 + pseudoNoise(wx, wz) * amp;
  if (primaryTerrain === 'hills') {
    h += Math.max(0, Math.sin(wx * 0.075) * 1.15);
  }

  // Distance outside core tactical battlefield [WORLD_WIDTH/2, WORLD_DEPTH/2]
  const ex = Math.max(0, Math.abs(wx) - WORLD_WIDTH * 0.5);
  const ez = Math.max(0, Math.abs(wz) - WORLD_DEPTH * 0.5);
  const outerDist = Math.hypot(ex, ez);

  if (outerDist > 0) {
    // Organic valley rise toward distant mountain ridges on the horizon (except coastal ocean edges)
    if (primaryTerrain === 'coastal' && wz > WORLD_DEPTH * 0.42) {
      h = Math.min(h, -0.8 - Math.min(2.2, outerDist * 0.04));
    } else {
      const ridgeWave =
        Math.max(0, Math.sin(wx * 0.032 + 0.7) * Math.cos(wz * 0.036 - 0.4)) * 12 +
        Math.max(0, Math.sin(wx * 0.06 - wz * 0.05)) * 4.5;
      const blend = Math.min(1, outerDist / 75);
      h += blend * (2.2 + ridgeWave);
    }
  }

  // Evaluate tactical arena features seamlessly across boundaries
  const { x, y } = worldToMap(
    Math.max(-WORLD_WIDTH / 2, Math.min(WORLD_WIDTH / 2, wx)),
    Math.max(-WORLD_DEPTH / 2, Math.min(WORLD_DEPTH / 2, wz))
  );

  for (const f of features) {
    if (f.kind === 'river') {
      // Extend river smoothly beyond north/south edges so it flows to horizon!
      const clampedY = wz * (600 / WORLD_DEPTH) + 300;
      const halfW = (f.width || 24) * 0.68;
      const d = distToRiver(
        wx * (1000 / WORLD_WIDTH) + 500,
        Math.max(-150, Math.min(750, clampedY)),
        f.points
      );
      if (d < halfW + 18) {
        const blend = Math.max(0, 1 - d / (halfW + 18));
        h = THREE.MathUtils.lerp(h, -1.3, blend);
      }
      continue;
    }

    if (outerDist > 12) continue;

    if ((f.kind === 'coast' || f.kind === 'lake') && f.points.length >= 3 && pointInPoly2D(x, y, f.points)) {
      const edgeD = Math.min(36, distToPolyEdge(x, y, f.points));
      h = Math.min(h, -0.4 - (edgeD / 36) * 1.15);
      continue;
    }

    if (f.terrain === 'mountains' && f.points.length >= 3 && pointInPoly2D(x, y, f.points)) {
      const edgeD = Math.min(62, distToPolyEdge(x, y, f.points));
      const peak = 3.0 + (edgeD / 62) * 7.4 + Math.abs(pseudoNoise(wx * 1.35, wz * 1.35)) * 3.0;
      h = Math.max(h, peak);
    } else if (f.terrain === 'hills' && f.points.length >= 3 && pointInPoly2D(x, y, f.points)) {
      const edgeD = Math.min(52, distToPolyEdge(x, y, f.points));
      h = Math.max(h, 1.35 + (edgeD / 52) * 2.55 + pseudoNoise(wx, wz) * 0.45);
    } else if (
      (f.kind === 'city' || f.kind === 'fortress' || f.kind === 'watchtower' || f.kind === 'harbor') &&
      f.points.length >= 3 &&
      pointInPoly2D(x, y, f.points)
    ) {
      h = Math.max(h, f.kind === 'harbor' ? 0.45 : 1.0);
    }
  }

  return h;
}

let cachedNoiseTex: THREE.CanvasTexture | null = null;
function getTerrainNoiseTexture(): THREE.CanvasTexture {
  if (cachedNoiseTex) return cachedNoiseTex;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const px = (i / 4) % size;
    const py = Math.floor(i / 4 / size);
    const organic =
      Math.sin(px * 0.18 + py * 0.09) * Math.cos(py * 0.21 - px * 0.08) * 14 +
      Math.sin(px * 0.47 - py * 0.39) * 8 +
      (((Math.sin(px * 12.9898 + py * 78.233) * 43758.5453) % 1) - 0.5) * 20;
    const v = Math.max(175, Math.min(248, 224 + Math.round(organic)));
    img.data[i] = v;
    img.data[i + 1] = Math.min(250, v + 3);
    img.data[i + 2] = Math.max(165, v - 8);
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  cachedNoiseTex = tex;
  return tex;
}

const BASE_VERTEX_RGB: Record<TerrainType, [number, number, number]> = {
  plains: [0.44, 0.56, 0.28],
  hills: [0.45, 0.52, 0.27],
  mountains: [0.43, 0.41, 0.37],
  forest: [0.27, 0.44, 0.22],
  river_crossing: [0.4, 0.54, 0.29],
  desert: [0.78, 0.66, 0.42],
  coastal: [0.62, 0.59, 0.42],
  fortified_city: [0.51, 0.49, 0.37],
  mountain_pass: [0.48, 0.47, 0.35],
};

export interface BuiltTerrain3D {
  group: THREE.Group;
  groundMesh: THREE.Mesh;
  waterMesh: THREE.Mesh | null;
  objectiveFlags: Array<{ id: string; flagMesh: THREE.Mesh; ringMesh: THREE.Mesh; baseX: number; baseZ: number }>;
  deploymentZoneGroup: THREE.Group;
  campfires: THREE.Mesh[];
  citadelBanners: THREE.Mesh[];
  fortStyle: FortificationStyle;
  sampleHeightFast: (wx: number, wz: number) => number;
}

export function createAtmosphericSkyDome(horizonHex: number, zenithHex: number): THREE.Mesh {
  const skyGeo = new THREE.SphereGeometry(285, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(zenithHex) },
      bottomColor: { value: new THREE.Color(horizonHex) },
    },
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 bottomColor;
      varying vec3 vWorldPosition;
      void main() {
        float h = normalize(vWorldPosition).y;
        float t = clamp(pow(max(h, 0.0), 0.55), 0.0, 1.0);
        gl_FragColor = vec4(mix(bottomColor, topColor, t), 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(skyGeo, skyMat);
  mesh.name = 'sky-dome';
  return mesh;
}

export function buildTerrain3D(
  primaryTerrain: TerrainType,
  features: TerrainFeature[],
  objectives: BattleObjective[],
  preset: QualityPreset,
  options?: { highlightZones?: 'red' | 'blue' | 'both' | null; era?: WarZoneEra; regionHint?: string }
): BuiltTerrain3D {
  const group = new THREE.Group();
  group.name = 'battlefield-landscape';

  // 1. Seamless Continuous Horizon Landscape (420x420 with concentrated center density)
  const segX = Math.round(preset.terrainSegX * 1.45);
  const segZ = Math.round(preset.terrainSegZ * 1.45);
  const geo = new THREE.PlaneGeometry(HORIZON_SPAN, HORIZON_SPAN, segX, segZ);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const baseCol = BASE_VERTEX_RGB[primaryTerrain] || [0.46, 0.55, 0.29];

  let hasWaterFeature = primaryTerrain === 'coastal' || primaryTerrain === 'river_crossing';

  for (let i = 0; i < pos.count; i++) {
    // Non-linear coordinate remap: keep sharp high vertex resolution near tactical arena center!
    const nx = pos.getX(i) / (HORIZON_SPAN / 2); // -1..1
    const nz = pos.getZ(i) / (HORIZON_SPAN / 2);
    const wx = Math.sign(nx) * (Math.abs(nx) * 0.55 + Math.pow(Math.abs(nx), 2.1) * 0.45) * (HORIZON_SPAN / 2);
    const wz = Math.sign(nz) * (Math.abs(nz) * 0.55 + Math.pow(Math.abs(nz), 2.1) * 0.45) * (HORIZON_SPAN / 2);
    pos.setX(i, wx);
    pos.setZ(i, wz);

    const elev = getTerrainHeightAtWorld(wx, wz, primaryTerrain, features);
    pos.setY(i, elev);

    let r = baseCol[0], g = baseCol[1], b = baseCol[2];
    const inCore = Math.abs(wx) <= WORLD_WIDTH * 0.52 && Math.abs(wz) <= WORLD_DEPTH * 0.52;

    if (elev < -0.1) {
      hasWaterFeature = true;
      r = 0.58; g = 0.52; b = 0.37;
    } else if (elev > 7.2) {
      const snowMix = Math.min(1, (elev - 7.2) / 4.0);
      r = THREE.MathUtils.lerp(0.46, 0.92, snowMix);
      g = THREE.MathUtils.lerp(0.43, 0.93, snowMix);
      b = THREE.MathUtils.lerp(0.4, 0.95, snowMix);
    } else if (elev > 2.6) {
      const slopeMix = Math.min(1, (elev - 2.6) / 3.8);
      r = THREE.MathUtils.lerp(r, 0.46, slopeMix * 0.8);
      g = THREE.MathUtils.lerp(g, 0.42, slopeMix * 0.8);
      b = THREE.MathUtils.lerp(b, 0.34, slopeMix * 0.8);
    } else if (inCore) {
      const { x, y } = worldToMap(
        Math.max(-WORLD_WIDTH / 2, Math.min(WORLD_WIDTH / 2, wx)),
        Math.max(-WORLD_DEPTH / 2, Math.min(WORLD_DEPTH / 2, wz))
      );
      for (const f of features) {
        if (f.terrain === 'forest' && f.points.length >= 3 && pointInPoly2D(x, y, f.points)) {
          r = 0.22; g = 0.4; b = 0.19;
          break;
        }
        if (
          (f.kind === 'city' || f.kind === 'fortress' || f.kind === 'harbor') &&
          f.points.length >= 3 &&
          pointInPoly2D(x, y, f.points)
        ) {
          r = 0.52; g = 0.49; b = 0.43;
          break;
        }
      }
    }

    const jitter = pseudoNoise(wx * 0.65, wz * 0.65) * 0.04;
    colors[i * 3] = Math.max(0.05, Math.min(0.95, r + jitter));
    colors[i * 3 + 1] = Math.max(0.05, Math.min(0.95, g + jitter));
    colors[i * 3 + 2] = Math.max(0.05, Math.min(0.95, b + jitter * 0.6));
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const noiseTex = getTerrainNoiseTexture();
  const groundMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: noiseTex,
    bumpMap: noiseTex,
    bumpScale: 0.32,
    roughness: 0.88,
    metalness: 0.04,
  });
  const groundMesh = new THREE.Mesh(geo, groundMat);
  groundMesh.receiveShadow = true;
  groundMesh.name = 'terrain-ground';
  group.add(groundMesh);

  // 2. Extended Water Plane (Rivers, Lakes, Sea Coast extending toward horizon)
  let waterMesh: THREE.Mesh | null = null;
  if (
    hasWaterFeature ||
    features.some((f) => f.kind === 'river' || f.kind === 'coast' || f.kind === 'lake')
  ) {
    const waterGeo = new THREE.PlaneGeometry(HORIZON_SPAN * 0.95, HORIZON_SPAN * 0.95, 24, 24);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshPhongMaterial({
      color: 0x26658a,
      emissive: 0x0a2132,
      specular: 0xaadfff,
      shininess: 72,
      transparent: true,
      opacity: 0.84,
    });
    waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.position.y = -0.24;
    waterMesh.receiveShadow = true;
    waterMesh.name = 'battlefield-water';
    group.add(waterMesh);
  }

  // 3. Instanced Forest Canopies + Distant Valley Groves + Grass/Boulders
  const treeCoords: Array<{ wx: number; wz: number; scale: number }> = [];
  for (const f of features) {
    if (f.terrain !== 'forest' || f.points.length < 3) continue;
    const minX = Math.min(...f.points.map((p) => p.x));
    const maxX = Math.max(...f.points.map((p) => p.x));
    const minY = Math.min(...f.points.map((p) => p.y));
    const maxY = Math.max(...f.points.map((p) => p.y));
    let placed = 0;
    for (let k = 0; k < preset.treesPerForest * 3 && placed < preset.treesPerForest; k++) {
      const rx = minX + (((Math.sin(k * 12.9898) * 43758.5453) % 1 + 1) % 1) * (maxX - minX);
      const ry = minY + (((Math.sin(k * 78.233) * 19341.123) % 1 + 1) % 1) * (maxY - minY);
      if (pointInPoly2D(rx, ry, f.points)) {
        const { wx, wz } = mapToWorld(rx, ry);
        treeCoords.push({ wx, wz, scale: 0.78 + ((k * 0.17) % 0.58) });
        placed++;
      }
    }
  }

  // Scatter natural background trees outside tactical arena so surrounding countryside looks alive
  const bgTreeCount = primaryTerrain === 'desert' ? 12 : Math.round(preset.treesPerForest * 2.4);
  for (let i = 0; i < bgTreeCount; i++) {
    const angle = i * 2.39996;
    const rad = 58 + ((i * 19.7) % 85);
    const wx = Math.cos(angle) * rad;
    const wz = Math.sin(angle) * rad * 0.72;
    const gy = getTerrainHeightAtWorld(wx, wz, primaryTerrain, features);
    if (gy > 0.15 && gy < 6.2) {
      treeCoords.push({ wx, wz, scale: 0.9 + ((i * 0.23) % 0.7) });
    }
  }

  if (treeCoords.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.11, 0.18, 0.75, 6);
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x573822 });
    const crownGeo = new THREE.ConeGeometry(0.7, 1.9, 7);
    const crownMat = new THREE.MeshLambertMaterial({ color: 0x255729, flatShading: true });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCoords.length);
    crowns.castShadow = preset.shadows;
    trunks.castShadow = preset.shadows;

    const dummy = new THREE.Object3D();
    treeCoords.forEach((tc, idx) => {
      const gy = getTerrainHeightAtWorld(tc.wx, tc.wz, primaryTerrain, features);
      dummy.position.set(tc.wx, gy + 0.35 * tc.scale, tc.wz);
      dummy.scale.setScalar(tc.scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(tc.wx, gy + 1.48 * tc.scale, tc.wz);
      dummy.updateMatrix();
      crowns.setMatrixAt(idx, dummy.matrix);
    });
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    group.add(trunks, crowns);
  }

  // Scattered tactical rocks / shrubs for micro-scale detail
  const boulderCount = Math.round(preset.treesPerForest * 1.3);
  if (boulderCount > 0) {
    const rockGeo = new THREE.DodecahedronGeometry(0.35, 0);
    const rockMat = new THREE.MeshLambertMaterial({ color: 0x6b6457, flatShading: true });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, boulderCount);
    const dummy = new THREE.Object3D();
    let rIdx = 0;
    for (let i = 0; i < boulderCount * 2 && rIdx < boulderCount; i++) {
      const wx = (((Math.sin(i * 41.2) * 19381.1) % 1 + 1) % 1 - 0.5) * 115;
      const wz = (((Math.cos(i * 17.8) * 31942.7) % 1 + 1) % 1 - 0.5) * 72;
      const gy = getTerrainHeightAtWorld(wx, wz, primaryTerrain, features);
      if (gy < 0.05) continue;
      dummy.position.set(wx, gy + 0.14, wz);
      dummy.rotation.set(i * 0.5, i * 1.1, 0);
      dummy.scale.set(0.7 + (i % 4) * 0.25, 0.5 + (i % 3) * 0.2, 0.7 + (i % 3) * 0.2);
      dummy.updateMatrix();
      rocks.setMatrixAt(rIdx++, dummy.matrix);
    }
    rocks.count = rIdx;
    rocks.instanceMatrix.needsUpdate = true;
    group.add(rocks);
  }

  // 4. Bridges, Supply Roads & Fortified City Walls / Citadel
  const stoneMat = new THREE.MeshLambertMaterial({ color: 0x877e6f, flatShading: true });
  const woodMat = new THREE.MeshLambertMaterial({ color: 0x784b2a });

  const fortEra: WarZoneEra = options?.era || 'medieval';
  const fortStyle = resolveFortificationStyle(fortEra, options?.regionHint || '');
  const fortOut: BuiltFortificationsOutput = { campfires: [], banners: [] };

  for (const f of features) {
    if (f.bridges) {
      for (const br of f.bridges) {
        const { wx, wz } = mapToWorld(br.x, br.y);
        const bridgeGroup = new THREE.Group();
        const deck = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.36, 2.3), stoneMat);
        deck.position.set(wx, 0.34, wz);
        deck.castShadow = preset.shadows;
        deck.receiveShadow = true;
        bridgeGroup.add(deck);
        for (const ox of [-2.0, 0, 2.0]) {
          const pier = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.45, 2.45), stoneMat);
          pier.position.set(wx + ox, -0.35, wz);
          pier.castShadow = preset.shadows;
          bridgeGroup.add(pier);
        }
        for (const oz of [-1.06, 1.06]) {
          const parapet = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.35, 0.16), stoneMat);
          parapet.position.set(wx, 0.65, wz + oz);
          bridgeGroup.add(parapet);
        }
        group.add(bridgeGroup);
      }
    }

    if ((f.kind === 'city' || f.kind === 'fortress') && f.points.length >= 3) {
      buildFortifiedCity3D(
        f,
        fortStyle,
        primaryTerrain,
        features,
        preset,
        getTerrainHeightAtWorld,
        group,
        fortOut
      );
    }

    if (f.kind === 'river' && f.bridges && f.bridges.length > 0) {
      for (const br of f.bridges) {
        const { wx, wz } = mapToWorld(br.x, br.y);
        const road = new THREE.Mesh(
          new THREE.PlaneGeometry(24, 1.5),
          new THREE.MeshLambertMaterial({ color: 0x9c8258 })
        );
        road.rotation.x = -Math.PI / 2;
        const gy = Math.max(0.2, getTerrainHeightAtWorld(wx + 8, wz, primaryTerrain, features));
        road.position.set(wx, gy + 0.08, wz);
        group.add(road);
      }
    }
  }

  // Era- and region-matched military camps, watchtowers, palisades & siege equipment
  buildBattlefieldScenery3D(
    fortEra,
    fortStyle,
    primaryTerrain,
    features,
    preset,
    getTerrainHeightAtWorld,
    group,
    fortOut
  );

  // 5. Strategic Objective Control Rings & Flagpoles
  const objectiveFlags: BuiltTerrain3D['objectiveFlags'] = [];
  for (const obj of objectives) {
    const { wx, wz } = mapToWorld(obj.x, obj.y);
    const gy = Math.max(-0.08, getTerrainHeightAtWorld(wx, wz, primaryTerrain, features));
    const worldRad = (obj.radius / MAP_WIDTH) * WORLD_WIDTH;
    const col = obj.owner === 'red' ? 0xef4444 : obj.owner === 'blue' ? 0x3b82f6 : 0xf59e0b;

    const ringGeo = new THREE.RingGeometry(Math.max(1.2, worldRad - 0.25), Math.max(1.5, worldRad), 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: col,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.set(wx, gy + 0.16, wz);
    group.add(ringMesh);

    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.1, 4.2, 8),
      new THREE.MeshLambertMaterial({ color: 0x262626 })
    );
    pole.position.set(wx, gy + 2.0, wz);
    pole.castShadow = preset.shadows;
    group.add(pole);

    const flagMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 1.0, 0.08),
      new THREE.MeshLambertMaterial({ color: col, emissive: col, emissiveIntensity: 0.22 })
    );
    flagMesh.position.set(wx + 0.88, gy + 3.55, wz);
    flagMesh.castShadow = preset.shadows;
    group.add(flagMesh);

    objectiveFlags.push({ id: obj.id, flagMesh, ringMesh, baseX: wx, baseZ: wz });
  }

  // 6. Optional Pre-Battle Deployment Zone Boundary Lines (subtle ground borders inside seamless terrain)
  const deploymentZoneGroup = new THREE.Group();
  deploymentZoneGroup.name = 'deployment-zones';
  const hz = options?.highlightZones;
  if (hz) {
    const drawZoneOutline = (minX: number, maxX: number, color: number) => {
      const pts: THREE.Vector3[] = [];
      const coords = [
        [minX, 35],
        [maxX, 35],
        [maxX, 565],
        [minX, 565],
        [minX, 35],
      ];
      for (const [mx, my] of coords) {
        const w = mapToWorld(mx, my);
        const y = getTerrainHeightAtWorld(w.wx, w.wz, primaryTerrain, features) + 0.35;
        pts.push(new THREE.Vector3(w.wx, y, w.wz));
      }
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.85 })
      );
      deploymentZoneGroup.add(line);
    };
    if (hz === 'red' || hz === 'both') drawZoneOutline(35, 430, 0xef4444);
    if (hz === 'blue' || hz === 'both') drawZoneOutline(570, 965, 0x3b82f6);
  }
  group.add(deploymentZoneGroup);

  // Bake O(1) bilinear heightfield grid over the playable battlefield valley (0 heap allocs per frame)
  const gridCols = 160;
  const gridRows = 120;
  const minGridX = -75;
  const maxGridX = 75;
  const minGridZ = -52;
  const maxGridZ = 52;
  const heightGrid = new Float32Array(gridCols * gridRows);
  for (let r = 0; r < gridRows; r++) {
    const gz = minGridZ + (r / (gridRows - 1)) * (maxGridZ - minGridZ);
    for (let c = 0; c < gridCols; c++) {
      const gx = minGridX + (c / (gridCols - 1)) * (maxGridX - minGridX);
      heightGrid[r * gridCols + c] = getTerrainHeightAtWorld(gx, gz, primaryTerrain, features);
    }
  }
  const invSpanX = (gridCols - 1) / (maxGridX - minGridX);
  const invSpanZ = (gridRows - 1) / (maxGridZ - minGridZ);
  const sampleHeightFast = (wx: number, wz: number): number => {
    if (wx < minGridX || wx > maxGridX || wz < minGridZ || wz > maxGridZ) {
      return getTerrainHeightAtWorld(wx, wz, primaryTerrain, features);
    }
    const fx = (wx - minGridX) * invSpanX;
    const fz = (wz - minGridZ) * invSpanZ;
    const c0 = Math.min(gridCols - 2, Math.max(0, fx | 0));
    const r0 = Math.min(gridRows - 2, Math.max(0, fz | 0));
    const tx = fx - c0;
    const tz = fz - r0;
    const row0 = r0 * gridCols;
    const row1 = row0 + gridCols;
    const h00 = heightGrid[row0 + c0];
    const h10 = heightGrid[row0 + c0 + 1];
    const h01 = heightGrid[row1 + c0];
    const h11 = heightGrid[row1 + c0 + 1];
    const h0 = h00 + (h10 - h00) * tx;
    const h1 = h01 + (h11 - h01) * tx;
    return h0 + (h1 - h0) * tz;
  };

  return {
    group,
    groundMesh,
    waterMesh,
    objectiveFlags,
    deploymentZoneGroup,
    campfires: fortOut.campfires,
    citadelBanners: fortOut.banners,
    fortStyle,
    sampleHeightFast,
  };
}
