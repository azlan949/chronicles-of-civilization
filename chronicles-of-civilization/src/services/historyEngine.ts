import { POLITIES } from '../data/polities';
import { POLITY_TERRITORIES } from '../data/territoriesGeoJson';
import { RULERS } from '../data/rulers';
import { WARS } from '../data/wars';
import { BATTLES } from '../data/battles';
import { EVENTS } from '../data/events';
import { CAPITALS } from '../data/capitals';
import { HISTORICAL_SOURCES } from '../data/sources';
import { HISTORICAL_CLAIMS } from '../data/disputes';
import {
  getSeshatPolitiesForYear,
  getSeshatTerritoriesForYear,
  SeshatPolityRecord,
  SeshatTerritoryRecord
} from './seshatApi';
import { 
  Polity, 
  PolityTerritory, 
  Ruler, 
  War, 
  Battle, 
  HistoricalEvent, 
  CapitalCity, 
  CertaintyLevel 
} from '../types';

/**
 * Checks if a point [lng, lat] is inside a polygon ring using ray-casting algorithm.
 */
export function pointInPolygon(point: [number, number], vs: number[][]): boolean {
  const x = point[0];
  const y = point[1];
  let inside = false;
  for (let i = 0, j = vs.length - 1; i < vs.length; j = i++) {
    const xi = vs[i][0], yi = vs[i][1];
    const xj = vs[j][0], yj = vs[j][1];
    const intersect = ((yi > y) !== (yj > y)) &&
        (x < (xj - xi) * (y - yi) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

export interface YearSnapshot {
  year: number;
  isApproximateSnapshot: boolean;
  snapshotSourceYear: number;
  territories: PolityTerritory[];
  activePolities: Polity[];
  activeRulers: Ruler[];
  activeWars: War[];
  activeBattles: Battle[];
  activeEvents: HistoricalEvent[];
  activeCapitals: { capital: CapitalCity; polityId: string; ancientName: string }[];
  coverageLevel: 'high' | 'moderate' | 'limited';
  seshatPolities?: SeshatPolityRecord[];
  seshatTerritories?: SeshatTerritoryRecord[];
}

export function getHistoricalSnapshot(year: number): YearSnapshot {
  // 1. Find direct territories valid in this year
  let territories = POLITY_TERRITORIES.filter(t => year >= t.validFrom && year <= t.validUntil);
  let isApproximate = false;
  let sourceYear = year;

  // If no territories directly match, find the nearest historical checkpoint
  if (territories.length === 0) {
    isApproximate = true;
    let minDiff = Infinity;
    let nearestTerritories: PolityTerritory[] = [];
    
    // Check against all territory time intervals
    for (const t of POLITY_TERRITORIES) {
      const mid = (t.validFrom + t.validUntil) / 2;
      const diff = Math.abs(mid - year);
      if (diff < minDiff) {
        minDiff = diff;
        sourceYear = Math.round(mid);
      }

    }

    territories = POLITY_TERRITORIES.filter(t => sourceYear >= t.validFrom && sourceYear <= t.validUntil);
  }

  // 2. Active Polities
  const activePolities = Object.values(POLITIES).filter(p => year >= p.startDate && year <= p.endDate);

  // 3. Active Rulers
  const activeRulers = Object.values(RULERS).filter(r => year >= r.reignStart && year <= r.reignEnd);

  // 4. Active Wars
  const activeWars = Object.values(WARS).filter(w => year >= w.startDate && year <= w.endDate);

  // 5. Active Battles (within 1 year of a battle or campaign span)
  const activeBattles = Object.values(BATTLES).filter(
    battle => year >= battle.year - 1 && year <= (battle.endYear ?? battle.year) + 1
  );

  // 6. Active Events (within 2 year window)
  const activeEvents = Object.values(EVENTS).filter(e => Math.abs(e.year - year) <= 2);

  // 7. Active Capitals
  const activeCapitals: { capital: CapitalCity; polityId: string; ancientName: string }[] = [];
  for (const cap of Object.values(CAPITALS)) {
    const validPeriod = cap.periods.find(p => year >= p.validFrom && year <= p.validUntil);
    if (validPeriod) {
      const ancient = cap.ancientNames.find(a => year >= a.validFrom && year <= a.validUntil)?.name || cap.name;
      activeCapitals.push({
        capital: cap,
        polityId: validPeriod.polityId,
        ancientName: ancient
      });
    }
  }

  // Coverage evaluation
  let coverage: 'high' | 'moderate' | 'limited' = 'high';
  if (isApproximate || territories.length < 2) coverage = 'limited';
  else if (territories.length < 4) coverage = 'moderate';

  return {
    year,
    isApproximateSnapshot: isApproximate,
    snapshotSourceYear: sourceYear,
    territories,
    activePolities,
    activeRulers,
    activeWars,
    activeBattles,
    activeEvents,
    activeCapitals,
    coverageLevel: coverage
  };
}

export async function getHistoricalSnapshotWithSeshat(
  year: number
): Promise<YearSnapshot & {
  seshatPolities: SeshatPolityRecord[];
  seshatTerritories: SeshatTerritoryRecord[];
}> {
  const [snapshot, seshatPolities, seshatTerritories] = await Promise.all([
    Promise.resolve(getHistoricalSnapshot(year)),
    getSeshatPolitiesForYear(year),
    getSeshatTerritoriesForYear(year)
  ]);

  return { ...snapshot, seshatPolities, seshatTerritories };
}

export interface LocationHistoryEntry {
  polityId: string;
  polityName: string;
  controlType: string;
  periodValid: string;
  validFrom: number;
  validUntil: number;
  rulerAtTime?: string;
  certainty: CertaintyLevel;
}

/**
 * Returns the sequence of political entities that governed a geographic coordinate [lat, lng]
 * across all recorded historical time periods.
 */
export function getLocationHistory(lat: number, lng: number): LocationHistoryEntry[] {
  const hits: LocationHistoryEntry[] = [];
  const point: [number, number] = [lng, lat]; // GeoJSON uses [lng, lat]

  for (const terr of POLITY_TERRITORIES) {
    const ring = terr.geometry.coordinates[0] as number[][];
    if (pointInPolygon(point, ring)) {
      const polity = POLITIES[terr.polityId];
      if (polity) {
        // Find ruler if any in middle of period
        const midYear = Math.round((terr.validFrom + terr.validUntil) / 2);
        const ruler = Object.values(RULERS).find(r => r.polityId === polity.id && midYear >= r.reignStart && midYear <= r.reignEnd);

        hits.push({
          polityId: polity.id,
          polityName: polity.name,
          controlType: terr.controlType,
          periodValid: terr.validFrom < 0 ? `${1 - terr.validFrom} BCE – ${terr.validUntil < 0 ? `${1 - terr.validUntil} BCE` : `${terr.validUntil} CE`}` : `${terr.validFrom} – ${terr.validUntil} CE`,
          validFrom: terr.validFrom,
          validUntil: terr.validUntil,
          rulerAtTime: ruler?.name,
          certainty: terr.certainty
        });
      }
    }
  }

  // Sort chronologically descending
  return hits.sort((a, b) => b.validFrom - a.validFrom);
}

/**
 * Historical Data QA Validator:
 * Runs rigorous data-integrity checks as specified in prompt section 68.
 */
export interface QAValidationIssue {
  severity: 'error' | 'warning';
  category: string;
  entityId: string;
  message: string;
}

export function runHistoricalDataQA(): QAValidationIssue[] {
  const issues: QAValidationIssue[] = [];

  // Check 1: Rulers reigning outside entity lifespan
  for (const ruler of Object.values(RULERS)) {
    const polity = POLITIES[ruler.polityId];
    if (!polity) {
      issues.push({
        severity: 'error',
        category: 'Foreign Key',
        entityId: ruler.id,
        message: `Ruler '${ruler.name}' references non-existent polityId '${ruler.polityId}'.`
      });
    } else {
      if (ruler.reignStart < polity.startDate || ruler.reignEnd > polity.endDate) {
        issues.push({
          severity: 'warning',
          category: 'Temporal Bounds',
          entityId: ruler.id,
          message: `Ruler '${ruler.name}' reign [${ruler.reignStart}, ${ruler.reignEnd}] extends beyond documented polity boundaries [${polity.startDate}, ${polity.endDate}].`
        });
      }
    }
  }

  // Check 2: Battles occurring outside war dates
  for (const battle of Object.values(BATTLES)) {
    if (battle.warId) {
      const war = WARS[battle.warId];
      if (!war) {
        issues.push({
          severity: 'error',
          category: 'Foreign Key',
          entityId: battle.id,
          message: `Battle '${battle.name}' references non-existent warId '${battle.warId}'.`
        });
      } else {
        if (battle.year < war.startDate || battle.year > war.endDate) {
          issues.push({
            severity: 'error',
            category: 'Temporal Inconsistency',
            entityId: battle.id,
            message: `Battle date (${battle.year}) occurs outside documented war duration [${war.startDate}, ${war.endDate}].`
          });
        }
      }
    }
  }

  // Check 3: Sources completeness
  for (const polity of Object.values(POLITIES)) {
    if (!polity.sourceIds || polity.sourceIds.length === 0) {
      issues.push({
        severity: 'error',
        category: 'Missing Sources',
        entityId: polity.id,
        message: `Polity '${polity.name}' has no academic source citations.`
      });
    } else {
      for (const sId of polity.sourceIds) {
        if (!HISTORICAL_SOURCES[sId]) {
          issues.push({
            severity: 'error',
            category: 'Invalid Source ID',
            entityId: polity.id,
            message: `Polity '${polity.name}' references missing source citation '${sId}'.`
          });
        }
      }
    }
  }

  // Check 4: Valid GeoJSON coordinates bounds
  for (const terr of POLITY_TERRITORIES) {
    const ring = terr.geometry.coordinates[0] as number[][];
    if (!ring || ring.length < 4) {
      issues.push({
        severity: 'error',
        category: 'Invalid Geometry',
        entityId: terr.id,
        message: `Territory '${terr.id}' has an invalid polygon geometry (fewer than 4 points).`
      });
    }
    for (const [lng, lat] of ring) {
      if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        issues.push({
          severity: 'error',
          category: 'Geographic Out of Bounds',
          entityId: terr.id,
          message: `Territory '${terr.id}' coordinate [${lng}, ${lat}] is outside world geodetic bounds.`
        });
      }
    }
  }

  return issues;
}
