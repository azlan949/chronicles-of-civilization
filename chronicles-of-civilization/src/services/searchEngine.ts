import { POLITIES } from '../data/polities';
import { RULERS } from '../data/rulers';
import { WARS } from '../data/wars';
import { BATTLES } from '../data/battles';
import { EVENTS } from '../data/events';
import { CAPITALS } from '../data/capitals';
import { MODERN_COUNTRY_SUCCESSORS } from '../data/modernCountries';
import { parseYearInput, astroToYearString } from '../utils/dateUtils';
import {
  AncientCivilization,
  AncientPlace,
  CliopatriaPolityMeta,
  EnrichedWarRecord,
  WikidataBattleRecord,
} from '../types';

export interface SearchResultItem {
  id: string;
  type:
    | 'polity'
    | 'cliopatria-polity'
    | 'ancient-civ'
    | 'ruler'
    | 'war'
    | 'enriched-war'
    | 'battle'
    | 'wikidata-battle'
    | 'event'
    | 'city'
    | 'ancient-place'
    | 'year'
    | 'country';
  title: string;
  subtitle: string;
  year?: number;
  centerCoords?: [number, number]; // [lat, lng]
  zoom?: number;
  dataRef?: unknown;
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

import type { RulerSummary } from '../types';

export interface ExtendedSearchCatalog {
  cliopatriaPolities?: CliopatriaPolityMeta[];
  ancientPlaces?: AncientPlace[];
  wikidataBattles?: WikidataBattleRecord[];
  enrichedWars?: EnrichedWarRecord[];
  rulersIndex?: RulerSummary[];
  ancientCivilizations?: AncientCivilization[];
}

export function globalSearch(
  query: string,
  extended?: ExtendedSearchCatalog
): SearchResultItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const results: SearchResultItem[] = [];
  const seenPolityNames = new Set<string>();

  // 1. Direct year input
  const parsedYear = parseYearInput(q);
  if (parsedYear !== null) {
    results.push({
      id: `year_${parsedYear}`,
      type: 'year',
      title: q.toUpperCase(),
      subtitle: 'Jump to historical year on the timeline and map',
      year: parsedYear,
    });
  }

  // 2. Curated Polities
  for (const p of Object.values(POLITIES)) {
    if (
      p.name.toLowerCase().includes(q) ||
      p.alternativeNames.some((alt) => alt.toLowerCase().includes(q))
    ) {
      seenPolityNames.add(p.name.toLowerCase());
      results.push({
        id: p.id,
        type: 'polity',
        title: p.name,
        subtitle: `${p.type.toUpperCase()} • ${
          p.displayPeriod ||
          `${astroToYearString(p.startDate)} – ${astroToYearString(p.endDate)}`
        }`,
        year: p.startDate,
        centerCoords: p.capitalCoords,
        zoom: 4,
        dataRef: p,
      });
    }
  }

  // 2b. Ancient Civilizations Encyclopedia
  if (extended?.ancientCivilizations) {
    let acAdded = 0;
    for (const civ of extended.ancientCivilizations) {
      if (acAdded >= 5) break;
      if (
        civ.name.toLowerCase().includes(q) ||
        civ.alternativeNames.some((alt) => alt.toLowerCase().includes(q)) ||
        civ.region.toLowerCase().includes(q) ||
        civ.subregion.toLowerCase().includes(q) ||
        civ.geography.majorCities.some((c) => c.toLowerCase().includes(q)) ||
        civ.geography.modernCountries.some((mc) => mc.toLowerCase().includes(q))
      ) {
        results.push({
          id: civ.id,
          type: 'ancient-civ',
          title: civ.name,
          subtitle: `Ancient Civilization (${civ.region}) • ${civ.dateDisplay}`,
          year: Math.round((civ.startYear + civ.endYear) / 2),
          centerCoords: civ.centerCoords,
          zoom: 4.5,
          dataRef: civ,
        });
        acAdded++;
      }
    }
  }

