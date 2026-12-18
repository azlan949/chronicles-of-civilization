import * as THREE from 'three';
import { Battle, HistoricalEvent, WikidataBattleRecord } from '../../../types';
import { YearSnapshot } from '../../../services/historyEngine';
import {
  buildGreatCircleArcPoints,
  EARTH_RADIUS,
  latLonToSphere,
  orientObjectOnSphere,
} from '../../../utils/sphericalGeometry';
import {
  disposeSceneSubtree,
  getOrCreateSharedGeometry,
  getOrCreateSharedMaterial,
} from '../../../services/threeAssetRegistry';
import { getIndexedWikidataBattlesForYear } from '../../../services/historicalDataService';

export interface BattlePickMeta {
  pickKind: 'curated-battle' | 'event';
  label: string;
  sublabel: string;
  coords: [number, number];
  battle?: Battle;
  event?: HistoricalEvent;
}

export interface WikidataBattleInstancedMeta {
  pickKind: 'wikidata-battle-instanced';
  battles: Array<{
    record: WikidataBattleRecord;
    dispCoords: [number, number];
  }>;
}

export interface BattlesEventsGlobeResult {
  pickables: THREE.Object3D[];
  activeWikidataBattles: Array<{ record: WikidataBattleRecord; dispCoords: [number, number] }>;
  animatedCampaignBeads: Array<{ mesh: THREE.Mesh; curve: THREE.CatmullRomCurve3; phase: number }>;
  selectionHalo?: THREE.Mesh;
}

function buildCuratedBattleBeacon(battle: Battle): THREE.Group {
  const grp = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.45,
    roughness: 0.45,
  });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xfca5a5,
    emissive: 0xef4444,
    emissiveIntensity: 0.35,
    metalness: 0.55,
    roughness: 0.25,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.58, 0.28, 8), baseMat);
  base.position.y = 0.14;
  grp.add(base);

  const spire = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), bladeMat);
  spire.position.y = 0.78;
  spire.scale.set(0.75, 1.55, 0.75);
  grp.add(spire);

  const meta: BattlePickMeta = {
    pickKind: 'curated-battle',
    label: `⚔ ${battle.name}`,
    sublabel: `${battle.dateString}${battle.outcome ? ` · ${battle.outcome}` : ''}`,
    coords: battle.coordinates,
    battle,
  };
  grp.traverse((o) => {
    o.userData = meta;
  });
  return grp;
}

function buildEventStarMarker(ev: HistoricalEvent): THREE.Group {
  const grp = new THREE.Group();
  const starMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xb45309,
    emissiveIntensity: 0.4,
    metalness: 0.45,
    roughness: 0.3,
  });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.24, 0.65, 6), starMat);
  stem.position.y = 0.32;
  grp.add(stem);

  const crown = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), starMat);
  crown.position.y = 0.8;
  grp.add(crown);

  const meta: BattlePickMeta = {
    pickKind: 'event',
    label: `★ ${ev.name}`,
    sublabel: ev.dateString,
    coords: ev.coordinates!,
    event: ev,
  };
  grp.traverse((o) => {
    o.userData = meta;
  });
  return grp;
}

const MAX_WIKIDATA_INSTANCES = 160;

interface PersistentBattleLayerState {
  curatedMap: Map<string, THREE.Group>;
  eventMap: Map<string, THREE.Group>;
  campaignMap: Map<string, { tube: THREE.Mesh; bead: THREE.Mesh; curve: THREE.CatmullRomCurve3; phase: number }>;
  instancedMesh: THREE.InstancedMesh | null;
  haloMesh: THREE.Mesh | null;
}

const persistentLayerStates = new WeakMap<THREE.Group, PersistentBattleLayerState>();

function getOrCreateLayerState(group: THREE.Group): PersistentBattleLayerState {
  let state = persistentLayerStates.get(group);
  if (!state) {
    state = {
      curatedMap: new Map(),
      eventMap: new Map(),
      campaignMap: new Map(),
      instancedMesh: null,
      haloMesh: null,
    };
    persistentLayerStates.set(group, state);
  }
  return state;
}

const sharedDummy = new THREE.Object3D();
const sharedUpVec = new THREE.Vector3(0, 1, 0);
const sharedPosVec = new THREE.Vector3();
const sharedNormVec = new THREE.Vector3();
const sharedQuat = new THREE.Quaternion();

