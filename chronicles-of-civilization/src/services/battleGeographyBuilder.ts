import { Battle, EnrichedWarRecord, War } from '../types';
import { BattleObjective, TerrainFeature, TerrainType } from '../types/warzone';
import { buildTerrainFeatures } from '../data/warzoneScenarios';

export type LocationConfidence =
  | 'Verified Historical Location'
  | 'Approximate Historical Location'
  | 'Reconstructed Battlefield Area'
  | 'Fictional / Custom Sandbox';

export interface BattlefieldGeographyMeta {
  locationName: string;
  regionLabel: string;
  coordinates?: [number, number];
  modernReference?: string;
  elevationNote: string;
  terrainType: TerrainType;
  nearbyFeatures: string[];
  confidence: LocationConfidence;
  dataSources: string[];
}

interface KnownSiteProfile {
  match: RegExp;
  terrainType: TerrainType;
  modernReference: string;
  elevationNote: string;
  nearbyFeatures: string[];
  confidence: LocationConfidence;
  customFeatures?: TerrainFeature[];
}

const KNOWN_BATTLE_SITES: KnownSiteProfile[] = [
  {
    match: /gaugamela|arbela|tel gomel/i,
    terrainType: 'plains',
    modernReference: 'Northern Iraq (Nineveh Plains, near Dohuk / Erbil)',
    elevationNote: 'Open alluvial plain (~320 m ASL) flanked by northern Zagros foothills',
    nearbyFeatures: ['Gomel River tributaries', 'Tel Gomel low mound', 'Open cavalry plain'],
    confidence: 'Approximate Historical Location',
  },
  {
    match: /marathon/i,
    terrainType: 'coastal',
    modernReference: 'Attica, Greece (Bay of Marathon)',
    elevationNote: 'Coastal plain (2–15 m ASL) hemmed by Mount Pentelicus hills & coastal marsh',
    nearbyFeatures: ['Bay of Marathon coastline', 'Great Marsh (North)', 'Pentelic foothills'],
    confidence: 'Verified Historical Location',
  },
  {
    match: /thermopylae/i,
    terrainType: 'mountain_pass',
    modernReference: 'Phthiotis, Central Greece (Malian Gulf Coast)',
    elevationNote: 'Narrow coastal defile beneath steep Mount Kallidromos limestone cliffs (~5–450 m ASL)',
    nearbyFeatures: ['Hot Gates coastal pass', 'Mount Kallidromos crags', 'Phocian Wall'],
    confidence: 'Verified Historical Location',
  },
  {
    match: /salamis|lepanto|actium|trafalgar/i,
    terrainType: 'coastal',
    modernReference: 'Mediterranean / Atlantic Coastal Strait',
    elevationNote: 'Sea strait & rocky island headlands (0–80 m ASL)',
    nearbyFeatures: ['Navigable sea narrows', 'Rocky headlands', 'Shallow coastal shoals'],
    confidence: 'Verified Historical Location',
  },
  {
    match: /granicus|cannae|tannenberg|agincourt|nile|crossing/i,
    terrainType: 'river_crossing',
    modernReference: 'Riverine Valley Theater',
    elevationNote: 'Floodplain terraces (35–110 m ASL) split by winding river channel',
    nearbyFeatures: ['Main river ford / bridge', 'Elevated embankment', 'Open valley floor'],
    confidence: 'Approximate Historical Location',
  },
  {
    match: /constantinople|siege|jerusalem|orleans|carthage|babylon/i,
    terrainType: 'fortified_city',
    modernReference: 'Fortified Urban Citadel & Approaches',
    elevationNote: 'Defensive walls atop elevated urban promontory (~40–120 m ASL)',
    nearbyFeatures: ['Triple curtain walls', 'Corner bastion towers', 'Central citadel keep'],
    confidence: 'Verified Historical Location',
  },
  {
    match: /teutoburg|kalkriese|forest|crecy|shiloh/i,
    terrainType: 'forest',
    modernReference: 'Wooded Ridge & Marshland Corridor',
    elevationNote: 'Dense woodland ridge (~85–160 m ASL) limiting visibility & cavalry charge',
    nearbyFeatures: ['Dense deciduous woodland', 'Narrow ambush track', 'Marsh edge'],
    confidence: 'Approximate Historical Location',
  },
  {
    match: /waterloo|gettysburg|hastings|zama|kadesh/i,
    terrainType: 'hills',
    modernReference: 'Rolling Agricultural Ridge',
    elevationNote: 'Commanding ridge crest (~110–145 m ASL) overlooking sunken road & farmsteads',
    nearbyFeatures: ['Central crest line', 'Reverse slope shelter', 'Flanking woodland groves'],
    confidence: 'Verified Historical Location',
  },
];