  // 3. Curated Rulers
  for (const r of Object.values(RULERS)) {
    if (
      r.name.toLowerCase().includes(q) ||
      (r.arabicCalligraphy && r.arabicCalligraphy.toLowerCase().includes(q)) ||
      r.alternativeNames.some((alt) => alt.toLowerCase().includes(q))
    ) {
      const polity = POLITIES[r.polityId];
      const realmLabel =
        polity?.name ||
        (r.polityId === 'first_islamic_state' ? 'Early Muslim Community (Madinah)' : 'Historic Realm');
      const rolePrefix =
        r.rulerCategory === 'prophet_community_leader'
          ? 'Prophet & Foundational Community Leader'
          : `Ruler of ${realmLabel}`;
      results.push({
        id: r.id,
        type: 'ruler',
        title: r.name,
        subtitle: `${rolePrefix} • ${realmLabel} (${r.reignDisplay || astroToYearString(r.reignStart)})`,
        year: r.reignStart,
        centerCoords: polity?.capitalCoords || (r.polityId === 'first_islamic_state' ? [24.4672, 39.6111] : undefined),
        zoom: 5,
        dataRef: r,
      });
    }
  }

  // 3b. Global Historical Rulers Archive (rulersIndex)
  if (extended?.rulersIndex?.length) {
    const matchedIds = new Set(results.filter((x) => x.type === 'ruler').map((x) => x.id));
    let rAdded = 0;
    for (const r of extended.rulersIndex) {
      if (rAdded >= 8) break;
      if (matchedIds.has(r.id)) continue;
      const hit =
        r.name.toLowerCase().includes(q) ||
        (r.arabicCalligraphy && r.arabicCalligraphy.toLowerCase().includes(q)) ||
        (r.nativeName && r.nativeName.some((n) => n.toLowerCase().includes(q))) ||
        (r.alternativeNames && r.alternativeNames.some((a) => a.toLowerCase().includes(q))) ||
        (r.dynasty && r.dynasty.toLowerCase().includes(q)) ||
        (r.polityName && r.polityName.toLowerCase().includes(q)) ||
        (r.titles && r.titles.some((t) => t.toLowerCase().includes(q))) ||
        (r.wikidataId && r.wikidataId.toLowerCase() === q);
      if (hit) {
        const span =
          r.reignDisplay
            ? r.reignDisplay
            : r.reignStart !== null && r.reignStart !== undefined
            ? `${astroToYearString(r.reignStart)} – ${
                r.reignOngoing
                  ? 'Present'
                  : r.reignEnd !== null && r.reignEnd !== undefined
                  ? astroToYearString(r.reignEnd)
                  : '?'
              }`
            : r.birthYear !== null && r.birthYear !== undefined
            ? `fl. ${astroToYearString(r.birthYear)}`
            : r.era.replace(/_/g, ' ');
        results.push({
          id: r.id,
          type: 'ruler',
          title: r.name,
          subtitle: `${r.titles?.[0] || r.rulerCategory.replace(/_/g, ' ')} • ${r.polityName} (${span})`,
          year: r.reignStart ?? r.birthYear ?? undefined,
          centerCoords:
            r.id === 'prophet_muhammad'
              ? [24.4672, 39.6111]
              : r.id === 'ruler_Q41370' || r.id === 'ruler_Q37085'
              ? [31.7767, 35.2345]
              : undefined,
          zoom: 5,
          dataRef: r,
        });
        rAdded += 1;
      }
    }
  }

  // 4. Curated Wars
  const seenWarNames = new Set<string>();
  for (const w of Object.values(WARS)) {
    if (
      w.name.toLowerCase().includes(q) ||
      w.alternativeNames.some((alt) => alt.toLowerCase().includes(q))
    ) {
      seenWarNames.add(w.name.toLowerCase());
      results.push({
        id: w.id,
        type: 'war',
        title: w.name,
        subtitle: `Conflict (${astroToYearString(w.startDate)}) • ${w.region}`,
        year: w.startDate,
        zoom: 4,
        dataRef: w,
      });
    }
  }

  // 4b. Global Enriched Wars (HistWarDB + War Atlas + Every Battle)
  if (extended?.enrichedWars) {
    let wAdded = 0;
    for (const ew of extended.enrichedWars) {
      if (wAdded >= 5) break;
      if (seenWarNames.has(ew.name.toLowerCase())) continue;
      if (
        ew.name.toLowerCase().includes(q) ||
        (ew.parentConflict && ew.parentConflict.toLowerCase().includes(q)) ||
        (ew.region && ew.region.toLowerCase().includes(q))
      ) {
        seenWarNames.add(ew.name.toLowerCase());
        results.push({
          id: ew.id,
          type: 'enriched-war',
          title: ew.name,
          subtitle: `Global Conflict (${astroToYearString(ew.startYear)} – ${astroToYearString(ew.endYear)}) • ${ew.battleCount} battles · ${ew.region || 'Global'}`,
          year: ew.startYear,
          zoom: 4.5,
          dataRef: ew,
        });
        wAdded++;
      }
    }
  }

