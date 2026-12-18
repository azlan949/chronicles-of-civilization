import {
  Battle,
  BattleCommanderDetail,
  BattleCompletenessLevel,
  BattleDossier,
  BattleOutcome,
  BattleSide,
  BattleSourceAttribution,
  CliopatriaPolityMeta,
  WikidataBattleRecord,
} from '../types';
import { POLITIES } from '../data/polities';
import { RULERS } from '../data/rulers';
import { WARS } from '../data/wars';
import { HISTORICAL_SOURCES } from '../data/sources';

const NORMALIZED_RULERS: { id: string; name: string; title?: string; bio: string }[] =
  Object.values(RULERS).map((r) => ({
    id: r.id,
    name: r.name,
    title: r.dynasty ? `${r.dynasty} · Ruler` : undefined,
    bio: r.historicalLegacy,
  }));

export function findRulerMatch(
  commanderName: string,
  battleYear?: number
): {
  id: string;
  name: string;
  title?: string;
  biography: string;
} | null {
  const q = commanderName.trim().toLowerCase();
  if (!q || q.length < 4) return null;
  for (const r of NORMALIZED_RULERS) {
    const full = RULERS[r.id];
    if (
      battleYear !== undefined &&
      (battleYear < full.reignStart - 25 || battleYear > full.reignEnd + 25)
    ) {
      continue;
    }
    const candidates = [full.name, ...(full.alternativeNames || [])].map((n) => n.toLowerCase());
    if (
      candidates.some((c) => {
        const cBase = c.split('(')[0].trim();
        if (c === q || cBase === q) return true;
        // Guard against single-word surname/given-name false positives (e.g. "Muhammad" matching Akbar)
        const qTokens = q.split(/\s+/).filter(Boolean);
        if (qTokens.length < 2) return false;
        return c.includes(q) || (cBase.length >= 6 && q.includes(cBase));
      })
    ) {
      return {
        id: full.id,
        name: full.name,
        title: full.dynasty ? `${full.dynasty} · Sovereign` : undefined,
        biography: full.historicalLegacy,
      };
    }
  }
  return null;
}

export function findCuratedPolityId(name: string): string | undefined {
  const q = name.trim().toLowerCase();
  if (!q || q.length < 3) return undefined;
  for (const p of Object.values(POLITIES)) {
    const names = [p.name, ...(p.alternativeNames || [])].map((n) => n.toLowerCase());
    if (names.some((n) => n === q || q.includes(n) || n.includes(q))) {
      return p.id;
    }
  }
  return undefined;
}

export function findCliopatriaPolityMatch(
  name: string,
  catalog: CliopatriaPolityMeta[]
): CliopatriaPolityMeta | undefined {
  const q = name.trim().toLowerCase();
  if (!q || q.length < 3 || !catalog.length) return undefined;
  const exact = catalog.find((c) => c.name.toLowerCase() === q);
  if (exact) return exact;
  return catalog.find((c) => {
    const cl = c.name.toLowerCase();
    return cl.length >= 4 && (q.includes(cl) || cl.includes(q));
  });
}

export function findCuratedWarId(warName?: string): string | undefined {
  if (!warName) return undefined;
  const q = warName.trim().toLowerCase();
  for (const w of Object.values(WARS)) {
    const names = [w.name, ...(w.alternativeNames || [])].map((n) => n.toLowerCase());
    if (names.some((n) => n === q || q.includes(n) || n.includes(q))) {
      return w.id;
    }
  }
  return undefined;
}

