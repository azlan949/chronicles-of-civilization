import { PlacedDivision, SideId, WarZoneScenario, WarZoneUnitType } from '../types/warzone';

export const DEFAULT_SIDE_BUDGET = 1000;
export const MIN_SIDE_BUDGET = 200;
export const MAX_SIDE_BUDGET = 25000;
export const BUDGET_PRESETS = [500, 1000, 1500, 2000, 3000] as const;

export interface UnitCostEntry {
  cost: number;
  tierLabel: string;
  rationale: string;
}

/**
 * Centralized balanced point-cost table for every deployable Chronicles War Zone unit.
 * Adjust costs here to tune army balance across Strategy Sandbox, Historical Replays, and Online 1v1.
 */
export const UNIT_COST_TABLE: Record<string, UnitCostEntry> = {
  // Ancient Era
  ancient_infantry: {
    cost: 120,
    tierLabel: 'Heavy Foot',
    rationale: 'Durable armored close-order line infantry',
  },
  ancient_spearmen: {
    cost: 110,
    tierLabel: 'Anti-Cavalry Core',
    rationale: 'Economical spear/phalanx wall effective against horse & chariots',
  },
  ancient_archers: {
    cost: 95,
    tierLabel: 'Light Ranged',
    rationale: 'Low-cost missile skirmishers with fragile melee defense',
  },
  ancient_cavalry: {
    cost: 160,
    tierLabel: 'Shock Cavalry',
    rationale: 'Fast mounted lancers for flanking & pursuit',
  },
  ancient_chariots: {
    cost: 155,
    tierLabel: 'Shock Chariots',
    rationale: 'High open-plain impact, vulnerable on broken terrain',
  },
  ancient_elephants: {
    cost: 220,
    tierLabel: 'Apex Shock',
    rationale: 'Massive morale & melee shock capability',
  },
  ancient_siege: {
    cost: 170,
    tierLabel: 'Siege Battery',
    rationale: 'Long-range wall-breaking mechanical artillery',
  },
  ancient_naval: {
    cost: 165,
    tierLabel: 'Naval Support',
    rationale: 'Coastal fire support & maritime flank projection',
  },

  // Medieval Era
  medieval_light_infantry: {
    cost: 85,
    tierLabel: 'Light Levy',
    rationale: 'Low-cost garrison infantry for holding bridges & objectives',
  },
  medieval_heavy_infantry: {
    cost: 145,
    tierLabel: 'Armored Men-at-Arms',
    rationale: 'High-defense mail/plate infantry line anchor',
  },
  medieval_longbowmen: {
    cost: 125,
    tierLabel: 'Armor-Piercing Archers',
    rationale: 'High-penetration longbow/crossbow volley company',
  },
  medieval_knights: {
    cost: 210,
    tierLabel: 'Heavy Knights',
    rationale: 'Elite heavy shock cavalry with superior attack & armor',
  },
  medieval_horse_archers: {
    cost: 175,
    tierLabel: 'Mobile Skirmish Cav',
    rationale: 'High-speed ranged cavalry ideal for kiting & encirclement',
  },
  medieval_trebuchet: {
    cost: 215,
    tierLabel: 'Heavy Siege',
    rationale: 'Long-range counterweight bombardment against walls',
  },

  // Early Modern Era
  early_modern_pikemen: {
    cost: 120,
    tierLabel: 'Tercio Defense',
    rationale: 'Cavalry-deterrent pike square protecting muskets & guns',
  },
  early_modern_musketeers: {
    cost: 145,
    tierLabel: 'Line Musketeers',
    rationale: 'Balanced ranged/melee gunpowder line infantry',
  },
  early_modern_cavalry: {
    cost: 190,
    tierLabel: 'Cuirassiers',
    rationale: 'Armored gunpowder-era saber & carbine cavalry',
  },
  early_modern_field_cannon: {
    cost: 230,
    tierLabel: 'Field Ordnance',
    rationale: 'Mobile direct/indirect smoothbore battery fire',
  },
  early_modern_siege_cannon: {
    cost: 265,
    tierLabel: 'Heavy Siege Cannon',
    rationale: 'Maximum fortification-destroying long-range artillery',
  },
  early_modern_naval: {
    cost: 245,
    tierLabel: 'Ship of the Line',
    rationale: 'Heavy coastal bombardment warship squadron',
  },

  // Industrial & Modern Era
  modern_infantry: {
    cost: 165,
    tierLabel: 'Mechanized Rifle',
    rationale: 'Entrenching multi-role rifle infantry across all terrain',
  },
  modern_artillery: {
    cost: 275,
    tierLabel: 'Howitzer Battery',
    rationale: 'Long-range indirect high-explosive suppression',
  },
  modern_armor: {
    cost: 320,
    tierLabel: 'Armored Brigade',
    rationale: 'High-armor mobile breakthrough main battle units',
  },
  modern_aircraft: {
    cost: 310,
    tierLabel: 'Tactical Air Wing',
    rationale: 'Terrain-bypassing air strike & reconnaissance superiority',
  },
  modern_naval: {
    cost: 285,
    tierLabel: 'Cruiser Squadron',
    rationale: 'Long-range maritime fire support fleet',
  },
};

