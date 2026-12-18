import * as THREE from 'three';
import { CapitalCity } from '../../../types';
import { POLITIES } from '../../../data/polities';
import { YearSnapshot } from '../../../services/historyEngine';
import {
  EARTH_RADIUS,
  latLonToSphere,
  orientObjectOnSphere,
} from '../../../utils/sphericalGeometry';
import { disposeSceneSubtree } from '../../../services/threeAssetRegistry';

export type ArchitecturalStyleId =
  | 'egyptian_monument'
  | 'roman_rotunda'
  | 'persian_apadana'
  | 'islamic_dome_minarets'
  | 'chinese_pagoda'
  | 'indian_temple'
  | 'mongol_ordo'
  | 'medieval_citadel';

export interface CapitalPickMeta {
  pickKind: 'capital';
  label: string;
  sublabel: string;
  coords: [number, number];
  capital: CapitalCity;
  styleId: ArchitecturalStyleId;
}

export interface PleiadesPickMeta {
  pickKind: 'ancient-place-instanced';
  places: Array<{ id: string; title: string; coords: [number, number]; placeType?: string }>;
}

const ARCH_STYLE_LABEL: Record<ArchitecturalStyleId, string> = {
  egyptian_monument: 'Ancient Egyptian Pyramid & Obelisk Reconstruction',
  roman_rotunda: 'Greco-Roman Colonnade & Domed Rotunda Silhouette',
  persian_apadana: 'Persian Apadana Columned Terrace Silhouette',
  islamic_dome_minarets: 'Islamic / Ottoman Imperial Dome & Minarets',
  chinese_pagoda: 'Imperial East Asian Tiered Pagoda Silhouette',
  indian_temple: 'South Asian Carved Shikhara Pavilion',
  mongol_ordo: 'Steppe Imperial Ordo / Grand Ger Compound',
  medieval_citadel: 'Fortified Citadel & Keep Silhouette',
};

export function resolveCapitalArchitectureStyle(
  capital: CapitalCity,
  polityId: string,
  ancientName: string
): ArchitecturalStyleId {
  const hint = `${capital.id} ${capital.name} ${ancientName} ${polityId} ${POLITIES[polityId]?.region || ''}`.toLowerCase();
  if (/egypt|memphis|thebes|alexandria|cairo|giza|mamluk/.test(hint) && /ancient|memphis|thebes|egypt/.test(hint)) {
    return 'egyptian_monument';
  }
  if (/ottoman|istanbul|constantinople_ottoman|baghdad|abbasid|umayyad|first_islamic|medina|damascus|cordoba|cairo|fatimid|seljuk|safavid|timurid|aq_qoyunlu|delhi|mughal/.test(hint)) {
    return 'islamic_dome_minarets';
  }
  if (/rome|roman|byzantine|constantinople|athens|greece|macedon|pella|carthage|sparta|corinth/.test(hint)) {
    return 'roman_rotunda';
  }
  if (/persia|achaemenid|persepolis|pasargadae|susa|parthian|sassanid|ctesiphon|ecbatana|cyrus/.test(hint)) {
    return 'persian_apadana';
  }
  if (/tang|han|ming|qing|song|qin|chang.?an|beijing|zhongdu|xian|nanjing|china|east_asia/.test(hint)) {
    return 'chinese_pagoda';
  }
  if (/maurya|gupta|pataliputra|indian|vijayanagara|maratha|chola|kashi|delhi|magadha/.test(hint)) {
    return 'indian_temple';
  }
  if (/mongol|karakorum|khanbaliq|steppe|golden_horde|chagatai|central_asia|xiongnu|gokturk/.test(hint)) {
    return 'mongol_ordo';
  }
  return 'medieval_citadel';
}

