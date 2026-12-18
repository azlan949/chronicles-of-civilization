import { PlacedDivision } from '../types/warzone';

export const PLAYBACK_SPEED_OPTIONS = [0.5, 1, 2, 4, 8] as const;

export interface SharedSimulationClock {
  /** Exact continuous simulation turn progress (0 .. maxTurn) shared between 2D & 3D */
  continuousTurn: number;
  /** Smoothly damped active playback speed multiplier (avoids abrupt step jumps) */
  effectiveSpeed: number;
  /** Selected target speed multiplier (0.5x .. 8x) */
  targetSpeed: number;
  /** Optional smooth phase/scrub target turn for animated glide instead of sudden teleport */
  glideTargetTurn: number | null;
  /** Simulated campaign start hour on 24h clock (e.g. 8.0 = 08:00) */
  startHour: number;
  /** Simulated hours represented per simulation turn */
  hoursPerTurn: number;
  /** Monotonic seek counter bumped on explicit user scrub/reset/phase click */
  seekVersion: number;
  lastAppliedSeekVersion: number;
}

export function createSharedSimulationClock(
  initialTurn = 0,
  targetSpeed = 1,
  totalTurns = 10
): SharedSimulationClock {
  // Scale hours-per-turn gently so short clashes span a few daylight hours cleanly
  // while multi-turn battles gradually reach evening/dusk without forcing full 24h cycles.
  const hoursPerTurn = totalTurns <= 5 ? 0.55 : totalTurns <= 11 ? 0.72 : 0.85;
  return {
    continuousTurn: initialTurn,
    effectiveSpeed: targetSpeed,
    targetSpeed,
    glideTargetTurn: null,
    startHour: 8.0,
    hoursPerTurn,
    seekVersion: 0,
    lastAppliedSeekVersion: 0,
  };
}

export function getSimulatedDayHour(clock: Pick<SharedSimulationClock, 'continuousTurn' | 'startHour' | 'hoursPerTurn'>): number {
  return (clock.startHour + Math.max(0, clock.continuousTurn) * clock.hoursPerTurn) % 24;
}

export function formatSimulatedClockLabel(dayHour: number): {
  clockText: string;
  periodLabel: string;
} {
  const norm = ((dayHour % 24) + 24) % 24;
  const hh = Math.floor(norm);
  const mm = Math.floor((norm - hh) * 60);
  const clockText = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;

  let periodLabel = 'Daylight';
  if (norm < 6.0 || norm >= 20.5) periodLabel = 'Night';
  else if (norm < 7.75) periodLabel = 'Dawn';
  else if (norm < 11.5) periodLabel = 'Morning';
  else if (norm < 15.5) periodLabel = 'Afternoon';
  else if (norm < 18.0) periodLabel = 'Late Afternoon';
  else if (norm < 20.5) periodLabel = 'Dusk / Evening';

  return { clockText, periodLabel };
}

export type TacticalBattlePhaseLabel =
  | 'Deployment'
  | 'Marching & Maneuver'
  | 'Active Engagement'
  | 'Retreat & Pursuit'
  | 'Battle Resolution';

/**
 * Classifies current simulated battlefield posture dynamically from live divisions
 * (strictly tactical state, separate from historical war chronology).
 */
export function evaluateTacticalPhase(
  divisions: PlacedDivision[],
  continuousTurn: number,
  maxTurns: number
): TacticalBattlePhaseLabel {
  if (continuousTurn < 0.25) return 'Deployment';
  if (maxTurns > 0 && continuousTurn >= maxTurns - 0.15) return 'Battle Resolution';

  const active = divisions.filter((d) => d.currentIntegrity > 0);
  if (active.length === 0) return 'Battle Resolution';

  let engaging = 0;
  let retreating = 0;
  let moving = 0;
  for (const d of active) {
    if (d.status === 'engaging') engaging++;
    else if (d.status === 'retreating') retreating++;
    else if (d.status === 'advancing' || d.status === 'flanking') moving++;
  }

  if (retreating >= Math.max(1, Math.floor(active.length * 0.28))) return 'Retreat & Pursuit';
  if (engaging > 0) return 'Active Engagement';
  if (moving > 0) return 'Marching & Maneuver';
  return 'Marching & Maneuver';
}