function classifyCuratedOutcome(battle: Battle): BattleOutcome {
  const low = battle.result.toLowerCase();
  let classification: BattleOutcome['classification'] = 'victory';
  if (battle.uncertaintyDisputed && (low.includes('disputed') || low.includes('unclear'))) {
    classification = 'disputed';
  } else if (low.includes('inconclusive') || low.includes('indecisive') || low.includes('stalemate')) {
    classification = 'indecisive';
  } else if (low.includes('decisive')) {
    classification = 'decisive';
  } else if (low.includes('unknown')) {
    classification = 'unknown';
  }

  let winningSide: string | undefined;
  let defeatedSide: string | undefined;
  let outcomeValue: BattleOutcome['outcomeValue'] = 'Undetermined';

  if (battle.outcomeClassification) {
    classification = battle.outcomeClassification;
  }

  if (battle.outcome) {
    outcomeValue = battle.outcome;
  } else if (classification === 'disputed') {
    outcomeValue = 'Disputed';
  } else if (classification === 'indecisive') {
    outcomeValue = low.includes('draw') || low.includes('stalemate') ? 'Draw' : 'Inconclusive';
  } else if (classification === 'unknown') {
    outcomeValue = 'Undetermined';
  } else {
    outcomeValue = 'Victory';
  }

  const getLabelForFactionId = (fid?: string): string | undefined => {
    if (!fid) return undefined;
    if (battle.sideAId && fid === battle.sideAId && battle.combatants[0]) {
      return battle.combatants[0].label;
    }
    if (battle.sideBId && fid === battle.sideBId && battle.combatants.length >= 2) {
      const sideBMems = battle.combatants.slice(1).map((c) => c.label);
      return battle.combatants.length === 2 ? sideBMems[0] : sideBMems.join(', ');
    }
    const matching = battle.combatants.filter((c) => c.polityId === fid);
    if (matching.length > 0) return matching.map((c) => c.label).join(', ');
    if (fid.includes('coalition') || fid.includes('allied') || fid.includes('entente')) {
      const nonLosing = battle.combatants.filter((c) => c.polityId !== battle.losingSideId);
      if (nonLosing.length > 0) return nonLosing.map((c) => c.label).join(', ');
    }
    return POLITIES[fid]?.name || fid;
  };

  if (battle.winningSideId && (outcomeValue === 'Victory' || outcomeValue === 'Defeat')) {
    winningSide = getLabelForFactionId(battle.winningSideId);
    defeatedSide = battle.losingSideId
      ? getLabelForFactionId(battle.losingSideId)
      : battle.combatants
          .filter((c) => c.polityId !== battle.winningSideId)
          .map((c) => c.label)
          .join(', ') || undefined;
  } else if (
    !battle.outcome &&
    battle.combatants.length >= 2 &&
    (classification === 'decisive' || classification === 'victory')
  ) {
    const matches = battle.combatants.filter((c) => {
      const polityName = POLITIES[c.polityId]?.name.toLowerCase() || '';
      const short = polityName.replace(/\b(empire|kingdom|dynasty|sultanate|caliphate|republic)\b/g, '').trim();
      const labelTokens = c.label.toLowerCase().split(/\s+/).filter((t) => t.length >= 5);
      return (
        (short.length >= 4 && low.includes(short)) ||
        labelTokens.some((tok) => low.includes(tok))
      );
    });
    if (matches.length === 1) {
      winningSide = matches[0].label;
      defeatedSide = battle.combatants
        .filter((c) => c !== matches[0])
        .map((c) => c.label)
        .join(', ');
    }
  }

  const sideAId = battle.sideAId || battle.combatants[0]?.polityId;
  const sideBId = battle.sideBId || battle.combatants[1]?.polityId;
  const historicalSources: BattleSourceAttribution[] = (battle.sourceIds || [])
    .map((id) => HISTORICAL_SOURCES[id])
    .filter(Boolean)
    .map((s) => ({
      title: s.title,
      authorOrInstitution: `${s.author} (${s.institution || s.publication || 'Historical Archive'})`,
      publicationDate: s.year ? String(s.year) : undefined,
      url: s.doiOrUrl,
      supports: 'Primary / scholarly record for battle outcome and historical participants',
      verificationLevel:
        s.type === 'primary_source' || s.type === 'peer_reviewed_paper' || s.type === 'academic_book'
          ? 'verified'
          : 'historical_estimate',
    }));

  return {
    battleId: battle.id,
    sideAId,
    sideBId,
    sideIds: battle.combatants.map((c, idx) =>
      idx === 0 ? sideAId || c.polityId : idx === 1 ? sideBId || c.polityId : c.polityId
    ),
    winningSideId: battle.winningSideId,
    losingSideId: battle.losingSideId,
    outcomeValue,
    outcomeConfidence:
      battle.outcomeConfidence ||
      (outcomeValue === 'Disputed' ? 'disputed' : winningSide ? 'high' : 'medium'),
    verificationStatus:
      battle.verificationStatus ||
      (outcomeValue === 'Disputed'
        ? 'disputed'
        : historicalSources.some((s) => s.verificationLevel === 'verified')
        ? 'verified'
        : 'corroborated'),
    historicalSources,
    perspectiveNotes: battle.perspectiveNotes,
    result: battle.result,
    classification,
    winningSide,
    defeatedSide,
    disputedNotes: battle.uncertaintyDisputed || battle.perspectiveNotes,
    consequences: battle.consequences,
  };
}

