import {
  AncientCivilization,
  AncientPlace,
  BattleCompletenessAudit,
  BattleDossier,
  CliopatriaEraIndexEntry,
  CliopatriaFeatureProps,
  CliopatriaPolityMeta,
  DynastyIndexEntry,
  EnrichedWarRecord,
  OttomanSultansEnriched,
  PolityDossier,
  PolityFlagRegistryEntry,
  PolityProfileSupplement,
  RulerCoverageAudit,
  RulerDossier,
  RulerSummary,
  SupplementalEventRecord,
  WikidataBattleRecord,
} from '../types';
import { resolveAssetUrl } from '../utils/assetUrl';

export interface BattleCommanderLink {
  commanderName: string;
  rulerId: string;
  rulerName: string;
}

export interface WhoRuledEntry {
  qid: string;
  name: string;
  summary?: string;
  rulers: {
    name: string;
    title: string;
    from: number | null;
    to: number | null;
    source?: { url?: string; quote?: string };
  }[];
  events: {
    year?: number;
    title?: string;
    description?: string;
    source?: { url?: string; quote?: string };
  }[];
  source: string;
}

export type CliopatriaGeoFeature = GeoJSON.Feature<
  GeoJSON.Polygon | GeoJSON.MultiPolygon,
  CliopatriaFeatureProps
>;

export type CliopatriaFeatureCollection = GeoJSON.FeatureCollection<
  GeoJSON.Polygon | GeoJSON.MultiPolygon,
  CliopatriaFeatureProps
>;

const eraBundleCache = new Map<string, CliopatriaFeatureCollection>();
const eraBundleInflight = new Map<string, Promise<CliopatriaFeatureCollection>>();
const battleDossierShardCache = new Map<number, Record<string, BattleDossier>>();
const battleDossierShardInflight = new Map<number, Promise<Record<string, BattleDossier>>>();
const rulerDossierShardCache = new Map<number, Record<string, RulerDossier>>();
const rulerDossierShardInflight = new Map<number, Promise<Record<string, RulerDossier>>>();

let eraIndexPromise: Promise<CliopatriaEraIndexEntry[]> | null = null;
let eraIndexCache: CliopatriaEraIndexEntry[] | null = null;
let cliopatriaPolitiesPromise: Promise<CliopatriaPolityMeta[]> | null = null;
let snapshotYearsPromise: Promise<number[]> | null = null;
let pleiadesGeoJsonPromise: Promise<GeoJSON.FeatureCollection> | null = null;
let pleiadesIndexPromise: Promise<AncientPlace[]> | null = null;
let pleiadesLookupPromise: Promise<Record<string, AncientPlace>> | null = null;
let wikidataBattlesPromise: Promise<WikidataBattleRecord[]> | null = null;
let battleAuditPromise: Promise<BattleCompletenessAudit | null> | null = null;
let enrichedWarsPromise: Promise<EnrichedWarRecord[]> | null = null;
let whoRuledPromise: Promise<Record<string, WhoRuledEntry>> | null = null;
let modernCountriesPromise: Promise<GeoJSON.FeatureCollection> | null = null;
let awmcRoadsPromise: Promise<GeoJSON.FeatureCollection> | null = null;
let itinereRoadsPromise: Promise<GeoJSON.FeatureCollection | null> | null = null;
let awmcInfraPromise: Promise<GeoJSON.FeatureCollection> | null = null;
let awmcWaterwaysPromise: Promise<GeoJSON.FeatureCollection> | null = null;
let cshapesBordersPromise: Promise<GeoJSON.FeatureCollection> | null = null;
let polityProfilesPromise: Promise<Record<string, PolityProfileSupplement>> | null = null;
let polityDossiersPromise: Promise<Record<string, PolityDossier>> | null = null;
let ottomanSultansPromise: Promise<OttomanSultansEnriched | null> | null = null;
let supplementalEventsPromise: Promise<SupplementalEventRecord[]> | null = null;
let neLandPromise: Promise<GeoJSON.FeatureCollection> | null = null;
let neLakesPromise: Promise<GeoJSON.FeatureCollection> | null = null;
let neRiversPromise: Promise<GeoJSON.FeatureCollection> | null = null;
let rulersIndexPromise: Promise<RulerSummary[]> | null = null;
let dynastiesIndexPromise: Promise<DynastyIndexEntry[]> | null = null;
let battleCommanderMapPromise: Promise<Record<string, BattleCommanderLink[]>> | null = null;
let rulerCoverageAuditPromise: Promise<RulerCoverageAudit | null> | null = null;
let ancientCivilizationsPromise: Promise<AncientCivilization[]> | null = null;