  // 5. Curated Battles
  const seenBattleNames = new Set<string>();
  for (const b of Object.values(BATTLES)) {
    if (
      b.name.toLowerCase().includes(q) ||
      b.locationName.toLowerCase().includes(q)
    ) {
      seenBattleNames.add(b.name.toLowerCase());
      results.push({
        id: b.id,
        type: 'battle',
        title: b.name,
        subtitle: `Battle (${b.dateString}) • ${b.locationName}`,
        year: b.year,
        centerCoords: b.coordinates,
        zoom: 6,
        dataRef: b,
      });
    }
  }

  // 6. Curated Historical Events
  for (const e of Object.values(EVENTS)) {
    if (
      e.name.toLowerCase().includes(q) ||
      e.description.toLowerCase().includes(q)
    ) {
      results.push({
        id: e.id,
        type: 'event',
        title: e.name,
        subtitle: `Event (${e.dateString}) • ${e.category}`,
        year: e.year,
        centerCoords: e.coordinates,
        zoom: 5,
        dataRef: e,
      });
    }
  }

  // 7. Verified Historical Capitals
  for (const c of Object.values(CAPITALS)) {
    if (
      c.name.toLowerCase().includes(q) ||
      c.ancientNames.some((a) => a.name.toLowerCase().includes(q))
    ) {
      results.push({
        id: c.id,
        type: 'city',
        title: c.name,
        subtitle: `Historic Capital • ${c.ancientNames
          .map((a) => a.name)
          .join(', ')}`,
        centerCoords: c.coordinates,
        zoom: 6,
        dataRef: c,
      });
    }
  }

  // 8. Cliopatria & Expanded Verified Global Polities (when loaded)
  if (extended?.cliopatriaPolities) {
    let clioAdded = 0;
    for (const cp of extended.cliopatriaPolities) {
      if (clioAdded >= 16) break;
      if (seenPolityNames.has(cp.name.toLowerCase())) continue;
      if (
        cp.name.toLowerCase().includes(q) ||
        (cp.wikidataId && cp.wikidataId.toLowerCase() === q)
      ) {
        const midYear = Math.round((cp.startYear + cp.endYear) / 2);
        const regionLabel = cp.region
          ? ` (${cp.region.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())})`
          : '';
        const sourceTag = cp.id.startsWith('exp_')
          ? 'Historical Polity'
          : 'Cliopatria Polity';
        results.push({
          id: cp.id,
          type: 'cliopatria-polity',
          title: cp.name,
          subtitle: `${sourceTag}${regionLabel} • ${astroToYearString(
            cp.startYear
          )} – ${astroToYearString(cp.endYear)}${
            cp.wikidataId ? ` • ${cp.wikidataId}` : ''
          }`,
          year: midYear,
          centerCoords: cp.centroid
            ? [cp.centroid[1], cp.centroid[0]]
            : undefined,
          zoom: 4.5,
          dataRef: cp,
        });
        clioAdded++;
      }
    }
  }

  // 9. Pleiades Ancient Cities & Historical Places (when loaded)
  if (extended?.ancientPlaces) {
    let pleiadesAdded = 0;
    for (const ap of extended.ancientPlaces) {
      if (pleiadesAdded >= 8) break;
      if (
        ap.title.toLowerCase().includes(q) ||
        ap.altNames.some((a) => a.name.toLowerCase().includes(q))
      ) {
        results.push({
          id: ap.id,
          type: 'ancient-place',
          title: ap.title,
          subtitle: `Ancient Place (${
            ap.placeTypes[0] || 'site'
          }) • Pleiades #${ap.pleiadesId} (${ap.locationPrecision})`,
          year:
            ap.minYear !== undefined && ap.maxYear !== undefined
              ? Math.round((ap.minYear + ap.maxYear) / 2)
              : undefined,
          centerCoords: ap.coordinates,
          zoom: 6.5,
          dataRef: ap,
        });
        pleiadesAdded++;
      }
    }
  }