export function adaptCuratedBattleToDossier(battle: Battle): BattleDossier {
  const war = battle.warId ? WARS[battle.warId] : undefined;

  const sides: BattleSide[] = battle.combatants.map((c, idx) => {
    const commanders: BattleCommanderDetail[] = c.commanders.map((rawName) => {
      const cleaned = rawName.replace(/\s*[†*]+\s*$/, '').trim();
      const died = rawName.includes('†');
      const rMatch = findRulerMatch(cleaned, battle.year);
      return {
        name: cleaned,
        title: rMatch?.title,
        polityId: c.polityId,
        polityName: c.label,
        role: died ? 'Killed in action (†)' : undefined,
        rulerId: rMatch?.id,
        bio: rMatch?.biography,
      };
    });

    const isUncertainStrength =
      c.estimatedStrength &&
      /modern|reject|ancient|circa|c\.|estimate|claimed/i.test(c.estimatedStrength);

    const sideFactionId =
      idx === 0 && battle.sideAId
        ? battle.sideAId
        : idx === 1 && battle.sideBId
        ? battle.sideBId
        : c.polityId;

    return {
      sideKey: `side_${idx + 1}`,
      factionId: sideFactionId,
      polityId: c.polityId,
      polityName: c.label,
      commanders,
      estimatedStrength: c.estimatedStrength,
      strengthBreakdown: c.estimatedStrength
        ? [
            {
              value: c.estimatedStrength,
              source: 'Curated Historical Synthesis',
              estimationMethod: isUncertainStrength ? 'modern_estimate' : 'historical_estimate' as never,
              uncertaintyNotes: isUncertainStrength
                ? 'Strength estimate carries documented uncertainty across ancient and modern scholarship.'
                : undefined,
            },
          ]
        : undefined,
      strengthSource: battle.sourceIds
        .map((id) => HISTORICAL_SOURCES[id]?.title)
        .filter(Boolean)
        .slice(0, 2)
        .join('; '),
    };
  });

  const sources: BattleSourceAttribution[] = battle.sourceIds
    .map((id) => HISTORICAL_SOURCES[id])
    .filter(Boolean)
    .map((s) => ({
      title: s.title,
      authorOrInstitution: `${s.author} (${s.institution || s.publication || 'Historical Archive'})`,
      publicationDate: s.year ? String(s.year) : undefined,
      url: s.doiOrUrl,
      supports: 'Curated historical narrative, forces, outcome, and scholarly assessment',
      verificationLevel:
        s.type === 'primary_source' || s.type === 'peer_reviewed_paper' || s.type === 'academic_book'
          ? 'verified'
          : 'historical_estimate',
    }));

  const narrativeCourse =
    battle.strategy && battle.course
      ? `${battle.strategy}\n\n${battle.course}`
      : battle.course || battle.strategy;

  return {
    id: battle.id,
    name: battle.name,
    alternativeNames: battle.alternativeNames,
    dateString: battle.dateString,
    year: battle.year,
    endYear: battle.endYear,
    locationName: battle.locationName,
    coordinates: battle.coordinates,
    historicalRegion: battle.historicalRegion,
    presentDayCountry: battle.presentDayCountry,
    associatedWarId: battle.warId,
    associatedWarName: war?.name,
    sides,
    outcome: classifyCuratedOutcome(battle),
    casualtiesSummary: battle.casualtyEstimate,
    narratives: {
      background: battle.background,
      forcesAndCommanders: battle.forces,
      battleNarrative: narrativeCourse,
      consequences: battle.consequences,
      historicalSignificance: battle.significance,
    },
    sources,
    completenessLevel: 'Well Documented',
    confidence: 'curated',
  };
}

