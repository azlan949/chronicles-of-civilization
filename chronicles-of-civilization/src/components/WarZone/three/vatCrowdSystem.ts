import * as THREE from 'three';
import { SideId, UnitCategory, UnitStatus } from '../../../types/warzone';
import { animateUnitRig, AnimatedRigParts, buildSingleUnitMesh3D } from './unitModels3d';

export type VATArchetypeKey =
  | 'infantry'
  | 'heavy_infantry'
  | 'spearmen'
  | 'archer'
  | 'musketeer'
  | 'cavalry'
  | 'heavy_cavalry'
  | 'horse_archer'
  | 'chariot'
  | 'elephant'
  | 'trebuchet'
  | 'cannon'
  | 'heavy_cannon'
  | 'armor'
  | 'naval'
  | 'air'
  | 'far_foot'
  | 'far_cavalry'
  | 'far_elephant'
  | 'far_siege';

export const VAT_CLIP_IDLE = 0;
export const VAT_CLIP_WALK = 1;
export const VAT_CLIP_CHARGE = 2;
export const VAT_CLIP_ATTACK = 3;

interface ClipSpec {
  id: number;
  startFrame: number;
  frameCount: number;
  durationSec: number;
  loop: boolean;
  speedNorm: number;
  status: UnitStatus;
  isMoving: boolean;
}

const CLIP_SPECS: ClipSpec[] = [
  { id: VAT_CLIP_IDLE, startFrame: 0, frameCount: 4, durationSec: 2.0, loop: true, speedNorm: 0, status: 'ready', isMoving: false },
  { id: VAT_CLIP_WALK, startFrame: 4, frameCount: 20, durationSec: 0.72, loop: true, speedNorm: 0.9, status: 'advancing', isMoving: true },
  { id: VAT_CLIP_CHARGE, startFrame: 24, frameCount: 16, durationSec: 0.52, loop: true, speedNorm: 1.4, status: 'flanking', isMoving: true },
  { id: VAT_CLIP_ATTACK, startFrame: 40, frameCount: 16, durationSec: 0.66, loop: true, speedNorm: 0.15, status: 'engaging', isMoving: false },
];

const TOTAL_FRAMES = 56;
// 16 floats (64 bytes) interleaved per instance matching cache-friendly gather patterns
export const VAT_INSTANCE_STRIDE = 16;

interface MeshVertexBinding {
  mesh: THREE.Mesh;
  startVert: number;
  vertCount: number;
  localPos: Float32Array;
  localNrm: Float32Array;
}

export interface BakedVATArchetype {
  key: VATArchetypeKey;
  baseGeometry: THREE.BufferGeometry;
  vertexCount: number;
  texWidth: number;
  texHeight: number;
  posTex: THREE.DataTexture;
  nrmTex: THREE.DataTexture;
  clipMeta: Float32Array;
  radius: number;
}

const ARCHETYPE_CACHE = new Map<VATArchetypeKey, BakedVATArchetype>();

const RED_MAIN_HEX = 0xb91c1c;
const RED_CLOTH_HEX = 0x991b1b;
const RED_TRIM_HEX = 0xfbbf24;

export function resolveVATArchetypeKey(unitTypeId: string, category: UnitCategory): VATArchetypeKey {
  const id = unitTypeId.toLowerCase();
  if (id.includes('elephant') || category === 'elephants') return 'elephant';
  if (id.includes('chariot') || category === 'chariots') return 'chariot';
  if (id.includes('horse_archers')) return 'horse_archer';
  if (id.includes('knights') || id.includes('cuirassiers')) return 'heavy_cavalry';
  if (category === 'cavalry') return 'cavalry';
  if (id.includes('trebuchet')) return 'trebuchet';
  if (id.includes('siege_cannon') || id === 'modern_artillery' || category === 'siege') {
    return 'heavy_cannon';
  }
  if (category === 'artillery') return 'cannon';
  if (category === 'armor') return 'armor';
  if (category === 'naval') return 'naval';
  if (category === 'air') return 'air';
  if (category === 'ranged') return 'archer';
  if (category === 'spearmen') return 'spearmen';
  if (id.includes('musketeer') || id === 'modern_infantry') return 'musketeer';
  if (id.includes('heavy_infantry') || id === 'ancient_infantry') return 'heavy_infantry';
  return 'infantry';
}