  // 10. Wikidata Battles (Every Battle, when loaded)
  if (extended?.wikidataBattles) {
    let bAdded = 0;
    for (const wb of extended.wikidataBattles) {
      if (bAdded >= 6) break;
      if (seenBattleNames.has(wb.name.toLowerCase())) continue;
      if (
        wb.name.toLowerCase().includes(q) ||
        (wb.location && wb.location.toLowerCase().includes(q)) ||
        (wb.war && wb.war.toLowerCase().includes(q))
      ) {
        results.push({
          id: wb.id,
          type: 'wikidata-battle',
          title: wb.name,
          subtitle: `Battle (${wb.yearText}) • ${
            [
              wb.winningSide
                ? `${wb.winningSide} Victory (${wb.outcomeValue || 'Victory'})`
                : wb.outcomeSummary,
              wb.war,
              wb.location || wb.country,
            ]
              .filter(Boolean)
              .slice(0, 2)
              .join(' · ') || 'Wikidata'
          }`,
          year: wb.year,
          centerCoords: wb.coordinates,
          zoom: 6.5,
          dataRef: wb,
        });
        bAdded++;
      }
    }
  }

  // 11. Modern Countries
  for (const [key, country] of Object.entries(MODERN_COUNTRY_SUCCESSORS)) {
    if (
      country.modernCountry.toLowerCase().includes(q) ||
      key.includes(q)
    ) {
      results.push({
        id: `country_${key}`,
        type: 'country',
        title: country.modernCountry,
        subtitle: `Modern Country • View historical predecessor entities`,
        centerCoords: country.center,
        zoom: 4,
        dataRef: country,
      });
    }
  }

  return results.slice(0, 18);
}

/**
 * Natural language intent parser for historical queries.
 */
export function parseNaturalLanguageQuery(
  query: string
): NaturalLanguageQueryResult | null {
  const text = query.trim().toLowerCase();

  // Pattern: "Show the world in 1200 CE" or "World in 500 BCE"
  const worldYearMatch = text.match(
    /(?:show|what did|explore)?\s*(?:the)?\s*world\s*(?:in|at)?\s*(\d+)\s*(bce|bc|ce|ad)?/i
  );
  if (worldYearMatch) {
    const yrNum = parseInt(worldYearMatch[1], 10);
    const era = (worldYearMatch[2] || 'ce').toLowerCase();
    const astroYear = era === 'bce' || era === 'bc' ? 1 - yrNum : yrNum;
    return {
      interpretedAction: `Jump to year ${worldYearMatch[1]} ${era.toUpperCase()}`,
      targetYear: astroYear,
      explanation: `Showing political geography and historical entities active in the world around ${worldYearMatch[1]} ${era.toUpperCase()}.`,
      matchingEntities: [],
    };
  }

  // Pattern: "Show the Mongol Empire at its greatest extent"
  if (
    text.includes('mongol') &&
    (text.includes('extent') ||
      text.includes('greatest') ||
      text.includes('peak'))
  ) {
    return {
      interpretedAction: 'Mongol Empire (Peak Expansion: 1227–1260 CE)',
      targetYear: 1227,
      targetPolityId: 'mongol_empire',
      targetCoords: [47.19, 102.84],
      zoom: 3,
      explanation:
        'Centering on the Mongol Empire at the peak of its early unified conquests under Genghis Khan and Ögedei Khan.',
      matchingEntities: globalSearch('mongol'),
    };
  }

  // Pattern: "Show Alexander's major battles"
  if (
    text.includes('alexander') &&
    (text.includes('battle') || text.includes('campaign'))
  ) {
    return {
      interpretedAction: 'Campaigns of Alexander the Great (334–323 BCE)',
      targetYear: -330,
      targetWarId: 'alexander_campaigns',
      targetRulerId: 'alexander_the_great',
      targetCoords: [36.36, 43.15],
      zoom: 4,
      explanation:
        'Focusing on Alexander III of Macedon and activating campaign routes across the Middle East and Battle of Gaugamela (331 BCE).',
      matchingEntities: [
        globalSearch('gaugamela')[0],
        globalSearch('alexander')[0],
      ].filter(Boolean),
    };
  }

  // Pattern: "Who ruled Egypt in 1000 CE?"
  if (text.includes('egypt') && text.includes('1000')) {
    return {
      interpretedAction: 'Fatimid Caliphate in Egypt (c. 1000 CE)',
      targetYear: 1000,
      targetCoords: [30.04, 31.23],
      zoom: 5,
      explanation:
        'In 1000 CE, Egypt was governed by the Fatimid Caliphate under Caliph al-Hakim bi-Amr Allah, with its newly founded imperial capital at al-Qahirah (Cairo).',
      matchingEntities: globalSearch('cairo'),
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
      explanation:
        'Focusing on May 29, 1453: the final siege of Constantinople by Ottoman Sultan Mehmed II and the fall of the Byzantine Empire.',
      matchingEntities: globalSearch('constantinople'),
    };
  }

  return null;
}
