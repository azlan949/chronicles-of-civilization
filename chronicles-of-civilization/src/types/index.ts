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

export interface Ruler {
  id: string;
  name: string;
  alternativeNames: string[];
  reignStart: number;
  reignEnd: number;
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

export interface BattleCombatant {
  polityId: string;
  label: string;
  commanders: string[];
  estimatedStrength?: string;
}

export interface Battle {
  id: string;
  name: string;
  warId?: string;
  year: number;
  endYear?: number;
  dateString: string;
  locationName: string;
  coordinates: [number, number]; // [lat, lng]
  combatants: BattleCombatant[];
  result: string;
  background: string;
  forces: string;
  strategy: string;
  course: string;
  significance: string;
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