export function resolveFarLODArchetypeKey(fullKey: VATArchetypeKey): VATArchetypeKey {
  if (fullKey === 'elephant') return 'far_elephant';
  if (fullKey === 'cavalry' || fullKey === 'heavy_cavalry' || fullKey === 'horse_archer' || fullKey === 'chariot') {
    return 'far_cavalry';
  }
  if (
    fullKey === 'trebuchet' ||
    fullKey === 'cannon' ||
    fullKey === 'heavy_cannon' ||
    fullKey === 'armor' ||
    fullKey === 'naval' ||
    fullKey === 'air'
  ) {
    return 'far_siege';
  }
  return 'far_foot';
}

function buildLowPolyFarRig(kind: 'far_foot' | 'far_cavalry' | 'far_elephant' | 'far_siege'): THREE.Group {
  const root = new THREE.Group();
  const mainMat = new THREE.MeshLambertMaterial({ color: RED_MAIN_HEX });
  const trimMat = new THREE.MeshLambertMaterial({ color: RED_TRIM_HEX });
  const armorMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });
  const skinMat = new THREE.MeshLambertMaterial({ color: 0xe2b89b });
  const horseMat = new THREE.MeshLambertMaterial({ color: 0x78350f });
  const woodMat = new THREE.MeshLambertMaterial({ color: 0x6b4423 });

  if (kind === 'far_foot') {
    const legL = new THREE.Group();
    legL.position.set(-0.11, 0.42, 0);
    const lMesh = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.42, 0.15), armorMat);
    lMesh.position.y = -0.21;
    legL.add(lMesh);

    const legR = new THREE.Group();
    legR.position.set(0.11, 0.42, 0);
    const rMesh = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.42, 0.15), armorMat);
    rMesh.position.y = -0.21;
    legR.add(rMesh);

    const body = new THREE.Group();
    body.position.set(0, 0.44, 0);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.24), mainMat);
    torso.position.y = 0.25;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), armorMat);
    head.position.y = 0.65;

    const armL = new THREE.Group();
    armL.position.set(-0.27, 0.34, 0.08);
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 0.38), trimMat);
    armL.add(shield);

    const armR = new THREE.Group();
    armR.position.set(0.27, 0.34, 0.16);
    const weapon = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.55, 0.08), armorMat);
    weapon.rotation.x = Math.PI * 0.28;
    armR.add(weapon);

    body.add(torso, head, armL, armR);
    root.add(legL, legR, body);
    root.userData.animParts = { legL, legR, armL, armR, body } satisfies AnimatedRigParts;
    return root;
  }

  if (kind === 'far_cavalry') {
    const body = new THREE.Group();
    body.position.y = 0.68;
    const horse = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 1.15), horseMat);
    horse.position.y = 0.12;
    const hHead = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.36, 0.34), horseMat);
    hHead.rotation.x = 0.4;
    hHead.position.set(0, 0.48, 0.62);
    const rider = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.58, 0.24), mainMat);
    rider.position.set(0, 0.62, -0.04);
    const rHelm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), trimMat);
    rHelm.position.set(0, 1.0, -0.04);
    const armR = new THREE.Group();
    armR.position.set(0.22, 0.72, 0.22);
    const lance = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 1.4), woodMat);
    armR.add(lance);
    body.add(horse, hHead, rider, rHelm, armR);

    const makeLeg = (x: number, z: number) => {
      const g = new THREE.Group();
      g.position.set(x, 0.58, z);
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.54, 0.11), horseMat);
      m.position.y = -0.27;
      g.add(m);
      root.add(g);
      return g;
    };
    const legL = makeLeg(-0.16, 0.38);
    const legR = makeLeg(0.16, 0.38);
    const legBL = makeLeg(-0.16, -0.38);
    const legBR = makeLeg(0.16, -0.38);
    root.add(body);
    root.userData.animParts = { legL, legR, legBL, legBR, armR, body } satisfies AnimatedRigParts;
    return root;
  }

  if (kind === 'far_elephant') {
    const body = new THREE.Group();
    body.position.y = 1.05;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.88, 1.55), new THREE.MeshLambertMaterial({ color: 0x6b7280 }));
    torso.position.y = 0.12;
    const howdah = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.44, 0.72), mainMat);
    howdah.position.set(0, 0.78, -0.08);
    const trunk = new THREE.Group();
    trunk.position.set(0, 0.15, 0.96);
    const tMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.65, 0.18), new THREE.MeshLambertMaterial({ color: 0x6b7280 }));
    tMesh.position.y = -0.25;
    trunk.add(tMesh);
    body.add(torso, howdah, trunk);
    const makeLeg = (x: number, z: number) => {
      const g = new THREE.Group();
      g.position.set(x, 0.82, z);
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.82, 0.24), new THREE.MeshLambertMaterial({ color: 0x6b7280 }));
      m.position.y = -0.4;
      g.add(m);
      root.add(g);
      return g;
    };
    const legL = makeLeg(-0.3, 0.5);
    const legR = makeLeg(0.3, 0.5);
    const legBL = makeLeg(-0.3, -0.5);
    const legBR = makeLeg(0.3, -0.5);
    root.add(body);
    root.userData.animParts = { legL, legR, legBL, legBR, trunk, body } satisfies AnimatedRigParts;
    return root;
  }

  // far_siege
  const body = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.35, 1.25), woodMat);
  base.position.y = 0.28;
  const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 1.05), skinMat);
  barrel.material = trimMat;
  barrel.position.set(0, 0.55, 0.25);
  body.add(base, barrel);
  const wheelL = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.1, 6), mainMat);
  wheelL.rotation.z = Math.PI / 2;
  wheelL.position.set(-0.48, 0.28, 0);
  const wheelR = wheelL.clone();
  wheelR.position.x = 0.48;
  root.add(body, wheelL, wheelR);
  root.userData.animParts = { wheelL, wheelR, body } satisfies AnimatedRigParts;
  return root;
}