async function fetchJson<T>(url: string): Promise<T> {
  const resolvedUrl = resolveAssetUrl(url);
  const res = await fetch(resolvedUrl);
  if (!res.ok) {
    throw new Error(`Failed to fetch ${resolvedUrl} (HTTP ${res.status})`);
  }
  return res.json() as Promise<T>;
}

export function loadRulersIndex(): Promise<RulerSummary[]> {
  if (!rulersIndexPromise) {
    rulersIndexPromise = fetchJson<RulerSummary[]>('/data/rulers/rulers-index.json').catch(
      () => []
    );
  }
  return rulersIndexPromise;
}

export function loadDynastiesIndex(): Promise<DynastyIndexEntry[]> {
  if (!dynastiesIndexPromise) {
    dynastiesIndexPromise = fetchJson<DynastyIndexEntry[]>(
      '/data/rulers/dynasties-index.json'
    ).catch(() => []);
  }
  return dynastiesIndexPromise;
}

export function loadBattleCommanderMap(): Promise<Record<string, BattleCommanderLink[]>> {
  if (!battleCommanderMapPromise) {
    battleCommanderMapPromise = fetchJson<Record<string, BattleCommanderLink[]>>(
      '/data/rulers/battle-commander-map.json'
    ).catch(() => ({}));
  }
  return battleCommanderMapPromise;
}

export function loadRulerCoverageAudit(): Promise<RulerCoverageAudit | null> {
  if (!rulerCoverageAuditPromise) {
    rulerCoverageAuditPromise = fetchJson<RulerCoverageAudit>(
      '/data/rulers/coverage-audit.json'
    ).catch(() => null);
  }
  return rulerCoverageAuditPromise;
}

function stableShardForRulerId(rulerId: string): number {
  const qm = rulerId.match(/^ruler_Q(\d+)$/);
  if (qm) {
    return parseInt(qm[1], 10) % 64;
  }
  let acc = 0;
  for (let i = 0; i < rulerId.length; i += 1) {
    acc += rulerId.charCodeAt(i);
  }
  return acc % 64;
}

async function fetchRulerDossierShard(shardIdx: number): Promise<Record<string, RulerDossier>> {
  const cached = rulerDossierShardCache.get(shardIdx);
  if (cached) return cached;
  let inflight = rulerDossierShardInflight.get(shardIdx);
  if (!inflight) {
    const padded = String(shardIdx).padStart(2, '0');
    inflight = fetchJson<Record<string, RulerDossier>>(
      `/data/rulers/dossiers/shard_${padded}.json`
    )
      .then((shard) => {
        rulerDossierShardCache.set(shardIdx, shard);
        rulerDossierShardInflight.delete(shardIdx);
        return shard;
      })
      .catch(() => {
        rulerDossierShardInflight.delete(shardIdx);
        return {};
      });
    rulerDossierShardInflight.set(shardIdx, inflight);
  }
  return inflight;
}

export async function loadRulerDossierById(
  rulerId: string,
  shardHint?: number
): Promise<RulerDossier | null> {
  const guessedShard = shardHint ?? stableShardForRulerId(rulerId);
  const shard = await fetchRulerDossierShard(guessedShard);
  if (shard[rulerId]) return shard[rulerId];
  // Fallback sweep across 64 shards if hash differed
  for (let s = 0; s < 64; s += 1) {
    if (s === guessedShard) continue;
    const alt = await fetchRulerDossierShard(s);
    if (alt[rulerId]) return alt[rulerId];
  }
  return null;
}

export function loadCliopatriaEraIndex(): Promise<CliopatriaEraIndexEntry[]> {
  if (!eraIndexPromise) {
    eraIndexPromise = fetchJson<CliopatriaEraIndexEntry[]>('/data/cliopatria/era_index.json').then(
      (idx) => {
        eraIndexCache = idx;
        return idx;
      }
    );
  }
  return eraIndexPromise;
}

