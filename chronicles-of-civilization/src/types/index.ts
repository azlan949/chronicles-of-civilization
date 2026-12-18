export type ControlType = 'core' | 'tributary' | 'vassal' | 'influence' | 'contested' | 'occupied';

export type CertaintyLevel = 
  | 'well_established' 
  | 'generally_accepted' 
  | 'approximate' 
  | 'reconstructed' 
  | 'historically_debated' 
  | 'evidence_uncertain';

export type SymbolType = 
  | 'royal_banner' 
  | 'military_standard' 
  | 'dynastic_emblem' 
  | 'imperial_seal' 
  | 'coat_of_arms' 
  | 'national_flag'
  | 'reconstructed_representation';

export type HistoricalEra = 
  | 'prehistoric' 
  | 'ancient' 
  | 'classical' 
  | 'late_antiquity' 
  | 'medieval' 
  | 'early_modern' 
  | 'industrial' 
  | 'modern';

export type HistoricalRegion = 
  | 'europe' 
  | 'middle_east' 
  | 'north_africa' 
  | 'sub_saharan_africa' 
  | 'central_asia' 
  | 'south_asia' 
  | 'east_asia' 
  | 'southeast_asia' 
  | 'north_america' 
  | 'central_america' 
  | 'south_america' 
  | 'oceania';

export type PolityType = 
  | 'empire' 
  | 'kingdom' 
  | 'republic' 
  | 'caliphate' 
  | 'sultanate' 
  | 'khanate' 
  | 'dynasty' 
  | 'city_state' 
  | 'confederation' 
  | 'realm' 
  | 'colonial_realm' 
  | 'principality'
  | 'monarchy';

export interface HistoricalSource {
  id: string;
  title: string;
  author: string;
  institution?: string;
  publication?: string;
  year?: number | string;
  doiOrUrl?: string;
  type: 'academic_book' | 'peer_reviewed_paper' | 'research_report' | 'gis_dataset' | 'primary_source' | 'museum_archive';
  license?: string;
  attributionNote?: string;
}

export interface HistoricalSymbol {
  type: SymbolType;
  label: string;
  svgIconName?: string;
  svgPath?: string;
  colors: string[];
  description: string;
  authenticityNote: string; // e.g. "Historically documented standard" vs "Reconstructed dynastic device"
}

export interface TerritoryGeometry {
  type: 'Polygon' | 'MultiPolygon';
  coordinates: number[][][] | number[][][][]; // [lng, lat]
}

export interface PolityTerritory {
  id: string;
  polityId: string;
  validFrom: number; // Astronomical year (e.g. -500 for 500 BCE)
  validUntil: number;
  controlType: ControlType;
  certainty: CertaintyLevel;
  geometry: TerritoryGeometry;
  labelPosition?: [number, number]; // [lat, lng]
  sourceIds: string[];
  notes?: string;
}

export type RulerCategory =
  | 'prophet_community_leader'
  | 'monarch'
  | 'sovereign_ruler'
  | 'regent'
  | 'co_ruler'
  | 'political_leader';

export type PortraitClassification =
  | 'sacred_calligraphy'
  | 'contemporary_portrait'
  | 'later_depiction'
  | 'sculpture_or_bust'
  | 'coin_or_seal'
  | 'modern_reconstruction'
  | 'ai_generated'
  | 'unavailable';

export interface RulerPortraitMeta {
  url: string | null;
  sourceUrl?: string | null;
  creator?: string | null;
  license?: string | null;
  attribution?: string | null;
  dateOriginal?: string | null;
  type: PortraitClassification;
  verification: 'verified_commons' | 'curated_dataset' | 'unverified_url' | 'unavailable';
}

export interface RulerReignEntry {
  polityId?: string;
  polityName: string;
  polityQid?: string;
  title: string;
  startYear: number | null;
  endYear: number | null;
  ongoing?: boolean;
  approximate?: boolean;
  dynasty?: string;
  notes?: string;
  entryCircumstance?: string;
  exitCircumstance?: string;
}

