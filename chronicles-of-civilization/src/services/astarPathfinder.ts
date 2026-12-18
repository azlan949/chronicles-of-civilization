import { Point2D, TerrainFeature, TerrainType } from '../types/warzone';
import { MAP_HEIGHT, MAP_WIDTH } from '../data/warzoneScenarios';
import {
  evaluateTerrainAtPoint,
  isPointInNavigableWater,
  isPointInUnbridgedRiver,
} from './warSimulationEngine';

const GRID_COLS = 50;
const GRID_ROWS = 30;
const CELL_W = MAP_WIDTH / GRID_COLS; // 20
const CELL_H = MAP_HEIGHT / GRID_ROWS; // 20

export type MovementDomain = 'land' | 'naval' | 'air';
export type FortificationCellKind = 'open' | 'courtyard' | 'gate' | 'wall';

function distSegSq(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return (px - ax) * (px - ax) + (py - ay) * (py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
  const rx = px - (ax + t * dx);
  const ry = py - (ay + t * dy);
  return rx * rx + ry * ry;
}

/**
 * Classifies whether a battlefield point sits outside a fortified city/castle, inside its inner courtyard,
 * within an open East/West/South gatehouse corridor, or on a solid curtain/seawall ring.
 */
export function classifyFortificationPoint(
  x: number,
  y: number,
  features: TerrainFeature[]
): FortificationCellKind {
  for (const f of features) {
    if (f.kind === 'seawall' && f.points.length >= 2) {
      const halfW = (f.width || 12) * 0.65;
      for (let i = 0; i < f.points.length - 1; i++) {
        if (
          distSegSq(x, y, f.points[i].x, f.points[i].y, f.points[i + 1].x, f.points[i + 1].y) <=
          halfW * halfW
        ) {
          return 'wall';
        }
      }
      continue;
    }

    if ((f.kind !== 'city' && f.kind !== 'fortress') || f.points.length < 3) continue;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of f.points) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const pad = 12;
    if (x < minX - pad || x > maxX + pad || y < minY - pad || y > maxY + pad) {
      continue;
    }
    const cx = (minX + maxX) * 0.5;
    const cy = (minY + maxY) * 0.5;
    // Open gate corridors aligned cleanly with 3D gatehouses & bridges
    const inWestOrEastGate =
      (Math.abs(x - minX) <= 18 || Math.abs(x - maxX) <= 18) && Math.abs(y - cy) <= 34;
    const inSouthOrNorthPostern =
      (Math.abs(y - maxY) <= 16 || Math.abs(y - minY) <= 16) && Math.abs(x - cx) <= 22;
    if (inWestOrEastGate || inSouthOrNorthPostern) {
      return 'gate';
    }
    const nearLeftRightWall =
      (Math.abs(x - minX) <= 11 || Math.abs(x - maxX) <= 11) && y >= minY - 10 && y <= maxY + 10;
    const nearTopBottomWall =
      (Math.abs(y - minY) <= 11 || Math.abs(y - maxY) <= 11) && x >= minX - 10 && x <= maxX + 10;
    if (nearLeftRightWall || nearTopBottomWall) {
      return 'wall';
    }
    if (x > minX + 11 && x < maxX - 11 && y > minY + 11 && y < maxY - 11) {
      return 'courtyard';
    }
  }
  return 'open';
}

/**
 * Baked A* battlefield grid pathfinder respecting mountain crags, unbridged rivers/lakes,
 * navigable coastal sea straits, bridges/fords, fortress curtain walls vs open gatehouses, and memoized routes.
 * Architecture adapted from Low-Poly-Command (MIT).
 */
export class BattlefieldPathfinder {
  private grid: TerrainType[];
  private wallMask: Uint8Array;
  private waterMask: Uint8Array;
  private riverBarrierMask: Uint8Array;
  private routeCache = new Map<string, Point2D[]>();

  constructor(features: TerrainFeature[], primaryTerrain: TerrainType) {
    const total = GRID_COLS * GRID_ROWS;
    this.grid = new Array<TerrainType>(total);
    this.wallMask = new Uint8Array(total);
    this.waterMask = new Uint8Array(total);
    this.riverBarrierMask = new Uint8Array(total);
    for (let r = 0; r < GRID_ROWS; r++) {
      const y = (r + 0.5) * CELL_H;
      for (let c = 0; c < GRID_COLS; c++) {
        const x = (c + 0.5) * CELL_W;
        const idx = r * GRID_COLS + c;
        this.grid[idx] = evaluateTerrainAtPoint(x, y, features, primaryTerrain);
        if (classifyFortificationPoint(x, y, features) === 'wall') {
          this.wallMask[idx] = 1;
        }
        if (isPointInNavigableWater(x, y, features)) {
          this.waterMask[idx] = 1;
        } else if (isPointInUnbridgedRiver(x, y, features)) {
          this.riverBarrierMask[idx] = 1;
        }
      }
    }
  }

  private toCell(x: number, y: number): { c: number; r: number } {
    return {
      c: Math.max(0, Math.min(GRID_COLS - 1, Math.floor(x / CELL_W))),
      r: Math.max(0, Math.min(GRID_ROWS - 1, Math.floor(y / CELL_H))),
    };
  }

  private toWorld(c: number, r: number): Point2D {
    return {
      x: Math.round((c + 0.5) * CELL_W),
      y: Math.round((r + 0.5) * CELL_H),
    };
  }