export function loadCliopatriaPolities(): Promise<CliopatriaPolityMeta[]> {
  if (!cliopatriaPolitiesPromise) {
    cliopatriaPolitiesPromise = fetchJson<CliopatriaPolityMeta[]>('/data/cliopatria/polities.json');
  }
  return cliopatriaPolitiesPromise;
}

export function loadCliopatriaSnapshotYears(): Promise<number[]> {
  if (!snapshotYearsPromise) {
    snapshotYearsPromise = fetchJson<number[]>('/data/cliopatria/snapshot_years.json');
  }
  return snapshotYearsPromise;
}

export interface CliopatriaYearResult {
  features: CliopatriaGeoFeature[];
  exactMatchCount: number;
  snapshotSourceYear: number;
  isApproximate: boolean;
}

const cliopatriaYearCache = new Map<number, CliopatriaYearResult>();
const wikidataYearIndexWeak = new WeakMap<WikidataBattleRecord[], Map<number, WikidataBattleRecord[]>>();

export function getIndexedWikidataBattlesForYear(
  battles: WikidataBattleRecord[],
  year: number,
  windowYears = 15
): WikidataBattleRecord[] {
  if (!battles.length) return [];
  let byYear = wikidataYearIndexWeak.get(battles);
  if (!byYear) {
    byYear = new Map<number, WikidataBattleRecord[]>();
    for (const b of battles) {
      if (b.year === null || b.year === undefined || Number.isNaN(b.year)) continue;
      const yr = Math.round(b.year);
      let list = byYear.get(yr);
      if (!list) {
        list = [];
        byYear.set(yr, list);
      }
      list.push(b);
    }
    wikidataYearIndexWeak.set(battles, byYear);
  }
  const out: WikidataBattleRecord[] = [];
  const start = Math.round(year) - windowYears;
  const end = Math.round(year) + windowYears;
  for (let y = start; y <= end; y += 1) {
    const bucket = byYear.get(y);
    if (bucket) {
      for (let i = 0; i < bucket.length; i += 1) out.push(bucket[i]);
    }
  }
  return out;
}

function resolveCliopatriaFromBundle(
  bundle: CliopatriaFeatureCollection,
  targetYear: number,
  isApproximate: boolean
): CliopatriaYearResult {
  const exact = bundle.features.filter(
    (f) => targetYear >= f.properties.fromYear && targetYear <= f.properties.toYear
  );

  if (exact.length > 0) {
    return {
      features: exact,
      exactMatchCount: exact.length,
      snapshotSourceYear: targetYear,
      isApproximate,
    };
  }

  let bestYear = targetYear;
  let bestDist = Infinity;
  for (const f of bundle.features) {
    const mid = Math.round((f.properties.fromYear + f.properties.toYear) / 2);
    const d = Math.abs(mid - targetYear);
    if (d < bestDist) {
      bestDist = d;
      bestYear = f.properties.fromYear;
    }
  }
  const nearest = bundle.features.filter(
    (f) => bestYear >= f.properties.fromYear && bestYear <= f.properties.toYear
  );
  return {
    features: nearest,
    exactMatchCount: 0,
    snapshotSourceYear: bestYear,
    isApproximate: true,
  };
}

export function peekCachedCliopatriaTerritories(year: number): CliopatriaYearResult | null {
  const cached = cliopatriaYearCache.get(year);
  if (cached) return cached;
  if (!eraIndexCache || eraIndexCache.length === 0) return null;

  let entry = eraIndexCache.find((e) => year >= e.minYear && year <= e.maxYear);
  let targetYear = year;
  let isApproximate = false;
  if (!entry) {
    isApproximate = true;
    if (year < eraIndexCache[0].minYear) {
      entry = eraIndexCache[0];
      targetYear = entry.minYear;
    } else {
      entry = eraIndexCache[eraIndexCache.length - 1];
      targetYear = entry.maxYear;
    }
  }
  const bundle = eraBundleCache.get(entry.id);
  if (!bundle) return null;

  const result = resolveCliopatriaFromBundle(bundle, targetYear, isApproximate);
  cliopatriaYearCache.set(year, result);
  return result;
}