export function updateBattlesEventsCampaignsOnGlobe(
  battlesGroup: THREE.Group,
  eventsGroup: THREE.Group,
  campaignsGroup: THREE.Group,
  params: {
    snapshot: YearSnapshot;
    wikidataBattles: WikidataBattleRecord[];
    showBattles: boolean;
    showEvents: boolean;
    showCampaigns: boolean;
    selectedBattleCoords?: [number, number] | null;
  }
): BattlesEventsGlobeResult {
  const bState = getOrCreateLayerState(battlesGroup);
  const eState = getOrCreateLayerState(eventsGroup);
  const cState = getOrCreateLayerState(campaignsGroup);

  battlesGroup.visible = params.showBattles;
  eventsGroup.visible = params.showEvents;
  campaignsGroup.visible = params.showCampaigns;

  const pickables: THREE.Object3D[] = [];
  const activeWikidataBattles: Array<{ record: WikidataBattleRecord; dispCoords: [number, number] }> = [];
  const animatedCampaignBeads: Array<{ mesh: THREE.Mesh; curve: THREE.CatmullRomCurve3; phase: number }> = [];
  let selectionHalo: THREE.Mesh | undefined;

  // 1. Battles (Incremental Curated Beacons + Reusable GPU Instanced Wikidata Markers)
  if (params.showBattles) {
    const coordUsage = new Map<string, number>();
    const curatedNames = new Set(params.snapshot.activeBattles.map((b) => b.name.toLowerCase()));
    const activeCuratedKeys = new Set<string>();

    for (const b of params.snapshot.activeBattles) {
      const key = `cb:${b.id}`;
      activeCuratedKeys.add(key);
      let beacon = bState.curatedMap.get(key);
      if (!beacon) {
        beacon = buildCuratedBattleBeacon(b);
        orientObjectOnSphere(beacon, b.coordinates[0], b.coordinates[1], EARTH_RADIUS + 0.32);
        battlesGroup.add(beacon);
        bState.curatedMap.set(key, beacon);
      }
      pickables.push(beacon);

      const k = `${b.coordinates[0].toFixed(3)},${b.coordinates[1].toFixed(3)}`;
      coordUsage.set(k, (coordUsage.get(k) ?? 0) + 1);
    }

    for (const [key, beacon] of bState.curatedMap.entries()) {
      if (!activeCuratedKeys.has(key)) {
        battlesGroup.remove(beacon);
        disposeSceneSubtree(beacon);
        bState.curatedMap.delete(key);
      }
    }

    // O(1) indexed lookup across 13,854+ historical battles
    const candidateWd = getIndexedWikidataBattlesForYear(params.wikidataBattles, params.snapshot.year, 2);
    const matching = candidateWd
      .filter((b) => !curatedNames.has(b.name.toLowerCase()))
      .sort((a, b) => (b.sitelinks ?? 0) - (a.sitelinks ?? 0))
      .slice(0, MAX_WIKIDATA_INSTANCES);

    if (!bState.instancedMesh) {
      const dotGeo = getOrCreateSharedGeometry('wd-battle-cone-v1', () => {
        const g = new THREE.ConeGeometry(0.32, 0.72, 6);
        g.translate(0, 0.36, 0);
        return g;
      });
      const dotMat = getOrCreateSharedMaterial('wd-battle-mat-v1', () =>
        new THREE.MeshStandardMaterial({
          color: 0xdc2626,
          emissive: 0x991b1b,
          emissiveIntensity: 0.45,
          roughness: 0.4,
          metalness: 0.25,
        })
      );
      const inst = new THREE.InstancedMesh(dotGeo, dotMat, MAX_WIKIDATA_INSTANCES);
      inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      inst.frustumCulled = false;
      battlesGroup.add(inst);
      bState.instancedMesh = inst;
    }

    const inst = bState.instancedMesh;
    inst.count = matching.length;
    inst.visible = matching.length > 0;

    if (matching.length > 0) {
      for (let idx = 0; idx < matching.length; idx += 1) {
        const b = matching[idx];
        const rawLat = b.coordinates[0];
        const rawLng = b.coordinates[1];
        const k = `${rawLat.toFixed(3)},${rawLng.toFixed(3)}`;
        const slot = coordUsage.get(k) ?? 0;
        coordUsage.set(k, slot + 1);
        let dispLat = rawLat;
        let dispLng = rawLng;
        if (slot > 0) {
          const angle = slot * 2.39996;
          const rad = 0.085 * (1 + Math.floor((slot - 1) / 6) * 0.65);
          dispLat = rawLat + Math.sin(angle) * rad;
          dispLng = rawLng + Math.cos(angle) * rad;
        }
        activeWikidataBattles.push({ record: b, dispCoords: [dispLat, dispLng] });

        latLonToSphere(dispLat, dispLng, EARTH_RADIUS + 0.34, sharedPosVec);
        sharedNormVec.copy(sharedPosVec).normalize();
        sharedQuat.setFromUnitVectors(sharedUpVec, sharedNormVec);
        sharedDummy.position.copy(sharedPosVec);
        sharedDummy.quaternion.copy(sharedQuat);
        sharedDummy.updateMatrix();
        inst.setMatrixAt(idx, sharedDummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;

      const instMeta: WikidataBattleInstancedMeta = {
        pickKind: 'wikidata-battle-instanced',
        battles: activeWikidataBattles,
      };
      inst.userData = instMeta;
      pickables.push(inst);
    }

    if (params.selectedBattleCoords) {
      if (!bState.haloMesh) {
        const haloGeo = getOrCreateSharedGeometry('battle-halo-ring-v1', () => {
          const g = new THREE.RingGeometry(0.85, 1.25, 24);
          g.rotateX(-Math.PI / 2);
          return g;
        });
        const haloMat = getOrCreateSharedMaterial('battle-halo-mat-v1', () =>
          new THREE.MeshBasicMaterial({
            color: 0xfacc15,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.9,
          })
        );
        bState.haloMesh = new THREE.Mesh(haloGeo, haloMat);
        battlesGroup.add(bState.haloMesh);
      }
      bState.haloMesh.visible = true;
      orientObjectOnSphere(
        bState.haloMesh,
        params.selectedBattleCoords[0],
        params.selectedBattleCoords[1],
        EARTH_RADIUS + 0.45
      );
      selectionHalo = bState.haloMesh;
    } else if (bState.haloMesh) {
      bState.haloMesh.visible = false;
    }
  }

  // 2. Curated Historical Events (Incremental key reuse)
  if (params.showEvents) {
    const activeEventKeys = new Set<string>();
    for (const ev of params.snapshot.activeEvents) {
      if (!ev.coordinates) continue;
      const key = `ev:${ev.id}`;
      activeEventKeys.add(key);
      let pin = eState.eventMap.get(key);
      if (!pin) {
        pin = buildEventStarMarker(ev);
        orientObjectOnSphere(pin, ev.coordinates[0], ev.coordinates[1], EARTH_RADIUS + 0.32);
        eventsGroup.add(pin);
        eState.eventMap.set(key, pin);
      }
      pickables.push(pin);
    }
    for (const [key, pin] of eState.eventMap.entries()) {
      if (!activeEventKeys.has(key)) {
        eventsGroup.remove(pin);
        disposeSceneSubtree(pin);
        eState.eventMap.delete(key);
      }
    }
  }

  // 3. Curated Campaign Great-Circle March Vectors + Moving Beads (Incremental key reuse)
  if (params.showCampaigns) {
    const beadGeo = getOrCreateSharedGeometry('campaign-bead-geo-v1', () => new THREE.SphereGeometry(0.32, 8, 8));
    const beadMat = getOrCreateSharedMaterial('campaign-bead-mat-v1', () => new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    const activeCampKeys = new Set<string>();
    let vecIdx = 0;

    for (const war of params.snapshot.activeWars) {
      for (const vec of war.campaignMapVectors || []) {
        if (!vec.points || vec.points.length < 2) continue;
        const key = `camp:${war.id}:${vecIdx}`;
        activeCampKeys.add(key);

        let entry = cState.campaignMap.get(key);
        if (!entry) {
          const arcPts: THREE.Vector3[] = [];
          for (let i = 0; i < vec.points.length - 1; i++) {
            const seg = buildGreatCircleArcPoints(vec.points[i], vec.points[i + 1], 20, EARTH_RADIUS + 0.48, 3.6);
            if (i > 0) seg.shift();
            arcPts.push(...seg);
          }
          if (arcPts.length < 2) {
            vecIdx += 1;
            continue;
          }

          const arcColor = ['#f59e0b', '#ef4444', '#38bdf8', '#a855f7'][vecIdx % 4];
          const curve = new THREE.CatmullRomCurve3(arcPts);
          const tubeGeo = new THREE.TubeGeometry(curve, Math.max(16, arcPts.length), 0.14, 6, false);
          const lineMat = new THREE.MeshBasicMaterial({
            color: arcColor,
            transparent: true,
            opacity: 0.85,
          });
          const tube = new THREE.Mesh(tubeGeo, lineMat);
          const bead = new THREE.Mesh(beadGeo, beadMat);
          campaignsGroup.add(tube);
          campaignsGroup.add(bead);
          entry = { tube, bead, curve, phase: (vecIdx * 0.27) % 1 };
          cState.campaignMap.set(key, entry);
        }
        animatedCampaignBeads.push({ mesh: entry.bead, curve: entry.curve, phase: entry.phase });
        vecIdx += 1;
      }
    }

    for (const [key, entry] of cState.campaignMap.entries()) {
      if (!activeCampKeys.has(key)) {
        campaignsGroup.remove(entry.tube);
        campaignsGroup.remove(entry.bead);
        entry.tube.geometry.dispose();
        (entry.tube.material as THREE.Material).dispose();
        cState.campaignMap.delete(key);
      }
    }
  }

  return {
    pickables,
    activeWikidataBattles,
    animatedCampaignBeads,
    selectionHalo,
  };
}
