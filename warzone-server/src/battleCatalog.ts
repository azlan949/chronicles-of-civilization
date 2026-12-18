export type SideId = 'red' | 'blue';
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

export interface Point2D {
  x: number;
  y: number;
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
  x: number;
  y: number;
  radius: number;
  points: number;
  owner: SideId | 'neutral';
}

export interface ServerUnitStats {
  id: string;
  name: string;
  era: WarZoneEra;
  category: string;
  attack: number;
  defense: number;
  movement: number;
  range: number;
  cost: number;
  abstractStrength: number;
  sightRange: number;
  isArtillery?: boolean;
}

export const MAP_WIDTH = 1000;
export const MAP_HEIGHT = 600;

export const SERVER_UNITS: Record<string, ServerUnitStats> = {
  ancient_infantry: { id: 'ancient_infantry', name: 'Heavy Infantry', era: 'ancient', category: 'infantry', attack: 14, defense: 16, movement: 2, range: 1, cost: 120, abstractStrength: 1000, sightRange: 210 },
  ancient_spearmen: { id: 'ancient_spearmen', name: 'Phalanx & Spearmen', era: 'ancient', category: 'spearmen', attack: 12, defense: 17, movement: 2, range: 1, cost: 110, abstractStrength: 1000, sightRange: 205 },
  ancient_archers: { id: 'ancient_archers', name: 'Foot Archers', era: 'ancient', category: 'ranged', attack: 12, defense: 7, movement: 2, range: 2, cost: 95, abstractStrength: 800, sightRange: 255 },
  ancient_cavalry: { id: 'ancient_cavalry', name: 'Shock Cavalry', era: 'ancient', category: 'cavalry', attack: 17, defense: 11, movement: 4, range: 1, cost: 160, abstractStrength: 450, sightRange: 300 },
  ancient_chariots: { id: 'ancient_chariots', name: 'Battle Chariots', era: 'ancient', category: 'chariots', attack: 16, defense: 9, movement: 4, range: 1, cost: 155, abstractStrength: 300, sightRange: 270 },
  ancient_elephants: { id: 'ancient_elephants', name: 'War Elephants', era: 'ancient', category: 'elephants', attack: 21, defense: 15, movement: 2, range: 1, cost: 220, abstractStrength: 250, sightRange: 220 },
  ancient_siege: { id: 'ancient_siege', name: 'Ballistae', era: 'ancient', category: 'siege', attack: 16, defense: 6, movement: 1, range: 3, cost: 170, abstractStrength: 40, sightRange: 230, isArtillery: true },
  ancient_naval: { id: 'ancient_naval', name: 'Trireme Squadron', era: 'ancient', category: 'naval', attack: 15, defense: 13, movement: 3, range: 2, cost: 165, abstractStrength: 350, sightRange: 290 },
  medieval_heavy_infantry: { id: 'medieval_heavy_infantry', name: 'Men-at-Arms', era: 'medieval', category: 'infantry', attack: 15, defense: 18, movement: 2, range: 1, cost: 145, abstractStrength: 800, sightRange: 200 },
  medieval_light_infantry: { id: 'medieval_light_infantry', name: 'Levy Foot', era: 'medieval', category: 'infantry', attack: 10, defense: 12, movement: 2, range: 1, cost: 85, abstractStrength: 1200, sightRange: 210 },
  medieval_longbowmen: { id: 'medieval_longbowmen', name: 'Longbowmen', era: 'medieval', category: 'ranged', attack: 14, defense: 8, movement: 2, range: 2, cost: 125, abstractStrength: 750, sightRange: 265 },
  medieval_knights: { id: 'medieval_knights', name: 'Mounted Knights', era: 'medieval', category: 'cavalry', attack: 19, defense: 14, movement: 4, range: 1, cost: 210, abstractStrength: 400, sightRange: 295 },
  medieval_horse_archers: { id: 'medieval_horse_archers', name: 'Horse Archers', era: 'medieval', category: 'cavalry', attack: 15, defense: 10, movement: 5, range: 2, cost: 175, abstractStrength: 600, sightRange: 320 },
  medieval_trebuchet: { id: 'medieval_trebuchet', name: 'Trebuchets', era: 'medieval', category: 'siege', attack: 19, defense: 6, movement: 1, range: 3, cost: 215, abstractStrength: 24, sightRange: 240, isArtillery: true },
  early_modern_musketeers: { id: 'early_modern_musketeers', name: 'Line Infantry', era: 'early_modern', category: 'infantry', attack: 17, defense: 16, movement: 2, range: 2, cost: 145, abstractStrength: 1000, sightRange: 225 },
  early_modern_pikemen: { id: 'early_modern_pikemen', name: 'Tercio Pikemen', era: 'early_modern', category: 'spearmen', attack: 14, defense: 19, movement: 2, range: 1, cost: 120, abstractStrength: 1000, sightRange: 210 },
  early_modern_cavalry: { id: 'early_modern_cavalry', name: 'Cuirassiers', era: 'early_modern', category: 'cavalry', attack: 19, defense: 13, movement: 4, range: 1, cost: 190, abstractStrength: 500, sightRange: 300 },
  early_modern_field_cannon: { id: 'early_modern_field_cannon', name: 'Field Cannons', era: 'early_modern', category: 'artillery', attack: 22, defense: 7, movement: 1, range: 3.5, cost: 230, abstractStrength: 120, sightRange: 260, isArtillery: true },
  early_modern_siege_cannon: { id: 'early_modern_siege_cannon', name: 'Siege Cannons', era: 'early_modern', category: 'artillery', attack: 25, defense: 6, movement: 1, range: 4, cost: 265, abstractStrength: 80, sightRange: 260, isArtillery: true },
  early_modern_naval: { id: 'early_modern_naval', name: 'Ship of the Line', era: 'early_modern', category: 'naval', attack: 22, defense: 18, movement: 3, range: 3, cost: 245, abstractStrength: 600, sightRange: 310 },
  modern_infantry: { id: 'modern_infantry', name: 'Rifle Infantry', era: 'industrial_modern', category: 'infantry', attack: 18, defense: 17, movement: 2.5, range: 2, cost: 165, abstractStrength: 1200, sightRange: 240 },
  modern_artillery: { id: 'modern_artillery', name: 'Howitzer Artillery', era: 'industrial_modern', category: 'artillery', attack: 26, defense: 7, movement: 1.5, range: 4.5, cost: 275, abstractStrength: 160, sightRange: 270, isArtillery: true },
  modern_armor: { id: 'modern_armor', name: 'Armored Tanks', era: 'industrial_modern', category: 'armor', attack: 25, defense: 22, movement: 4, range: 2, cost: 320, abstractStrength: 180, sightRange: 290 },
  modern_aircraft: { id: 'modern_aircraft', name: 'Tactical Air Wing', era: 'industrial_modern', category: 'air', attack: 24, defense: 10, movement: 7, range: 3, cost: 310, abstractStrength: 80, sightRange: 380 },
  modern_naval: { id: 'modern_naval', name: 'Naval Cruiser Fleet', era: 'industrial_modern', category: 'naval', attack: 25, defense: 20, movement: 4, range: 4, cost: 285, abstractStrength: 900, sightRange: 340 },
};