export function preloadCliopatriaErasOnIdle(aroundYear?: number): void {
  loadCliopatriaEraIndex()
    .then((index) => {
      if (aroundYear === undefined || !index.length) return;
      const curIdx = index.findIndex((e) => aroundYear >= e.minYear && aroundYear <= e.maxYear);
      const targets: CliopatriaEraIndexEntry[] = [];
      if (curIdx >= 0) {
        if (curIdx + 1 < index.length) targets.push(index[curIdx + 1]);
        if (curIdx - 1 >= 0) targets.push(index[curIdx - 1]);
      }
      for (const entry of targets) {
        if (!eraBundleCache.has(entry.id) && !eraBundleInflight.has(entry.id)) {
          const p = fetchJson<CliopatriaFeatureCollection>(entry.file)
            .then((data) => {
              eraBundleCache.set(entry.id, data);
              eraBundleInflight.delete(entry.id);
              return data;
            })
            .catch(() => {
              eraBundleInflight.delete(entry.id);
              return { type: 'FeatureCollection', features: [] } as CliopatriaFeatureCollection;
            });
          eraBundleInflight.set(entry.id, p);
        }
      }
    })
    .catch(() => {});
}

export async function loadCliopatriaTerritoriesForYear(
  year: number
): Promise<CliopatriaYearResult> {
  const cachedYear = cliopatriaYearCache.get(year);
  if (cachedYear) return cachedYear;

  const index = await loadCliopatriaEraIndex();
  let entry = index.find((e) => year >= e.minYear && year <= e.maxYear);
  let targetYear = year;
  let isApproximate = false;

  if (!entry && index.length > 0) {
    isApproximate = true;
    if (year < index[0].minYear) {
      entry = index[0];
      targetYear = entry.minYear;
    } else {
      entry = index[index.length - 1];
      targetYear = entry.maxYear;
    }
  }

  if (!entry) {
    return { features: [], exactMatchCount: 0, snapshotSourceYear: year, isApproximate: true };
  }

  let bundle = eraBundleCache.get(entry.id);
  if (!bundle) {
    let inflight = eraBundleInflight.get(entry.id);
    if (!inflight) {
      inflight = fetchJson<CliopatriaFeatureCollection>(entry.file).then((data) => {
        eraBundleCache.set(entry!.id, data);
        eraBundleInflight.delete(entry!.id);
        return data;
      });
      eraBundleInflight.set(entry.id, inflight);
    }
    bundle = await inflight;
  }

  const result = resolveCliopatriaFromBundle(bundle, targetYear, isApproximate);
  cliopatriaYearCache.set(year, result);
  return result;
}

export function loadPleiadesGeoJson(): Promise<GeoJSON.FeatureCollection> {
  if (!pleiadesGeoJsonPromise) {
    pleiadesGeoJsonPromise = fetchJson<GeoJSON.FeatureCollection>('/data/ancient-places/places-major.geojson');
  }
  return pleiadesGeoJsonPromise;
}

export function loadPleiadesIndex(): Promise<AncientPlace[]> {
  if (!pleiadesIndexPromise) {
    pleiadesIndexPromise = fetchJson<AncientPlace[]>('/data/ancient-places/places-index.json');
  }
  return pleiadesIndexPromise;
}

export function loadPleiadesLookup(): Promise<Record<string, AncientPlace>> {
  if (!pleiadesLookupPromise) {
    pleiadesLookupPromise = fetchJson<Record<string, AncientPlace>>('/data/ancient-places/places-lookup.json');
  }
  return pleiadesLookupPromise;
}

export function loadWikidataBattles(): Promise<WikidataBattleRecord[]> {
  if (!wikidataBattlesPromise) {
    wikidataBattlesPromise = fetchJson<WikidataBattleRecord[]>('/data/battles/wikidata-battles.json');
  }
  return wikidataBattlesPromise;
}

export async function loadBattleDossierByQid(qid: string): Promise<BattleDossier | null> {
  const digits = qid.replace(/\D+/g, '');
  if (!digits) return null;
  const shardIdx = parseInt(digits, 10) % 16;
  const padded = String(shardIdx).padStart(2, '0');

  let shard = battleDossierShardCache.get(shardIdx);
  if (!shard) {
    let inflight = battleDossierShardInflight.get(shardIdx);
    if (!inflight) {
      inflight = fetchJson<Record<string, BattleDossier>>(
        `/data/battles/dossiers/shard_${padded}.json`
      )
        .then((data) => {
          battleDossierShardCache.set(shardIdx, data);
          battleDossierShardInflight.delete(shardIdx);
          return data;
        })
        .catch(() => {
          battleDossierShardInflight.delete(shardIdx);
          return {};
        });
      battleDossierShardInflight.set(shardIdx, inflight);
    }
    shard = await inflight;
  }

  return shard[qid] ?? null;
}