function createCanonicalTemplate(key: VATArchetypeKey): THREE.Group {
  if (key === 'far_foot' || key === 'far_cavalry' || key === 'far_elephant' || key === 'far_siege') {
    return buildLowPolyFarRig(key);
  }
  const map: Record<Exclude<VATArchetypeKey, 'far_foot' | 'far_cavalry' | 'far_elephant' | 'far_siege'>, [string, UnitCategory]> = {
    infantry: ['ancient_infantry_light', 'infantry'],
    heavy_infantry: ['ancient_infantry', 'infantry'],
    spearmen: ['ancient_spearmen', 'spearmen'],
    archer: ['ancient_archers', 'ranged'],
    musketeer: ['musketeers', 'infantry'],
    cavalry: ['ancient_cavalry', 'cavalry'],
    heavy_cavalry: ['medieval_knights', 'cavalry'],
    horse_archer: ['horse_archers', 'cavalry'],
    chariot: ['ancient_chariots', 'chariots'],
    elephant: ['ancient_elephants', 'elephants'],
    trebuchet: ['trebuchets', 'siege'],
    cannon: ['field_cannons', 'artillery'],
    heavy_cannon: ['siege_cannons', 'siege'],
    armor: ['tanks', 'armor'],
    naval: ['trireme', 'naval'],
    air: ['recon_plane', 'air'],
  };
  const [uid, cat] = map[key];
  return buildSingleUnitMesh3D(uid, cat, 'red');
}

function getMeshFactionMask(mesh: THREE.Mesh): { mask: number; r: number; g: number; b: number } {
  const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  const col = (mat as THREE.MeshStandardMaterial)?.color;
  if (!col) return { mask: 0, r: 0.7, g: 0.7, b: 0.7 };
  const hex = col.getHex();
  if (hex === RED_MAIN_HEX || hex === RED_CLOTH_HEX) {
    return { mask: 1.0, r: 1, g: 1, b: 1 };
  }
  if (hex === RED_TRIM_HEX) {
    return { mask: 0.5, r: 1, g: 1, b: 1 };
  }
  return { mask: 0.0, r: col.r, g: col.g, b: col.b };
}

/**
 * Lazily bakes a procedural soldier archetype into WebGL2 Float32 DataTextures (positions + normals)
 * across 4 clips (idle, walk, charge, attack) in < 2ms, cached globally for reuse across turns.
 */