export function resolveBattlefieldGeography(input: {
  title: string;
  region?: string;
  coordinates?: [number, number];
  fallbackTerrain: TerrainType;
  battle?: Battle;
  war?: War;
  enrichedWar?: EnrichedWarRecord;
  isFictionalSandbox?: boolean;
}): {
  meta: BattlefieldGeographyMeta;
  terrainFeatures: TerrainFeature[];
  objectives: BattleObjective[];
} {
  const searchText = [
    input.title,
    input.region || '',
    input.battle?.locationName || '',
    input.battle?.presentDayCountry || '',
    input.war?.name || '',
  ].join(' ');

  const matched = KNOWN_BATTLE_SITES.find((p) => p.match.test(searchText));
  const terrainType = matched?.terrainType || input.fallbackTerrain;
  const built = buildTerrainFeatures(terrainType);

  if (input.isFictionalSandbox) {
    return {
      meta: {
        locationName: input.title,
        regionLabel: 'Custom Sandbox Theater',
        coordinates: input.coordinates,
        modernReference: 'User-configured hypothetical battlefield',
        elevationNote: 'Procedural multi-elevation terrain generated for tactical simulation',
        terrainType,
        nearbyFeatures: built.terrainFeatures.map((f) => f.label || f.terrain).slice(0, 4),
        confidence: 'Fictional / Custom Sandbox',
        dataSources: ['War Zone Procedural Geography Engine'],
      },
      terrainFeatures: built.terrainFeatures,
      objectives: built.objectives,
    };
  }

  const coords = input.coordinates || input.battle?.coordinates || input.war?.campaignMapVectors?.[0]?.points?.[0];
  const sources: string[] = [];
  if (input.battle?.sourceIds?.length) sources.push(...input.battle.sourceIds.slice(0, 3));
  if (input.war?.sourceIds?.length) sources.push(...input.war.sourceIds.slice(0, 3));
  if (input.enrichedWar?.sources?.length) {
    sources.push(...input.enrichedWar.sources.map((s) => s.title).slice(0, 3));
  }
  if (sources.length === 0) sources.push('Chronicles Curated Military Archive');

  return {
    meta: {
      locationName: input.battle?.locationName || input.title,
      regionLabel: (input.region || input.battle?.historicalRegion || input.enrichedWar?.region || 'Historical Theater').replace(/_/g, ' '),
      coordinates: coords,
      modernReference:
        input.battle?.presentDayCountry ||
        matched?.modernReference ||
        'Regional historical geography (exact battlefield survey generalized)',
      elevationNote:
        matched?.elevationNote ||
        `Reconstructed ${terrainType.replace(/_/g, ' ')} elevation relief consistent with theater geography`,
      terrainType,
      nearbyFeatures:
        matched?.nearbyFeatures ||
        built.terrainFeatures.map((f) => f.label || f.terrain).slice(0, 4),
      confidence:
        coords && matched
          ? matched.confidence
          : coords
          ? 'Approximate Historical Location'
          : 'Reconstructed Battlefield Area',
      dataSources: Array.from(new Set(sources)),
    },
    terrainFeatures: built.terrainFeatures,
    objectives: built.objectives,
  };
}
