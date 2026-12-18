import * as THREE from 'three';
import { PlacedDivision, SideId, UnitCategory, UnitStatus, WarZoneUnitType } from '../../../types/warzone';
import { computeFormationOffsets } from './warzone3dConfig';

export interface AnimatedRigParts {
  legL?: THREE.Object3D;
  legR?: THREE.Object3D;
  legBL?: THREE.Object3D;
  legBR?: THREE.Object3D;
  armR?: THREE.Object3D;
  armL?: THREE.Object3D;
  body?: THREE.Object3D;
  wheelL?: THREE.Object3D;
  wheelR?: THREE.Object3D;
  throwingArm?: THREE.Object3D;
  turret?: THREE.Object3D;
  prop?: THREE.Object3D;
  trunk?: THREE.Object3D;
}

const FACTION_HEX: Record<SideId, { main: number; trim: number; cloth: number }> = {
  red: { main: 0xb91c1c, trim: 0xfbbf24, cloth: 0x991b1b },
  blue: { main: 0x1d4ed8, trim: 0xdbeafe, cloth: 0x1e40af },
};

const MATERIAL_CACHE = new Map<string, THREE.MeshStandardMaterial>();
const BASIC_MAT_CACHE = new Map<number, THREE.MeshBasicMaterial>();
const GEOMETRY_CACHE = new Map<string, THREE.BufferGeometry>();

function makeMat(color: number, metalness = 0.25, roughness = 0.65): THREE.MeshStandardMaterial {
  const key = `${color}_${metalness.toFixed(2)}_${roughness.toFixed(2)}`;
  let mat = MATERIAL_CACHE.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({ color, metalness, roughness });
    mat.userData.sharedMaterial = true;
    MATERIAL_CACHE.set(key, mat);
  }
  return mat;
}

function getSharedBasicMat(color: number): THREE.MeshBasicMaterial {
  let mat = BASIC_MAT_CACHE.get(color);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({ color });
    mat.userData.sharedMaterial = true;
    BASIC_MAT_CACHE.set(color, mat);
  }
  return mat;
}

function cachedGeo<T extends THREE.BufferGeometry>(key: string, factory: () => T): T {
  let geo = GEOMETRY_CACHE.get(key) as T | undefined;
  if (!geo) {
    geo = factory();
    geo.userData.sharedGeometry = true;
    GEOMETRY_CACHE.set(key, geo);
  }
  return geo;
}

const boxG = (w: number, h: number, d: number) =>
  cachedGeo(`b_${w}_${h}_${d}`, () => new THREE.BoxGeometry(w, h, d));
const sphG = (r: number, ws = 8, hs = 6, phiS = 0, phiL = Math.PI * 2, thS = 0, thL = Math.PI) =>
  cachedGeo(
    `s_${r}_${ws}_${hs}_${phiS.toFixed(2)}_${phiL.toFixed(2)}_${thS.toFixed(2)}_${thL.toFixed(2)}`,
    () => new THREE.SphereGeometry(r, ws, hs, phiS, phiL, thS, thL)
  );