export function getOrBakeVATArchetype(key: VATArchetypeKey): BakedVATArchetype {
  const cached = ARCHETYPE_CACHE.get(key);
  if (cached) return cached;

  const rig = createCanonicalTemplate(key);
  rig.updateMatrixWorld(true);

  const bindings: MeshVertexBinding[] = [];
  let totalVerts = 0;

  rig.traverse((node) => {
    if (!(node instanceof THREE.Mesh) || !node.geometry?.attributes?.position) return;
    const rawGeo = node.geometry.index ? node.geometry.toNonIndexed() : node.geometry;
    const posAttr = rawGeo.getAttribute('position');
    let nrmAttr = rawGeo.getAttribute('normal');
    if (!nrmAttr) {
      rawGeo.computeVertexNormals();
      nrmAttr = rawGeo.getAttribute('normal');
    }
    const vertCount = posAttr.count;
    const localPos = new Float32Array(vertCount * 3);
    const localNrm = new Float32Array(vertCount * 3);
    for (let i = 0; i < vertCount; i++) {
      localPos[i * 3] = posAttr.getX(i);
      localPos[i * 3 + 1] = posAttr.getY(i);
      localPos[i * 3 + 2] = posAttr.getZ(i);
      localNrm[i * 3] = nrmAttr.getX(i);
      localNrm[i * 3 + 1] = nrmAttr.getY(i);
      localNrm[i * 3 + 2] = nrmAttr.getZ(i);
    }
    if (rawGeo !== node.geometry) rawGeo.dispose();

    bindings.push({
      mesh: node,
      startVert: totalVerts,
      vertCount,
      localPos,
      localNrm,
    });
    totalVerts += vertCount;
  });

  // Allocate RGBA32F position & normal animation atlas
  const texelsNeeded = Math.max(1, totalVerts * TOTAL_FRAMES);
  const texWidth = Math.min(2048, Math.max(128, Math.pow(2, Math.ceil(Math.log2(Math.min(2048, totalVerts))))));
  const texHeight = Math.ceil(texelsNeeded / texWidth);

  const posAtlas = new Float32Array(texWidth * texHeight * 4);
  const nrmAtlas = new Float32Array(texWidth * texHeight * 4);

  // Build base template BufferGeometry (position/normal placeholders overwritten in vertex shader + vertex colors + aVid + aFaction)
  const basePos = new Float32Array(totalVerts * 3);
  const baseNrm = new Float32Array(totalVerts * 3);
  const baseCol = new Float32Array(totalVerts * 3);
  const aVid = new Float32Array(totalVerts);
  const aFaction = new Float32Array(totalVerts);

  const tmpV = new THREE.Vector3();
  const tmpN = new THREE.Vector3();
  const nrmMat = new THREE.Matrix3();
  let maxRadius = 0.65;

  // Fill static vertex attributes at neutral bind pose (f=0 attributes)
  for (const b of bindings) {
    const { mask, r, g, b: blue } = getMeshFactionMask(b.mesh);
    nrmMat.getNormalMatrix(b.mesh.matrixWorld);
    for (let i = 0; i < b.vertCount; i++) {
      const gIdx = b.startVert + i;
      tmpV.set(b.localPos[i * 3], b.localPos[i * 3 + 1], b.localPos[i * 3 + 2]).applyMatrix4(b.mesh.matrixWorld);
      tmpN.set(b.localNrm[i * 3], b.localNrm[i * 3 + 1], b.localNrm[i * 3 + 2]).applyMatrix3(nrmMat).normalize();

      basePos[gIdx * 3] = tmpV.x;
      basePos[gIdx * 3 + 1] = tmpV.y;
      basePos[gIdx * 3 + 2] = tmpV.z;
      baseNrm[gIdx * 3] = tmpN.x;
      baseNrm[gIdx * 3 + 1] = tmpN.y;
      baseNrm[gIdx * 3 + 2] = tmpN.z;
      baseCol[gIdx * 3] = r;
      baseCol[gIdx * 3 + 1] = g;
      baseCol[gIdx * 3 + 2] = blue;
      aVid[gIdx] = gIdx;
      aFaction[gIdx] = mask;

      const rad = Math.hypot(tmpV.x, tmpV.z);
      if (rad > maxRadius) maxRadius = rad;
    }
  }

  // Bake each clip frame deterministically via animateUnitRig
  const parts = rig.userData.animParts as AnimatedRigParts | undefined;
  for (const clip of CLIP_SPECS) {
    // Snap damped blend states before sampling frames cleanly
    rig.userData.moveBlend = clip.speedNorm;
    rig.userData.attackBlend = clip.id === VAT_CLIP_ATTACK ? 1 : 0;
    rig.userData.routedBlend = 0;
    for (let w = 0; w < 10; w++) {
      animateUnitRig(rig, 0, 0, clip.status, clip.isMoving, {
        walkPhase: 0,
        wheelAngle: 0,
        speedNorm: clip.speedNorm,
        dt: 0.05,
      });
    }

    for (let f = 0; f < clip.frameCount; f++) {
      const u = f / clip.frameCount;
      const walkPhase = u * Math.PI * 2;
      const wheelAngle = u * Math.PI * 2;
      // Match combatArm period sin(t * 9.5) seamlessly over 1 cycle on Attack clip
      const attackT = clip.id === VAT_CLIP_ATTACK ? (u * Math.PI * 2) / 9.5 : u * clip.durationSec;

      if (parts?.wheelL && parts?.wheelR) {
        parts.wheelL.rotation.x = wheelAngle;
        parts.wheelR.rotation.x = wheelAngle;
      }
      animateUnitRig(rig, attackT, 0, clip.status, clip.isMoving, {
        walkPhase,
        wheelAngle,
        speedNorm: clip.speedNorm,
        dt: 1 / 30,
      });
      rig.updateMatrixWorld(true);

      const frameRow = clip.startFrame + f;
      for (const b of bindings) {
        nrmMat.getNormalMatrix(b.mesh.matrixWorld);
        for (let i = 0; i < b.vertCount; i++) {
          const gIdx = b.startVert + i;
          tmpV.set(b.localPos[i * 3], b.localPos[i * 3 + 1], b.localPos[i * 3 + 2]).applyMatrix4(b.mesh.matrixWorld);
          tmpN.set(b.localNrm[i * 3], b.localNrm[i * 3 + 1], b.localNrm[i * 3 + 2]).applyMatrix3(nrmMat).normalize();

          const texIdx = frameRow * totalVerts + gIdx;
          const off = texIdx * 4;
          posAtlas[off] = tmpV.x;
          posAtlas[off + 1] = tmpV.y;
          posAtlas[off + 2] = tmpV.z;
          posAtlas[off + 3] = 1;

          nrmAtlas[off] = tmpN.x;
          nrmAtlas[off + 1] = tmpN.y;
          nrmAtlas[off + 2] = tmpN.z;
          nrmAtlas[off + 3] = 0;
        }
      }
    }
  }

  // Strip local arrays from temporary template rig
  if (key.startsWith('far_')) {
    rig.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (!Array.isArray(obj.material)) obj.material.dispose();
      }
    });
  }

  const posTex = new THREE.DataTexture(posAtlas, texWidth, texHeight, THREE.RGBAFormat, THREE.FloatType);
  posTex.minFilter = THREE.NearestFilter;
  posTex.magFilter = THREE.NearestFilter;
  posTex.wrapS = THREE.ClampToEdgeWrapping;
  posTex.wrapT = THREE.ClampToEdgeWrapping;
  posTex.generateMipmaps = false;
  posTex.needsUpdate = true;

  const nrmTex = new THREE.DataTexture(nrmAtlas, texWidth, texHeight, THREE.RGBAFormat, THREE.FloatType);
  nrmTex.minFilter = THREE.NearestFilter;
  nrmTex.magFilter = THREE.NearestFilter;
  nrmTex.wrapS = THREE.ClampToEdgeWrapping;
  nrmTex.wrapT = THREE.ClampToEdgeWrapping;
  nrmTex.generateMipmaps = false;
  nrmTex.needsUpdate = true;

  const baseGeometry = new THREE.BufferGeometry();
  baseGeometry.setAttribute('position', new THREE.BufferAttribute(basePos, 3));
  baseGeometry.setAttribute('normal', new THREE.BufferAttribute(baseNrm, 3));
  baseGeometry.setAttribute('color', new THREE.BufferAttribute(baseCol, 3));
  baseGeometry.setAttribute('aVid', new THREE.BufferAttribute(aVid, 1));
  baseGeometry.setAttribute('aFaction', new THREE.BufferAttribute(aFaction, 1));
  baseGeometry.computeBoundingSphere();

  const clipMeta = new Float32Array(CLIP_SPECS.length * 4);
  CLIP_SPECS.forEach((c, i) => {
    clipMeta[i * 4] = c.startFrame;
    clipMeta[i * 4 + 1] = c.frameCount;
    clipMeta[i * 4 + 2] = c.loop ? 1 : 0;
    clipMeta[i * 4 + 3] = 1 / c.durationSec;
  });

  const baked: BakedVATArchetype = {
    key,
    baseGeometry,
    vertexCount: totalVerts,
    texWidth,
    texHeight,
    posTex,
    nrmTex,
    clipMeta,
    radius: maxRadius,
  };
  ARCHETYPE_CACHE.set(key, baked);
  return baked;
}