  private isPassable(c: number, r: number, domain: MovementDomain): boolean {
    if (c < 0 || r < 0 || c >= GRID_COLS || r >= GRID_ROWS) return false;
    if (domain === 'air') return true;
    const idx = r * GRID_COLS + c;
    const t = this.grid[idx];
    if (domain === 'naval') {
      return this.waterMask[idx] === 1 && this.wallMask[idx] === 0;
    }
    return (
      t !== 'mountains' &&
      this.waterMask[idx] === 0 &&
      this.riverBarrierMask[idx] === 0 &&
      this.wallMask[idx] === 0
    );
  }

  private stepCost(c: number, r: number, domain: MovementDomain): number {
    if (domain === 'air') return 1;
    const t = this.grid[r * GRID_COLS + c];
    let cost = 1;
    if (t === 'hills' || t === 'forest' || t === 'desert') cost = 1.35;
    else if (t === 'river_crossing') cost = 1.15;
    // Slight clearance penalty next to blocked cells so paths steer smoothly through gates/fords
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    for (const [dc, dr] of dirs) {
      if (!this.isPassable(c + dc, r + dr, domain)) {
        cost += 0.35;
      }
    }
    return cost;
  }

  public findNextWaypoint(
    from: Point2D,
    goal: Point2D,
    domain: MovementDomain = 'land'
  ): Point2D {
    if (domain === 'air') return goal;
    const start = this.toCell(from.x, from.y);
    const end = this.toCell(goal.x, goal.y);
    if (start.c === end.c && start.r === end.r) return goal;

    const cacheKey = `${domain}:${start.c},${start.r}->${end.c},${end.r}`;
    const cached = this.routeCache.get(cacheKey);
    if (cached) {
      if (cached.length === 0) return goal;
      const pickIdx = Math.min(2, cached.length - 1);
      return pickIdx === cached.length - 1 ? goal : cached[pickIdx];
    }

    const total = GRID_COLS * GRID_ROWS;
    const gScore = new Float32Array(total).fill(Infinity);
    const fScore = new Float32Array(total).fill(Infinity);
    const cameFrom = new Int32Array(total).fill(-1);
    const closed = new Uint8Array(total);
    const openFlag = new Uint8Array(total);
    const open: number[] = [];

    const idx = (c: number, r: number) => r * GRID_COLS + c;
    const h = (c: number, r: number) => Math.hypot(end.c - c, end.r - r);

    const startIdx = idx(start.c, start.r);
    const endIdx = idx(end.c, end.r);
    gScore[startIdx] = 0;
    fScore[startIdx] = h(start.c, start.r);
    open.push(startIdx);
    openFlag[startIdx] = 1;

    const neighbors = [
      [1, 0, 1],
      [-1, 0, 1],
      [0, 1, 1],
      [0, -1, 1],
      [1, 1, 1.414],
      [-1, 1, 1.414],
      [1, -1, 1.414],
      [-1, -1, 1.414],
    ];

    let iterations = 0;
    let bestClosest = startIdx;
    let bestClosestH = h(start.c, start.r);

    while (open.length > 0 && iterations < 950) {
      iterations++;
      let bestOpenPos = 0;
      for (let i = 1; i < open.length; i++) {
        if (fScore[open[i]] < fScore[open[bestOpenPos]]) bestOpenPos = i;
      }
      const cur = open.splice(bestOpenPos, 1)[0];
      openFlag[cur] = 0;
      if (cur === endIdx) {
        bestClosest = cur;
        break;
      }
      closed[cur] = 1;
      const cc = cur % GRID_COLS;
      const cr = Math.floor(cur / GRID_COLS);
      const curH = h(cc, cr);
      if (curH < bestClosestH) {
        bestClosestH = curH;
        bestClosest = cur;
      }

      for (const [dc, dr, baseDist] of neighbors) {
        const nc = cc + dc;
        const nr = cr + dr;
        if (nc < 0 || nr < 0 || nc >= GRID_COLS || nr >= GRID_ROWS) continue;
        const nIdx = idx(nc, nr);
        if (closed[nIdx]) continue;
        if (nIdx !== endIdx && !this.isPassable(nc, nr, domain)) continue;

        const tentative = gScore[cur] + baseDist * this.stepCost(nc, nr, domain);
        if (tentative < gScore[nIdx]) {
          cameFrom[nIdx] = cur;
          gScore[nIdx] = tentative;
          fScore[nIdx] = tentative + h(nc, nr);
          if (!openFlag[nIdx]) {
            open.push(nIdx);
            openFlag[nIdx] = 1;
          }
        }
      }
    }

    // Reconstruct path, memoize sub-segments, and return ahead waypoint for fluid cornering
    const chain: number[] = [];
    let step = bestClosest;
    while (step !== -1 && step !== startIdx) {
      chain.push(step);
      step = cameFrom[step];
    }
    if (chain.length === 0) {
      this.routeCache.set(cacheKey, []);
      return goal;
    }
    chain.reverse();
    const worldRoute = chain.map((cellIdx) => this.toWorld(cellIdx % GRID_COLS, Math.floor(cellIdx / GRID_COLS)));
    this.routeCache.set(cacheKey, worldRoute);
    const pick = chain[Math.min(2, chain.length - 1)];
    const wc = pick % GRID_COLS;
    const wr = Math.floor(pick / GRID_COLS);
    return pick === endIdx ? goal : this.toWorld(wc, wr);
  }
}