export interface RulerBattleParticipation {
  battleId: string;
  battleQid?: string;
  battleName: string;
  year: number;
  dateString: string;
  role: 'personal_commander' | 'participant' | 'reign_era_command';
  outcomeForRulerSide: BattleOutcomeValue;
  sideName?: string;
  source?: string;
}

export interface RulerClaimRecord {
  claim: string;
  source: string;
  sourceUrl?: string | null;
  authorOrInstitution?: string;
  sourceType: 'academic_publication' | 'encyclopedia' | 'curated_dataset' | 'wikidata_wikipedia' | 'archival';
  sourceLevel: 1 | 2 | 3 | 4 | 5;
  confidence: 'high' | 'medium' | 'low' | 'disputed';
  verificationStatus: 'Verified' | 'Supported' | 'Estimated' | 'Disputed' | 'Unverified' | 'Unknown';
}

export interface RulerSourceRef {
  id: string;
  title: string;
  url?: string | null;
  authorOrInstitution?: string;
  license?: string;
  sourceLevel: 1 | 2 | 3 | 4 | 5;
}

export interface RulerSummary {
  id: string;
  shard: number;
  wikidataId?: string | null;
  name: string;
  nativeName?: string[];
  alternativeNames: string[];
  titles: string[];
  rulerCategory: RulerCategory;
  gender?: 'male' | 'female' | 'other' | null;
  isFemaleSovereign?: boolean;
  polityId: string;
  polityName: string;
  polityQids?: string[];
  cliopatriaPolityIds?: string[];
  region: HistoricalRegion | 'africa' | 'americas' | 'oceania' | 'global';
  era: 'ancient' | 'classical' | 'late_antiquity' | 'medieval' | 'early_modern' | 'modern';
  reignStart: number | null;
  reignEnd: number | null;
  reignDisplay?: string | null;
  reignSpans?: [number, number][];
  reignOngoing?: boolean;
  reignApprox?: boolean;
  birthYear?: number | null;
  deathYear?: number | null;
  birthApprox?: boolean;
  deathApprox?: boolean;
  dynasty?: string | null;
  capital?: string | null;
  portraitUrl?: string | null;
  portraitType: PortraitClassification;
  portraitVerification: RulerPortraitMeta['verification'];
  arabicCalligraphy?: string | null;
  arabicHonorific?: string | null;
  calligraphySubscript?: string | null;
  shortSummary: string;
  hasFullBiography: boolean;
  battleIds: string[];
  warIds: string[];
  victoriesCount: number;
  defeatsCount: number;
  otherOutcomeCount: number;
  verificationStatus: 'Verified' | 'Supported' | 'Estimated' | 'Disputed' | 'Unverified';
  hasDisputes?: boolean;
  sourceIds: string[];
  notabilityScore?: number;
}

export interface RulerDossier extends RulerSummary {
  portrait: RulerPortraitMeta;
  birthPlace?: string | null;
  deathPlace?: string | null;
  parents?: { name: string; qid?: string; rulerId?: string; relation: 'father' | 'mother' }[];
  spouses?: { name: string; qid?: string; rulerId?: string }[];
  children?: { name: string; qid?: string; rulerId?: string }[];
  dynastyIds?: string[];
  reigns: RulerReignEntry[];
  predecessors: { name: string; qid?: string; rulerId?: string }[];
  successors: { name: string; qid?: string; rulerId?: string }[];
  coRulers?: { name: string; qid?: string; rulerId?: string; note?: string }[];
  regents?: { name: string; qid?: string; rulerId?: string; note?: string }[];
  biography: {
    summary: string;
    earlyLife?: string | null;
    riseToPower?: string | null;
    reign?: string | null;
    achievements?: string | null;
    militaryCareer?: string | null;
    legacy?: string | null;
  };
  battleParticipation: RulerBattleParticipation[];
  majorReforms: string[];
  achievements: string[];
  historicalEvents: string[];
  claims: RulerClaimRecord[];
  disputes: string[];
  sources: RulerSourceRef[];
  wikipediaUrl?: string | null;
  wikidataUrl?: string | null;
  externalIds?: Record<string, string>;
}