const VAT_COMMON_VERTEX = /* glsl */ `
precision highp sampler2D;

uniform highp sampler2D vatPosTex;
uniform highp sampler2D vatNrmTex;
uniform int vatTexWidth;
uniform int vatVertexCount;
uniform vec4 vatClips[4];

attribute float aVid;
attribute float aFaction;
attribute vec4 iXform; // worldX, worldY, worldZ, yaw
attribute vec4 iAnim;  // clipIdx, phase01, scale, isBlueFlag
attribute vec4 iState; // prevClipIdx, blendWeight, routWeight, tintStrength
attribute vec4 iTint;  // mainRGB.xyz, trimMix

vec4 vatFetchTexel(highp sampler2D tex, int index) {
  int y = index / vatTexWidth;
  return texelFetch(tex, ivec2(index - y * vatTexWidth, y), 0);
}

void vatSampleFramePair(int clipIdx, float phase01, int vid, out vec3 outPos, out vec3 outNrm) {
  vec4 c = vatClips[clamp(clipIdx, 0, 3)];
  float fc = max(c.y, 1.0);
  float t = fract(phase01) * fc;
  float i0 = floor(t);
  float a = t - i0;
  float i1 = c.z > 0.5 ? mod(i0 + 1.0, fc) : min(i0 + 1.0, fc - 1.0);
  int f0 = int(c.x + i0);
  int f1 = int(c.x + i1);
  int idx0 = f0 * vatVertexCount + vid;
  int idx1 = f1 * vatVertexCount + vid;

  vec3 p0 = vatFetchTexel(vatPosTex, idx0).xyz;
  vec3 p1 = vatFetchTexel(vatPosTex, idx1).xyz;
  outPos = mix(p0, p1, a);

  vec3 n0 = vatFetchTexel(vatNrmTex, idx0).xyz;
  vec3 n1 = vatFetchTexel(vatNrmTex, idx1).xyz;
  outNrm = normalize(mix(n0, n1, a));
}

void vatEvaluateInstance(out vec3 wPos, out vec3 wNrm) {
  int vid = int(aVid + 0.5);
  int clipCur = int(iAnim.x + 0.5);
  float phase01 = iAnim.y;

  vec3 pos, nrm;
  vatSampleFramePair(clipCur, phase01, vid, pos, nrm);

  float blendW = iState.y;
  if (blendW > 0.01 && blendW < 0.99) {
    int clipPrev = int(iState.x + 0.5);
    vec3 pPrev, nPrev;
    vatSampleFramePair(clipPrev, phase01, vid, pPrev, nPrev);
    pos = mix(pPrev, pos, blendW);
    nrm = normalize(mix(nPrev, nrm, blendW));
  }

  // Rout collapse pitch backward (-75 deg around local X)
  float routW = iState.z;
  if (routW > 0.01) {
    float rx = -1.32 * routW;
    float sr = sin(rx), cr = cos(rx);
    pos = vec3(pos.x, cr * pos.y - sr * pos.z, sr * pos.y + cr * pos.z);
    nrm = vec3(nrm.x, cr * nrm.y - sr * nrm.z, sr * nrm.y + cr * nrm.z);
  }

  // Uniform scale + Three.js +Y yaw rotation (forward = +Z matching handle.group.rotation.y = yaw!)
  pos *= max(0.2, iAnim.z);
  float sy = sin(iXform.w), cy = cos(iXform.w);
  wPos = vec3(cy * pos.x + sy * pos.z, pos.y, -sy * pos.x + cy * pos.z) + iXform.xyz;
  wNrm = vec3(cy * nrm.x + sy * nrm.z, nrm.y, -sy * nrm.x + cy * nrm.z);
}
`;