export function getUnitCostEntry(unitTypeId: string): UnitCostEntry {
  return (
    UNIT_COST_TABLE[unitTypeId] || {
      cost: 120,
      tierLabel: 'Standard',
      rationale: 'Default standardized formation cost',
    }
  );
}

export function getUnitPointCost(unitTypeId: string, unitCatalog?: WarZoneUnitType[]): number {
  const fromTable = UNIT_COST_TABLE[unitTypeId];
  if (fromTable) return fromTable.cost;
  const found = unitCatalog?.find((u) => u.id === unitTypeId);
  return found?.cost ?? 120;
}

export interface ArmyCostLineItem {
  divisionId: string;
  name: string;
  unitTypeId: string;
  unitName: string;
  unitCost: number;
  quantity: number;
  subtotal: number;
}

export interface ArmyBudgetSummary {
  side: SideId;
  creditMode: 'unlimited' | 'custom';
  budget: number;
  spent: number;
  remaining: number;
  isOverBudget: boolean;
  overBy: number;
  unitCount: number;
  totalFormations: number;
  items: ArmyCostLineItem[];
}

export function calculateArmyBudgetSummary(
  divisions: PlacedDivision[],
  side: SideId,
  budget: number,
  unitResolver?: (id: string) => WarZoneUnitType | undefined,
  creditMode: 'unlimited' | 'custom' = 'unlimited'
): ArmyBudgetSummary {
  const sideDivs = divisions.filter((d) => d.side === side && d.currentIntegrity > 0);
  let spent = 0;
  let totalFormations = 0;
  const items: ArmyCostLineItem[] = sideDivs.map((d) => {
    const unitMeta = unitResolver?.(d.unitTypeId);
    const unitCost = UNIT_COST_TABLE[d.unitTypeId]?.cost ?? unitMeta?.cost ?? 120;
    const subtotal = unitCost * d.quantity;
    spent += subtotal;
    totalFormations += d.quantity;
    return {
      divisionId: d.id,
      name: d.name,
      unitTypeId: d.unitTypeId,
      unitName: unitMeta?.name || d.name,
      unitCost,
      quantity: d.quantity,
      subtotal,
    };
  });

  if (creditMode === 'unlimited') {
    return {
      side,
      creditMode: 'unlimited',
      budget: Number.POSITIVE_INFINITY,
      spent,
      remaining: Number.POSITIVE_INFINITY,
      isOverBudget: false,
      overBy: 0,
      unitCount: sideDivs.length,
      totalFormations,
      items,
    };
  }

  const normalizedBudget = Math.max(0, Math.round(Number.isFinite(budget) ? budget : 0));
  const remaining = normalizedBudget - spent;
  return {
    side,
    creditMode: 'custom',
    budget: normalizedBudget,
    spent,
    remaining,
    isOverBudget: remaining < 0,
    overBy: remaining < 0 ? Math.abs(remaining) : 0,
    unitCount: sideDivs.length,
    totalFormations,
    items,
  };
}

export interface MatchBudgetValidationResult {
  valid: boolean;
  violations: string[];
  red: ArmyBudgetSummary;
  blue: ArmyBudgetSummary;
}

export function validateMatchBudgetsAndArmies(
  scenario: WarZoneScenario,
  unitResolver?: (id: string) => WarZoneUnitType | undefined
): MatchBudgetValidationResult {
  const creditMode = scenario.creditMode ?? 'unlimited';
  const red = calculateArmyBudgetSummary(
    scenario.divisions,
    'red',
    scenario.redSide.budget,
    unitResolver,
    creditMode
  );
  const blue = calculateArmyBudgetSummary(
    scenario.divisions,
    'blue',
    scenario.blueSide.budget,
    unitResolver,
    creditMode
  );
  const violations: string[] = [];

  if (creditMode === 'custom') {
    if (red.budget < MIN_SIDE_BUDGET) {
      violations.push(`Red budget must be at least ${MIN_SIDE_BUDGET} points.`);
    }
    if (blue.budget < MIN_SIDE_BUDGET) {
      violations.push(`Blue budget must be at least ${MIN_SIDE_BUDGET} points.`);
    }
  }
  if (red.unitCount === 0) {
    violations.push('Red army must contain at least 1 deployed unit.');
  }
  if (blue.unitCount === 0) {
    violations.push('Blue army must contain at least 1 deployed unit.');
  }
  if (creditMode === 'custom') {
    if (red.isOverBudget) {
      violations.push(
        `Red army exceeds its ${red.budget.toLocaleString()} pts budget by ${red.overBy.toLocaleString()} pts.`
      );
    }
    if (blue.isOverBudget) {
      violations.push(
        `Blue army exceeds its ${blue.budget.toLocaleString()} pts budget by ${blue.overBy.toLocaleString()} pts.`
      );
    }
  }

  return {
    valid: violations.length === 0,
    violations,
    red,
    blue,
  };
}