export interface DynastyIndexEntry {
  id: string;
  name: string;
  wikidataId?: string | null;
  regions: string[];
  polityNames: string[];
  startYear: number | null;
  endYear: number | null;
  rulerCount: number;
  rulerIds: string[];
  summary?: string;
  description?: string;
  founders?: string[];
  originCountries?: string[];
  emblemUrl?: string;
  emblemLicense?: string;
  wikipediaUrl?: string;
}

export interface PolityFlagRegistryEntry {
  polityId: string;
  curatedPolityId?: string | null;
  wikidataId?: string | null;
  name: string;
  polityType?: string | null;
  startYear?: number | null;
  endYear?: number | null;
  imageKind: 'flag' | 'coat_of_arms' | 'seal';
  fileTitle: string;
  imageUrl: string;
  thumbUrl: string;
  artist?: string | null;
  license?: string | null;
  sourceUrl: string;
  authenticity: 'documented_flag' | 'historical_banner';
}

export interface RulerCoverageAudit {
  generatedAt: string;
  totalRepositoriesInvestigated: number;
  repositoriesSuccessfullyFetched: number;
  datasetsInspected: number;
  rawRecordsDiscovered: number;
  uniqueRulerRecordsImported: number;
  duplicateRecordsDetected: number;
  duplicateRecordsResolved: number;
  rejectedNonSovereignOrInvalid: number;
  withPortraits: number;
  withVerifiedCommonsPortraits: number;
  withBiographies: number;
  withDocumentedReignDates: number;
  withDynastyLinks: number;
  withBattleRelationships: number;
  withVerifiedVictories: number;
  withVerifiedDefeats: number;
  withIncompleteInformation: number;
  withDisputedInformation: number;
  femaleSovereignsCount: number;
  byCategory: Record<string, number>;
  byRegion: Record<string, number>;
  byEra: Record<string, number>;
  byVerificationStatus: Record<string, number>;
  bySource: Record<string, number>;
  licenceNotes: { source: string; license: string; restriction: string }[];
  remainingDataGaps: string[];
}

export interface Ruler {
  id: string;
  wikidataId?: string;
  name: string;
  alternativeNames: string[];
  reignStart: number;
  reignEnd: number;
  reignDisplay?: string;
  reignSpans?: [number, number][];
  birthYear?: number;
  deathYear?: number;
  dynasty?: string;
  polityId: string;
  predecessor?: string;
  successor?: string;
  capital?: string;
  majorWars: string[];
  majorBattles: string[];
  majorReforms: string[];
  majorEvents: string[];
  historicalLegacy: string;
  sources: string[];
  certainty: CertaintyLevel;
  rulerCategory?: RulerCategory;
  portraitType?: PortraitClassification;
  arabicCalligraphy?: string;
  arabicHonorific?: string;
  imageUrl?: string;
  portraitSymbol?: string;
}

export interface WarPhase {
  phase: number;
  title: string;
  startYear: number;
  endYear: number;
  description: string;
}

export interface WarCause {
  category: 'political' | 'territorial' | 'economic' | 'dynastic' | 'religious' | 'ideological' | 'strategic' | 'diplomatic';
  description: string;
}

export interface War {
  id: string;
  name: string;
  alternativeNames: string[];
  startDate: number;
  endDate: number;
  region: HistoricalRegion;
  combatants: {
    polityId: string;
    side: 'side_a' | 'side_b';
    role: 'primary_belligerent' | 'ally' | 'vassal';
  }[];
  commanders: {
    name: string;
    polityId: string;
    side: 'side_a' | 'side_b';
    rulerId?: string;
  }[];
  causes: WarCause[];
  phases: WarPhase[];
  turningPoints: string[];
  outcome: string;
  consequences: string;
  battleIds: string[];
  sourceIds: string[];
  casualtiesEstimated?: string;
  casualtiesCertainty?: string;
  campaignMapVectors?: {
    label: string;
    points: [number, number][]; // [lat, lng]
  }[];
}

