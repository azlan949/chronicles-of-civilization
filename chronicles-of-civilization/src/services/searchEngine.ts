import { POLITIES } from '../data/polities';
import { RULERS } from '../data/rulers';
import { WARS } from '../data/wars';
import { BATTLES } from '../data/battles';
import { EVENTS } from '../data/events';
import { CAPITALS } from '../data/capitals';
import { MODERN_COUNTRY_SUCCESSORS } from '../data/modernCountries';
import { COW_WARS } from '../data/cowWars';
import { COW_WAR_LOCATIONS } from '../data/cowWarLocations';
import { parseYearInput } from '../utils/dateUtils';

export interface SearchResultItem {
  id: string;
  type: 'polity' | 'ruler' | 'war' | 'battle' | 'event' | 'city' | 'year' | 'country' | 'cow-war' | 'cow-incident';
  title: string;
  subtitle: string;
  year?: number;
  centerCoords?: [number, number];
  zoom?: number;
  dataRef?: any;
}

export interface NaturalLanguageQueryResult {
  interpretedAction: string;
  targetYear?: number;
  targetPolityId?: string;
  targetWarId?: string;
  targetBattleId?: string;
  targetRulerId?: string;
  targetCoords?: [number, number];
  zoom?: number;
  explanation: string;
  matchingEntities: SearchResultItem[];
}

export function globalSearch(query: string): SearchResultItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const results: SearchResultItem[] = [];

  // Check if query is a year directly
  const parsedYear = parseYearInput(q);
  if (parsedYear !== null) {
    results.push({
      id: `year_${parsedYear}`,
      type: 'year',
      title: q.toUpperCase(),
      subtitle: 'Jump to historical year on the timeline and map',
      year: parsedYear
    });
  }

  // Search Polities
  for (const p of Object.values(POLITIES)) {
    if (
      p.name.toLowerCase().includes(q) || 
      p.alternativeNames.some(alt => alt.toLowerCase().includes(q))
    ) {
      results.push({
        id: p.id,
        type: 'polity',
        title: p.name,
        subtitle: `${p.type.toUpperCase()} • ${p.displayPeriod || `${p.startDate} – ${p.endDate}`}`,
        year: p.startDate,
        centerCoords: p.capitalCoords,
        zoom: 4,
        dataRef: p
      });
    }
  }

  // Search Rulers
  for (const r of Object.values(RULERS)) {
    if (
      r.name.toLowerCase().includes(q) || 
      r.alternativeNames.some(alt => alt.toLowerCase().includes(q))
    ) {
      const polity = POLITIES[r.polityId];
      results.push({
        id: r.id,
        type: 'ruler',
        title: r.name,
        subtitle: `Ruler of ${polity?.name || 'Historic Realm'} (${r.reignStart < 0 ? `${1 - r.reignStart} BCE` : `${r.reignStart} CE`})`,
        year: r.reignStart,
        centerCoords: polity?.capitalCoords,
        zoom: 5,
        dataRef: r
      });
    }
  }

  // Search Wars
  for (const w of Object.values(WARS)) {
    if (
      w.name.toLowerCase().includes(q) || 
      w.alternativeNames.some(alt => alt.toLowerCase().includes(q))
    ) {
      results.push({
        id: w.id,
        type: 'war',
        title: w.name,
        subtitle: `Conflict (${w.startDate < 0 ? `${1 - w.startDate} BCE` : `${w.startDate} CE`}) • ${w.region}`,
        year: w.startDate,
        zoom: 4,
        dataRef: w
      });
    }
  }

  // Search Correlates of War inter-state conflict records.
  for (const war of COW_WARS) {
    if (
      war.name.toLowerCase().includes(q) ||
      war.participants.some(participant => participant.toLowerCase().includes(q))
    ) {
      results.push({
        id: `cow-war-${war.id}`,
        type: 'cow-war',
        title: war.name,
        subtitle: `Correlates of War • ${war.startYear}${war.endYear === war.startYear ? '' : `–${war.endYear}`} • ${war.participants.join(', ')}`,
        year: war.startYear,
        dataRef: war
      });
    }
  }

  // Search geocoded militarized interstate dispute locations.
  for (const incident of COW_WAR_LOCATIONS) {
    if (
      (incident.location || '').toLowerCase().includes(q) ||
      incident.measuringPoint.toLowerCase().includes(q)
    ) {
      results.push({
        id: `cow-incident-${incident.incidentId}`,
        type: 'cow-incident',
        title: incident.location || incident.measuringPoint,
        subtitle: `COW dispute location • ${incident.year} • ${incident.measuringPoint}`,
        year: incident.year,
        centerCoords: [incident.latitude, incident.longitude],
        zoom: 6,
        dataRef: incident
      });
    }
  }

  // Search Battles
  for (const b of Object.values(BATTLES)) {
    if (b.name.toLowerCase().includes(q) || b.locationName.toLowerCase().includes(q)) {
      results.push({
        id: b.id,
        type: 'battle',
        title: b.name,
        subtitle: `Battle (${b.dateString}) • ${b.locationName}`,
        year: b.year,
        centerCoords: b.coordinates,
        zoom: 6,
        dataRef: b
      });
    }
  }

  // Search Events
  for (const e of Object.values(EVENTS)) {
    if (e.name.toLowerCase().includes(q) || e.description.toLowerCase().includes(q)) {
      results.push({
        id: e.id,
        type: 'event',
        title: e.name,
        subtitle: `Event (${e.dateString}) • ${e.category}`,
        year: e.year,
        centerCoords: e.coordinates,
        zoom: 5,
        dataRef: e
      });
    }
  }

  // Search Capitals
  for (const c of Object.values(CAPITALS)) {
    if (c.name.toLowerCase().includes(q) || c.ancientNames.some(a => a.name.toLowerCase().includes(q))) {
      results.push({
        id: c.id,
        type: 'city',
        title: c.name,
        subtitle: `Historic Capital • ${c.ancientNames.map(a => a.name).join(', ')}`,
        centerCoords: c.coordinates,
        zoom: 6,
        dataRef: c
      });
    }
  }

  // Search Modern Countries
  for (const [key, country] of Object.entries(MODERN_COUNTRY_SUCCESSORS)) {
    if (country.modernCountry.toLowerCase().includes(q) || key.includes(q)) {
      results.push({
        id: `country_${key}`,
        type: 'country',
        title: country.modernCountry,
        subtitle: `Modern Country • View historical predecessor entities`,
        centerCoords: country.center,
        zoom: 4,
        dataRef: country
      });
    }
  }

  return results.slice(0, 15);
}