function buildCapitalMonumentMesh(
  style: ArchitecturalStyleId,
  accentHex: string,
  meta: CapitalPickMeta
): THREE.Group {
  const root = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.55,
    metalness: 0.15,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xe6dac0,
    roughness: 0.72,
    metalness: 0.08,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf4c44e,
    roughness: 0.3,
    metalness: 0.65,
    emissive: 0x3b2805,
    emissiveIntensity: 0.35,
  });

  // Base city pedestal disc on Earth's tangent plane
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.1, 0.25, 12), baseMat);
  plinth.position.y = 0.12;
  root.add(plinth);

  if (style === 'egyptian_monument') {
    const pyramid = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.35, 4), stoneMat);
    pyramid.position.set(-0.1, 0.9, 0);
    pyramid.rotation.y = Math.PI / 4;
    root.add(pyramid);

    const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 1.25, 4), goldMat);
    obelisk.position.set(0.55, 0.8, 0.25);
    root.add(obelisk);
  } else if (style === 'roman_rotunda') {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.65, 0.55, 12), stoneMat);
    drum.position.y = 0.52;
    root.add(drum);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.62, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      goldMat
    );
    dome.position.y = 0.8;
    root.add(dome);
  } else if (style === 'persian_apadana') {
    const terrace = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.35, 1.25), stoneMat);
    terrace.position.y = 0.4;
    root.add(terrace);
    const colGeo = new THREE.CylinderGeometry(0.08, 0.09, 0.65, 6);
    for (const [cx, cz] of [
      [-0.38, -0.38],
      [0.38, -0.38],
      [-0.38, 0.38],
      [0.38, 0.38],
    ]) {
      const col = new THREE.Mesh(colGeo, goldMat);
      col.position.set(cx, 0.88, cz);
      root.add(col);
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.14, 1.05), baseMat);
    roof.position.y = 1.25;
    root.add(roof);
  } else if (style === 'islamic_dome_minarets') {
    const mainBody = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.55, 0.85), stoneMat);
    mainBody.position.y = 0.52;
    root.add(mainBody);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 8), goldMat);
    dome.position.y = 0.92;
    root.add(dome);
    const minGeo = new THREE.CylinderGeometry(0.05, 0.08, 1.35, 8);
    for (const [mx, mz] of [
      [-0.55, -0.45],
      [0.55, 0.45],
    ]) {
      const m = new THREE.Mesh(minGeo, stoneMat);
      m.position.set(mx, 0.9, mz);
      root.add(m);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.28, 8), goldMat);
      tip.position.set(mx, 1.65, mz);
      root.add(tip);
    }
  } else if (style === 'chinese_pagoda') {
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.48 });
    for (let t = 0; t < 3; t++) {
      const s = 1 - t * 0.22;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.38 * s, 0.42 * s, 0.34, 8), stoneMat);
      body.position.y = 0.4 + t * 0.46;
      root.add(body);
      const eave = new THREE.Mesh(new THREE.ConeGeometry(0.75 * s, 0.24, 8), roofMat);
      eave.position.y = 0.62 + t * 0.46;
      root.add(eave);
    }
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.35, 6), goldMat);
    spire.position.y = 1.95;
    root.add(spire);
  } else if (style === 'indian_temple') {
    const sanctum = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.45, 0.85), stoneMat);
    sanctum.position.y = 0.45;
    root.add(sanctum);
    const shikhara = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.15, 6), baseMat);
    shikhara.position.y = 1.2;
    root.add(shikhara);
    const kalasha = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), goldMat);
    kalasha.position.y = 1.82;
    root.add(kalasha);
  } else if (style === 'mongol_ordo') {
    const gerBody = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.45, 12), stoneMat);
    gerBody.position.y = 0.45;
    root.add(gerBody);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.72, 0.42, 12), goldMat);
    roof.position.y = 0.88;
    root.add(roof);
  } else {
    // Medieval fortified keep
    const keep = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.82, 0.72), stoneMat);
    keep.position.y = 0.65;
    root.add(keep);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.55, 4), baseMat);
    roof.position.y = 1.32;
    roof.rotation.y = Math.PI / 4;
    root.add(roof);
  }

  root.traverse((obj) => {
    obj.userData = meta;
  });
  return root;
}

export interface CitiesMonumentsBuildResult {
  pickables: THREE.Object3D[];
}

const activeCapitalGroupEntries = new WeakMap<THREE.Group, Map<string, THREE.Group>>();