export interface BattleEstimate {
  value?: string;
  min?: number;
  max?: number;
  unit?: string;
  source?: string;
  estimationMethod?:
    | 'contemporary_account'
    | 'archaeological'
    | 'modern_estimate'
    | 'wikipedia_infobox'
    | 'wikidata'
    | 'unknown';
  uncertaintyNotes?: string;
}

export interface BattleCommanderDetail {
  name: string;
  title?: string;
  polityId?: string;
  polityName?: string;
  role?: string;
  rulerId?: string;
  qid?: string;
  bio?: string;
}

export type BattleOutcomeValue =
  | 'Victory'
  | 'Defeat'
  | 'Draw'
  | 'Inconclusive'
  | 'Undetermined'
  | 'Disputed';

export type BattleVerificationStatus =
  | 'verified'
  | 'corroborated'
  | 'single_source'
  | 'disputed'
  | 'unverified';

export type BattleOutcomeConfidence =
  | 'high'
  | 'medium'
  | 'low'
  | 'disputed'
  | 'unverified';

export interface BattleSide {
  sideKey: string;
  factionId?: string;
  polityId?: string;
  polityQid?: string;
  polityName: string;
  allies?: string[];
  commanders: BattleCommanderDetail[];
  militaryComposition?: string[];
  estimatedStrength?: string;
  strengthBreakdown?: BattleEstimate[];
  strengthSource?: string;
  casualtiesReported?: string;
  casualtiesStructured?: BattleEstimate[];
}

export interface BattleOutcome {
  battleId?: string;
  sideAId?: string;
  sideBId?: string;
  sideIds?: string[];
  winningSideId?: string;
  losingSideId?: string;
  outcomeValue?: BattleOutcomeValue;
  outcomeConfidence?: BattleOutcomeConfidence;
  historicalSources?: BattleSourceAttribution[];
  verificationStatus?: BattleVerificationStatus;
  perspectiveNotes?: string;
  result: string;
  winningSide?: string;
  defeatedSide?: string;
  classification: 'decisive' | 'indecisive' | 'disputed' | 'victory' | 'unknown';
  disputedNotes?: string;
  consequences?: string;
}

export interface BattleSourceAttribution {
  title: string;
  authorOrInstitution?: string;
  publicationDate?: string;
  url?: string;
  supports?: string;
  verificationLevel: 'verified' | 'historical_estimate' | 'disputed' | 'unknown';
}

export interface BattleNarratives {
  background?: string;
  causes?: string;
  forcesAndCommanders?: string;
  battleNarrative?: string;
  turningPoints?: string;
  consequences?: string;
  historicalSignificance?: string;
}

export type BattleCompletenessLevel =
  | 'Well Documented'
  | 'Partially Documented'
  | 'Limited Historical Records';

export interface BattleCompletenessAudit {
  generatedAt: string;
  totalBattles: number;
  enrichedDossiers: number;
  wellDocumented: number;
  partiallyDocumented: number;
  limitedHistoricalRecords: number;
  nameOrLocationOnly: number;
  missingParticipants: number;
  unknownWinner: number;
  missingArmyStrength: number;
  missingHistoricalDescriptions: number;
  missingReferences: number;
  uncertainDatesOrLocations: number;
}

export interface EnrichedWarParticipant {
  name: string;
  polityQid?: string;
  side: string;
  role: string;
  viaCoalition?: boolean;
  entryYear?: number;
  exitYear?: number;
  casualties?: number;
}