export function buildServerTerrainFeatures(primary: TerrainType): {
  terrainFeatures: TerrainFeature[];
  objectives: BattleObjective[];
} {
  if (primary === 'river_crossing') {
    return {
      terrainFeatures: [
        {
          id: 'main_river',
          terrain: 'river_crossing',
          kind: 'river',
          label: 'Central River',
          width: 34,
          points: [
            { x: 515, y: 0 },
            { x: 475, y: 180 },
            { x: 525, y: 380 },
            { x: 485, y: 600 },
          ],
          bridges: [
            { x: 488, y: 175, label: 'North Stone Bridge' },
            { x: 512, y: 390, label: 'South Ford Crossing' },
          ],
        },
        {
          id: 'east_hills',
          terrain: 'hills',
          kind: 'polygon',
          label: 'Eastern Ridges',
          points: [
            { x: 640, y: 110 },
            { x: 760, y: 140 },
            { x: 750, y: 270 },
            { x: 625, y: 240 },
          ],
        },
      ],
      objectives: [
        { id: 'obj_bridge_n', label: 'North Stone Bridge', x: 488, y: 175, radius: 36, points: 25, owner: 'neutral' },
        { id: 'obj_bridge_s', label: 'South Ford', x: 512, y: 390, radius: 36, points: 25, owner: 'neutral' },
      ],
    };
  }
  if (primary === 'mountain_pass') {
    return {
      terrainFeatures: [
        {
          id: 'pass_north',
          terrain: 'mountains',
          kind: 'polygon',
          label: 'Northern Peaks',
          points: [
            { x: 390, y: 0 },
            { x: 610, y: 0 },
            { x: 575, y: 215 },
            { x: 420, y: 215 },
          ],
        },
        {
          id: 'pass_south',
          terrain: 'mountains',
          kind: 'polygon',
          label: 'Southern Crags',
          points: [
            { x: 405, y: 385 },
            { x: 595, y: 385 },
            { x: 635, y: 600 },
            { x: 375, y: 600 },
          ],
        },
      ],
      objectives: [
        { id: 'obj_pass', label: 'Central Mountain Pass', x: 500, y: 300, radius: 44, points: 35, owner: 'neutral' },
      ],
    };
  }
  if (primary === 'coastal') {
    return {
      terrainFeatures: [
        {
          id: 'cs_sea',
          terrain: 'coastal',
          kind: 'coast',
          label: 'Harbor Bay & Naval Strait',
          points: [
            { x: 0, y: 0 }, { x: 1000, y: 0 }, { x: 1000, y: 185 },
            { x: 745, y: 205 }, { x: 495, y: 165 }, { x: 245, y: 200 }, { x: 0, y: 178 },
          ],
        },
        {
          id: 'cs_harbor_pier',
          terrain: 'fortified_city',
          kind: 'harbor',
          label: 'Royal Harbor Quayside',
          defenseBonus: 1.18,
          points: [
            { x: 470, y: 158 }, { x: 545, y: 158 }, { x: 545, y: 222 }, { x: 470, y: 222 },
          ],
        },
        {
          id: 'cs_seawall',
          terrain: 'fortified_city',
          kind: 'seawall',
          label: 'Harbor Stone Seawall',
          width: 14,
          points: [
            { x: 410, y: 208 }, { x: 595, y: 208 }, { x: 710, y: 225 },
          ],
        },
        {
          id: 'cs_citadel',
          terrain: 'fortified_city',
          kind: 'fortress',
          label: 'Coastal Citadel',
          defenseBonus: 1.28,
          points: [
            { x: 595, y: 245 }, { x: 725, y: 245 }, { x: 725, y: 375 }, { x: 595, y: 375 },
          ],
        },
        {
          id: 'cs_watchtower_w',
          terrain: 'fortified_city',
          kind: 'watchtower',
          label: 'West Cape Beacon Tower',
          defenseBonus: 1.2,
          points: [
            { x: 215, y: 240 }, { x: 268, y: 240 }, { x: 268, y: 292 }, { x: 215, y: 292 },
          ],
        },
      ],
      objectives: [
        { id: 'obj_port', label: 'Naval Quayside', x: 508, y: 190, radius: 42, points: 25, owner: 'neutral' },
        { id: 'obj_citadel', label: 'Coastal Citadel', x: 660, y: 310, radius: 46, points: 35, owner: 'blue' },
      ],
    };
  }
  if (primary === 'fortified_city') {
    return {
      terrainFeatures: [
        {
          id: 'fc_water',
          terrain: 'coastal',
          kind: 'coast',
          label: 'Estuary Harbor Channel',
          points: [
            { x: 705, y: 0 }, { x: 1000, y: 0 }, { x: 1000, y: 155 }, { x: 730, y: 148 },
          ],
        },
        {
          id: 'citadel',
          terrain: 'fortified_city',
          kind: 'city',
          label: 'Fortified Citadel Walls',
          defenseBonus: 1.24,
          points: [
            { x: 650, y: 165 }, { x: 865, y: 165 }, { x: 865, y: 455 }, { x: 650, y: 455 },
          ],
        },
        {
          id: 'fc_inner_keep',
          terrain: 'fortified_city',
          kind: 'fortress',
          label: 'Inner Bastion Keep',
          defenseBonus: 1.32,
          points: [
            { x: 730, y: 235 }, { x: 830, y: 235 }, { x: 830, y: 375 }, { x: 730, y: 375 },
          ],
        },
        {
          id: 'fc_siege_camp',
          terrain: 'plains',
          kind: 'siege_camp',
          label: 'West Palisaded Siege Camp',
          defenseBonus: 1.16,
          points: [
            { x: 195, y: 205 }, { x: 315, y: 205 }, { x: 315, y: 390 }, { x: 195, y: 390 },
          ],
        },
        {
          id: 'fc_trench',
          terrain: 'plains',
          kind: 'trench',
          label: 'Siege Approach Trenches',
          defenseBonus: 1.18,
          points: [
            { x: 505, y: 225 }, { x: 575, y: 225 }, { x: 575, y: 375 }, { x: 505, y: 375 },
          ],
        },
      ],
      objectives: [
        { id: 'obj_gate', label: 'Outer Gate', x: 655, y: 300, radius: 36, points: 25, owner: 'blue' },
        { id: 'obj_citadel', label: 'Inner Bastion Keep', x: 780, y: 305, radius: 42, points: 40, owner: 'blue' },
      ],
    };
  }
  return {
    terrainFeatures: [
      {
        id: 'center_hill',
        terrain: 'hills',
        kind: 'polygon',
        label: 'Central Ridge',
        points: [
          { x: 440, y: 210 },
          { x: 560, y: 205 },
          { x: 570, y: 345 },
          { x: 430, y: 350 },
        ],
      },
      {
        id: 'north_woods',
        terrain: 'forest',
        kind: 'polygon',
        label: 'North Woods',
        points: [
          { x: 360, y: 55 },
          { x: 485, y: 45 },
          { x: 500, y: 145 },
          { x: 370, y: 155 },
        ],
      },
    ],
    objectives: [
      { id: 'obj_center', label: 'Central High Ground', x: 500, y: 280, radius: 42, points: 30, owner: 'neutral' },
      { id: 'obj_south', label: 'South Flank Route', x: 500, y: 495, radius: 34, points: 20, owner: 'neutral' },
    ],
  };
}