function createVATLambertMaterial(baked: BakedVATArchetype): {
  material: THREE.MeshLambertMaterial;
  depthMaterial: THREE.MeshDepthMaterial;
} {
  const uniforms = {
    vatPosTex: { value: baked.posTex },
    vatNrmTex: { value: baked.nrmTex },
    vatTexWidth: { value: baked.texWidth },
    vatVertexCount: { value: baked.vertexCount },
    vatClips: { value: baked.clipMeta },
  };

  const material = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    vertexColors: true,
  });

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader =
      VAT_COMMON_VERTEX +
      `\nvarying float vVatFaction;\nvarying vec3 vVatMain;\nvarying vec3 vVatTrim;\n` +
      shader.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          `vec3 _vatPos, _vatNrm;\n  vatEvaluateInstance(_vatPos, _vatNrm);\n  vec3 objectNormal = _vatNrm;\n  vVatFaction = aFaction;\n  vVatMain = iTint.rgb;\n  vVatTrim = mix(vec3(0.96, 0.56, 0.02), vec3(0.32, 0.56, 0.96), iTint.w);`
        )
        .replace('#include <begin_vertex>', `  vec3 transformed = _vatPos;`);

    shader.fragmentShader =
      `varying float vVatFaction;\nvarying vec3 vVatMain;\nvarying vec3 vVatTrim;\n` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (vVatFaction > 0.75) {
          diffuseColor.rgb = vVatMain;
        } else if (vVatFaction > 0.25) {
          diffuseColor.rgb = vVatTrim;
        }`
      );
  };
  material.customProgramCacheKey = () => `vat_lambert_${baked.key}`;

  const depthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depthMaterial.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader =
      VAT_COMMON_VERTEX +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `vec3 _vatPos, _vatNrm;\n  vatEvaluateInstance(_vatPos, _vatNrm);\n  vec3 transformed = _vatPos;`
      );
  };
  depthMaterial.customProgramCacheKey = () => `vat_depth_${baked.key}`;

  return { material, depthMaterial };
}

/**
 * Disposes an InstancedBufferGeometry safely WITHOUT deleting shared base attributes owned by BakedVATArchetype.
 */
function disposeInstancedKeepingShared(geom: THREE.InstancedBufferGeometry): void {
  const owned = new Set(['iXform', 'iAnim', 'iState', 'iTint']);
  geom.setIndex(null);
  for (const attr of Object.keys(geom.attributes)) {
    if (!owned.has(attr)) {
      geom.deleteAttribute(attr);
    }
  }
  geom.dispose();
}

export class VATArchetypePool {
  public readonly baked: BakedVATArchetype;
  public readonly mesh: THREE.Mesh;
  public readonly isFarTier: boolean;
  private capacity = 0;
  private count = 0;
  private data!: Float32Array;
  private buffer!: THREE.InstancedInterleavedBuffer;
  private geom!: THREE.InstancedBufferGeometry;
  private readonly material: THREE.MeshLambertMaterial;
  private readonly depthMaterial: THREE.MeshDepthMaterial;

  constructor(key: VATArchetypeKey, initialCap: number, castShadows: boolean, isFarTier: boolean) {
    this.baked = getOrBakeVATArchetype(key);
    this.isFarTier = isFarTier;
    const mats = createVATLambertMaterial(this.baked);
    this.material = mats.material;
    this.depthMaterial = mats.depthMaterial;

    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.material);
    this.mesh.customDepthMaterial = this.depthMaterial;
    this.mesh.castShadow = !isFarTier && castShadows;
    this.mesh.receiveShadow = !isFarTier && castShadows;
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.name = `vat_crowd_${key}`;

    this.ensureCapacity(Math.max(32, initialCap));
    this.mesh.visible = false;
  }

  private ensureCapacity(req: number): void {
    if (req <= this.capacity) return;
    const nextCap = Math.max(req, this.capacity * 2, 64);
    const prev = this.data;
    this.data = new Float32Array(nextCap * VAT_INSTANCE_STRIDE);
    if (prev && this.count > 0) {
      this.data.set(prev.subarray(0, this.count * VAT_INSTANCE_STRIDE));
    }
    this.capacity = nextCap;

    if (this.geom) {
      disposeInstancedKeepingShared(this.geom);
    }

    this.buffer = new THREE.InstancedInterleavedBuffer(this.data, VAT_INSTANCE_STRIDE);
    this.buffer.setUsage(THREE.DynamicDrawUsage);

    const g = new THREE.InstancedBufferGeometry();
    for (const [name, attr] of Object.entries(this.baked.baseGeometry.attributes)) {
      g.setAttribute(name, attr);
    }
    g.setAttribute('iXform', new THREE.InterleavedBufferAttribute(this.buffer, 4, 0));
    g.setAttribute('iAnim', new THREE.InterleavedBufferAttribute(this.buffer, 4, 4));
    g.setAttribute('iState', new THREE.InterleavedBufferAttribute(this.buffer, 4, 8));
    g.setAttribute('iTint', new THREE.InterleavedBufferAttribute(this.buffer, 4, 12));
    g.instanceCount = this.count;
    this.geom = g;

    this.mesh.geometry = g;
  }

  public beginFrame(): void {
    this.count = 0;
  }

  public pushInstance(
    wx: number,
    wy: number,
    wz: number,
    yaw: number,
    clipIdx: number,
    phase01: number,
    scale: number,
    prevClipIdx: number,
    blendWeight: number,
    routWeight: number,
    side: SideId
  ): void {
    if (this.count >= this.capacity) {
      this.ensureCapacity(this.count + 64);
    }
    const o = this.count * VAT_INSTANCE_STRIDE;
    const d = this.data;
    d[o] = wx;
    d[o + 1] = wy;
    d[o + 2] = wz;
    d[o + 3] = yaw;

    d[o + 4] = clipIdx;
    d[o + 5] = phase01;
    d[o + 6] = scale;
    d[o + 7] = side === 'blue' ? 1 : 0;

    d[o + 8] = prevClipIdx;
    d[o + 9] = blendWeight;
    d[o + 10] = routWeight;
    d[o + 11] = 1;

    if (side === 'red') {
      // Linear-sRGB approx of #b91c1c
      d[o + 12] = 0.485;
      d[o + 13] = 0.012;
      d[o + 14] = 0.012;
      d[o + 15] = 0;
    } else {
      // Linear-sRGB approx of #1d4ed8
      d[o + 12] = 0.014;
      d[o + 13] = 0.076;
      d[o + 14] = 0.686;
      d[o + 15] = 1;
    }
    this.count++;
  }

  public commitFrame(castShadows: boolean): number {
    this.geom.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    this.mesh.castShadow = !this.isFarTier && castShadows;
    if (this.count > 0) {
      this.buffer.clearUpdateRanges();
      this.buffer.addUpdateRange(0, this.count * VAT_INSTANCE_STRIDE);
      this.buffer.needsUpdate = true;
    }
    return this.count;
  }

  public dispose(): void {
    if (this.geom) disposeInstancedKeepingShared(this.geom);
    this.material.dispose();
    this.depthMaterial.dispose();
    this.mesh.parent?.remove(this.mesh);
  }
}

export class VATCrowdRenderer {
  public readonly group = new THREE.Group();
  private readonly pools = new Map<VATArchetypeKey, VATArchetypePool>();

  constructor() {
    this.group.name = 'vat_crowd_layer';
  }

  public prewarmArchetype(archetype: VATArchetypeKey, castShadows: boolean): void {
    const keys: Array<[VATArchetypeKey, boolean]> = [
      [archetype, false],
      [resolveFarLODArchetypeKey(archetype), true],
    ];
    for (const [k, isFar] of keys) {
      if (!this.pools.has(k)) {
        const pool = new VATArchetypePool(k, 64, castShadows, isFar);
        this.pools.set(k, pool);
        this.group.add(pool.mesh);
      }
    }
  }

  public beginFrame(): void {
    for (const p of this.pools.values()) {
      p.beginFrame();
    }
  }

  public pushSoldier(
    archetype: VATArchetypeKey,
    isFarTier: boolean,
    wx: number,
    wy: number,
    wz: number,
    yaw: number,
    clipIdx: number,
    phase01: number,
    scale: number,
    prevClipIdx: number,
    blendWeight: number,
    routWeight: number,
    side: SideId,
    castShadows: boolean
  ): void {
    const key = isFarTier ? resolveFarLODArchetypeKey(archetype) : archetype;
    let pool = this.pools.get(key);
    if (!pool) {
      pool = new VATArchetypePool(key, 64, castShadows, isFarTier);
      this.pools.set(key, pool);
      this.group.add(pool.mesh);
    }
    pool.pushInstance(wx, wy, wz, yaw, clipIdx, phase01, scale, prevClipIdx, blendWeight, routWeight, side);
  }

  public commitFrame(castShadows: boolean): { medCount: number; farCount: number; activePools: number } {
    let medCount = 0;
    let farCount = 0;
    let activePools = 0;
    for (const pool of this.pools.values()) {
      const c = pool.commitFrame(castShadows);
      if (c > 0) {
        activePools++;
        if (pool.isFarTier) farCount += c;
        else medCount += c;
      }
    }
    return { medCount, farCount, activePools };
  }

  public dispose(): void {
    for (const pool of this.pools.values()) {
      pool.dispose();
    }
    this.pools.clear();
  }
}