export interface EnrichedWarRecord {
  id: string;
  qid?: string;
  name: string;
  startYear: number;
  endYear: number;
  datePrecision: string;
  conflictType?: string;
  parentConflict?: string;
  period?: string;
  region?: string;
  description?: string;
  wikipediaUrl?: string;
  outcomeSummary?: string;
  outcomeStatus?: 'established' | 'ongoing' | 'disputed' | 'undetermined';
  participants: EnrichedWarParticipant[];
  battleIds: string[];
  battleCount: number;
  sources: { title: string; url?: string; license: string }[];
}

export interface BattleDossier {
  id: string;
  qid?: string;
  name: string;
  alternativeNames?: string[];
  dateString: string;
  datePrecision?: string;
  year: number;
  endYear?: number;
  period?: string;
  locationName: string;
  coordinates: [number, number]; // [lat, lng]
  coordFrom?: string;
  historicalRegion?: string;
  presentDayCountry?: string;
  associatedWarId?: string;
  associatedWarName?: string;
  atSea?: boolean;
  kind?: string;
  sides: BattleSide[];
  outcome: BattleOutcome;
  casualtiesSummary?: string;
  casualtiesLow?: number;
  casualtiesHigh?: number;
  narratives: BattleNarratives;
  sources: BattleSourceAttribution[];
  missingFields?: string[];
  completenessLevel?: BattleCompletenessLevel;
  confidence: 'curated' | 'high' | 'medium' | 'basic';
  lastUpdated?: string;
}

export interface BattleCombatant {
  polityId: string;
  label: string;
  commanders: string[];
  estimatedStrength?: string;
}

export interface Battle {
  id: string;
  name: string;
  alternativeNames?: string[];
  warId?: string;
  year: number;
  endYear?: number;
  dateString: string;
  locationName: string;
  coordinates: [number, number]; // [lat, lng]
  historicalRegion?: string;
  presentDayCountry?: string;
  sideAId?: string;
  sideBId?: string;
  winningSideId?: string;
  losingSideId?: string;
  outcome?: BattleOutcomeValue;
  outcomeClassification?: BattleOutcome['classification'];
  outcomeConfidence?: BattleOutcomeConfidence;
  verificationStatus?: BattleVerificationStatus;
  perspectiveNotes?: string;
  combatants: BattleCombatant[];
  result: string;
  background: string;
  forces: string;
  strategy: string;
  course: string;
  significance: string;
  consequences?: string;
  uncertaintyDisputed?: string;
  casualtyEstimate?: string;
  sourceIds: string[];
}

export interface HistoricalEvent {
  id: string;
  name: string;
  year: number;
  dateString: string;
  locationName: string;
  coordinates?: [number, number]; // [lat, lng]
  participants: string[];
  polityIds: string[];
  rulerIds?: string[];
  description: string;
  historicalSignificance: string;
  category: 'political' | 'cultural' | 'religious' | 'scientific' | 'migration' | 'treaty' | 'economic' | 'conquest';
  relatedWarIds?: string[];
  sourceIds: string[];
}

export interface CapitalCity {
  id: string;
  name: string;
  ancientNames: {
    name: string;
    validFrom: number;
    validUntil: number;
  }[];
  coordinates: [number, number]; // [lat, lng]
  periods: {
    polityId: string;
    validFrom: number;
    validUntil: number;
    isPrimaryCapital: boolean;
  }[];
  significance: string;
  relatedRulers: string[];
  majorEvents: string[];
  sourceIds: string[];
}

export interface CultureDetails {
  primaryLanguages: string[];
  religions: string[];
  architecturalStyle: string;
  artAndLiterature: string;
  socialStructure: string;
}

export interface Polity {
  id: string;
  name: string;
  alternativeNames: string[];
  type: PolityType;
  startDate: number;
  endDate: number;
  displayPeriod?: string;
  region: HistoricalRegion;
  capitalId: string;
  capitalName: string;
  capitalCoords: [number, number]; // [lat, lng]
  rulers: string[]; // ruler IDs
  symbol: HistoricalSymbol;
  wars: string[]; // war IDs
  battles: string[]; // battle IDs
  events: string[]; // event IDs
  culture: CultureDetails;
  rise: string;
  expansion: string;
  decline: string;
  end: string;
  overview: string;
  color: string;
  certainty: CertaintyLevel;
  sourceIds: string[];
}