/**
 * Natural language intent parser for historical queries.
 */
export function parseNaturalLanguageQuery(query: string): NaturalLanguageQueryResult | null {
  const text = query.trim().toLowerCase();

  // Pattern: "Show the world in 1200 CE" or "World in 500 BCE"
  const worldYearMatch = text.match(/(?:show|what did|explore)?\s*(?:the)?\s*world\s*(?:in|at)?\s*(\d+)\s*(bce|bc|ce|ad)?/i);
  if (worldYearMatch) {
    const yrNum = parseInt(worldYearMatch[1], 10);
    const era = (worldYearMatch[2] || 'ce').toLowerCase();
    const astroYear = (era === 'bce' || era === 'bc') ? 1 - yrNum : yrNum;
    return {
      interpretedAction: `Jump to year ${worldYearMatch[1]} ${era.toUpperCase()}`,
      targetYear: astroYear,
      explanation: `Showing political geography and historical entities active in the world around ${worldYearMatch[1]} ${era.toUpperCase()}.`,
      matchingEntities: []
    };
  }

  // Pattern: "Show the Mongol Empire at its greatest extent"
  if (text.includes('mongol') && (text.includes('extent') || text.includes('greatest') || text.includes('peak'))) {
    return {
      interpretedAction: 'Mongol Empire (Peak Expansion: 1227–1260 CE)',
      targetYear: 1227,
      targetPolityId: 'mongol_empire',
      targetCoords: [47.19, 102.84],
      zoom: 3,
      explanation: 'Centering on the Mongol Empire at the peak of its early unified conquests under Genghis Khan and Ögedei Khan.',
      matchingEntities: globalSearch('mongol')
    };
  }

  // Pattern: "Show Alexander's major battles"
  if (text.includes('alexander') && (text.includes('battle') || text.includes('campaign'))) {
    return {
      interpretedAction: 'Campaigns of Alexander the Great (334–323 BCE)',
      targetYear: -330,
      targetWarId: 'alexander_campaigns',
      targetRulerId: 'alexander_the_great',
      targetCoords: [36.36, 43.15],
      zoom: 4,
      explanation: 'Focusing on Alexander III of Macedon and activating campaign routes across the Middle East and Battle of Gaugamela (331 BCE).',
      matchingEntities: [
        globalSearch('gaugamela')[0],
        globalSearch('alexander')[0]
      ].filter(Boolean)
    };
  }

  // Pattern: "Who ruled Egypt in 1000 CE?"
  if (text.includes('egypt') && text.includes('1000')) {
    return {
      interpretedAction: 'Fatimid Caliphate in Egypt (c. 1000 CE)',
      targetYear: 1000,
      targetCoords: [30.04, 31.23],
      zoom: 5,
      explanation: 'In 1000 CE, Egypt was governed by the Fatimid Caliphate under Caliph al-Hakim bi-Amr Allah, with its newly founded imperial capital at al-Qahirah (Cairo).',
      matchingEntities: globalSearch('cairo')
    };
  }

  // Pattern: "Fall of Constantinople"
  if (text.includes('fall') && text.includes('constantinople')) {
    return {
      interpretedAction: 'Fall of Constantinople (1453 CE)',
      targetYear: 1453,
      targetBattleId: 'fall_of_constantinople_1453',
      targetPolityId: 'ottoman_empire',
      targetCoords: [41.008, 28.978],
      zoom: 6,
      explanation: 'Focusing on May 29, 1453: the final siege of Constantinople by Ottoman Sultan Mehmed II and the fall of the Byzantine Empire.',
      matchingEntities: globalSearch('constantinople')
    };
  }

  return null;
}
