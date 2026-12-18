import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Point2D, TerrainFeature, TerrainType, WarZoneEra } from '../../../types/warzone';
import { MAP_HEIGHT, MAP_WIDTH } from '../../../data/warzoneScenarios';
import { mapToWorld, QualityPreset, WORLD_DEPTH, WORLD_WIDTH } from './warzone3dConfig';

/**
 * Batches static non-animated meshes inside a built fortification/scenery group by (material, shadow flags)
 * using BufferGeometryUtils.mergeGeometries so static architecture draws in ~6-10 WebGL calls instead of 120+.
 */
function batchStaticMeshesByMaterial(group: THREE.Group, dynamicKeep: Set<THREE.Object3D>): void {
  group.updateMatrixWorld(true);
  const buckets = new Map<
    string,
    {
      material: THREE.Material;
      castShadow: boolean;
      receiveShadow: boolean;
      geoms: THREE.BufferGeometry[];
    }
  >();
  const toRemove: THREE.Mesh[] = [];

  group.traverse((obj) => {
    if (obj instanceof THREE.InstancedMesh) return;
    if (!(obj instanceof THREE.Mesh)) return;
    if (dynamicKeep.has(obj)) return;
    if (Array.isArray(obj.material)) return;
    const mat = obj.material;
    const geo = obj.geometry;
    if (!geo || !geo.attributes?.position) return;

    const cloned = geo.index ? geo.toNonIndexed() : geo.clone();
    // Normalize attribute set to position+normal so primitives without matching uv/color never fail merge
    for (const attrName of Object.keys(cloned.attributes)) {
      if (attrName !== 'position' && attrName !== 'normal') {
        cloned.deleteAttribute(attrName);
      }
    }
    if (!cloned.attributes.normal) {
      cloned.computeVertexNormals();
    }
    cloned.applyMatrix4(obj.matrixWorld);

    const key = `${mat.uuid}|${obj.castShadow ? 1 : 0}|${obj.receiveShadow ? 1 : 0}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        material: mat,
        castShadow: obj.castShadow,
        receiveShadow: obj.receiveShadow,
        geoms: [],
      };
      buckets.set(key, bucket);
    }
    bucket.geoms.push(cloned);
    toRemove.push(obj);
  });

  if (buckets.size === 0) return;

  for (const m of toRemove) {
    m.parent?.remove(m);
    m.geometry.dispose();
  }

  for (const bucket of buckets.values()) {
    if (bucket.geoms.length === 0) continue;
    const merged = mergeGeometries(bucket.geoms, false);
    for (const g of bucket.geoms) g.dispose();
    if (!merged) continue;
    const batchMesh = new THREE.Mesh(merged, bucket.material);
    batchMesh.castShadow = bucket.castShadow;
    batchMesh.receiveShadow = bucket.receiveShadow;
    batchMesh.name = 'static_fort_batch';
    group.add(batchMesh);
  }
}

export type FortificationStyle =
  | 'medieval_european'
  | 'byzantine_neareast'
  | 'east_asian'
  | 'roman_classical'
  | 'ancient_neareast'
  | 'early_modern_starfort'
  | 'industrial_bunker';

/**
 * Dispatches authentic regional & era military architecture so Medieval castles never appear in Ancient Roman/Persian/Mongol engagements.
 */
export function resolveFortificationStyle(
  era: WarZoneEra = 'medieval',
  regionHint = ''
): FortificationStyle {
  const hint = regionHint.toLowerCase();

  if (era === 'industrial_modern') {
    return 'industrial_bunker';
  }
  if (era === 'early_modern') {
    return 'early_modern_starfort';
  }
  if (/china|han\b|tang\b|ming\b|song\b|qing\b|qin\b|japan|samurai|korea|joseon|mongol|steppe|east asia|manchu/.test(hint)) {
    return 'east_asian';
  }
  if (era === 'ancient') {
    if (
      /persia|achaemenid|sassan|babylon|assyria|gaugamela|mesopotamia|iraq|egypt|memphis|thebes|kadesh|syria|judea|parthia|medes|middle east|near east|phoenicia/.test(
        hint
      )
    ) {
      return 'ancient_neareast';
    }
    return 'roman_classical';
  }
  // Medieval default: separate Byzantine / Levantine / Islamic citadels from European castles
  if (
    /byzant|constantinople|theodosian|ottoman|istanbul|persia|arab|caliph|abbasid|umayyad|seljuk|mamluk|damascus|jerusalem|syria|levant|iraq|anatolia|egypt|cordoba|middle east|near east/.test(
      hint
    )
  ) {
    return 'byzantine_neareast';
  }
  return 'medieval_european';
}

function pointInPoly2D(x: number, y: number, poly: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function isSafeLandPoint(x: number, y: number, features: TerrainFeature[]): boolean {
  if (x < 28 || x > MAP_WIDTH - 28 || y < 28 || y > MAP_HEIGHT - 28) return false;
  for (const f of features) {
    if (f.points.length < 3) continue;
    if (
      (f.kind === 'coast' || f.kind === 'lake' || f.kind === 'city' || f.terrain === 'mountains') &&
      pointInPoly2D(x, y, f.points)
    ) {
      return false;
    }
  }
  return true;
}

interface FortPalette {
  stonePrimary: number;
  stoneTrim: number;
  roof: number;
  timber: number;
  accent: number;
}

const STYLE_PALETTES: Record<FortificationStyle, FortPalette> = {
  medieval_european: {
    stonePrimary: 0x87837a,
    stoneTrim: 0x57534e,
    roof: 0x3b495c,
    timber: 0x6b4423,
    accent: 0xb91c1c,
  },
  byzantine_neareast: {
    stonePrimary: 0xc5b293,
    stoneTrim: 0x9c4c34, // Terracotta brick bands
    roof: 0x5c6670, // Lead domes
    timber: 0x6a4326,
    accent: 0xd97706,
  },
  east_asian: {
    stonePrimary: 0x6e6a64,
    stoneTrim: 0x8d2b24, // Vermilion beams/columns
    roof: 0x262b33, // Dark curved glazed roof tiles
    timber: 0x733224,
    accent: 0xeab308,
  },
  roman_classical: {
    stonePrimary: 0xb5a68a,
    stoneTrim: 0x8c7b60,
    roof: 0xa8422d, // Terracotta pantiles
    timber: 0x734a28,
    accent: 0x991b1b,
  },
  ancient_neareast: {
    stonePrimary: 0xc29b64, // Mudbrick baked ochre
    stoneTrim: 0x997342,
    roof: 0x7c5a34,
    timber: 0x614020,
    accent: 0x1d4ed8, // Lapis lazuli royal blue trim
  },
  early_modern_starfort: {
    stonePrimary: 0x8f4e37, // Brick scarp
    stoneTrim: 0x687246, // Earth rampart top
    roof: 0x3f4752,
    timber: 0x5c3d22,
    accent: 0xd97706,
  },
  industrial_bunker: {
    stonePrimary: 0x73777c, // Poured concrete
    stoneTrim: 0x4b5158,
    roof: 0x374151,
    timber: 0x78654b, // Sandbags
    accent: 0x9ca3af,
  },
};

export interface BuiltFortificationsOutput {
  campfires: THREE.Mesh[];
  banners: THREE.Mesh[];
}

export function buildFortifiedCity3D(
  feature: TerrainFeature,
  style: FortificationStyle,
  primaryTerrain: TerrainType,
  features: TerrainFeature[],
  preset: QualityPreset,
  heightFn: (wx: number, wz: number, pt: TerrainType, tf: TerrainFeature[]) => number,
  targetGroup: THREE.Group,
  out: BuiltFortificationsOutput
): void {
  if (feature.points.length < 3) return;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of feature.points) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }

  const wMin = mapToWorld(minX, minY);
  const wMax = mapToWorld(maxX, maxY);
  const x0 = Math.min(wMin.wx, wMax.wx);
  const x1 = Math.max(wMin.wx, wMax.wx);
  const z0 = Math.min(wMin.wz, wMax.wz);
  const z1 = Math.max(wMin.wz, wMax.wz);
  const wCx = (x0 + x1) * 0.5;
  const wCz = (z0 + z1) * 0.5;
  const spanX = Math.max(6, x1 - x0);
  const spanZ = Math.max(6, z1 - z0);

  const pal = STYLE_PALETTES[style];
  const stoneMat = new THREE.MeshLambertMaterial({ color: pal.stonePrimary });
  const trimMat = new THREE.MeshLambertMaterial({ color: pal.stoneTrim });
  const roofMat = new THREE.MeshLambertMaterial({ color: pal.roof });
  const woodMat = new THREE.MeshLambertMaterial({ color: pal.timber });
  const accentMat = new THREE.MeshLambertMaterial({ color: pal.accent });
  const roadMat = new THREE.MeshLambertMaterial({ color: 0x8f7958 });
  const torchMat = new THREE.MeshBasicMaterial({ color: 0xfb923c });

  const cityGrp = new THREE.Group();
  cityGrp.name = `fortified-city-${style}`;

  const isShortWallStyle = style === 'early_modern_starfort' || style === 'industrial_bunker';
  const wallH = style === 'industrial_bunker' ? 1.25 : style === 'early_modern_starfort' ? 1.65 : 2.25;
  const wallThick = isShortWallStyle ? 1.05 : 0.72;
  const westGateHalfGap = Math.min(spanZ * 0.24, (34 / MAP_WIDTH) * WORLD_WIDTH);
  const eastGateHalfGap = Math.min(spanZ * 0.18, (24 / MAP_WIDTH) * WORLD_WIDTH);

  // Courtyard cobblestone plinth subtly elevated above ground
  const courtY = heightFn(wCx, wCz, primaryTerrain, features);
  const courtFloor = new THREE.Mesh(
    new THREE.BoxGeometry(spanX - 0.8, 0.12, spanZ - 0.8),
    new THREE.MeshLambertMaterial({
      color: style === 'ancient_neareast' ? 0xb89660 : 0x7c786e,
    })
  );
  courtFloor.position.set(wCx, courtY + 0.05, wCz);
  courtFloor.receiveShadow = true;
  cityGrp.add(courtFloor);

  // Dirt/paved Main Supply Road running from outside West approach right through Gatehouse & Courtyard
  const roadApproachLen = Math.min(18, spanX * 1.1);
  const roadMesh = new THREE.Mesh(new THREE.BoxGeometry(roadApproachLen + spanX, 0.09, 2.6), roadMat);
  roadMesh.position.set(x0 - roadApproachLen * 0.4 + spanX * 0.25, courtY + 0.07, wCz);
  roadMesh.receiveShadow = true;
  cityGrp.add(roadMesh);

  // Lowered Timber Drawbridge Plank right at West Main Gate threshold
  if (style === 'medieval_european' || style === 'byzantine_neareast' || style === 'early_modern_starfort') {
    const drawBridge = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, westGateHalfGap * 1.35), woodMat);
    drawBridge.position.set(x0 - 0.85, courtY + 0.11, wCz);
    drawBridge.castShadow = preset.shadows;
    cityGrp.add(drawBridge);
  }

  // Helper: build a crenellated/stepped curtain wall segment cleanly between (ax, az) and (bx, bz)
  const merlonPositions: Array<{ x: number; y: number; z: number; ry: number }> = [];
  const addCurtainSegment = (ax: number, az: number, bx: number, bz: number) => {
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 0.7) return;
    const mx = (ax + bx) * 0.5;
    const mz = (az + bz) * 0.5;
    const my = heightFn(mx, mz, primaryTerrain, features);
    const ry = -Math.atan2(bz - az, bx - ax);

    const wallMesh = new THREE.Mesh(new THREE.BoxGeometry(len, wallH, wallThick), stoneMat);
    wallMesh.position.set(mx, my + wallH * 0.5 - 0.12, mz);
    wallMesh.rotation.y = ry;
    wallMesh.castShadow = preset.shadows;
    wallMesh.receiveShadow = true;
    cityGrp.add(wallMesh);

    // Architectural trim belt / Byzantine terracotta band / Asian sloped base
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(len + 0.04, 0.24, wallThick + 0.14),
      trimMat
    );
    trim.position.set(mx, my + wallH * 0.68, mz);
    trim.rotation.y = ry;
    cityGrp.add(trim);

    if (style !== 'industrial_bunker' && style !== 'early_modern_starfort') {
      const count = Math.max(2, Math.floor(len / 0.85));
      for (let i = 0; i < count; i++) {
        const f = (i + 0.5) / count;
        const px = ax + (bx - ax) * f;
        const pz = az + (bz - az) * f;
        const py = heightFn(px, pz, primaryTerrain, features) + wallH + 0.1;
        merlonPositions.push({ x: px, y: py, z: pz, ry });
      }
    }
  };

  // Perimeter Curtain Walls with real passable West Main Gate, East Postern & South Postern
  addCurtainSegment(x0, z0, x0, wCz - westGateHalfGap);
  addCurtainSegment(x0, wCz + westGateHalfGap, x0, z1);
  addCurtainSegment(x1, z0, x1, wCz - eastGateHalfGap);
  addCurtainSegment(x1, wCz + eastGateHalfGap, x1, z1);
  addCurtainSegment(x0, z0, x1, z0); // North wall
  const southGap = Math.min(spanX * 0.16, 1.8);
  addCurtainSegment(x0, z1, wCx - southGap, z1);
  addCurtainSegment(wCx + southGap, z1, x1, z1);

  // Instanced Battlements / Merlons along all intact walls (1 draw call!)
  if (merlonPositions.length > 0) {
    const merlonGeo = new THREE.BoxGeometry(0.42, 0.44, wallThick + 0.08);
    const merlonInst = new THREE.InstancedMesh(merlonGeo, stoneMat, merlonPositions.length);
    const dummy = new THREE.Object3D();
    merlonPositions.forEach((m, i) => {
      dummy.position.set(m.x, m.y, m.z);
      dummy.rotation.set(0, m.ry, 0);
      dummy.updateMatrix();
      merlonInst.setMatrixAt(i, dummy.matrix);
    });
    merlonInst.instanceMatrix.needsUpdate = true;
    merlonInst.castShadow = preset.shadows;
    cityGrp.add(merlonInst);
  }

  // Gatehouse Builder: Twin flanking towers + elevated arch lintel (units walk cleanly under!) + glowing braziers
  const buildGatehouse = (gx: number, gz: number, halfGap: number, rotY: number) => {
    const gy = heightFn(gx, gz, primaryTerrain, features);
    const ghGrp = new THREE.Group();
    ghGrp.position.set(gx, gy, gz);
    ghGrp.rotation.y = rotY;

    const towerOffsetZ = halfGap + 0.35;
    for (const sideSign of [-1, 1]) {
      const gt = new THREE.Mesh(
        style === 'medieval_european' || style === 'byzantine_neareast'
          ? new THREE.CylinderGeometry(0.62, 0.72, wallH + 1.4, 8)
          : new THREE.BoxGeometry(1.15, wallH + 1.15, 1.15),
        stoneMat
      );
      gt.position.set(0, (wallH + 1.3) * 0.5 - 0.1, sideSign * towerOffsetZ);
      gt.castShadow = preset.shadows;
      ghGrp.add(gt);

      const gRoof =
        style === 'east_asian'
          ? new THREE.ConeGeometry(0.95, 0.78, 4)
          : style === 'byzantine_neareast'
          ? new THREE.SphereGeometry(0.62, 8, 6)
          : new THREE.ConeGeometry(0.78, 0.9, 8);
      const gr = new THREE.Mesh(gRoof, roofMat);
      gr.position.set(
        0,
        style === 'byzantine_neareast' ? wallH + 1.35 : wallH + 1.65,
        sideSign * towerOffsetZ
      );
      if (style === 'east_asian') gr.rotation.y = Math.PI / 4;
      ghGrp.add(gr);

      // Gate brazier torch flame
      const brazier = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), torchMat);
      brazier.position.set(-0.52, wallH * 0.62, sideSign * (towerOffsetZ - 0.45));
      ghGrp.add(brazier);
      out.campfires.push(brazier);
    }

    // Overhead gate bridge lintel spanning cleanly ABOVE soldier head height
    const lintel = new THREE.Mesh(
      new THREE.BoxGeometry(1.05, 0.72, towerOffsetZ * 2),
      trimMat
    );
    lintel.position.set(0, wallH + 0.68, 0);
    lintel.castShadow = preset.shadows;
    ghGrp.add(lintel);

    if (style === 'east_asian') {
      const pagodaRoof = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 0.48, towerOffsetZ * 2.2),
        roofMat
      );
      pagodaRoof.position.set(0, wallH + 1.35, 0);
      ghGrp.add(pagodaRoof);
    }

    cityGrp.add(ghGrp);
  };

  buildGatehouse(x0, wCz, westGateHalfGap * 0.72, 0);
  buildGatehouse(x1, wCz, eastGateHalfGap * 0.72, Math.PI);

  // 4 Corner Towers adapted strictly to style
  const corners: Array<[number, number]> = [
    [x0, z0],
    [x1, z0],
    [x1, z1],
    [x0, z1],
  ];
  for (const [cx, cz] of corners) {
    const gy = heightFn(cx, cz, primaryTerrain, features);
    const towerGrp = new THREE.Group();
    towerGrp.position.set(cx, gy, cz);

    if (style === 'medieval_european' || style === 'byzantine_neareast') {
      const tH = wallH + 1.25;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.96, tH, 10), stoneMat);
      body.position.y = tH * 0.5 - 0.1;
      body.castShadow = preset.shadows;
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.92, 0.35, 10), trimMat);
      collar.position.y = tH - 0.05;
      towerGrp.add(body, collar);
      if (style === 'medieval_european') {
        const spire = new THREE.Mesh(new THREE.ConeGeometry(1.04, 1.25, 10), roofMat);
        spire.position.y = tH + 0.65;
        spire.castShadow = preset.shadows;
        towerGrp.add(spire);
      } else {
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.84, 10, 8), roofMat);
        dome.position.y = tH + 0.15;
        towerGrp.add(dome);
      }
    } else if (style === 'east_asian') {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.2, wallH + 0.4, 4), stoneMat);
      base.rotation.y = Math.PI / 4;
      base.position.y = (wallH + 0.4) * 0.5 - 0.1;
      const pavilion = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.85, 1.15), trimMat);
      pavilion.position.y = wallH + 0.8;
      const eave1 = new THREE.Mesh(new THREE.ConeGeometry(1.38, 0.52, 4), roofMat);
      eave1.rotation.y = Math.PI / 4;
      eave1.position.y = wallH + 0.65;
      const eave2 = new THREE.Mesh(new THREE.ConeGeometry(1.08, 0.58, 4), roofMat);
      eave2.rotation.y = Math.PI / 4;
      eave2.position.y = wallH + 1.42;
      towerGrp.add(base, pavilion, eave1, eave2);
    } else if (style === 'early_modern_starfort') {
      // Pointed angular Vauban bastion diamond jutting out at 45 deg
      const bastion = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.75, wallH + 0.2, 4), stoneMat);
      bastion.position.y = (wallH + 0.2) * 0.5 - 0.1;
      bastion.castShadow = preset.shadows;
      const turfTop = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.42, 0.25, 4), trimMat);
      turfTop.position.y = wallH + 0.15;
      towerGrp.add(bastion, turfTop);
    } else if (style === 'industrial_bunker') {
      const pillbox = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.25, 1.35, 6), stoneMat);
      pillbox.position.y = 0.6;
      const slit = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.22, 6), trimMat);
      slit.position.y = 1.05;
      towerGrp.add(pillbox, slit);
    } else {
      // Roman Classical or Ancient Near East square corner bastion
      const tH = wallH + 0.95;
      const sq = new THREE.Mesh(
        new THREE.BoxGeometry(1.35, tH, 1.35),
        stoneMat
      );
      sq.position.y = tH * 0.5 - 0.1;
      sq.castShadow = preset.shadows;
      towerGrp.add(sq);
      if (style === 'roman_classical') {
        const cap = new THREE.Mesh(new THREE.ConeGeometry(1.18, 0.72, 4), roofMat);
        cap.rotation.y = Math.PI / 4;
        cap.position.y = tH + 0.28;
        towerGrp.add(cap);
      } else {
        const rim = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.28, 1.48), trimMat);
        rim.position.y = tH;
        towerGrp.add(rim);
      }
    }
    cityGrp.add(towerGrp);
  }

  // Central Citadel / Keep tailored to Historical Architecture
  const keepGrp = new THREE.Group();
  keepGrp.position.set(wCx + spanX * 0.14, heightFn(wCx + spanX * 0.14, wCz, primaryTerrain, features), wCz);

  if (style === 'medieval_european') {
    const mainKeep = new THREE.Mesh(new THREE.BoxGeometry(3.2, 4.1, 3.2), stoneMat);
    mainKeep.position.y = 2.0;
    mainKeep.castShadow = preset.shadows;
    mainKeep.receiveShadow = true;
    keepGrp.add(mainKeep);
    for (const [kx, kz] of [[-1.55, -1.55], [1.55, -1.55], [1.55, 1.55], [-1.55, 1.55]]) {
      const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.48, 4.75, 8), trimMat);
      turret.position.set(kx, 2.35, kz);
      const tCap = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.7, 8), roofMat);
      tCap.position.set(kx, 5.05, kz);
      keepGrp.add(turret, tCap);
    }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.55, 1.4, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 4.7;
    keepGrp.add(roof);
  } else if (style === 'byzantine_neareast') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.5, 2.75, 3.5), stoneMat);
    base.position.y = 1.35;
    base.castShadow = preset.shadows;
    const band = new THREE.Mesh(new THREE.BoxGeometry(3.62, 0.4, 3.62), trimMat);
    band.position.y = 1.85;
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.45, 1.15, 12), trimMat);
    drum.position.y = 3.25;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.42, 12, 8), roofMat);
    dome.position.y = 3.85;
    keepGrp.add(base, band, drum, dome);
  } else if (style === 'east_asian') {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.8, 3.6), stoneMat);
    plinth.position.y = 0.35;
    const hall = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.65, 2.8), trimMat);
    hall.position.y = 1.55;
    const lowerRoof = new THREE.Mesh(new THREE.ConeGeometry(2.85, 0.9, 4), roofMat);
    lowerRoof.rotation.y = Math.PI / 4;
    lowerRoof.position.y = 2.65;
    const upperHall = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.15, 1.8), trimMat);
    upperHall.position.y = 3.2;
    const upperRoof = new THREE.Mesh(new THREE.ConeGeometry(1.95, 0.9, 4), roofMat);
    upperRoof.rotation.y = Math.PI / 4;
    upperRoof.position.y = 4.15;
    keepGrp.add(plinth, hall, lowerRoof, upperHall, upperRoof);
  } else if (style === 'roman_classical') {
    const podium = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.75, 2.8), trimMat);
    podium.position.y = 0.35;
    const cella = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.85, 2.1), stoneMat);
    cella.position.y = 1.6;
    const gable = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 2.2, 3.9, 3), roofMat);
    gable.rotation.z = Math.PI / 2;
    gable.position.y = 2.9;
    keepGrp.add(podium, cella, gable);
    for (let cIdx = -1; cIdx <= 1; cIdx++) {
      const colL = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 1.85, 8), stoneMat);
      colL.position.set(-1.6, 1.6, cIdx * 0.85);
      keepGrp.add(colL);
    }
  } else if (style === 'ancient_neareast') {
    const tier1 = new THREE.Mesh(new THREE.BoxGeometry(4.0, 1.2, 4.0), stoneMat);
    tier1.position.y = 0.6;
    const tier2 = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.15, 2.9), trimMat);
    tier2.position.y = 1.75;
    const shrine = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.1, 1.75), accentMat);
    shrine.position.y = 2.85;
    keepGrp.add(tier1, tier2, shrine);
  } else if (style === 'early_modern_starfort') {
    const magazine = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.25, 1.85, 6), stoneMat);
    magazine.position.y = 0.9;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(2.15, 0.95, 6), roofMat);
    cap.position.y = 2.25;
    keepGrp.add(magazine, cap);
  } else {
    const hq = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.65, 3.0), stoneMat);
    hq.position.y = 0.8;
    const dome = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.75, 1.8), trimMat);
    dome.position.y = 1.95;
    keepGrp.add(hq, dome);
  }

  // Citadel keep standard flag
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.1, 6), woodMat);
  pole.position.set(0, style === 'industrial_bunker' ? 2.8 : 5.5, 0);
  const cloth = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.7, 0.06), accentMat);
  cloth.position.set(0.62, pole.position.y + 0.6, 0);
  keepGrp.add(pole, cloth);
  out.banners.push(cloth);
  cityGrp.add(keepGrp);

  // Inner Courtyard Outbuildings tucked neatly North & South away from central road lane
  for (const offsetZ of [-spanZ * 0.28, spanZ * 0.28]) {
    const bx = wCx - spanX * 0.14;
    const bz = wCz + offsetZ;
    const by = heightFn(bx, bz, primaryTerrain, features);
    const hall = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.05, 1.45), woodMat);
    hall.position.set(bx, by + 0.52, bz);
    hall.castShadow = preset.shadows;
    const hallRoof = new THREE.Mesh(new THREE.ConeGeometry(1.55, 0.85, 4), roofMat);
    hallRoof.rotation.y = Math.PI / 4;
    hallRoof.position.set(bx, by + 1.42, bz);
    cityGrp.add(hall, hallRoof);
  }

  batchStaticMeshesByMaterial(cityGrp, new Set<THREE.Object3D>([...out.campfires, ...out.banners]));
  targetGroup.add(cityGrp);
}

/**
 * Adds living historical battlefield environments: military campaign camps, campfires, watchtowers,
 * wooden palisades / abatis, and siege engines on appropriate eras & terrains without blocking movement.
 */
export function buildBattlefieldScenery3D(
  era: WarZoneEra,
  style: FortificationStyle,
  primaryTerrain: TerrainType,
  features: TerrainFeature[],
  preset: QualityPreset,
  heightFn: (wx: number, wz: number, pt: TerrainType, tf: TerrainFeature[]) => number,
  targetGroup: THREE.Group,
  out: BuiltFortificationsOutput
): void {
  const sceneryGrp = new THREE.Group();
  sceneryGrp.name = 'battlefield-scenery';

  const woodMat = new THREE.MeshLambertMaterial({ color: 0x6b4423 });
  const darkWoodMat = new THREE.MeshLambertMaterial({ color: 0x452b16 });
  const ironMat = new THREE.MeshLambertMaterial({ color: 0x475569 });
  const redCanvasMat = new THREE.MeshLambertMaterial({ color: 0xb91c1c });
  const blueCanvasMat = new THREE.MeshLambertMaterial({ color: 0x1d4ed8 });
  const parchmentMat = new THREE.MeshLambertMaterial({ color: 0xd6ccb2 });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });

  // 1. Red & Blue Forward Encampment Clusters on safe flanks (avoiding combat road center)
  const addArmyCamp = (anchorX: number, anchorY: number, side: 'red' | 'blue') => {
    if (!isSafeLandPoint(anchorX, anchorY, features)) return;
    const { wx, wz } = mapToWorld(anchorX, anchorY);
    const gy = heightFn(wx, wz, primaryTerrain, features);
    const camp = new THREE.Group();
    camp.position.set(wx, gy, wz);

    const tentOffsets: Array<[number, number, number]> = [
      [-1.8, -1.2, 0.2],
      [0.2, -1.5, -0.15],
      [1.7, 0.4, 0.35],
      [-1.4, 1.4, -0.25],
    ];
    const factionMat = side === 'red' ? redCanvasMat : blueCanvasMat;

    for (const [tx, tz, rot] of tentOffsets) {
      if (style === 'east_asian') {
        // Mongol / East Asian yurt/ger round canvas pavilion
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.65, 0.45, 8), parchmentMat);
        base.position.set(tx, 0.22, tz);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.42, 8), factionMat);
        cap.position.set(tx, 0.62, tz);
        camp.add(base, cap);
      } else {
        // Triangular / ridge canvas war tent with faction stripe top
        const tent = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.95, 4), parchmentMat);
        tent.rotation.y = Math.PI / 4 + rot;
        tent.position.set(tx, 0.46, tz);
        tent.castShadow = preset.shadows;
        const topper = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.35, 4), factionMat);
        topper.rotation.y = tent.rotation.y;
        topper.position.set(tx, 0.85, tz);
        camp.add(tent, topper);
      }
    }

    // Center Campfire logs + animated flame glow sphere
    const logs = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.42, 0.14, 6), darkWoodMat);
    logs.position.set(0, 0.08, 0);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.48, 5), flameMat);
    flame.position.set(0, 0.32, 0);
    camp.add(logs, flame);
    out.campfires.push(flame);

    sceneryGrp.add(camp);
  };

  addArmyCamp(68, 92, 'red');
  addArmyCamp(72, 505, 'red');
  addArmyCamp(928, 95, 'blue');
  addArmyCamp(924, 505, 'blue');

  // 2. Wooden Watchtowers & Defensive Palisade Stakes on Safe Hill/Flank Vantages
  const watchSpots: Array<[number, number]> = [
    [195, 68],
    [805, 68],
    [205, 530],
    [795, 530],
  ];
  for (const [wxMap, wyMap] of watchSpots) {
    if (!isSafeLandPoint(wxMap, wyMap, features)) continue;
    const { wx, wz } = mapToWorld(wxMap, wyMap);
    const gy = heightFn(wx, wz, primaryTerrain, features);
    const wt = new THREE.Group();
    wt.position.set(wx, gy, wz);

    for (const [lx, lz] of [[-0.4, -0.4], [0.4, -0.4], [0.4, 0.4], [-0.4, 0.4]]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.15, 5), woodMat);
      post.position.set(lx, 1.0, lz);
      wt.add(post);
    }
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.14, 1.25), darkWoodMat);
    deck.position.y = 2.05;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.05, 0.72, 4), redCanvasMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 2.95;
    wt.add(deck, roof);

    // Adjacent wooden palisade stake row
    for (let s = -2; s <= 2; s++) {
      const stake = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.72, 4), woodMat);
      stake.position.set(1.1 + (s % 2) * 0.15, 0.34, s * 0.45);
      stake.rotation.z = -0.32;
      wt.add(stake);
    }
    sceneryGrp.add(wt);
  }

  // 3. Historical Siege Equipment Props near Fortified Cities & Keeps (Trebuchet, Siege Tower, Battering Ram)
  const cityFeat = features.find((f) => (f.kind === 'city' || f.kind === 'fortress') && f.points.length >= 3);
  if (cityFeat && (era === 'medieval' || era === 'ancient')) {
    let minX = Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of cityFeat.points) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const gateY = (minY + maxY) * 0.5;

    // Trebuchet / Heavy Onager emplaced on West Siege Mound flank
    const trebPos = { x: Math.max(260, minX - 185), y: Math.max(85, gateY - 82) };
    if (isSafeLandPoint(trebPos.x, trebPos.y, features)) {
      const { wx, wz } = mapToWorld(trebPos.x, trebPos.y);
      const gy = heightFn(wx, wz, primaryTerrain, features);
      const treb = new THREE.Group();
      treb.position.set(wx, gy, wz);
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.18, 1.15), darkWoodMat);
      base.position.y = 0.09;
      const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.85, 0.16), woodMat);
      frameL.position.set(0, 0.95, -0.45);
      const frameR = frameL.clone();
      frameR.position.z = 0.45;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.14, 0.14), woodMat);
      arm.position.set(-0.2, 1.75, 0);
      arm.rotation.z = 0.34;
      const cw = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.65, 0.58), ironMat);
      cw.position.set(0.85, 1.35, 0);
      treb.add(base, frameL, frameR, arm, cw);
      sceneryGrp.add(treb);
    }

    // Wheeled Timber Siege Tower & Covered Battering Ram advancing along outer siege lines
    const ramPos = { x: Math.max(300, minX - 105), y: Math.min(MAP_HEIGHT - 85, gateY + 75) };
    if (isSafeLandPoint(ramPos.x, ramPos.y, features)) {
      const { wx, wz } = mapToWorld(ramPos.x, ramPos.y);
      const gy = heightFn(wx, wz, primaryTerrain, features);
      const tower = new THREE.Group();
      tower.position.set(wx, gy, wz);
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.32, 1.25), darkWoodMat);
      chassis.position.y = 0.25;
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.35, 1.1), woodMat);
      body.position.y = 1.5;
      body.castShadow = preset.shadows;
      const bridgeRamp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.05, 0.85), woodMat);
      bridgeRamp.position.set(0.62, 2.25, 0);
      tower.add(chassis, body, bridgeRamp);
      for (const [wxOff, wzOff] of [[-0.5, -0.62], [0.5, -0.62], [-0.5, 0.62], [0.5, 0.62]]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 8), darkWoodMat);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(wxOff, 0.24, wzOff);
        tower.add(wheel);
      }
      sceneryGrp.add(tower);
    }
  }

  // 4. Structured Feature Props (Watchtowers, Harbors, Seawalls, Siege Camps, Earthwork Trenches, Supply Roads)
  const stoneQuayMat = new THREE.MeshLambertMaterial({ color: 0x877e6f, flatShading: true });
  const earthworkMat = new THREE.MeshLambertMaterial({ color: 0x5c4b37 });
  for (const f of features) {
    if (f.kind === 'watchtower' && f.points.length >= 3) {
      const cxMap = f.points.reduce((s, p) => s + p.x, 0) / f.points.length;
      const cyMap = f.points.reduce((s, p) => s + p.y, 0) / f.points.length;
      const { wx, wz } = mapToWorld(cxMap, cyMap);
      const gy = heightFn(wx, wz, primaryTerrain, features);
      const bastion = new THREE.Group();
      bastion.position.set(wx, gy, wz);
      const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 3.2, 2.1), stoneQuayMat);
      base.position.y = 1.6;
      base.castShadow = preset.shadows;
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.45, 2.45), stoneQuayMat);
      top.position.y = 3.35;
      const beacon = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.75, 5), redCanvasMat);
      beacon.position.y = 3.95;
      bastion.add(base, top, beacon);
      sceneryGrp.add(bastion);
    } else if (f.kind === 'harbor' && f.points.length >= 3) {
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const p of f.points) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }
      const wMap = Math.max(20, maxX - minX);
      const hMap = Math.max(20, maxY - minY);
      const { wx, wz } = mapToWorld((minX + maxX) * 0.5, (minY + maxY) * 0.5);
      const pierW = (wMap / MAP_WIDTH) * WORLD_WIDTH;
      const pierD = (hMap / MAP_HEIGHT) * WORLD_DEPTH;
      const jetty = new THREE.Mesh(new THREE.BoxGeometry(pierW, 0.85, pierD), stoneQuayMat);
      jetty.position.set(wx, 0.12, wz);
      jetty.castShadow = preset.shadows;
      jetty.receiveShadow = true;
      sceneryGrp.add(jetty);
      const dockCrane = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.85, 0.35), woodMat);
      dockCrane.position.set(wx, 1.05, wz - pierD * 0.25);
      const deckBeam = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.25, 1.65), darkWoodMat);
      deckBeam.position.set(wx, 1.9, wz - pierD * 0.25);
      sceneryGrp.add(dockCrane, deckBeam);
    } else if (f.kind === 'seawall' && f.points.length >= 2) {
      for (let i = 0; i < f.points.length - 1; i++) {
        const a = mapToWorld(f.points[i].x, f.points[i].y);
        const b = mapToWorld(f.points[i + 1].x, f.points[i + 1].y);
        const len = Math.hypot(b.wx - a.wx, b.wz - a.wz);
        if (len < 0.2) continue;
        const midX = (a.wx + b.wx) * 0.5;
        const midZ = (a.wz + b.wz) * 0.5;
        const wall = new THREE.Mesh(new THREE.BoxGeometry(len + 0.5, 1.75, 0.85), stoneQuayMat);
        wall.position.set(midX, 0.65, midZ);
        wall.rotation.y = -Math.atan2(b.wz - a.wz, b.wx - a.wx);
        wall.castShadow = preset.shadows;
        sceneryGrp.add(wall);
      }
    } else if (f.kind === 'siege_camp' && f.points.length >= 3) {
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const p of f.points) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }
      const { wx, wz } = mapToWorld((minX + maxX) * 0.5, (minY + maxY) * 0.5);
      const gy = heightFn(wx, wz, primaryTerrain, features);
      for (const [ox, oz] of [[-2.0, -1.8], [-2.0, 1.8], [1.8, -1.8], [1.8, 1.8]]) {
        const tent = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.45, 4), redCanvasMat);
        tent.rotation.y = Math.PI / 4;
        tent.position.set(wx + ox, gy + 0.72, wz + oz);
        tent.castShadow = preset.shadows;
        sceneryGrp.add(tent);
      }
      const stockade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.95, 5.2), darkWoodMat);
      stockade.position.set(wx + 3.8, gy + 0.48, wz);
      sceneryGrp.add(stockade);
    } else if (f.kind === 'trench' && f.points.length >= 3) {
      const cxMap = f.points.reduce((s, p) => s + p.x, 0) / f.points.length;
      const cyMap = f.points.reduce((s, p) => s + p.y, 0) / f.points.length;
      const { wx, wz } = mapToWorld(cxMap, cyMap);
      const gy = heightFn(wx, wz, primaryTerrain, features);
      for (let t = -2; t <= 2; t++) {
        const gabion = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.35, 0.65, 6), earthworkMat);
        gabion.position.set(wx + (t % 2) * 0.35, gy + 0.32, wz + t * 1.15);
        sceneryGrp.add(gabion);
      }
    } else if (f.kind === 'road' && f.points.length >= 2) {
      for (let i = 0; i < f.points.length - 1; i++) {
        const a = mapToWorld(f.points[i].x, f.points[i].y);
        const b = mapToWorld(f.points[i + 1].x, f.points[i + 1].y);
        const len = Math.hypot(b.wx - a.wx, b.wz - a.wz);
        if (len < 0.2) continue;
        const midX = (a.wx + b.wx) * 0.5;
        const midZ = (a.wz + b.wz) * 0.5;
        const gy = Math.max(0.15, heightFn(midX, midZ, primaryTerrain, features));
        const roadStrip = new THREE.Mesh(
          new THREE.PlaneGeometry(len, 1.35),
          new THREE.MeshLambertMaterial({ color: 0x9c8258 })
        );
        roadStrip.rotation.x = -Math.PI / 2;
        roadStrip.rotation.z = Math.atan2(b.wz - a.wz, b.wx - a.wx);
        roadStrip.position.set(midX, gy + 0.06, midZ);
        sceneryGrp.add(roadStrip);
      }
    }
  }

  batchStaticMeshesByMaterial(sceneryGrp, new Set<THREE.Object3D>([...out.campfires, ...out.banners]));
  targetGroup.add(sceneryGrp);
}