export interface HistoricalClaim {
  id: string;
  entityId: string;
  topic: string;
  claimA: {
    description: string;
    source: string;
  };
  claimB: {
    description: string;
    source: string;
  };
  status: 'disputed' | 'approximate' | 'consensus_uncertain';
}

export interface ModernCountrySuccessor {
  modernCountry: string;
  isoCode: string;
  center: [number, number];
  successors: {
    polityId: string;
    periodString: string;
    relationship: 'predecessor_state' | 'territorial_overlap' | 'colonial_administration' | 'dynastic_realm';
    notes: string;
  }[];
}

export interface LearnModuleStep {
  stepNumber: number;
  title: string;
  year: number;
  targetCoords?: [number, number];
  zoom?: number;
  highlightPolities?: string[];
  highlightBattles?: string[];
  narrativeText: string;
  keyInsights: string[];
  sourceReference: string;
}

export interface LearnModule {
  id: string;
  title: string;
  subtitle: string;
  era: HistoricalEra;
  coverImage?: string;
  estimatedMinutes: number;
  description: string;
  steps: LearnModuleStep[];
}

export interface MapLayerState {
  territories: boolean;
  borders: boolean;
  ancientPlaces: boolean;
  capitals: boolean;
  battles: boolean;
  campaigns: boolean;
  events: boolean;
  modernBorders: boolean;
  ancientRoads?: boolean;
  aqueductsCanals?: boolean;
  inlandWaterways?: boolean;
  cshapesBorders?: boolean;
}

export interface PolityProfileSupplement {
  title: string;
  summary: string;
  extract: string;
  wikipediaUrl?: string | null;
  entryUrl?: string;
  startYear?: number;
  endYear?: number;
  chronologyRegion?: string;
  chronologyUrl?: string;
  source: string;
}

export interface PolityDossier {
  id: string;
  name: string;
  alternatives: string[];
  polityType: string;
  region: string | null;
  subregion: string | null;
  startYear: number;
  endYear: number;
  maxAreaKm2?: number | null;
  capitals: string[];
  government: string[];
  religions: string[];
  languages: string[];
  precededBy: string[];
  succeededBy: string[];
  summary: string;
  extract: string;
  wikipediaUrl?: string | null;
  chronologyUrl?: string | null;
  linkedWars: {
    id: string;
    name: string;
    startYear: number | null;
    endYear: number | null;
    side?: string;
  }[];
  linkedBattles?: {
    id: string;
    qid?: string | null;
    name: string;
    year: number;
    location?: string | null;
    outcomeSummary?: string | null;
  }[];
  territoryHistory?: {
    snapshotCount: number;
    initialYear: number;
    initialAreaKm2: number;
    peakYear: number;
    peakAreaKm2: number;
    finalYear: number;
    finalAreaKm2: number;
    narrative: string;
    timeline: { fromYear: number; toYear: number; areaKm2: number }[];
  };
  completenessLevel: BattleCompletenessLevel;
  sources: { title: string; license: string; url?: string | null }[];
}

export interface OttomanSultansEnriched {
  source: string;
  license: string;
  doi: string;
  sultans: {
    reignSeq: number;
    sultanNo: number | null;
    name: string;
    nameTr: string;
    epithet?: string | null;
    title: string;
    reignStart: number;
    reignEnd: number;
    birthYear?: number | null;
    deathYear?: number | null;
    areaAtAccessionKm2: number;
    areaAtEndKm2: number;
    peakAreaKm2: number;
    gainsCount: number;
    lossesCount: number;
  }[];
  events: {
    id: string;
    year: number;
    name: string;
    type: string;
    description: string;
    source: string;
  }[];
  territorialChangesCount: number;
  sampleTerritorialChanges: {
    year: number | null;
    action?: string;
    region?: string;
    areaKm2?: number | null;
    reason?: string;
  }[];
}

