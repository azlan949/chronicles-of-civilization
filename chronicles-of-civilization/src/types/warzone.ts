export type WarZoneEra = 'ancient' | 'medieval' | 'early_modern' | 'industrial_modern';

export type TerrainType =
  | 'plains'
  | 'hills'
  | 'mountains'
  | 'forest'
  | 'river_crossing'
  | 'desert'
  | 'coastal'
  | 'fortified_city'
  | 'mountain_pass';

export type UnitCategory =
  | 'infantry'
  | 'spearmen'
  | 'ranged'
  | 'cavalry'
  | 'elephants'
  | 'chariots'
  | 'siege'
  | 'artillery'
  | 'naval'
  | 'armor'
  | 'air';

export interface WarZoneUnitType {
  id: string;
  name: string;
  era: WarZoneEra;
  category: UnitCategory;
  minYear: number;
  maxYear: number;
  attack: number;
  defense: number;
  movement: number; // relative continuous speed multiplier
  range: number; // <=1.2 melee radius multiplier, >1.5 ranged/artillery radius multiplier
  cost: number;
  abstractStrength: number; // abstract troops/crew representation per squad unit
  isArtillery?: boolean;
  description: string;
  historicalAvailability: string;
}

export type SideId = 'red' | 'blue';

export type FormationShape =
  | 'line'
  | 'column'
  | 'defensive_line'
  | 'square'
  | 'wedge'
  | 'flanking'
  | 'scattered';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type DivisionStance =
  | 'offensive'
  | 'attack'
  | 'defensive'
  | 'flank_left'
  | 'flank_right'
  | 'hold_position'
  | 'capture_objective'
  | 'protect_supply'
  | 'pursue'
  | 'encircle'
  | 'reinforce'
  | 'regroup'
  | 'retreat_regroup'
  | 'withdraw';

export type UnitStatus =
  | 'ready'
  | 'advancing'
  | 'engaging'
  | 'flanking'
  | 'defending'
  | 'regrouping'
  | 'retreating'
  | 'routed';

export interface Point2D {
  x: number; // continuous 0..1000
  y: number; // continuous 0..600
}

export interface TerrainFeature {
  id: string;
  terrain: TerrainType;
  kind:
    | 'polygon'
    | 'river'
    | 'coast'
    | 'lake'
    | 'city'
    | 'fortress'
    | 'watchtower'
    | 'siege_camp'
    | 'trench'
    | 'seawall'
    | 'harbor'
    | 'road';
  label?: string;
  points: Point2D[];
  width?: number;
  bridges?: Array<Point2D & { label?: string }>;
  defenseBonus?: number;
}

export interface BattleObjective {
  id: string;
  label: string;
  x: number; // 0..1000
  y: number; // 0..600
  radius: number;
  points: number;
  owner: SideId | 'neutral';
}

export interface PlacedDivision {
  id: string;
  name: string;
  side: SideId;
  unitTypeId: string;
  quantity: number; // 1..8 formations represented
  x: number; // 0..1000 continuous map coordinate
  y: number; // 0..600 continuous map coordinate
  waypoints: Point2D[];
  stance: DivisionStance;
  formation?: FormationShape;
  facingDeg?: number;
  status: UnitStatus;
  commanderName?: string;
  targetDivisionId?: string;
  currentIntegrity: number; // 0..100 %
  morale: number; // 0..100
  fatigue: number; // 0..100
  supply: number; // 0..100
}

export interface BattlefieldTile {
  row: number;
  col: number;
  terrain: TerrainType;
  label?: string;
  isObjective?: boolean;
  objectivePoints?: number;
  owner?: SideId | 'neutral';
}

export interface SideConfiguration {
  side: SideId;
  factionName: string;
  polityId?: string;
  commanderName: string;
  commandCapability: number; // 1..5
  controller: 'human' | 'ai';
  overallStrategy: DivisionStance;
  budget: number;
}

export type CreditMode = 'unlimited' | 'custom';

export interface WarZoneScenario {
  id: string;
  title: string;
  basedOnWarId?: string;
  basedOnBattleId?: string;
  historicalYear: number;
  era: WarZoneEra;
  primaryTerrain: TerrainType;
  creditMode?: CreditMode;
  mapScaleLabel: string;
  mapIllustrationNote: string;
  isUserModified: boolean;
  allowCrossEraUnits: boolean;
  seed: number;
  maxTurns: number;
  redSide: SideConfiguration;
  blueSide: SideConfiguration;
  terrainFeatures: TerrainFeature[];
  objectives: BattleObjective[];
  tiles: BattlefieldTile[]; // kept optional/compatibility fallback only
  divisions: PlacedDivision[];
  updatedAt?: string;
}

export interface CombatVector {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  side: SideId;
  kind: 'melee' | 'arrow' | 'artillery' | 'retreat';
}

export interface SimulationTurnEvent {
  turn: number;
  actorSide: SideId | 'system';
  summary: string;
  kind: 'movement' | 'bombardment' | 'melee' | 'objective' | 'morale' | 'outcome';
}

export interface SimulationSnapshot {
  turn: number;
  divisions: PlacedDivision[];
  objectives: BattleObjective[];
  /** Flattened scalar field over FIELD_COLS x FIELD_ROWS where >0 = Red control, <0 = Blue control */
  territoryField: number[];
  redControlPct: number;
  blueControlPct: number;
  vectors: CombatVector[];
  redScore: number;
  blueScore: number;
  events: SimulationTurnEvent[];
}

export interface WarZoneSimulationResult {
  scenarioTitle: string;
  seed: number;
  winner: SideId | 'draw';
  winnerFaction: string;
  totalTurns: number;
  objectivesRed: number;
  objectivesBlue: number;
  redControlPctFinal: number;
  blueControlPctFinal: number;
  redInitialStrength: number;
  redRemainingStrength: number;
  blueInitialStrength: number;
  blueRemainingStrength: number;
  redUnitsLost: number;
  blueUnitsLost: number;
  redBudget?: number;
  blueBudget?: number;
  redPointsSpent?: number;
  bluePointsSpent?: number;
  redPointsRemaining?: number;
  bluePointsRemaining?: number;
  turningPoints: string[];
  turnHistory: SimulationSnapshot[];
  events: SimulationTurnEvent[];
  disclaimer: 'SIMULATED RESULT — NOT A HISTORICAL OUTCOME.';
}