export function computeCompletenessLevel(dossier: {
  sides?: BattleSide[];
  outcome?: BattleOutcome;
  narratives?: BattleDossier['narratives'];
  casualtiesSummary?: string;
}): BattleCompletenessLevel {
  const sides = dossier.sides || [];
  const hasSides = sides.length >= 2;
  const hasCmds = sides.some((s) => s.commanders.length > 0);
  const hasStr = sides.some((s) => Boolean(s.estimatedStrength));
  const hasNarr = Boolean(dossier.narratives?.battleNarrative || dossier.narratives?.background);
  const hasCas = Boolean(dossier.casualtiesSummary) || sides.some((s) => Boolean(s.casualtiesReported));
  const hasOutcome = dossier.outcome?.classification !== 'unknown';
  const score = [hasSides, hasCmds, hasStr, hasNarr, hasCas, hasOutcome].filter(Boolean).length;
  if (score >= 5) return 'Well Documented';
  if (score >= 2) return 'Partially Documented';
  return 'Limited Historical Records';
}

export function adaptWikidataBattleToDossier(
  wb: WikidataBattleRecord,
  loadedDossier?: BattleDossier | null,
  cliopatriaCatalog: CliopatriaPolityMeta[] = []
): BattleDossier {
  if (loadedDossier) {
    // Enrich loaded dossier dynamically with any matching curated Polity, Ruler, or War links
    const enrichedSides: BattleSide[] = loadedDossier.sides.map((side) => {
      const curatedPolityId = side.polityId || findCuratedPolityId(side.polityName);
      const enrichedCmds: BattleCommanderDetail[] = side.commanders.map((cmd) => {
        if (cmd.rulerId && RULERS[cmd.rulerId]) {
          const r = RULERS[cmd.rulerId];
          return {
            ...cmd,
            title: cmd.title || (r.dynasty ? `${r.dynasty} · Sovereign` : undefined),
            bio: cmd.bio || r.historicalLegacy,
            polityId: curatedPolityId,
          };
        }
        const matched = findRulerMatch(cmd.name, wb.year);
        return matched
          ? {
              ...cmd,
              rulerId: matched.id,
              title: cmd.title || matched.title,
              bio: cmd.bio || matched.biography,
              polityId: curatedPolityId,
            }
          : { ...cmd, polityId: curatedPolityId };
      });
      return {
        ...side,
        polityId: curatedPolityId,
        commanders: enrichedCmds,
      };
    });

    const associatedWarId =
      loadedDossier.associatedWarId || findCuratedWarId(loadedDossier.associatedWarName || wb.war);

    // Annotate Cliopatria external link hint if useful
    void cliopatriaCatalog;

    const enrichedOutcome: BattleOutcome = {
      ...loadedDossier.outcome,
      battleId: loadedDossier.outcome.battleId || loadedDossier.id,
      sideAId: loadedDossier.outcome.sideAId || enrichedSides[0]?.factionId || enrichedSides[0]?.polityId,
      sideBId: loadedDossier.outcome.sideBId || enrichedSides[1]?.factionId || enrichedSides[1]?.polityId,
      outcomeValue:
        loadedDossier.outcome.outcomeValue ||
        (loadedDossier.outcome.classification === 'disputed'
          ? 'Disputed'
          : loadedDossier.outcome.classification === 'indecisive'
          ? 'Inconclusive'
          : loadedDossier.outcome.classification === 'unknown'
          ? 'Undetermined'
          : 'Victory'),
      verificationStatus:
        loadedDossier.outcome.verificationStatus ||
        (loadedDossier.outcome.classification === 'disputed'
          ? 'disputed'
          : loadedDossier.outcome.classification === 'unknown'
          ? 'unverified'
          : 'corroborated'),
      historicalSources: loadedDossier.sources?.length
        ? loadedDossier.sources
        : Array.isArray(loadedDossier.outcome.historicalSources) &&
          loadedDossier.outcome.historicalSources.every((x) => typeof x === 'object')
        ? loadedDossier.outcome.historicalSources
        : undefined,
    };

    return {
      ...loadedDossier,
      associatedWarId,
      sides: enrichedSides,
      outcome: enrichedOutcome,
      completenessLevel:
        loadedDossier.completenessLevel || computeCompletenessLevel(loadedDossier),
    };
  }

  // Fallback honest dossier for minor low-sitelink Wikidata entries without full Wikipedia extract
  const missingFields = [
    'Opposing armies & coalition details',
    'Documented commanders',
    'Army strength estimates',
    'Detailed chronological battle narrative',
    ...(wb.casualtiesHigh == null ? ['Casualty and loss figures'] : []),
  ];

  const wikiUrl = wb.wikipediaTitle
    ? `https://en.wikipedia.org/wiki/${encodeURIComponent(wb.wikipediaTitle.replace(/ /g, '_'))}`
    : undefined;

  const sources: BattleSourceAttribution[] = [
    {
      title: `Wikidata Entity ${wb.qid} (${wb.name})`,
      authorOrInstitution: 'Wikidata Contributors',
      url: `https://www.wikidata.org/wiki/${wb.qid}`,
      supports: 'Coordinates, battle date, conflict classification, and geography',
      verificationLevel: 'verified',
    },
    {
      title: 'Every Battle in History (2026)',
      authorOrInstitution: 'Tristan Hotham (Zenodo Dataset)',
      publicationDate: '2026',
      url: 'https://doi.org/10.5281/zenodo.23857870',
      supports: 'Historical battle geolocation and chronological verification',
      verificationLevel: 'verified',
    },
  ];
  if (wikiUrl) {
    sources.unshift({
      title: `${wb.wikipediaTitle} — Wikipedia`,
      authorOrInstitution: 'Wikipedia Contributors',
      url: wikiUrl,
      supports: 'Associated encyclopedia entry',
      verificationLevel: 'historical_estimate',
    });
  }

  let casualtiesSummary: string | undefined;
  if (wb.casualtiesLow !== undefined && wb.casualtiesHigh !== undefined && wb.casualtiesLow !== wb.casualtiesHigh) {
    casualtiesSummary = `Compiled Wikipedia casualty range (Hotham 2026): ${wb.casualtiesLow.toLocaleString()}–${wb.casualtiesHigh.toLocaleString()} total casualties`;
  } else if (wb.casualtiesHigh !== undefined) {
    casualtiesSummary = `Compiled Wikipedia casualty figure (Hotham 2026): ~${wb.casualtiesHigh.toLocaleString()} total casualties`;
  }

  return {
    id: wb.id,
    qid: wb.qid,
    name: wb.name,
    dateString: wb.yearText,
    year: wb.year,
    period: wb.era || wb.century,
    locationName: wb.location || wb.country || 'Coordinates recorded in Wikidata',
    coordinates: wb.coordinates,
    coordFrom: wb.coordFrom,
    historicalRegion: wb.continent,
    presentDayCountry: wb.country,
    associatedWarId: findCuratedWarId(wb.war),
    associatedWarName: wb.war || wb.conflict,
    atSea: wb.atSea,
    kind: wb.kind,
    sides: [],
    outcome: {
      battleId: wb.id,
      winningSide: wb.winningSide,
      defeatedSide: wb.defeatedSide,
      winningSideId: wb.winningSideId,
      losingSideId: wb.losingSideId,
      outcomeValue:
        wb.outcomeValue ||
        (wb.winningSide ? 'Victory' : wb.outcomeSummary ? 'Undetermined' : 'Undetermined'),
      verificationStatus:
        wb.verificationStatus || (wb.winningSide ? 'corroborated' : 'unverified'),
      outcomeConfidence: wb.winningSide ? 'medium' : 'unverified',
      historicalSources: sources,
      result: wb.outcomeSummary || 'Outcome not reliably documented in local archive',
      classification:
        wb.outcomeValue === 'Disputed'
          ? 'disputed'
          : wb.outcomeValue === 'Inconclusive' || wb.outcomeValue === 'Draw'
          ? 'indecisive'
          : wb.winningSide
          ? 'victory'
          : 'unknown',
    },
    casualtiesSummary,
    casualtiesLow: wb.casualtiesLow,
    casualtiesHigh: wb.casualtiesHigh,
    narratives: {},
    sources,
    missingFields,
    completenessLevel: wb.completenessLevel || 'Limited Historical Records',
    confidence: 'basic',
  };
}