export interface SupplementalEventRecord {
  id: string;
  name: string;
  year: number;
  dateString: string;
  locationName: string;
  coordinates: [number, number]; // [lat, lng]
  category: string;
  description: string;
  sources: string[];
  attribution: string;
}

export interface GeoFeatureDetail {
  id: string;
  name: string;
  kind: string;
  classification?: string;
  timeperiod?: string;
  fromYear?: number;
  toYear?: number;
  capitalName?: string;
  areaKm2?: number;
  source: string;
  license: string;
  notes?: string;
}

export interface CliopatriaPolityMeta {
  id: string;
  name: string;
  startYear: number;
  endYear: number;
  wikidataId?: string;
  seshatId?: string;
  wikipedia?: string;
  maxAreaKm2?: number;
  centroid?: [number, number]; // [lng, lat]
  shapeCount: number;
  curatedPolityId?: string | null;
  region?: string;
  polityType?: string;
  source: string;
  license: string;
}

export interface CliopatriaFeatureProps {
  id: string;
  polityId: string;
  name: string;
  fromYear: number;
  toYear: number;
  areaKm2?: number;
  wikidataId?: string;
  seshatId?: string;
  wikipedia?: string;
  edgePrecision?: string;
  fillColor: string;
  inkColor: string;
  curatedPolityId?: string;
  source: string;
}

export interface CliopatriaEraIndexEntry {
  id: string;
  minYear: number;
  maxYear: number;
  file: string;
  featureCount: number;
}

export interface AncientPlace {
  id: string;
  pleiadesId: number;
  uri: string;
  title: string;
  altNames: { name: string; language?: string; romanized?: string }[];
  placeTypes: string[];
  coordinates: [number, number]; // [lat, lng]
  locationPrecision: 'precise' | 'rough' | string;
  accuracyRadiusMeters?: number;
  minYear?: number;
  maxYear?: number;
  description: string;
  provenance: string;
  connections: { targetId: string; title: string; type: string }[];
  importance: number;
  source: string;
  license: string;
}

export interface WikidataBattleRecord {
  id: string;
  qid: string;
  name: string;
  year: number;
  yearText: string;
  era?: string;
  century?: string;
  coordinates: [number, number]; // [lat, lng]
  coordFrom: string;
  location?: string;
  country?: string;
  continent?: string;
  atSea?: boolean;
  kind?: string;
  war?: string;
  conflict?: string;
  sitelinks: number;
  casualtiesLow?: number;
  casualtiesHigh?: number;
  wikipediaTitle?: string;
  battleCategory?: string;
  hasDossier?: boolean;
  completenessLevel?: BattleCompletenessLevel;
  outcomeSummary?: string;
  outcomeValue?: BattleOutcomeValue;
  winningSide?: string;
  defeatedSide?: string;
  winningSideId?: string;
  losingSideId?: string;
  verificationStatus?: BattleVerificationStatus;
  source: string;
  license: string;
}

export type AncientCivRegion =
  | 'Africa'
  | 'Mesopotamia & Near East'
  | 'South Asia'
  | 'East Asia'
  | 'Southeast Asia'
  | 'Europe'
  | 'Central Asia & Steppe'
  | 'The Americas'
  | 'Oceania';

export type AncientCivClassification =
  | 'Imperial State'
  | 'Kingdom / Monarchy'
  | 'Republic / Oligarchy'
  | 'City-State Network'
  | 'Steppe Confederation'
  | 'Archaeological Culture'
  | 'Historical Period / Society';

export interface AncientCivVisualItem {
  id: string;
  category: 'archaeological_photo' | 'historical_artefact' | 'historical_reconstruction';
  title: string;
  locationName?: string;
  modernCountry?: string;
  dateLabel?: string;
  material?: string;
  provenance?: string;
  collection?: string;
  caption: string;
  imageUrl?: string | null;
  sourceName: string;
  sourceUrl?: string | null;
  attribution?: string | null;
  license: string;
  coordinates?: [number, number];
}

