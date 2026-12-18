import {
  BattleObjective,
  CombatVector,
  PlacedDivision,
  SimulationSnapshot,
} from '../types/warzone';

export function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function easeInOutSmooth(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

export function normalizeAngleDelta(fromRad: number, toRad: number): number {
  let diff = toRad - fromRad;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function dampAngleShortest(cur: number, target: number, lambda: number, dt: number): number {
  const diff = normalizeAngleDelta(cur, target);
  const factor = 1 - Math.exp(-lambda * Math.max(0.001, dt));
  return cur + diff * factor;
}

interface Vec2D {
  x: number;
  y: number;
}

const MOVE_EPS = 0.65;

/**
 * Computes an overshoot-guarded, C1-continuous 2D Hermite tangent at node p1.
 * Because it depends strictly on the triplet (p0, p1, p2) at that node, adjacent
 * turns share identical endpoint tangents: H'_turnK(1) === H'_turnK+1(0), preventing
 * turn-boundary velocity jumps, stalls, and backward overshoots.
 */
function computeNodeTangent2D(
  p0: Vec2D,
  p1: Vec2D,
  p2: Vec2D,
  movingIn: boolean,
  movingOut: boolean
): Vec2D {
  if (!movingIn || !movingOut) {
    return { x: 0, y: 0 };
  }
  const dx0 = p1.x - p0.x;
  const dy0 = p1.y - p0.y;
  const dx1 = p2.x - p1.x;
  const dy1 = p2.y - p1.y;
  const len0 = Math.hypot(dx0, dy0);
  const len1 = Math.hypot(dx1, dy1);
  if (len0 <= MOVE_EPS || len1 <= MOVE_EPS) {
    return { x: 0, y: 0 };
  }

  // Softly attenuate tangent on sharp >90-degree reversals so units pivot cleanly without looping backwards
  const cosAngle = (dx0 * dx1 + dy0 * dy1) / (len0 * len1);
  const pivotAtten = cosAngle < 0 ? Math.max(0, 1 + cosAngle) : 1;

  let vx = 0.5 * (dx0 + dx1) * pivotAtten;
  let vy = 0.5 * (dy0 + dy1) * pivotAtten;

  // Guard against overshoot when consecutive turn distances differ sharply (PCHIP-style 2D chord bound)
  const vLen = Math.hypot(vx, vy);
  const maxAllowed = Math.min(len0, len1) * 1.45;
  if (vLen > maxAllowed && vLen > 1e-6) {
    const scale = maxAllowed / vLen;
    vx *= scale;
    vy *= scale;
  }

  return { x: vx, y: vy };
}

function evalHermiteSample2D(
  pA: Vec2D,
  mA: Vec2D,
  pB: Vec2D,
  mB: Vec2D,
  alphaRaw: number
): { x: number; y: number; vxPerTurn: number; vyPerTurn: number } {
  const u = Math.max(0, Math.min(1, alphaRaw));
  const u2 = u * u;
  const u3 = u2 * u;

  const h00 = 2 * u3 - 3 * u2 + 1;
  const h10 = u3 - 2 * u2 + u;
  const h01 = -2 * u3 + 3 * u2;
  const h11 = u3 - u2;

  // Exact analytical derivatives wrt u for noise-free speed & facing estimation
  const dh00 = 6 * u2 - 6 * u;
  const dh10 = 3 * u2 - 4 * u + 1;
  const dh01 = -6 * u2 + 6 * u;
  const dh11 = 3 * u2 - 2 * u;

  return {
    x: h00 * pA.x + h10 * mA.x + h01 * pB.x + h11 * mB.x,
    y: h00 * pA.y + h10 * mA.y + h01 * pB.y + h11 * mB.y,
    vxPerTurn: dh00 * pA.x + dh10 * mA.x + dh01 * pB.x + dh11 * mB.x,
    vyPerTurn: dh00 * pA.y + dh10 * mA.y + dh01 * pB.y + dh11 * mB.y,
  };
}

export interface InterpolatedBattleFrame {
  divisions: PlacedDivision[];
  objectives: BattleObjective[];
  territoryField: number[];
  vectors: CombatVector[];
  projectileProgress: number;
  headings: Map<string, number>;
  /** Analytical speed in map units per simulated second for each division id */
  mapSpeeds: Map<string, number>;
  /** Divisions actively translating between snapA and snapB */
  movingIds: Set<string>;
}

/**
 * Single authoritative trajectory & combat-state interpolator shared identically by both
 * 2D (WarOfDotsCanvas) and 3D (WarZone3DViewport) views so units follow exact identical paths.
 */
export function interpolateBattleSnapshots(
  snapA: SimulationSnapshot,
  snapB: SimulationSnapshot,
  alphaRaw: number,
  prevHeadings: Map<string, number>,
  snapPrev?: SimulationSnapshot,
  snapNext?: SimulationSnapshot,
  turnsPerSec = 0.85
): InterpolatedBattleFrame {
  const u = Math.max(0, Math.min(1, alphaRaw));
  const alpha = easeInOutSmooth(u);
  const byIdPrev = snapPrev ? new Map(snapPrev.divisions.map((d) => [d.id, d])) : null;
  const byIdB = new Map(snapB.divisions.map((d) => [d.id, d]));
  const byIdNext = snapNext ? new Map(snapNext.divisions.map((d) => [d.id, d])) : null;

  const nextHeadings = new Map<string, number>();
  const mapSpeeds = new Map<string, number>();
  const movingIds = new Set<string>();

  const divisions: PlacedDivision[] = snapA.divisions.map((dA) => {
    const dB = byIdB.get(dA.id);
    if (!dB) {
      nextHeadings.set(dA.id, prevHeadings.get(dA.id) ?? (dA.side === 'red' ? 0 : Math.PI));
      mapSpeeds.set(dA.id, 0);
      return dA;
    }

    const dPrev = byIdPrev?.get(dA.id);
    const dNext = byIdNext?.get(dA.id);

    const hasPrevMove = Boolean(
      dPrev &&
        dPrev.currentIntegrity > 0 &&
        Math.hypot(dA.x - dPrev.x, dA.y - dPrev.y) > MOVE_EPS
    );
    const hasCurMove = Math.hypot(dB.x - dA.x, dB.y - dA.y) > MOVE_EPS;
    const hasNextMove = Boolean(
      dNext &&
        dNext.currentIntegrity > 0 &&
        Math.hypot(dNext.x - dB.x, dNext.y - dB.y) > MOVE_EPS
    );

    if (hasCurMove) {
      movingIds.add(dA.id);
    }

    const pPrev = dPrev ? { x: dPrev.x, y: dPrev.y } : { x: dA.x, y: dA.y };
    const pA = { x: dA.x, y: dA.y };
    const pB = { x: dB.x, y: dB.y };
    const pNext = dNext ? { x: dNext.x, y: dNext.y } : { x: dB.x, y: dB.y };

    const mA = computeNodeTangent2D(pPrev, pA, pB, hasPrevMove, hasCurMove);
    const mB = computeNodeTangent2D(pA, pB, pNext, hasCurMove, hasNextMove);

    const sample = evalHermiteSample2D(pA, mA, pB, mB, u);
    const velPerTurnMag = Math.hypot(sample.vxPerTurn, sample.vyPerTurn);
    const mapSpeedPerSec = velPerTurnMag * Math.max(0, turnsPerSec);
    mapSpeeds.set(dA.id, mapSpeedPerSec);

    if (velPerTurnMag > 0.35) {
      const tangentHeading = Math.atan2(sample.vyPerTurn, sample.vxPerTurn);
      nextHeadings.set(dA.id, tangentHeading);
    } else if (hasCurMove) {
      nextHeadings.set(dA.id, Math.atan2(dB.y - dA.y, dB.x - dA.x));
    } else if (prevHeadings.has(dA.id)) {
      nextHeadings.set(dA.id, prevHeadings.get(dA.id)!);
    } else {
      nextHeadings.set(dA.id, dA.side === 'red' ? 0 : Math.PI);
    }

    return {
      ...dB,
      x: sample.x,
      y: sample.y,
      currentIntegrity:
        dA.currentIntegrity <= 0
          ? 0
          : dB.currentIntegrity <= 0 && u > 0.85
          ? 0
          : lerpNum(dA.currentIntegrity, Math.max(0, dB.currentIntegrity), u),
      morale: lerpNum(dA.morale, dB.morale, u),
      status: u > 0.25 ? dB.status : dA.status,
    };
  });

  const objectives = u >= 0.65 ? snapB.objectives : snapA.objectives;
  const territoryField = snapA.territoryField.map((vA, idx) =>
    lerpNum(vA, snapB.territoryField[idx] ?? vA, alpha)
  );
  const vectors = snapB.vectors.length > 0 ? snapB.vectors : snapA.vectors;

  return {
    divisions,
    objectives,
    territoryField,
    vectors,
    projectileProgress: u,
    headings: nextHeadings,
    mapSpeeds,
    movingIds,
  };
}

/**
 * Shared constant-velocity segment interpolator for discrete live network ticks (e.g., 200ms Online 1v1)
 * so neither 2D nor 3D shows lunge-then-stall exponential decay or frame snapping.
 */
export class LiveSnapshotInterpolator {
  private prevPos = new Map<string, Vec2D>();
  private toPos = new Map<string, Vec2D>();
  private segStartMs = 0;
  private lastSampleMs = 0;
  private intervalMs: number;
  private initialized = false;

  constructor(defaultIntervalMs = 200) {
    this.intervalMs = defaultIntervalMs;
  }

  public reset(): void {
    this.prevPos.clear();
    this.toPos.clear();
    this.segStartMs = 0;
    this.lastSampleMs = 0;
    this.initialized = false;
  }

  public pushDivisions(
    divisions: PlacedDivision[],
    nowMs: number,
    skipIds?: Set<string>
  ): boolean {
    if (!this.initialized) {
      this.initialized = true;
      this.segStartMs = nowMs;
      this.lastSampleMs = nowMs;
      for (const d of divisions) {
        this.prevPos.set(d.id, { x: d.x, y: d.y });
        this.toPos.set(d.id, { x: d.x, y: d.y });
      }
      return false;
    }

    let anyMoved = false;
    for (const d of divisions) {
      const oldTo = this.toPos.get(d.id);
      if (!oldTo || Math.hypot(d.x - oldTo.x, d.y - oldTo.y) > 0.08) {
        anyMoved = true;
        break;
      }
    }
    if (!anyMoved && this.toPos.size === divisions.length) {
      return false;
    }

    // Current rendered positions become the exact starting point of the next segment
    const curAlpha =
      this.intervalMs > 1
        ? Math.max(0, Math.min(1, (nowMs - this.segStartMs) / this.intervalMs))
        : 1;

    const nextPrev = new Map<string, Vec2D>();
    const nextTo = new Map<string, Vec2D>();

    for (const d of divisions) {
      const oldFrom = this.prevPos.get(d.id);
      const oldTo = this.toPos.get(d.id);
      if (!oldFrom || !oldTo || skipIds?.has(d.id)) {
        nextPrev.set(d.id, { x: d.x, y: d.y });
        nextTo.set(d.id, { x: d.x, y: d.y });
        continue;
      }

      const curX = lerpNum(oldFrom.x, oldTo.x, curAlpha);
      const curY = lerpNum(oldFrom.y, oldTo.y, curAlpha);
      const jumpDist = Math.hypot(d.x - curX, d.y - curY);

      if (jumpDist > 95) {
        // Large teleport / match reset -> snap cleanly rather than flying across map
        nextPrev.set(d.id, { x: d.x, y: d.y });
      } else {
        nextPrev.set(d.id, { x: curX, y: curY });
      }
      nextTo.set(d.id, { x: d.x, y: d.y });
    }

    const elapsedSinceLast = nowMs - this.segStartMs;
    if (elapsedSinceLast >= 90 && elapsedSinceLast <= 550) {
      this.intervalMs = this.intervalMs * 0.65 + elapsedSinceLast * 0.35;
    }

    this.prevPos = nextPrev;
    this.toPos = nextTo;
    this.segStartMs = nowMs;
    this.lastSampleMs = nowMs;
    return true;
  }

  public sampleDivisions(
    latestDivisions: PlacedDivision[],
    nowMs: number,
    skipIds?: Set<string>
  ): {
    divisions: PlacedDivision[];
    mapSpeeds: Map<string, number>;
    active: boolean;
  } {
    this.lastSampleMs = nowMs;
    const mapSpeeds = new Map<string, number>();

    if (!this.initialized || this.intervalMs <= 1) {
      for (const d of latestDivisions) mapSpeeds.set(d.id, 0);
      return { divisions: latestDivisions, mapSpeeds, active: false };
    }

    const u = Math.max(0, Math.min(1, (nowMs - this.segStartMs) / this.intervalMs));
    const intervalSec = Math.max(0.08, this.intervalMs / 1000);
    let anyActive = u < 0.999;

    const divisions = latestDivisions.map((d) => {
      const from = this.prevPos.get(d.id);
      const to = this.toPos.get(d.id);
      if (!from || !to || skipIds?.has(d.id)) {
        mapSpeeds.set(d.id, 0);
        return d;
      }
      const dist = Math.hypot(to.x - from.x, to.y - from.y);
      if (dist <= 0.08) {
        mapSpeeds.set(d.id, 0);
        return d;
      }
      if (u < 0.999) {
        anyActive = true;
        mapSpeeds.set(d.id, dist / intervalSec);
      } else {
        mapSpeeds.set(d.id, 0);
      }
      return {
        ...d,
        x: lerpNum(from.x, to.x, u),
        y: lerpNum(from.y, to.y, u),
      };
    });

    const ageMs = nowMs - this.segStartMs;
    return { divisions, mapSpeeds, active: anyActive && ageMs <= 1000 };
  }
}