export function updateCapitalsOnGlobe(
  targetGroup: THREE.Group,
  snapshot: YearSnapshot,
  visible: boolean
): CitiesMonumentsBuildResult {
  targetGroup.visible = visible;
  const pickables: THREE.Object3D[] = [];
  if (!visible) return { pickables };

  let entryMap = activeCapitalGroupEntries.get(targetGroup);
  if (!entryMap) {
    entryMap = new Map<string, THREE.Group>();
    activeCapitalGroupEntries.set(targetGroup, entryMap);
  }

  const seenCaps = new Set<string>();
  const activeKeys = new Set<string>();

  for (const item of snapshot.activeCapitals) {
    if (seenCaps.has(item.capital.id)) continue;
    seenCaps.add(item.capital.id);

    const style = resolveCapitalArchitectureStyle(item.capital, item.polityId, item.ancientName);
    const key = `cap:${item.capital.id}:${item.polityId}:${style}`;
    activeKeys.add(key);

    const existing = entryMap.get(key);
    if (existing) {
      pickables.push(existing);
      continue;
    }

    const polity = POLITIES[item.polityId];
    const meta: CapitalPickMeta = {
      pickKind: 'capital',
      label: item.ancientName || item.capital.name,
      sublabel: `${polity?.name || 'State'} · ${ARCH_STYLE_LABEL[style]}`,
      coords: item.capital.coordinates,
      capital: item.capital,
      styleId: style,
    };

    const monument = buildCapitalMonumentMesh(style, polity?.color || '#d4a353', meta);
    orientObjectOnSphere(monument, item.capital.coordinates[0], item.capital.coordinates[1], EARTH_RADIUS + 0.25);
    targetGroup.add(monument);
    entryMap.set(key, monument);
    pickables.push(monument);
  }

  // Remove only capitals that no longer belong to the active year
  for (const [key, group] of entryMap.entries()) {
    if (!activeKeys.has(key)) {
      targetGroup.remove(group);
      disposeSceneSubtree(group);
      entryMap.delete(key);
    }
  }

  return { pickables };
}

/**
 * Renders Pleiades ancient cities & archaeological places using a single GPU InstancedMesh
 * so thousands of historical sites run at 60 FPS with O(1) click picking.
 */
export function buildPleiadesInstancedLayer(
  fc: GeoJSON.FeatureCollection
): {
  mesh: THREE.InstancedMesh;
  meta: PleiadesPickMeta;
} | null {
  const validPlaces: Array<{ id: string; title: string; coords: [number, number]; placeType?: string }> = [];
  for (const feat of fc.features) {
    if (!feat.geometry || feat.geometry.type !== 'Point') continue;
    const coords = feat.geometry.coordinates;
    if (!Array.isArray(coords) || coords.length < 2) continue;
    const [lng, lat] = coords;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const p = (feat.properties || {}) as Record<string, unknown>;
    const id = String(p.id || p.pleiadesId || '');
    const title = String(p.title || 'Ancient Site');
    if (!id) continue;
    validPlaces.push({
      id,
      title,
      coords: [lat, lng],
      placeType: typeof p.placeType === 'string' ? p.placeType : undefined,
    });
  }

  if (validPlaces.length === 0) return null;

  const geo = new THREE.CylinderGeometry(0.065, 0.088, 0.09, 6);
  // Shift cylinder base cleanly to origin along local +Y
  geo.translate(0, 0.045, 0);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xe6cf93,
    emissive: 0x6b4512,
    emissiveIntensity: 0.14,
    roughness: 0.72,
    metalness: 0.08,
    transparent: true,
    opacity: 0.82,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, validPlaces.length);
  const dummy = new THREE.Object3D();
  const upVec = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const quat = new THREE.Quaternion();

  for (let i = 0; i < validPlaces.length; i++) {
    const [lat, lng] = validPlaces[i].coords;
    latLonToSphere(lat, lng, EARTH_RADIUS + 0.28, pos);
    normal.copy(pos).normalize();
    quat.setFromUnitVectors(upVec, normal);
    dummy.position.copy(pos);
    dummy.quaternion.copy(quat);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.frustumCulled = false;
  mesh.computeBoundingSphere();

  const meta: PleiadesPickMeta = {
    pickKind: 'ancient-place-instanced',
    places: validPlaces,
  };
  mesh.userData = meta;
  return { mesh, meta };
}
