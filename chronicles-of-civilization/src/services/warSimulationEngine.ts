import {
  BattleObjective,
  CombatVector,
  PlacedDivision,
  Point2D,
  SideId,
  SimulationSnapshot,
  SimulationTurnEvent,
  TerrainFeature,
  TerrainType,
  WarZoneScenario,
  WarZoneSimulationResult,
} from '../types/warzone';
import { getUnitById, TERRAIN_MODIFIERS } from '../data/warzoneUnits';
import { calculateArmyBudgetSummary } from '../data/warzoneUnitCosts';
import { MAP_HEIGHT, MAP_WIDTH } from '../data/warzoneScenarios';
import { BattlefieldPathfinder, classifyFortificationPoint, MovementDomain } from './astarPathfinder';

export const FIELD_COLS = 36;
export const FIELD_ROWS = 22;

function createSeededRng(seed: number): () => number {
  let a = (seed >>> 0) || 1;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

function pointInPolygon(x: number, y: number, poly: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y;
    const xj = poly[j].x, yj = poly[j].y;
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export function isPointInNavigableWater(
  x: number,
  y: number,
  features: TerrainFeature[]
): boolean {
  for (const f of features) {
    if ((f.kind === 'coast' || f.kind === 'lake') && f.points.length >= 3 && pointInPolygon(x, y, f.points)) {
      return true;
    }
  }
  return false;
}

export function isPointInUnbridgedRiver(
  x: number,
  y: number,
  features: TerrainFeature[]
): boolean {
  for (const f of features) {
    if (f.kind !== 'river') continue;
    const hasBridgeNear = f.bridges?.some((br) => dist(x, y, br.x, br.y) <= 24);
    if (hasBridgeNear) continue;
    const halfW = (f.width || 24) * 0.55;
    for (let i = 0; i < f.points.length - 1; i++) {
      if (distToSegment(x, y, f.points[i].x, f.points[i].y, f.points[i + 1].x, f.points[i + 1].y) <= halfW) {
        return true;
      }
    }
  }
  return false;
}

export function hasNavigableWaterMap(features: TerrainFeature[]): boolean {
  return features.some((f) => (f.kind === 'coast' || f.kind === 'lake') && f.points.length >= 3);
}

export function evaluateFortificationDefenseBonus(
  x: number,
  y: number,
  features: TerrainFeature[]
): number {
  let bonus = 1.0;
  const fortCell = classifyFortificationPoint(x, y, features);
  if (fortCell === 'courtyard' || fortCell === 'gate') {
    bonus = Math.max(bonus, 1.25);
  }
  for (const f of features) {
    if (f.points.length < 3) continue;
    if (
      (f.kind === 'fortress' ||
        f.kind === 'watchtower' ||
        f.kind === 'siege_camp' ||
        f.kind === 'trench' ||
        f.kind === 'harbor') &&
      pointInPolygon(x, y, f.points)
    ) {
      const fBonus =
        f.defenseBonus ??
        (f.kind === 'fortress'
          ? 1.28
          : f.kind === 'watchtower'
          ? 1.22
          : f.kind === 'harbor'
          ? 1.18
          : f.kind === 'trench' || f.kind === 'siege_camp'
          ? 1.18
          : 1.0);
      bonus = Math.max(bonus, fBonus);
    }
  }
  return bonus;
}

export function findBestNavalSpawnPoint(
  side: SideId,
  features: TerrainFeature[],
  fallbackTerrain: TerrainType,
  existingDivisions: PlacedDivision[]
): Point2D | null {
  if (!hasNavigableWaterMap(features)) return null;
  const waterPolys = features.filter(
    (f) => (f.kind === 'coast' || f.kind === 'lake') && f.points.length >= 3
  );
  const candidates: Point2D[] = [];
  for (const f of waterPolys) {
    let minX = MAP_WIDTH;
    let maxX = 0;
    let minY = MAP_HEIGHT;
    let maxY = 0;
    for (const p of f.points) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const cx = Math.round((minX + maxX) * 0.5);
    const cy = Math.round((minY + maxY) * 0.5);
    candidates.push({ x: cx, y: cy });
    for (let x = Math.max(40, minX + 18); x <= Math.min(MAP_WIDTH - 40, maxX - 18); x += 44) {
      for (let y = Math.max(40, minY + 18); y <= Math.min(MAP_HEIGHT - 40, maxY - 18); y += 38) {
        candidates.push({ x: Math.round(x), y: Math.round(y) });
      }
    }
  }

  // Prefer side's maritime half first, then anywhere in navigable sea
  candidates.sort((a, b) => {
    const aOnSide = side === 'red' ? a.x <= 460 : a.x >= 540;
    const bOnSide = side === 'red' ? b.x <= 460 : b.x >= 540;
    if (aOnSide !== bOnSide) return aOnSide ? -1 : 1;
    return side === 'red' ? a.x - b.x : b.x - a.x;
  });

  for (const pt of candidates) {
    const chk = validateDivisionPlacement(
      pt.x,
      pt.y,
      'naval',
      features,
      fallbackTerrain,
      existingDivisions
    );
    if (chk.valid) return pt;
  }
  return null;
}

export function evaluateTerrainAtPoint(
  x: number,
  y: number,
  features: TerrainFeature[],
  fallback: TerrainType
): TerrainType {
  // Check bridges first so bridge/ford crossings act as passable crossing ground
  for (const f of features) {
    if (f.bridges) {
      for (const br of f.bridges) {
        if (dist(x, y, br.x, br.y) <= 24) return 'river_crossing';
      }
    }
  }
  if (isPointInNavigableWater(x, y, features) || isPointInUnbridgedRiver(x, y, features)) {
    return 'coastal';
  }
  // Check fortress / city / mountain / forest / hill / desert polygons (non-water polygons on land)
  for (const f of features) {
    if (
      (f.kind === 'fortress' || f.kind === 'city' || f.kind === 'watchtower' || f.kind === 'harbor') &&
      f.points.length >= 3 &&
      pointInPolygon(x, y, f.points)
    ) {
      return 'fortified_city';
    }
  }
  const priority: TerrainType[] = ['mountains', 'fortified_city', 'forest', 'hills', 'desert'];
  for (const pType of priority) {
    for (const f of features) {
      if (
        f.kind !== 'river' &&
        f.kind !== 'coast' &&
        f.kind !== 'lake' &&
        f.terrain === pType &&
        f.points.length >= 3 &&
        pointInPolygon(x, y, f.points)
      ) {
        return f.terrain;
      }
    }
  }
  // Prevent fallback='coastal' land tiles from impersonating deep sea when querying terrain outside water
  return fallback === 'coastal' ? 'plains' : fallback;
}

/**
 * Spatial scalar field across [0..FIELD_COLS-1, 0..FIELD_ROWS-1] driving the dynamic front line.
 * Values > 0 indicate Red territorial influence; values < 0 indicate Blue territorial influence.
 */
export function computeTerritoryField(
  divisions: PlacedDivision[],
  objectives: BattleObjective[]
): { field: number[]; redControlPct: number; blueControlPct: number } {
  const field = new Array<number>(FIELD_COLS * FIELD_ROWS).fill(0);
  let redCells = 0;
  let blueCells = 0;

  for (let r = 0; r < FIELD_ROWS; r++) {
    const cy = ((r + 0.5) / FIELD_ROWS) * MAP_HEIGHT;
    for (let c = 0; c < FIELD_COLS; c++) {
      const cx = ((c + 0.5) / FIELD_COLS) * MAP_WIDTH;
      // Subtle baseline West vs East bias before battle pushes frontiers
      let val = (0.5 - cx / MAP_WIDTH) * 0.28;

      for (const div of divisions) {
        if (div.currentIntegrity <= 0) continue;
        const d = dist(cx, cy, div.x, div.y);
        const weight = (div.quantity * (div.currentIntegrity / 100) * 1.45) / (1 + (d / 120) ** 2);
        val += div.side === 'red' ? weight : -weight;
      }

      for (const obj of objectives) {
        if (obj.owner === 'neutral') continue;
        const d = dist(cx, cy, obj.x, obj.y);
        const w = 0.9 / (1 + (d / 95) ** 2);
        val += obj.owner === 'red' ? w : -w;
      }

      field[r * FIELD_COLS + c] = Number(val.toFixed(3));
      if (val > 0.08) redCells++;
      else if (val < -0.08) blueCells++;
    }
  }

  const total = FIELD_COLS * FIELD_ROWS;
  return {
    field,
    redControlPct: Math.round((redCells / total) * 100),
    blueControlPct: Math.round((blueCells / total) * 100),
  };
}

function cloneDivisions(divs: PlacedDivision[]): PlacedDivision[] {
  return divs.map((d) => ({ ...d, waypoints: d.waypoints.map((w) => ({ ...w })) }));
}

function cloneObjectives(objs: BattleObjective[]): BattleObjective[] {
  return objs.map((o) => ({ ...o }));
}

function computeTotalStrength(divs: PlacedDivision[], side: SideId): number {
  let sum = 0;
  for (const d of divs) {
    if (d.side !== side || d.currentIntegrity <= 0) continue;
    const u = getUnitById(d.unitTypeId);
    sum += Math.round((u?.abstractStrength || 500) * d.quantity * (d.currentIntegrity / 100));
  }
  return sum;
}

function chooseTargetPoint(
  div: PlacedDivision,
  allDivs: PlacedDivision[],
  objectives: BattleObjective[],
  isAiSide: boolean
): Point2D {
  // User-drawn waypoint path takes top priority until reached
  if (div.waypoints.length > 0) {
    return div.waypoints[0];
  }

  const enemies = allDivs.filter((e) => e.side !== div.side && e.currentIntegrity > 0);
  const unit = getUnitById(div.unitTypeId);

  if (div.stance === 'retreat_regroup' || div.stance === 'withdraw' || div.morale < 26) {
    return { x: div.side === 'red' ? 70 : MAP_WIDTH - 70, y: div.y };
  }

  if (div.stance === 'regroup' || div.stance === 'reinforce') {
    const allies = allDivs.filter(
      (a) => a.side === div.side && a.id !== div.id && a.currentIntegrity > 0
    );
    if (allies.length > 0) {
      const center = allies[0];
      return { x: center.x, y: center.y };
    }
  }

  // Artillery holds preferred firing range (~unit.range * 75px)
  if (unit?.isArtillery && enemies.length > 0) {
    const nearest = [...enemies].sort((a, b) => dist(div.x, div.y, a.x, a.y) - dist(div.x, div.y, b.x, b.y))[0];
    const d = dist(div.x, div.y, nearest.x, nearest.y);
    const maxFireDist = unit.range * 72;
    if (d <= maxFireDist) {
      return { x: div.x, y: div.y };
    }
    return { x: nearest.x, y: nearest.y };
  }

  if (div.stance === 'hold_position' || div.stance === 'defensive' || div.stance === 'protect_supply') {
    const nearby = enemies.find((e) => dist(div.x, div.y, e.x, e.y) <= 135);
    if (nearby) return { x: nearby.x, y: nearby.y };
    if (isAiSide && objectives.length > 0) {
      const openObj = objectives.find((o) => o.owner !== div.side);
      if (openObj && dist(div.x, div.y, openObj.x, openObj.y) <= 220) {
        return { x: openObj.x, y: openObj.y };
      }
    }
    return { x: div.x, y: div.y };
  }

  if (div.stance === 'flank_left') {
    const northTarget = enemies.find((e) => e.y < MAP_HEIGHT * 0.48);
    if (northTarget) return { x: northTarget.x, y: Math.max(45, northTarget.y - 40) };
    return { x: div.side === 'red' ? 700 : 300, y: 85 };
  }

  if (div.stance === 'flank_right') {
    const southTarget = enemies.find((e) => e.y > MAP_HEIGHT * 0.52);
    if (southTarget) return { x: southTarget.x, y: Math.min(MAP_HEIGHT - 45, southTarget.y + 40) };
    return { x: div.side === 'red' ? 700 : 300, y: MAP_HEIGHT - 85 };
  }

  if (div.stance === 'encircle' && enemies.length > 0) {
    const mainEnemy = [...enemies].sort((a, b) => b.quantity - a.quantity)[0];
    const yOffset = div.y < mainEnemy.y ? -90 : 90;
    return {
      x: Math.max(60, Math.min(MAP_WIDTH - 60, mainEnemy.x + (div.side === 'red' ? 95 : -95))),
      y: Math.max(50, Math.min(MAP_HEIGHT - 50, mainEnemy.y + yOffset)),
    };
  }

  if (div.stance === 'capture_objective' && objectives.length > 0) {
    const uncaptured = objectives
      .filter((o) => o.owner !== div.side)
      .sort((a, b) => dist(div.x, div.y, a.x, a.y) - dist(div.x, div.y, b.x, b.y))[0];
    if (uncaptured) return { x: uncaptured.x, y: uncaptured.y };
  }

  if (div.stance === 'pursue' && enemies.length > 0) {
    const weakest = [...enemies].sort((a, b) => a.morale - b.morale)[0];
    return { x: weakest.x, y: weakest.y };
  }

  if (enemies.length > 0) {
    const nearest = [...enemies].sort((a, b) => dist(div.x, div.y, a.x, a.y) - dist(div.x, div.y, b.x, b.y))[0];
    return { x: nearest.x, y: nearest.y };
  }

  return { x: div.x, y: div.y };
}

export function runWarZoneSimulation(scenario: WarZoneScenario): WarZoneSimulationResult {
  const rng = createSeededRng(scenario.seed || 42);
  const divisions = cloneDivisions(scenario.divisions);
  const objectives = cloneObjectives(scenario.objectives || []);
  const terrainFeatures = scenario.terrainFeatures || [];

  const redInitialStrength = computeTotalStrength(divisions, 'red');
  const blueInitialStrength = computeTotalStrength(divisions, 'blue');

  const allEvents: SimulationTurnEvent[] = [];
  const turningPoints: string[] = [];
  const turnHistory: SimulationSnapshot[] = [];
  const pathfinder = new BattlefieldPathfinder(terrainFeatures, scenario.primaryTerrain);

  const evalObjScores = () => {
    let redObj = 0;
    let blueObj = 0;
    for (const o of objectives) {
      if (o.owner === 'red') redObj += o.points;
      if (o.owner === 'blue') blueObj += o.points;
    }
    return { redObj, blueObj };
  };

  const t0Field = computeTerritoryField(divisions, objectives);
  turnHistory.push({
    turn: 0,
    divisions: cloneDivisions(divisions),
    objectives: cloneObjectives(objectives),
    territoryField: t0Field.field,
    redControlPct: t0Field.redControlPct,
    blueControlPct: t0Field.blueControlPct,
    vectors: [],
    redScore: 0,
    blueScore: 0,
    events: [],
  });

  let cumulativeRedObjPoints = 0;
  let cumulativeBlueObjPoints = 0;
  let actualTurns = 0;

  for (let turn = 1; turn <= scenario.maxTurns; turn++) {
    actualTurns = turn;
    const turnEvents: SimulationTurnEvent[] = [];
    const vectors: CombatVector[] = [];

    // 1. Continuous Movement & Terrain Phase
    for (const div of divisions) {
      if (div.currentIntegrity <= 0) {
        div.status = 'routed';
        continue;
      }
      const unit = getUnitById(div.unitTypeId);
      if (!unit) continue;

      const isAiSide =
        (div.side === 'red' && scenario.redSide.controller === 'ai') ||
        (div.side === 'blue' && scenario.blueSide.controller === 'ai');

      const target = chooseTargetPoint(div, divisions, objectives, isAiSide);
      const d = dist(div.x, div.y, target.x, target.y);

      const curTerr = evaluateTerrainAtPoint(div.x, div.y, terrainFeatures, scenario.primaryTerrain);
      const speedMod = TERRAIN_MODIFIERS[curTerr].moveCost > 0 ? 1 / TERRAIN_MODIFIERS[curTerr].moveCost : 1;
      const stepDist = (26 + unit.movement * 17) * Math.max(0.45, speedMod);

      if (div.stance === 'retreat_regroup' || div.stance === 'withdraw' || div.morale < 26) {
        div.status = 'retreating';
        if (d > 6) {
          vectors.push({
            fromX: div.x,
            fromY: div.y,
            toX: Math.max(35, Math.min(MAP_WIDTH - 35, div.x + ((target.x - div.x) / d) * Math.min(d, stepDist))),
            toY: Math.max(35, Math.min(MAP_HEIGHT - 35, div.y + ((target.y - div.y) / d) * Math.min(d, stepDist))),
            side: div.side,
            kind: 'retreat',
          });
        }
      } else if (div.stance === 'flank_left' || div.stance === 'flank_right' || div.stance === 'encircle') {
        div.status = d > 12 ? 'flanking' : 'engaging';
      } else if (div.stance === 'defensive' || div.stance === 'hold_position') {
        div.status = 'defending';
      } else if (div.stance === 'regroup') {
        div.status = 'regrouping';
        div.morale = Math.min(100, div.morale + 5);
      } else {
        div.status = d > 12 ? 'advancing' : 'ready';
      }

      if (d > 8) {
        const domain: MovementDomain =
          unit.category === 'air' ? 'air' : unit.category === 'naval' ? 'naval' : 'land';
        let remDist = stepDist;
        let movedAny = false;

        // Chain seamlessly through intermediate waypoints without losing movement budget or pausing
        for (let hop = 0; hop < 4 && remDist > 1; hop++) {
          const curGoal = div.waypoints.length > 0 ? div.waypoints[0] : target;
          const distToGoal = dist(div.x, div.y, curGoal.x, curGoal.y);
          if (distToGoal <= 4) {
            if (div.waypoints.length > 0) {
              div.waypoints.shift();
              continue;
            }
            break;
          }

          const steerTarget =
            distToGoal > 34 ? pathfinder.findNextWaypoint({ x: div.x, y: div.y }, curGoal, domain) : curGoal;
          const sd = Math.max(1, dist(div.x, div.y, steerTarget.x, steerTarget.y));
          const moveRatio = Math.min(1, remDist / sd);
          let nx = Math.max(30, Math.min(MAP_WIDTH - 30, div.x + (steerTarget.x - div.x) * moveRatio));
          let ny = Math.max(30, Math.min(MAP_HEIGHT - 30, div.y + (steerTarget.y - div.y) * moveRatio));

          // Respect mountain peaks, solid fortress curtain walls & naval/land water boundaries
          if (domain === 'land') {
            const isLandBlocked = (tx: number, ty: number, curFort: string) => {
              const t = evaluateTerrainAtPoint(tx, ty, terrainFeatures, scenario.primaryTerrain);
              if (t === 'mountains') return true;
              if (isPointInNavigableWater(tx, ty, terrainFeatures) || isPointInUnbridgedRiver(tx, ty, terrainFeatures)) {
                return true;
              }
              return classifyFortificationPoint(tx, ty, terrainFeatures) === 'wall' && curFort !== 'wall';
            };
            const curFort = classifyFortificationPoint(div.x, div.y, terrainFeatures);
            if (isLandBlocked(nx, ny, curFort)) {
              const altY = ny < MAP_HEIGHT / 2 ? ny + 26 : ny - 26;
              if (!isLandBlocked(nx, altY, curFort)) {
                ny = altY;
              } else {
                const altX = div.x;
                if (!isLandBlocked(altX, ny, curFort)) {
                  nx = altX;
                } else {
                  break;
                }
              }
            }
          } else if (domain === 'naval') {
            const isNavalBlocked = (tx: number, ty: number) =>
              !isPointInNavigableWater(tx, ty, terrainFeatures) ||
              classifyFortificationPoint(tx, ty, terrainFeatures) === 'wall';
            if (isNavalBlocked(nx, ny)) {
              if (!isNavalBlocked(nx, div.y)) {
                ny = div.y;
              } else if (!isNavalBlocked(div.x, ny)) {
                nx = div.x;
              } else {
                break;
              }
            }
          }

          const traveled = dist(div.x, div.y, nx, ny);
          div.x = Math.round(nx * 10) / 10;
          div.y = Math.round(ny * 10) / 10;
          remDist = Math.max(0, remDist - traveled);
          movedAny = traveled > 0.5 || movedAny;

          if (div.waypoints.length > 0 && dist(div.x, div.y, div.waypoints[0].x, div.waypoints[0].y) <= 18) {
            div.waypoints.shift();
          } else {
            break;
          }
        }

        if (movedAny) {
          div.fatigue = Math.min(100, div.fatigue + 3);
        }
      }
    }

    // 1b. Soft formation cohesion / anti-stacking pass so friendly units keep relative separation
    for (let i = 0; i < divisions.length; i++) {
      const a = divisions[i];
      if (a.currentIntegrity <= 0) continue;
      for (let j = i + 1; j < divisions.length; j++) {
        const b = divisions[j];
        if (b.currentIntegrity <= 0 || a.side !== b.side) continue;
        const d = dist(a.x, a.y, b.x, b.y);
        if (d < 24) {
          const angle = d > 0.5 ? Math.atan2(b.y - a.y, b.x - a.x) : ((i + j) * 1.1) % (Math.PI * 2);
          const push = (24 - d) * 0.45;
          const ax = Math.max(28, Math.min(MAP_WIDTH - 28, Math.round(a.x - Math.cos(angle) * push)));
          const ay = Math.max(28, Math.min(MAP_HEIGHT - 28, Math.round(a.y - Math.sin(angle) * push)));
          const bx = Math.max(28, Math.min(MAP_WIDTH - 28, Math.round(b.x + Math.cos(angle) * push)));
          const by = Math.max(28, Math.min(MAP_HEIGHT - 28, Math.round(b.y + Math.sin(angle) * push)));
          if (evaluateTerrainAtPoint(ax, ay, terrainFeatures, scenario.primaryTerrain) !== 'mountains') {
            a.x = ax;
            a.y = ay;
          }
          if (evaluateTerrainAtPoint(bx, by, terrainFeatures, scenario.primaryTerrain) !== 'mountains') {
            b.x = bx;
            b.y = by;
          }
        }
      }
    }

    // Objective control capture pass (using updated positions)
    for (const div of divisions) {
      if (div.currentIntegrity <= 0) continue;
      // Objective control capture
      for (const obj of objectives) {
        if (dist(div.x, div.y, obj.x, obj.y) <= obj.radius + 14 && obj.owner !== div.side) {
          const enemyContesting = divisions.some(
            (e) => e.side !== div.side && e.currentIntegrity > 0 && dist(e.x, e.y, obj.x, obj.y) <= obj.radius + 18
          );
          if (!enemyContesting) {
            obj.owner = div.side;
            const msg = `Turn ${turn}: ${div.name} captured ${obj.label}.`;
            turnEvents.push({ turn, actorSide: div.side, summary: msg, kind: 'objective' });
            if (turningPoints.length < 7) turningPoints.push(msg);
          }
        }
      }
    }

    // 2. Combat Resolution Phase (Ranged / Artillery first, then Melee)
    const activeDivs = divisions
      .filter((d) => d.currentIntegrity > 0)
      .sort((a, b) => (getUnitById(b.unitTypeId)?.range || 1) - (getUnitById(a.unitTypeId)?.range || 1));

    for (const attacker of activeDivs) {
      if (attacker.currentIntegrity <= 0 || attacker.morale < 16) continue;
      const uAtt = getUnitById(attacker.unitTypeId);
      if (!uAtt) continue;

      const fireRangePx = uAtt.range <= 1 ? 78 : uAtt.range * 76;
      const enemiesInRange = divisions
        .filter((def) => def.side !== attacker.side && def.currentIntegrity > 0 && dist(attacker.x, attacker.y, def.x, def.y) <= fireRangePx)
        .sort((a, b) => dist(attacker.x, attacker.y, a.x, a.y) - dist(attacker.x, attacker.y, b.x, b.y));

      if (enemiesInRange.length === 0) continue;
      const defender = enemiesInRange[0];
      const uDef = getUnitById(defender.unitTypeId);
      if (!uDef) continue;

      attacker.status = 'engaging';
      attacker.targetDivisionId = defender.id;

      const defTerrType = evaluateTerrainAtPoint(defender.x, defender.y, terrainFeatures, scenario.primaryTerrain);
      const attTerrType = evaluateTerrainAtPoint(attacker.x, attacker.y, terrainFeatures, scenario.primaryTerrain);
      const defTerr = TERRAIN_MODIFIERS[defTerrType];
      const attTerr = TERRAIN_MODIFIERS[attTerrType];

      const attSideCfg = attacker.side === 'red' ? scenario.redSide : scenario.blueSide;
      const defSideCfg = defender.side === 'red' ? scenario.redSide : scenario.blueSide;

      let attPower =
        uAtt.attack *
        attacker.quantity *
        (attacker.currentIntegrity / 100) *
        (0.85 + attSideCfg.commandCapability * 0.05) *
        (0.75 + attacker.morale / 400);

      if (uAtt.category === 'cavalry' || uAtt.category === 'chariots' || uAtt.category === 'elephants') {
        attPower *= attTerr.cavalryPenalty;
      }
      if (uAtt.isArtillery) {
        attPower *= attTerr.artillerySightBonus;
        if (defTerrType === 'fortified_city') attPower *= 1.35;
      }
      if (attacker.stance === 'flank_left' || attacker.stance === 'flank_right' || attacker.stance === 'encircle') {
        attPower *= 1.18;
      }

      const fortDefMultiplier = evaluateFortificationDefenseBonus(defender.x, defender.y, terrainFeatures);
      const defPower =
        uDef.defense *
        defender.quantity *
        (defender.currentIntegrity / 100) *
        defTerr.defenseBonus *
        fortDefMultiplier *
        (0.85 + defSideCfg.commandCapability * 0.05) *
        (defender.stance === 'defensive' || defender.stance === 'hold_position' ? 1.16 : 1.0);

      const ratio = Math.max(0.35, Math.min(2.6, (attPower * (0.85 + rng() * 0.3)) / Math.max(10, defPower)));
      const damageToDef = Math.round(13 * ratio + rng() * 6);
      const counterDamage = uAtt.range <= 1 ? Math.round(7 / Math.max(0.5, ratio) + rng() * 4) : Math.round(rng() * 2);

      defender.currentIntegrity = Math.max(0, defender.currentIntegrity - damageToDef);
      defender.morale = Math.max(5, defender.morale - Math.round(damageToDef * 0.45));
      if (defender.currentIntegrity === 0) defender.status = 'routed';
      attacker.currentIntegrity = Math.max(0, attacker.currentIntegrity - counterDamage);
      if (attacker.currentIntegrity === 0) attacker.status = 'routed';
      attacker.fatigue = Math.min(100, attacker.fatigue + 4);

      const vKind: CombatVector['kind'] = uAtt.isArtillery ? 'artillery' : uAtt.range > 1 ? 'arrow' : 'melee';
      vectors.push({
        fromX: attacker.x,
        fromY: attacker.y,
        toX: defender.x,
        toY: defender.y,
        side: attacker.side,
        kind: vKind,
      });

      const actionVerb = uAtt.isArtillery ? 'shelled' : uAtt.range > 1 ? 'fired upon' : 'clashed with';
      turnEvents.push({
        turn,
        actorSide: attacker.side,
        summary: `Turn ${turn}: ${attacker.name} ${actionVerb} ${defender.name} (${defTerr.label}) — -${damageToDef}% integrity.${
          defender.currentIntegrity === 0 ? ' Division routed!' : ''
        }`,
        kind: uAtt.range > 1 ? 'bombardment' : 'melee',
      });

      if (defender.currentIntegrity === 0 && turningPoints.length < 7) {
        turningPoints.push(`Turn ${turn}: ${defender.name} routed under assault by ${attacker.name}.`);
      }
    }

    const objNow = evalObjScores();
    cumulativeRedObjPoints += objNow.redObj;
    cumulativeBlueObjPoints += objNow.blueObj;

    const fieldSnap = computeTerritoryField(divisions, objectives);
    allEvents.push(...turnEvents);
    turnHistory.push({
      turn,
      divisions: cloneDivisions(divisions),
      objectives: cloneObjectives(objectives),
      territoryField: fieldSnap.field,
      redControlPct: fieldSnap.redControlPct,
      blueControlPct: fieldSnap.blueControlPct,
      vectors,
      redScore: cumulativeRedObjPoints,
      blueScore: cumulativeBlueObjPoints,
      events: turnEvents,
    });

    const redAlive = divisions.some((d) => d.side === 'red' && d.currentIntegrity > 0);
    const blueAlive = divisions.some((d) => d.side === 'blue' && d.currentIntegrity > 0);
    if (!redAlive || !blueAlive) {
      turningPoints.push(`Turn ${turn}: Complete battlefield collapse ended organized resistance.`);
      break;
    }
  }

  const redRemainingStrength = computeTotalStrength(divisions, 'red');
  const blueRemainingStrength = computeTotalStrength(divisions, 'blue');
  const redUnitsLost =
    scenario.divisions.filter((d) => d.side === 'red').length -
    divisions.filter((d) => d.side === 'red' && d.currentIntegrity > 0).length;
  const blueUnitsLost =
    scenario.divisions.filter((d) => d.side === 'blue').length -
    divisions.filter((d) => d.side === 'blue' && d.currentIntegrity > 0).length;

  const finalObj = evalObjScores();
  const lastSnap = turnHistory[turnHistory.length - 1];
  const redTotalEval =
    cumulativeRedObjPoints +
    (redInitialStrength > 0 ? (redRemainingStrength / redInitialStrength) * 100 : 0) +
    lastSnap.redControlPct;
  const blueTotalEval =
    cumulativeBlueObjPoints +
    (blueInitialStrength > 0 ? (blueRemainingStrength / blueInitialStrength) * 100 : 0) +
    lastSnap.blueControlPct;

  let winner: SideId | 'draw' = 'draw';
  if (redRemainingStrength > 0 && blueRemainingStrength === 0) {
    winner = 'red';
  } else if (blueRemainingStrength > 0 && redRemainingStrength === 0) {
    winner = 'blue';
  } else if (redRemainingStrength === 0 && blueRemainingStrength === 0) {
    winner = 'draw';
  } else if (Math.abs(redTotalEval - blueTotalEval) >= 12) {
    winner = redTotalEval > blueTotalEval ? 'red' : 'blue';
  }

  const winnerFaction =
    winner === 'red'
      ? scenario.redSide.factionName
      : winner === 'blue'
      ? scenario.blueSide.factionName
      : 'Stalemate / Contested Field';

  const redBudgetSummary = calculateArmyBudgetSummary(
    scenario.divisions,
    'red',
    scenario.redSide.budget,
    getUnitById
  );
  const blueBudgetSummary = calculateArmyBudgetSummary(
    scenario.divisions,
    'blue',
    scenario.blueSide.budget,
    getUnitById
  );

  return {
    scenarioTitle: scenario.title,
    seed: scenario.seed,
    winner,
    winnerFaction,
    totalTurns: actualTurns,
    objectivesRed: finalObj.redObj,
    objectivesBlue: finalObj.blueObj,
    redControlPctFinal: lastSnap.redControlPct,
    blueControlPctFinal: lastSnap.blueControlPct,
    redInitialStrength,
    redRemainingStrength,
    blueInitialStrength,
    blueRemainingStrength,
    redUnitsLost,
    blueUnitsLost,
    redBudget: redBudgetSummary.budget,
    blueBudget: blueBudgetSummary.budget,
    redPointsSpent: redBudgetSummary.spent,
    bluePointsSpent: blueBudgetSummary.spent,
    redPointsRemaining: redBudgetSummary.remaining,
    bluePointsRemaining: blueBudgetSummary.remaining,
    turningPoints,
    turnHistory,
    events: allEvents,
    disclaimer: 'SIMULATED RESULT — NOT A HISTORICAL OUTCOME.',
  };
}

export interface PlacementValidationResult {
  valid: boolean;
  terrain: TerrainType;
  reason: string;
}

/**
 * Validates whether a unit category can be deployed or moved onto a given battlefield point.
 */
export function validateDivisionPlacement(
  x: number,
  y: number,
  unitCategory: string,
  features: TerrainFeature[],
  fallbackTerrain: TerrainType,
  existingDivisions: PlacedDivision[],
  ignoreDivisionId?: string
): PlacementValidationResult {
  const terrain = evaluateTerrainAtPoint(x, y, features, fallbackTerrain);

  if (x < 26 || x > MAP_WIDTH - 26 || y < 26 || y > MAP_HEIGHT - 26) {
    return { valid: false, terrain, reason: 'Outside battlefield boundary' };
  }

  const isAir = unitCategory === 'air';
  const isNaval = unitCategory === 'naval';

  if (!isAir && terrain === 'mountains') {
    return { valid: false, terrain, reason: 'Blocked: Impassable mountain peaks' };
  }
  if (!isAir && classifyFortificationPoint(x, y, features) === 'wall') {
    return { valid: false, terrain, reason: 'Blocked: Castle stone curtain wall (deploy at gatehouse or courtyard)' };
  }

  const inNavigableWater = isPointInNavigableWater(x, y, features);
  const inRiverBarrier = isPointInUnbridgedRiver(x, y, features);
  const hasWaterMap = hasNavigableWaterMap(features);

  if (isNaval) {
    if (!hasWaterMap) {
      return {
        valid: false,
        terrain,
        reason: 'Blocked: Naval fleets cannot be deployed on land-only theaters without sea or navigable lakes.',
      };
    }
    if (!inNavigableWater) {
      return {
        valid: false,
        terrain,
        reason: 'Blocked: Naval fleets must be deployed strictly inside navigable sea, harbor basin, or lake waters.',
      };
    }
  } else if (!isAir && (inNavigableWater || inRiverBarrier)) {
    return {
      valid: false,
      terrain,
      reason: 'Blocked: Deep water is impassable for land forces — deploy ashore or cross bridges.',
    };
  }

  const overlap = existingDivisions.find(
    (d) => d.id !== ignoreDivisionId && d.currentIntegrity > 0 && dist(x, y, d.x, d.y) < 26
  );
  if (overlap) {
    return { valid: false, terrain, reason: `Blocked: Overlaps ${overlap.name}` };
  }

  return {
    valid: true,
    terrain: inNavigableWater ? 'coastal' : terrain,
    reason: isNaval ? 'Deployable (Navigable Sea / Lake)' : `Deployable (${terrain.replace(/_/g, ' ')})`,
  };
}