const cylG = (rt: number, rb: number, h: number, seg = 8) =>
  cachedGeo(`c_${rt}_${rb}_${h}_${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg));
const coneG = (r: number, h: number, seg = 6) =>
  cachedGeo(`k_${r}_${h}_${seg}`, () => new THREE.ConeGeometry(r, h, seg));
const torG = (r: number, t: number, rs = 6, ts = 12, arc = Math.PI * 2) =>
  cachedGeo(`t_${r}_${t}_${rs}_${ts}_${arc.toFixed(2)}`, () => new THREE.TorusGeometry(r, t, rs, ts, arc));

function buildFootSoldier(
  side: SideId,
  variant: 'heavy_infantry' | 'infantry' | 'spearmen' | 'archer' | 'musketeer'
): THREE.Group {
  const pal = FACTION_HEX[side];
  const root = new THREE.Group();
  const armorCol = variant === 'heavy_infantry' || variant === 'spearmen' ? 0x94a3b8 : pal.main;
  const skinMat = makeMat(0xe7bfa0, 0.05, 0.8);
  const armorMat = makeMat(armorCol, variant === 'heavy_infantry' ? 0.6 : 0.2, 0.5);
  const tunicMat = makeMat(pal.main, 0.15, 0.75);
  const goldMat = makeMat(pal.trim, 0.7, 0.35);
  const woodMat = makeMat(0x784b2a, 0.05, 0.85);
  const steelMat = makeMat(0xd1d5db, 0.8, 0.3);

  // Articulated legs (cached shared BoxGeometry)
  const legGeo = boxG(0.16, 0.42, 0.16);
  const legL = new THREE.Group();
  legL.position.set(-0.11, 0.42, 0);
  const legLMesh = new THREE.Mesh(legGeo, makeMat(0x334155, 0.1, 0.8));
  legLMesh.position.y = -0.21;
  legL.add(legLMesh);

  const legR = new THREE.Group();
  legR.position.set(0.11, 0.42, 0);
  const legRMesh = new THREE.Mesh(legGeo, makeMat(0x334155, 0.1, 0.8));
  legRMesh.position.y = -0.21;
  legR.add(legRMesh);

  // Torso
  const body = new THREE.Group();
  body.position.set(0, 0.44, 0);
  const torso = new THREE.Mesh(boxG(0.42, 0.48, 0.26), variant === 'heavy_infantry' ? armorMat : tunicMat);
  torso.position.y = 0.24;
  body.add(torso);

  // Shoulder pauldrons / cape accent for heavy & spearmen, quiver for archers
  if (variant === 'heavy_infantry' || variant === 'spearmen') {
    const cape = new THREE.Mesh(boxG(0.36, 0.42, 0.05), tunicMat);
    cape.position.set(0, 0.22, -0.15);
    body.add(cape);
  } else if (variant === 'archer') {
    const quiver = new THREE.Mesh(cylG(0.06, 0.05, 0.36, 6), woodMat);
    quiver.rotation.z = 0.35;
    quiver.position.set(0.06, 0.28, -0.15);
    body.add(quiver);
  }

  // Head + Helmet / Plume
  const head = new THREE.Mesh(sphG(0.16, 8, 6), skinMat);
  head.position.y = 0.62;
  body.add(head);

  if (variant === 'archer') {
    const hood = new THREE.Mesh(coneG(0.2, 0.26, 7), tunicMat);
    hood.position.y = 0.74;
    body.add(hood);
  } else if (variant === 'musketeer') {
    const cap = new THREE.Mesh(cylG(0.22, 0.18, 0.16, 6), makeMat(0x1f2937));
    cap.position.y = 0.74;
    body.add(cap);
    const band = new THREE.Mesh(boxG(0.43, 0.07, 0.28), makeMat(0xf8fafc));
    band.position.y = 0.28;
    body.add(band);
  } else {
    const helm = new THREE.Mesh(sphG(0.18, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.65), steelMat);
    helm.position.y = 0.64;
    body.add(helm);
    if (variant === 'heavy_infantry' || variant === 'spearmen') {
      const crest = new THREE.Mesh(boxG(0.08, 0.16, 0.3), makeMat(pal.main));
      crest.position.y = 0.85;
      body.add(crest);
    }
  }

  // Left arm + Shield / Bow
  const armL = new THREE.Group();
  armL.position.set(-0.27, 0.42, 0.05);
  const armLMesh = new THREE.Mesh(boxG(0.12, 0.34, 0.12), tunicMat);
  armLMesh.position.y = -0.14;
  armL.add(armLMesh);

  if (variant === 'heavy_infantry') {
    const scutum = new THREE.Mesh(boxG(0.07, 0.66, 0.44), tunicMat);
    scutum.position.set(-0.08, -0.12, 0.14);
    const trim = new THREE.Mesh(boxG(0.08, 0.07, 0.44), goldMat);
    trim.position.set(-0.08, -0.12, 0.14);
    const boss = new THREE.Mesh(sphG(0.08, 6, 6), goldMat);
    boss.position.set(-0.12, -0.12, 0.14);
    armL.add(scutum, trim, boss);
  } else if (variant === 'spearmen' || variant === 'infantry') {
    const hoplon = new THREE.Mesh(cylG(0.24, 0.24, 0.06, 10), goldMat);
    hoplon.rotation.z = Math.PI / 2;
    hoplon.position.set(-0.08, -0.12, 0.12);
    const rim = new THREE.Mesh(cylG(0.16, 0.16, 0.07, 10), tunicMat);
    rim.rotation.z = Math.PI / 2;
    rim.position.set(-0.085, -0.12, 0.12);
    armL.add(hoplon, rim);
  } else if (variant === 'archer') {
    const bow = new THREE.Mesh(torG(0.32, 0.03, 5, 10, Math.PI * 1.15), woodMat);
    bow.rotation.y = Math.PI / 2;
    bow.rotation.z = -Math.PI * 0.55;
    bow.position.set(-0.04, -0.05, 0.25);
    armL.add(bow);
  }
  body.add(armL);

  // Right arm + Sword / Pike / Rifle / Arrow
  const armR = new THREE.Group();
  armR.position.set(0.27, 0.42, 0.05);
  const armRMesh = new THREE.Mesh(boxG(0.12, 0.34, 0.12), tunicMat);
  armRMesh.position.y = -0.14;
  armR.add(armRMesh);

  if (variant === 'spearmen') {
    const shaft = new THREE.Mesh(cylG(0.03, 0.03, 1.9, 6), woodMat);
    shaft.rotation.x = Math.PI * 0.38;
    shaft.position.set(0.04, 0.05, 0.55);
    const tip = new THREE.Mesh(coneG(0.06, 0.24, 6), steelMat);
    tip.rotation.x = Math.PI * 0.38;
    tip.position.set(0.04, 0.42, 1.48);
    armR.add(shaft, tip);
  } else if (variant === 'musketeer') {
    const stock = new THREE.Mesh(boxG(0.06, 0.08, 0.95), woodMat);
    stock.position.set(0, -0.08, 0.42);
    const barrel = new THREE.Mesh(cylG(0.025, 0.025, 0.72, 6), steelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, -0.04, 0.62);
    armR.add(stock, barrel);
  } else if (variant === 'archer') {
    const arrow = new THREE.Mesh(cylG(0.015, 0.015, 0.48, 5), makeMat(0xfef08a));
    arrow.rotation.x = Math.PI / 2;
    arrow.position.set(-0.15, -0.05, 0.28);
    armR.add(arrow);
  } else {
    const blade = new THREE.Mesh(boxG(0.05, 0.55, 0.1), steelMat);
    blade.rotation.x = Math.PI * 0.28;
    blade.position.set(0.02, 0.02, 0.24);
    const hilt = new THREE.Mesh(boxG(0.18, 0.04, 0.04), goldMat);
    hilt.position.set(0.02, -0.18, 0.14);
    armR.add(blade, hilt);
  }
  body.add(armR);

  root.add(legL, legR, body);
  root.userData.animParts = { legL, legR, armL, armR, body } satisfies AnimatedRigParts;
  return root;
}

function buildCavalryModel(
  side: SideId,
  variant: 'cavalry' | 'heavy_cavalry' | 'horse_archer'
): THREE.Group {
  const pal = FACTION_HEX[side];
  const root = new THREE.Group();
  const horseMat = makeMat(variant === 'heavy_cavalry' ? 0x64748b : 0x78350f, 0.1, 0.8);
  const clothMat = makeMat(pal.main, 0.15, 0.75);
  const armorMat = makeMat(variant === 'heavy_cavalry' ? 0xcbd5e1 : pal.main, 0.65, 0.4);
  const goldMat = makeMat(pal.trim, 0.7, 0.35);

  const body = new THREE.Group();
  body.position.y = 0.68;

  // Horse torso, neck, head, caparison (cached shared geometries)
  const torso = new THREE.Mesh(boxG(0.48, 0.44, 1.15), horseMat);
  torso.position.y = 0.12;
  const saddleCloth = new THREE.Mesh(boxG(0.54, 0.3, 0.58), clothMat);
  saddleCloth.position.set(0, 0.18, 0);
  const neck = new THREE.Mesh(boxG(0.24, 0.46, 0.3), horseMat);
  neck.rotation.x = Math.PI * 0.22;
  neck.position.set(0, 0.46, 0.55);
  const horseHead = new THREE.Mesh(boxG(0.22, 0.22, 0.42), horseMat);
  horseHead.rotation.x = Math.PI * 0.14;
  horseHead.position.set(0, 0.64, 0.76);
  const tail = new THREE.Mesh(cylG(0.04, 0.08, 0.45, 5), makeMat(0x271911));
  tail.rotation.x = -Math.PI * 0.18;
  tail.position.set(0, 0.04, -0.68);
  body.add(torso, saddleCloth, neck, horseHead, tail);

  // Articulated 4 horse legs
  const hLegGeo = boxG(0.11, 0.56, 0.11);
  const makeHLeg = (x: number, z: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0.6, z);
    const m = new THREE.Mesh(hLegGeo, horseMat);
    m.position.y = -0.28;
    g.add(m);
    root.add(g);
    return g;
  };
  const legL = makeHLeg(-0.16, 0.4);
  const legR = makeHLeg(0.16, 0.4);
  const legBL = makeHLeg(-0.16, -0.4);
  const legBR = makeHLeg(0.16, -0.4);

  // Rider mounted atop horse
  const rider = new THREE.Group();
  rider.position.set(0, 0.38, -0.04);
  const rTorso = new THREE.Mesh(boxG(0.36, 0.42, 0.24), armorMat);
  rTorso.position.y = 0.22;
  const rHead = new THREE.Mesh(sphG(0.15, 8, 6), variant === 'heavy_cavalry' ? armorMat : makeMat(0xe7bfa0));
  rHead.position.y = 0.56;
  const armR = new THREE.Group();
  armR.position.set(0.24, 0.36, 0.06);
  if (variant === 'horse_archer') {
    const bow = new THREE.Mesh(torG(0.28, 0.03, 5, 10, Math.PI * 1.1), goldMat);
    bow.rotation.y = Math.PI / 2;
    bow.position.set(-0.08, 0.05, 0.28);
    armR.add(bow);
  } else {
    const lance = new THREE.Mesh(cylG(0.03, 0.035, 1.85, 6), makeMat(0x78350f));
    lance.rotation.x = Math.PI * 0.35;
    lance.position.set(0.02, 0.12, 0.58);
    const pennant = new THREE.Mesh(boxG(0.03, 0.16, 0.32), clothMat);
    pennant.position.set(0.02, 0.55, 1.15);
    armR.add(lance, pennant);
  }
  rider.add(rTorso, rHead, armR);
  body.add(rider);

  root.add(body);
  root.userData.animParts = { legL, legR, legBL, legBR, armR, body } satisfies AnimatedRigParts;
  return root;
}

function buildWarElephantModel(side: SideId): THREE.Group {
  const pal = FACTION_HEX[side];
  const root = new THREE.Group();
  const skinMat = makeMat(0x64748b, 0.05, 0.85);
  const ivoryMat = makeMat(0xfef3c7, 0.2, 0.4);
  const howdahMat = makeMat(pal.main, 0.2, 0.65);
  const goldMat = makeMat(pal.trim, 0.65, 0.35);

  const body = new THREE.Group();
  body.position.y = 0.95;

  const torso = new THREE.Mesh(boxG(0.95, 0.92, 1.55), skinMat);
  torso.position.y = 0.25;
  const eHead = new THREE.Mesh(sphG(0.46, 8, 8), skinMat);
  eHead.position.set(0, 0.42, 0.85);

  // Curved trunk & ivory tusks
  const trunk = new THREE.Group();
  trunk.position.set(0, 0.22, 1.24);
  const trunkMesh = new THREE.Mesh(cylG(0.11, 0.07, 0.72, 6), skinMat);
  trunkMesh.rotation.x = -Math.PI * 0.15;
  trunkMesh.position.y = -0.3;
  trunk.add(trunkMesh);

  for (const tx of [-0.2, 0.2]) {
    const tusk = new THREE.Mesh(coneG(0.06, 0.55, 6), ivoryMat);
    tusk.rotation.x = Math.PI * 0.42;
    tusk.position.set(tx, 0.12, 1.28);
    body.add(tusk);
  }

  // Wooden Battle Howdah Turret on back + Banner
  const howdah = new THREE.Mesh(boxG(0.84, 0.48, 0.9), howdahMat);
  howdah.position.set(0, 0.88, -0.05);
  const rail = new THREE.Mesh(boxG(0.9, 0.1, 0.96), goldMat);
  rail.position.set(0, 1.12, -0.05);
  const soldierHead = new THREE.Mesh(sphG(0.14, 6, 6), goldMat);
  soldierHead.position.set(0, 1.28, -0.05);
  body.add(torso, eHead, trunk, howdah, rail, soldierHead);

  // 4 pillar elephant legs
  const pLegGeo = cylG(0.18, 0.16, 0.88, 7);
  const makeLeg = (x: number, z: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0.88, z);
    const m = new THREE.Mesh(pLegGeo, skinMat);
    m.position.y = -0.44;
    g.add(m);
    root.add(g);
    return g;
  };
  const legL = makeLeg(-0.32, 0.5);
  const legR = makeLeg(0.32, 0.5);
  const legBL = makeLeg(-0.32, -0.5);
  const legBR = makeLeg(0.32, -0.5);

  root.add(body);
  root.userData.animParts = { legL, legR, legBL, legBR, trunk, body } satisfies AnimatedRigParts;
  return root;
}

function buildChariotModel(side: SideId): THREE.Group {
  const pal = FACTION_HEX[side];
  const root = new THREE.Group();
  const woodMat = makeMat(0x78350f, 0.1, 0.85);
  const goldMat = makeMat(pal.trim, 0.7, 0.35);
  const clothMat = makeMat(pal.main, 0.15, 0.7);

  const cab = new THREE.Mesh(boxG(0.68, 0.42, 0.65), clothMat);
  cab.position.set(0, 0.45, -0.28);
  const driver = new THREE.Mesh(cylG(0.13, 0.16, 0.5, 6), goldMat);
  driver.position.set(0, 0.82, -0.32);

  const makeWheel = (x: number) => {
    const w = new THREE.Group();
    w.position.set(x, 0.32, -0.28);
    const rim = new THREE.Mesh(torG(0.28, 0.05, 6, 12), woodMat);
    rim.rotation.y = Math.PI / 2;
    w.add(rim);
    root.add(w);
    return w;
  };
  const wheelL = makeWheel(-0.42);
  const wheelR = makeWheel(0.42);

  // Hitch beam + warhorse at front
  const pole = new THREE.Mesh(boxG(0.08, 0.08, 1.15), woodMat);
  pole.position.set(0, 0.35, 0.4);
  const horse = new THREE.Mesh(boxG(0.36, 0.38, 0.88), makeMat(0x92400e));
  horse.position.set(0, 0.55, 0.72);
  const legL = new THREE.Mesh(boxG(0.1, 0.42, 0.1), woodMat);
  legL.position.set(-0.12, 0.22, 0.92);
  const legR = legL.clone();
  legR.position.x = 0.12;

  root.add(cab, driver, pole, horse, legL, legR);
  root.userData.animParts = { wheelL, wheelR, legL, legR, body: cab } satisfies AnimatedRigParts;
  return root;
}

function buildArtilleryModel(
  side: SideId,
  variant: 'cannon' | 'heavy_cannon' | 'trebuchet' | 'armor'
): THREE.Group {
  const pal = FACTION_HEX[side];
  const root = new THREE.Group();
  const woodMat = makeMat(0x784b2a, 0.05, 0.85);
  const ironMat = makeMat(0x334155, 0.8, 0.4);
  const brassMat = makeMat(0xd97706, 0.85, 0.3);
  const factionMat = makeMat(pal.main, 0.25, 0.6);

  if (variant === 'trebuchet') {
    const base = new THREE.Mesh(boxG(1.1, 0.16, 1.35), woodMat);
    base.position.y = 0.12;
    const frameL = new THREE.Mesh(boxG(0.14, 1.35, 0.14), woodMat);
    frameL.rotation.z = -0.2;
    frameL.position.set(-0.34, 0.75, 0);
    const frameR = frameL.clone();
    frameR.rotation.z = 0.2;
    frameR.position.x = 0.34;

    const throwingArm = new THREE.Group();
    throwingArm.position.set(0, 1.25, 0);
    const armBeam = new THREE.Mesh(boxG(0.14, 0.14, 1.65), woodMat);
    armBeam.rotation.x = -0.35;
    armBeam.position.z = -0.25;
    const cw = new THREE.Mesh(boxG(0.38, 0.38, 0.38), factionMat);
    cw.position.set(0, -0.28, 0.45);
    throwingArm.add(armBeam, cw);

    root.add(base, frameL, frameR, throwingArm);
    root.userData.animParts = { throwingArm, body: base } satisfies AnimatedRigParts;
    return root;
  }

  if (variant === 'armor') {
    const hull = new THREE.Mesh(boxG(1.08, 0.44, 1.55), makeMat(0x475569, 0.6, 0.5));
    hull.position.y = 0.36;
    const trackL = new THREE.Mesh(boxG(0.24, 0.34, 1.62), makeMat(0x1e293b));
    trackL.position.set(-0.56, 0.22, 0);
    const trackR = trackL.clone();
    trackR.position.x = 0.56;

    const turret = new THREE.Group();
    turret.position.set(0, 0.64, 0);
    const turretMesh = new THREE.Mesh(boxG(0.74, 0.32, 0.85), factionMat);
    const gun = new THREE.Mesh(cylG(0.07, 0.08, 1.15, 8), ironMat);
    gun.rotation.x = Math.PI / 2;
    gun.position.set(0, 0.04, 0.78);
    turret.add(turretMesh, gun);

    root.add(hull, trackL, trackR, turret);
    root.userData.animParts = { turret, body: hull } satisfies AnimatedRigParts;
    return root;
  }

  // Field Cannon or Heavy Siege Cannon / Bombard
  const carriage = new THREE.Mesh(boxG(0.45, 0.24, 1.15), woodMat);
  carriage.position.set(0, 0.32, -0.2);

  const barrelScale = variant === 'heavy_cannon' ? 1.35 : 1.0;
  const barrel = new THREE.Mesh(
    cylG(0.11 * barrelScale, 0.16 * barrelScale, 1.18 * barrelScale, 10),
    variant === 'heavy_cannon' ? ironMat : brassMat
  );
  barrel.rotation.x = Math.PI * 0.44;
  barrel.position.set(0, 0.55, 0.22);

  const makeWheel = (x: number) => {
    const w = new THREE.Group();
    w.position.set(x, 0.36, 0.1);
    const rim = new THREE.Mesh(torG(0.32, 0.06, 6, 12), woodMat);
    rim.rotation.y = Math.PI / 2;
    const hub = new THREE.Mesh(cylG(0.08, 0.08, 0.12, 8), factionMat);
    hub.rotation.z = Math.PI / 2;
    const spoke = new THREE.Mesh(boxG(0.04, 0.58, 0.05), woodMat);
    w.add(rim, hub, spoke);
    root.add(w);
    return w;
  };
  const wheelL = makeWheel(-0.36);
  const wheelR = makeWheel(0.36);

  root.add(carriage, barrel);
  root.userData.animParts = { wheelL, wheelR, body: barrel } satisfies AnimatedRigParts;
  return root;
}

function buildSpecialModel(side: SideId, category: 'naval' | 'air'): THREE.Group {
  const pal = FACTION_HEX[side];
  const root = new THREE.Group();
  const clothMat = makeMat(pal.main, 0.2, 0.65);
  const goldMat = makeMat(pal.trim, 0.7, 0.35);

  if (category === 'air') {
    const body = new THREE.Group();
    body.position.y = 3.2;
    const fuselage = new THREE.Mesh(cylG(0.14, 0.1, 1.55, 8), makeMat(0x94a3b8, 0.7, 0.35));
    fuselage.rotation.x = Math.PI / 2;
    const wing = new THREE.Mesh(boxG(1.9, 0.06, 0.48), clothMat);
    const tail = new THREE.Mesh(boxG(0.6, 0.24, 0.2), goldMat);
    tail.position.z = -0.65;
    const prop = new THREE.Mesh(boxG(0.58, 0.06, 0.05), makeMat(0x1e293b));
    prop.position.z = 0.82;
    body.add(fuselage, wing, tail, prop);
    root.add(body);
    root.userData.animParts = { body, prop } satisfies AnimatedRigParts;
    return root;
  }

  // Naval War Galley / Ship of the Line
  const body = new THREE.Group();
  const hull = new THREE.Mesh(boxG(0.75, 0.42, 1.95), makeMat(0x78350f));
  hull.position.y = 0.22;
  const mast = new THREE.Mesh(cylG(0.05, 0.06, 1.45, 6), makeMat(0xe2e8f0));
  mast.position.set(0, 1.0, 0.05);
  const sail = new THREE.Mesh(boxG(0.95, 0.75, 0.06), clothMat);
  sail.position.set(0, 1.05, 0.14);
  const prow = new THREE.Mesh(coneG(0.24, 0.48, 6), goldMat);
  prow.rotation.x = Math.PI / 2;
  prow.position.set(0, 0.18, 1.15);
  body.add(hull, mast, sail, prow);
  root.add(body);
  root.userData.animParts = { body } satisfies AnimatedRigParts;
  return root;
}

export function buildSingleUnitMesh3D(
  unitTypeId: string,
  category: UnitCategory,
  side: SideId
): THREE.Group {
  const id = unitTypeId.toLowerCase();
  if (id.includes('elephant') || category === 'elephants') return buildWarElephantModel(side);
  if (id.includes('chariot') || category === 'chariots') return buildChariotModel(side);
  if (id.includes('horse_archers')) return buildCavalryModel(side, 'horse_archer');
  if (id.includes('knights') || id.includes('cuirassiers')) return buildCavalryModel(side, 'heavy_cavalry');
  if (category === 'cavalry') return buildCavalryModel(side, 'cavalry');
  if (id.includes('trebuchet')) return buildArtilleryModel(side, 'trebuchet');
  if (id.includes('siege_cannon') || id === 'modern_artillery' || category === 'siege') {
    return buildArtilleryModel(side, 'heavy_cannon');
  }
  if (category === 'artillery') return buildArtilleryModel(side, 'cannon');
  if (category === 'armor') return buildArtilleryModel(side, 'armor');
  if (category === 'naval') return buildSpecialModel(side, 'naval');
  if (category === 'air') return buildSpecialModel(side, 'air');
  if (category === 'ranged') return buildFootSoldier(side, 'archer');
  if (category === 'spearmen') return buildFootSoldier(side, 'spearmen');
  if (id.includes('musketeer') || id === 'modern_infantry') return buildFootSoldier(side, 'musketeer');
  if (id.includes('heavy_infantry') || id === 'ancient_infantry') return buildFootSoldier(side, 'heavy_infantry');
  return buildFootSoldier(side, 'infantry');
}

export interface Division3DHandle {
  group: THREE.Group;
  rigs: THREE.Group[];
  ringMesh: THREE.Mesh;
  hpBarFill: THREE.Mesh;
  bannerCloth: THREE.Mesh;
}

/**
 * Builds a complete animated 3D tactical formation squad representing a PlacedDivision.
 */
export function buildDivisionFormation3D(
  div: PlacedDivision,
  unit: WarZoneUnitType | undefined,
  castShadows: boolean,
  subUnitsScale = 1.0,
  includeChrome = true
): Division3DHandle {
  const group = new THREE.Group();
  group.name = `division_${div.id}`;
  group.userData.divisionId = div.id;

  const category = unit?.category || 'infantry';
  const isHeavyPlatform =
    category === 'elephants' ||
    category === 'siege' ||
    category === 'artillery' ||
    category === 'naval' ||
    category === 'armor';
  const baseCount = isHeavyPlatform ? Math.min(4, Math.max(1, div.quantity)) : Math.min(9, Math.max(2, div.quantity + 2));
  const soldierCount = Math.max(1, Math.round(baseCount * subUnitsScale));
  const offsets = computeFormationOffsets(div.formation, soldierCount);

  const rigs: THREE.Group[] = [];
  for (let i = 0; i < soldierCount; i++) {
    const model = buildSingleUnitMesh3D(div.unitTypeId, category, div.side);
    const off = offsets[i] || { fx: 0, fz: 0 };
    model.position.set(off.fz * 1.15, 0, off.fx * 1.15); // local +Z faces forward
    model.traverse((node) => {
      if ((node as THREE.Mesh).isMesh) {
        node.castShadow = castShadows;
        node.receiveShadow = castShadows;
      }
    });
    group.add(model);
    rigs.push(model);
  }

  // Commander / Division Standard Banner Pole with Finial & Facing Chevron
  const factionHex = div.side === 'red' ? 0xdc2626 : 0x2563eb;
  const trimHex = div.side === 'red' ? 0xfbbf24 : 0x93c5fd;
  const pole = new THREE.Mesh(
    cylG(0.04, 0.05, 2.85, 6),
    makeMat(0xfbbf24, 0.7, 0.35)
  );
  pole.position.set(0, 1.42, -1.05);
  const finial = new THREE.Mesh(
    coneG(0.11, 0.28, 6),
    makeMat(trimHex, 0.75, 0.3)
  );
  finial.position.set(0, 2.94, -1.05);
  const bannerCloth = new THREE.Mesh(
    boxG(0.05, 0.64, 0.92),
    new THREE.MeshLambertMaterial({ color: factionHex, emissive: factionHex, emissiveIntensity: 0.22 })
  );
  bannerCloth.position.set(0, 2.4, -1.5);

  const ringGeo = cachedGeo('div_sel_ring', () => {
    const g = new THREE.RingGeometry(1.78, 2.12, 28);
    g.rotateX(-Math.PI / 2);
    return g;
  });
  const ringMat = new THREE.MeshBasicMaterial({
    color: factionHex,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.48,
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.position.y = 0.08;

  const facingChev = new THREE.Mesh(
    coneG(0.32, 0.56, 4),
    getSharedBasicMat(trimHex)
  );
  facingChev.rotation.x = Math.PI / 2;
  facingChev.position.set(0, 0.14, 2.38);

  const hpBg = new THREE.Mesh(
    boxG(1.6, 0.16, 0.05),
    getSharedBasicMat(0x0f172a)
  );
  hpBg.position.set(0, 3.22, 0);
  const hpBarFill = new THREE.Mesh(
    boxG(1.52, 0.11, 0.07),
    new THREE.MeshBasicMaterial({ color: div.side === 'red' ? 0xef4444 : 0x3b82f6 })
  );
  hpBarFill.position.set(0, 3.22, 0.01);

  if (includeChrome) {
    group.add(pole, finial, bannerCloth, ringMesh, facingChev, hpBg, hpBarFill);
  }

  return { group, rigs, ringMesh, hpBarFill, bannerCloth };
}

export interface UnitAnimationMotion {
  walkPhase: number;
  wheelAngle?: number;
  speedNorm: number; // 0 = stationary, 1 = normal march, ~1.4 = flanking/charge
  dt: number;
  paused?: boolean; // when true, freezes limbs & blend weights at exact pose for pause/resume continuity
}

/**
 * Smooth 60 FPS continuous articulation for walking, galloping, attacking, archery & defeat.
 * Blends smoothly across idle, walk/charge, melee/ranged combat, and rout states without resetting gait phase.
 */
export function animateUnitRig(
  rig: THREE.Group,
  timeSec: number,
  seedOffset: number,
  status: UnitStatus,
  isMoving: boolean,
  motion?: UnitAnimationMotion
): void {
  const parts = rig.userData.animParts as AnimatedRigParts | undefined;
  if (!parts) return;

  if (motion?.paused) {
    return;
  }

  const dt = motion ? Math.min(0.05, Math.max(0.001, motion.dt)) : 1 / 60;
  const t = timeSec + seedOffset * 0.7;

  if (typeof rig.userData.baseBodyY !== 'number') {
    rig.userData.baseBodyY = parts.body ? parts.body.position.y : 0;
  }
  const baseBodyY = rig.userData.baseBodyY as number;

  const targetSpeedNorm = motion
    ? Math.min(1.5, Math.max(0, motion.speedNorm))
    : isMoving
    ? status === 'flanking' || status === 'retreating'
      ? 1.35
      : 0.95
    : 0;

  let phase: number;
  if (motion) {
    phase = motion.walkPhase + seedOffset * 0.55;
  } else {
    const prevPhase = typeof rig.userData.internalPhase === 'number' ? (rig.userData.internalPhase as number) : seedOffset;
    const freq = 2.6 + targetSpeedNorm * 7.8;
    phase = prevPhase + dt * freq;
    rig.userData.internalPhase = phase;
  }

  const prevMoveBlend = typeof rig.userData.moveBlend === 'number' ? (rig.userData.moveBlend as number) : targetSpeedNorm;
  const prevAttackBlend = typeof rig.userData.attackBlend === 'number' ? (rig.userData.attackBlend as number) : 0;
  const prevRoutBlend = typeof rig.userData.routedBlend === 'number' ? (rig.userData.routedBlend as number) : 0;

  const moveBlend = THREE.MathUtils.damp(prevMoveBlend, targetSpeedNorm, 9.5, dt);
  const attackBlend = THREE.MathUtils.damp(prevAttackBlend, status === 'engaging' ? 1 : 0, 10.5, dt);
  const routedBlend = THREE.MathUtils.damp(prevRoutBlend, status === 'routed' ? 1 : 0, 8.0, dt);

  rig.userData.moveBlend = moveBlend;
  rig.userData.attackBlend = attackBlend;
  rig.userData.routedBlend = routedBlend;

  rig.rotation.x = THREE.MathUtils.lerp(0, -Math.PI * 0.42, routedBlend);
  if (routedBlend > 0.85) return;

  const moveWeight = THREE.MathUtils.smoothstep(moveBlend, 0.0, 0.88);
  const strideAmp = THREE.MathUtils.lerp(0.02, 0.48 + Math.max(0, moveBlend - 0.88) * 0.14, moveWeight);
  const walkSin = Math.sin(phase);
  const legSwing = walkSin * strideAmp * (0.2 + 0.8 * moveWeight) + Math.sin(t * 1.3) * 0.02 * (1 - moveWeight);

  if (parts.legL && parts.legR) {
    parts.legL.rotation.x = legSwing;
    parts.legR.rotation.x = -legSwing;
  }
  if (parts.legBL && parts.legBR) {
    parts.legBL.rotation.x = -legSwing;
    parts.legBR.rotation.x = legSwing;
  }

  if (parts.wheelL && parts.wheelR) {
    if (typeof motion?.wheelAngle === 'number') {
      parts.wheelL.rotation.x = motion.wheelAngle;
      parts.wheelR.rotation.x = motion.wheelAngle;
    } else if (moveBlend > 0.05) {
      const spin = dt * (3.2 + moveBlend * 4.5);
      parts.wheelL.rotation.x += spin;
      parts.wheelR.rotation.x += spin;
    }
  }

  if (parts.prop) {
    parts.prop.rotation.z += dt * 26;
  }

  if (parts.trunk) {
    parts.trunk.rotation.x = Math.sin(t * 2.4) * (0.18 + 0.1 * moveWeight);
  }

  if (parts.throwingArm) {
    const targetThrow = attackBlend > 0.05 ? Math.sin(t * 4.2) * 0.55 * attackBlend : 0;
    parts.throwingArm.rotation.x = THREE.MathUtils.damp(parts.throwingArm.rotation.x, targetThrow, 10, dt);
  }

  if (parts.armR) {
    const idleArm = Math.sin(t * 1.6) * 0.04;
    const walkArm = -walkSin * 0.28 * moveWeight;
    const combatArm = -0.55 + Math.sin(t * 9.5) * 0.65;
    const moveArm = THREE.MathUtils.lerp(idleArm, walkArm, moveWeight);
    parts.armR.rotation.x = THREE.MathUtils.lerp(moveArm, combatArm, attackBlend);
  }

  if (parts.armL) {
    parts.armL.rotation.x = THREE.MathUtils.lerp(Math.sin(t * 1.4) * 0.03, walkSin * 0.18 * moveWeight, moveWeight);
  }

  if (parts.body) {
    const stepBob = Math.abs(walkSin) * 0.042 * moveWeight + Math.sin(t * 1.5) * 0.005 * (1 - moveWeight);
    parts.body.position.y = baseBodyY + stepBob;
    const marchLean = THREE.MathUtils.clamp(moveBlend * 0.085, 0, 0.14);
    parts.body.rotation.x = THREE.MathUtils.damp(parts.body.rotation.x, marchLean, 8.5, dt);
  }
}