export interface AncientCivPhase {
  phase: string;
  span: string;
  narrative: string;
}

export interface AncientCivRelationship {
  targetId?: string;
  name: string;
  relationType:
    | 'predecessor'
    | 'political_successor'
    | 'cultural_heir'
    | 'trade_partner'
    | 'rival_conflict'
    | 'conqueror'
    | 'conquered';
  note: string;
}

export interface AncientCivMilestone {
  year: number;
  dateLabel: string;
  title: string;
  kind: 'foundation' | 'political' | 'war' | 'cultural' | 'achievement' | 'decline';
  description: string;
  eventId?: string;
  battleQid?: string;
}

export interface AncientCivilization {
  id: string;
  wikidataId?: string | null;
  cliopatriaId?: string | null;
  curatedPolityId?: string | null;
  name: string;
  alternativeNames: string[];
  scriptsAndNativeNames?: string[];
  classification: AncientCivClassification;
  region: AncientCivRegion;
  subregion: string;
  startYear: number;
  endYear: number;
  dateApprox: boolean;
  dateDisplay: string;
  historicalPeriod: string;
  centerCoords: [number, number]; // [lat, lng]
  approxRadiusKm: number;
  featured?: boolean;
  scholarlyCaveat?: string | null;
  overview: string;
  foundingCircumstances: string;
  significance: string;
  geography: {
    extentSummary: string;
    coreRegions: string[];
    majorCities: string[];
    capitals: { name: string; period?: string }[];
    geographicFeatures: string[];
    tradeRoutes: string[];
    modernCountries: string[];
    boundaryNote: string;
  };
  developmentPhases: AncientCivPhase[];
  government: {
    systemType: string;
    administration: string;
    lawsAndInstitutions: string;
    militaryOrganization: string;
    taxationAndEconomy: string;
    successionAndReforms: string;
  };
  societyAndDailyLife: {
    socialHierarchy: string;
    familyAndGender: string;
    educationAndWriting: string;
    agricultureFoodClothing: string;
    urbanPlanningAndHousing: string;
    socialInstitutionsNote: string;
  };
  religionAndCulture: {
    beliefsAndDeities: string;
    sacredPlacesAndRituals: string;
    literaturePhilosophyArt: string;
    languagesAndScripts: string[];
    culturalExchange: string;
  };
  architectureAndEngineering: {
    summary: string;
    monuments: string[];
    innovations: string[];
  };
  economyAndTrade: {
    agricultureAndCommodities: string;
    networksAndMaritime: string;
    currencyAndMarkets: string;
  };
  scienceAndAchievements: {
    achievements: { field: string; contribution: string; attributionNote?: string }[];
  };
  warfareAndMilitary: {
    overview: string;
    technologiesAndTactics: string[];
    linkedWarIds: string[];
    linkedBattleIds: string[];
  };
  linkedRulers: {
    id?: string;
    name: string;
    role: string;
    reign?: string;
    isProphet?: boolean;
    arabicCalligraphy?: string;
    arabicHonorific?: string;
  }[];
  linkedPlaces: {
    id?: string;
    title: string;
    kind: string;
    coordinates: [number, number];
    modernCountry?: string;
    note?: string;
  }[];
  relationships: AncientCivRelationship[];
  timeline: AncientCivMilestone[];
  declineAndLegacy: {
    internalFactors: string;
    externalPressures: string;
    environmentalEconomic: string;
    successorStates: string[];
    enduringLegacy: string;
  };
  visuals: {
    archaeologicalPhotos: AncientCivVisualItem[];
    artefacts: AncientCivVisualItem[];
    reconstructions: AncientCivVisualItem[];
  };
  sources: {
    title: string;
    authorOrInstitution?: string;
    url?: string;
    license: string;
    verificationDate: string;
  }[];
}