export function loadWhoRuledByQid(): Promise<Record<string, WhoRuledEntry>> {
  if (!whoRuledPromise) {
    whoRuledPromise = fetchJson<Record<string, WhoRuledEntry>>('/data/whoruled/rulers-by-qid.json');
  }
  return whoRuledPromise;
}

export function loadModernCountriesGeoJson(): Promise<GeoJSON.FeatureCollection> {
  if (!modernCountriesPromise) {
    modernCountriesPromise = fetchJson<GeoJSON.FeatureCollection>('/data/basemap/modern_countries.geojson');
  }
  return modernCountriesPromise;
}

export function loadEnrichedWars(): Promise<EnrichedWarRecord[]> {
  if (!enrichedWarsPromise) {
    enrichedWarsPromise = fetchJson<EnrichedWarRecord[]>('/data/wars/enriched-wars.json').catch(() => []);
  }
  return enrichedWarsPromise;
}

export function loadBattleCompletenessAudit(): Promise<BattleCompletenessAudit | null> {
  if (!battleAuditPromise) {
    battleAuditPromise = fetchJson<BattleCompletenessAudit>('/data/battles/completeness-audit.json').catch(
      () => null
    );
  }
  return battleAuditPromise;
}

export function loadAwmcRoadsGeoJson(): Promise<GeoJSON.FeatureCollection> {
  if (!awmcRoadsPromise) {
    awmcRoadsPromise = fetchJson<GeoJSON.FeatureCollection>('/data/roads/awmc-roads.geojson').catch(
      () => ({ type: 'FeatureCollection', features: [] })
    );
  }
  return awmcRoadsPromise;
}

export function loadItinereRoadsGeoJson(): Promise<GeoJSON.FeatureCollection | null> {
  if (!itinereRoadsPromise) {
    itinereRoadsPromise = fetchJson<GeoJSON.FeatureCollection>('/data/roads/itinere-roman-roads.geojson').catch(
      () => null
    );
  }
  return itinereRoadsPromise;
}

export function loadAwmcAqueductsCanalsGeoJson(): Promise<GeoJSON.FeatureCollection> {
  if (!awmcInfraPromise) {
    awmcInfraPromise = fetchJson<GeoJSON.FeatureCollection>(
      '/data/geographic-features/awmc-aqueducts-canals.geojson'
    ).catch(() => ({ type: 'FeatureCollection', features: [] }));
  }
  return awmcInfraPromise;
}

export function loadAwmcWaterwaysGeoJson(): Promise<GeoJSON.FeatureCollection> {
  if (!awmcWaterwaysPromise) {
    awmcWaterwaysPromise = fetchJson<GeoJSON.FeatureCollection>(
      '/data/geographic-features/awmc-waterways.geojson'
    ).catch(() => ({ type: 'FeatureCollection', features: [] }));
  }
  return awmcWaterwaysPromise;
}

export function loadCShapesBordersGeoJson(): Promise<GeoJSON.FeatureCollection> {
  if (!cshapesBordersPromise) {
    cshapesBordersPromise = fetchJson<GeoJSON.FeatureCollection>(
      '/data/historical-borders/cshapes-1886-2019.geojson'
    ).catch(() => ({ type: 'FeatureCollection', features: [] }));
  }
  return cshapesBordersPromise;
}

export function loadPolityProfilesByName(): Promise<Record<string, PolityProfileSupplement>> {
  if (!polityProfilesPromise) {
    polityProfilesPromise = fetchJson<Record<string, PolityProfileSupplement>>(
      '/data/polities/polity-profiles-by-name.json'
    ).catch(() => ({}));
  }
  return polityProfilesPromise;
}

export function loadPolityDossiers(): Promise<Record<string, PolityDossier>> {
  if (!polityDossiersPromise) {
    polityDossiersPromise = fetchJson<Record<string, PolityDossier>>(
      '/data/polities/polity-dossiers.json'
    ).catch(() => ({}));
  }
  return polityDossiersPromise;
}

export function loadOttomanSultansEnriched(): Promise<OttomanSultansEnriched | null> {
  if (!ottomanSultansPromise) {
    ottomanSultansPromise = fetchJson<OttomanSultansEnriched>(
      '/data/polities/ottoman-sultans-enriched.json'
    ).catch(() => null);
  }
  return ottomanSultansPromise;
}

export function loadSupplementalEvents(): Promise<SupplementalEventRecord[]> {
  if (!supplementalEventsPromise) {
    supplementalEventsPromise = fetchJson<SupplementalEventRecord[]>(
      '/data/events/supplemental-events.json'
    ).catch(() => []);
  }
  return supplementalEventsPromise;
}

export function loadNeLandGeoJson(): Promise<GeoJSON.FeatureCollection> {
  if (!neLandPromise) {
    neLandPromise = fetchJson<GeoJSON.FeatureCollection>('/data/basemap/ne_50m_land.geojson').catch(
      () => ({ type: 'FeatureCollection', features: [] })
    );
  }
  return neLandPromise;
}

export function loadNeLakesGeoJson(): Promise<GeoJSON.FeatureCollection> {
  if (!neLakesPromise) {
    neLakesPromise = fetchJson<GeoJSON.FeatureCollection>('/data/basemap/ne_50m_lakes.geojson').catch(
      () => ({ type: 'FeatureCollection', features: [] })
    );
  }
  return neLakesPromise;
}

export function loadNeRiversGeoJson(): Promise<GeoJSON.FeatureCollection> {
  if (!neRiversPromise) {
    neRiversPromise = fetchJson<GeoJSON.FeatureCollection>('/data/basemap/ne_50m_rivers.geojson').catch(
      () => ({ type: 'FeatureCollection', features: [] })
    );
  }
  return neRiversPromise;
}

export function loadAncientCivilizations(): Promise<AncientCivilization[]> {
  if (!ancientCivilizationsPromise) {
    ancientCivilizationsPromise = fetchJson<AncientCivilization[]>(
      '/data/ancient-civilizations/civilizations.json'
    ).catch(() => []);
  }
  return ancientCivilizationsPromise;
}

let polityFlagsRegistryCache: Record<string, PolityFlagRegistryEntry> | null = null;
let polityFlagsRegistryByQid: Record<string, PolityFlagRegistryEntry> | null = null;
let polityFlagsRegistryPromise: Promise<Record<string, PolityFlagRegistryEntry>> | null = null;
const polityFlagListeners = new Set<() => void>();

export function subscribePolityFlagsRegistry(cb: () => void): () => void {
  polityFlagListeners.add(cb);
  return () => {
    polityFlagListeners.delete(cb);
  };
}

export function loadPolityFlagsRegistry(): Promise<Record<string, PolityFlagRegistryEntry>> {
  if (!polityFlagsRegistryPromise) {
    polityFlagsRegistryPromise = fetchJson<Record<string, PolityFlagRegistryEntry>>(
      '/data/polities/polity-flags-registry.json'
    )
      .then((reg) => {
        polityFlagsRegistryCache = reg;
        const byQ: Record<string, PolityFlagRegistryEntry> = {};
        for (const entry of Object.values(reg)) {
          if (entry.wikidataId && !byQ[entry.wikidataId]) {
            byQ[entry.wikidataId] = entry;
          }
        }
        polityFlagsRegistryByQid = byQ;
        polityFlagListeners.forEach((cb) => {
          try { cb(); } catch { /* noop */ }
        });
        return reg;
      })
      .catch(() => ({}));
  }
  return polityFlagsRegistryPromise;
}

export function peekPolityFlagRegistryEntry(
  polityId?: string | null,
  wikidataId?: string | null
): PolityFlagRegistryEntry | null {
  if (polityId && polityFlagsRegistryCache) {
    const direct = polityFlagsRegistryCache[polityId];
    if (direct) return direct;
    const alt = polityFlagsRegistryCache[polityId.toLowerCase()];
    if (alt) return alt;
  }
  if (wikidataId && polityFlagsRegistryByQid) {
    return polityFlagsRegistryByQid[wikidataId.toUpperCase()] || null;
  }
  return null;
}
