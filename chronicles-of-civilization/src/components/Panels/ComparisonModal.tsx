import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  GitCompare,
  Castle,
  Swords,
  Calendar,
  Shield,
  AlertTriangle,
  Compass,
  Clock,
  ExternalLink,
} from 'lucide-react';
import { getHistoricalSnapshot } from '../../services/historyEngine';
import { loadBattleDossierByQid } from '../../services/historicalDataService';
import {
  adaptCuratedBattleToDossier,
  adaptWikidataBattleToDossier,
} from '../../utils/battleAdapter';
import { astroToYearString, CHECKPOINT_YEARS } from '../../utils/dateUtils';
import { POLITIES } from '../../data/polities';
import { POLITY_TERRITORIES } from '../../data/territoriesGeoJson';
import { WARS } from '../../data/wars';
import { BATTLES } from '../../data/battles';
import {
  BattleDossier,
  CliopatriaPolityMeta,
  EnrichedWarRecord,
  WikidataBattleRecord,
} from '../../types';
import { PolityFlagEmblem } from '../common/PolityFlagEmblem';

type CompareMode = 'polities' | 'wars' | 'battles' | 'periods';

interface ComparisonModalProps {
  onClose: () => void;
  onSelectYear: (year: number) => void;
  onOpenEntity: (polityId: string) => void;
  onOpenWar?: (warId: string) => void;
  onOpenEnrichedWar?: (war: EnrichedWarRecord) => void;
  onOpenBattle?: (battleId: string) => void;
  onOpenWikidataBattle?: (battle: WikidataBattleRecord) => void;
  onFlyTo?: (coords: [number, number], zoom?: number) => void;
  cliopatriaPolities?: CliopatriaPolityMeta[];
  enrichedWars?: EnrichedWarRecord[];
  wikidataBattles?: WikidataBattleRecord[];
}

function estimateReliabilityLabel(dossier: BattleDossier | null): {
  tier: 'modern' | 'contemporary' | 'encyclopedic' | 'unknown';
  label: string;
} {
  if (!dossier) return { tier: 'unknown', label: 'No documented estimate' };
  const methods = dossier.sides.flatMap((s) =>
    (s.strengthBreakdown || []).map((b) => b.estimationMethod || 'unknown')
  );
  if (methods.includes('modern_estimate') || methods.includes('archaeological')) {
    return { tier: 'modern', label: 'Modern scholarly / archaeological assessment' };
  }
  if (methods.includes('contemporary_account')) {
    return { tier: 'contemporary', label: 'Contemporary / ancient reported chronicle' };
  }
  if (methods.includes('wikipedia_infobox') || methods.includes('wikidata')) {
    return { tier: 'encyclopedic', label: 'Encyclopedic secondary summary estimate' };
  }
  const hasStrings = dossier.sides.some((s) => Boolean(s.estimatedStrength));
  if (hasStrings) {
    return { tier: 'encyclopedic', label: 'General documented historical estimate' };
  }
  return { tier: 'unknown', label: 'Strength not reliably documented' };
}

export const ComparisonModal: React.FC<ComparisonModalProps> = ({
  onClose,
  onSelectYear,
  onOpenEntity,
  onOpenWar,
  onOpenEnrichedWar,
  onOpenBattle,
  onOpenWikidataBattle,
  onFlyTo,
  cliopatriaPolities = [],
  enrichedWars = [],
  wikidataBattles = [],
}) => {
  const [mode, setMode] = useState<CompareMode>('polities');

  // --- POLITY COMPARISON ---
  const curatedPolitiesList = useMemo(() => Object.values(POLITIES), []);
  const topClioPolities = useMemo(
    () =>
      [...cliopatriaPolities]
        .sort((a, b) => (b.maxAreaKm2 ?? 0) - (a.maxAreaKm2 ?? 0))
        .slice(0, 60),
    [cliopatriaPolities]
  );

  const [polityKeyA, setPolityKeyA] = useState<string>(
    `cur:${curatedPolitiesList[0]?.id || 'roman_empire'}`
  );
  const [polityKeyB, setPolityKeyB] = useState<string>(
    `cur:${curatedPolitiesList.find((p) => p.id === 'han_dynasty')?.id || curatedPolitiesList[1]?.id || 'ottoman_empire'}`
  );

  const resolvePolityOption = (key: string) => {
    if (key.startsWith('cur:')) {
      const p = POLITIES[key.slice(4)];
      if (!p) return null;
      const territoryCount = POLITY_TERRITORIES.filter((t) => t.polityId === p.id).length;
      return {
        key,
        kind: 'curated' as const,
        id: p.id,
        name: p.name,
        type: p.type,
        startYear: p.startDate,
        endYear: p.endDate,
        periodLabel: p.displayPeriod || `${astroToYearString(p.startDate)} – ${astroToYearString(p.endDate)}`,
        region: p.region.replace(/_/g, ' '),
        capital: p.capitalName,
        coords: p.capitalCoords,
        peakAreaKm2: territoryCount > 0 ? undefined : undefined,
        rulersCount: p.rulers?.length || 0,
        battlesCount: p.battles?.length || 0,
        structure: p.culture?.socialStructure || 'Not specified',
        languages: p.culture?.primaryLanguages?.join(', ') || 'Not specified',
        overview: p.overview,
        certainty: p.certainty,
      };
    }
    const cp = cliopatriaPolities.find((c) => `clio:${c.id}` === key);
    if (!cp) return null;
    return {
      key,
      kind: 'cliopatria' as const,
      id: cp.id,
      name: cp.name,
      type: 'polity (Cliopatria)',
      startYear: cp.startYear,
      endYear: cp.endYear,
      periodLabel: `${astroToYearString(cp.startYear)} – ${astroToYearString(cp.endYear)}`,
      region: 'Global GIS Boundary Record',
      capital: 'Not explicitly designated in Cliopatria polygon metadata',
      coords: cp.centroid ? ([cp.centroid[1], cp.centroid[0]] as [number, number]) : undefined,
      peakAreaKm2: cp.maxAreaKm2,
      rulersCount: undefined,
      battlesCount: undefined,
      structure: 'Not documented in boundary shapefile',
      languages: 'Not documented in boundary shapefile',
      overview: `Cliopatria aligned polity boundary record spanning ${cp.shapeCount} spatial snapshots.`,
      certainty: 'approximate' as const,
    };
  };

  const polityA = resolvePolityOption(polityKeyA);
  const polityB = resolvePolityOption(polityKeyB);

  // --- WAR COMPARISON ---
  const curatedWarsList = useMemo(() => Object.values(WARS), []);
  const topEnrichedWars = useMemo(
    () =>
      enrichedWars
        .filter((ew) => ew.startYear !== null && ew.battleCount >= 2)
        .slice(0, 80),
    [enrichedWars]
  );

  const [warKeyA, setWarKeyA] = useState<string>(
    `cur:${curatedWarsList[0]?.id || 'punic_wars'}`
  );
  const [warKeyB, setWarKeyB] = useState<string>(
    `cur:${curatedWarsList[1]?.id || 'greco_persian_wars'}`
  );

  const resolveWarOption = (key: string) => {
    if (key.startsWith('cur:')) {
      const w = WARS[key.slice(4)];
      if (!w) return null;
      return {
        key,
        kind: 'curated' as const,
        rawWar: w,
        name: w.name,
        startYear: w.startDate,
        endYear: w.endDate,
        dateLabel: `${astroToYearString(w.startDate)} – ${astroToYearString(w.endDate)}`,
        region: w.region.replace(/_/g, ' '),
        sidesCount: w.combatants.length,
        sidesSummary: w.combatants
          .map((c) => `${POLITIES[c.polityId]?.name || c.polityId} (${c.role.replace(/_/g, ' ')})`)
          .join(' · '),
        battlesCount: w.battleIds.length,
        outcome: w.outcome,
        consequences: w.consequences,
        treaty: 'See historical war narrative',
        sourceNote: 'Curated Chronicles Campaign Data',
      };
    }
    const ew = enrichedWars.find((x) => `enr:${x.id}` === key);
    if (!ew) return null;
    const distinctSides = Array.from(
      new Set(ew.participants.map((p) => `${p.name} (${p.side})`))
    );
    return {
      key,
      kind: 'enriched' as const,
      rawEnriched: ew,
      name: ew.name,
      startYear: ew.startYear,
      endYear: ew.endYear ?? ew.startYear,
      dateLabel: `${astroToYearString(ew.startYear)} – ${astroToYearString(ew.endYear)}`,
      region: ew.region || 'Global',
      sidesCount: ew.participants.length,
      sidesSummary:
        distinctSides.slice(0, 6).join(' · ') || 'No structured belligerents documented',
      battlesCount: ew.battleCount,
      outcome: 'Outcome structured per constituent battle dossiers',
      consequences: ew.conflictType
        ? `${ew.conflictType}${ew.parentConflict ? ` · Part of ${ew.parentConflict}` : ''}`
        : 'See individual battle records for tactical consequences.',
      treaty: 'Not listed',
      sourceNote: ew.sources.map((s) => s.title).join(' + '),
    };
  };

  const warA = resolveWarOption(warKeyA);
  const warB = resolveWarOption(warKeyB);

  // --- BATTLE COMPARISON (WITH METHODOLOGY MISMATCH GUARD) ---
  const curatedBattlesList = useMemo(() => Object.values(BATTLES), []);
  const notableWikidataBattles = useMemo(
    () =>
      wikidataBattles
        .filter((wb) => (wb.sitelinks ?? 0) >= 25)
        .slice(0, 120),
    [wikidataBattles]
  );

  const [battleKeyA, setBattleKeyA] = useState<string>(
    `cur:${curatedBattlesList[0]?.id || 'battle_marathon'}`
  );
  const [battleKeyB, setBattleKeyB] = useState<string>(
    `cur:${curatedBattlesList[1]?.id || 'battle_gaugamela'}`
  );
  const [loadedDossierA, setLoadedDossierA] = useState<BattleDossier | null>(null);
  const [loadedDossierB, setLoadedDossierB] = useState<BattleDossier | null>(null);

  useEffect(() => {
    if (!battleKeyA.startsWith('wd:')) {
      setLoadedDossierA(null);
      return;
    }
    const qid = battleKeyA.slice(3);
    let cancelled = false;
    loadBattleDossierByQid(qid).then((d) => {
      if (!cancelled) setLoadedDossierA(d);
    });
    return () => {
      cancelled = true;
    };
  }, [battleKeyA]);

  useEffect(() => {
    if (!battleKeyB.startsWith('wd:')) {
      setLoadedDossierB(null);
      return;
    }
    const qid = battleKeyB.slice(3);
    let cancelled = false;
    loadBattleDossierByQid(qid).then((d) => {
      if (!cancelled) setLoadedDossierB(d);
    });
    return () => {
      cancelled = true;
    };
  }, [battleKeyB]);

  const dossierA = useMemo(() => {
    if (battleKeyA.startsWith('cur:')) {
      const b = BATTLES[battleKeyA.slice(4)];
      return b ? adaptCuratedBattleToDossier(b) : null;
    }
    const wb = wikidataBattles.find((x) => `wd:${x.qid}` === battleKeyA);
    return wb ? adaptWikidataBattleToDossier(wb, loadedDossierA, cliopatriaPolities) : null;
  }, [battleKeyA, wikidataBattles, loadedDossierA, cliopatriaPolities]);

  const dossierB = useMemo(() => {
    if (battleKeyB.startsWith('cur:')) {
      const b = BATTLES[battleKeyB.slice(4)];
      return b ? adaptCuratedBattleToDossier(b) : null;
    }
    const wb = wikidataBattles.find((x) => `wd:${x.qid}` === battleKeyB);
    return wb ? adaptWikidataBattleToDossier(wb, loadedDossierB, cliopatriaPolities) : null;
  }, [battleKeyB, wikidataBattles, loadedDossierB, cliopatriaPolities]);

  const relA = estimateReliabilityLabel(dossierA);
  const relB = estimateReliabilityLabel(dossierB);
  const reliabilityMismatch = relA.tier !== relB.tier;

  // --- PERIOD COMPARISON (Preserved) ---
  const [yearA, setYearA] = useState<number>(1200);
  const [yearB, setYearB] = useState<number>(1500);
  const snapshotA = getHistoricalSnapshot(yearA);
  const snapshotB = getHistoricalSnapshot(yearB);

  const renderChronologyBar = (
    labelA: string,
    startA: number | null,
    endA: number | null,
    labelB: string,
    startB: number | null,
    endB: number | null
  ) => {
    if (startA === null || startB === null) return null;
    const eA = endA ?? startA;
    const eB = endB ?? startB;
    const minAll = Math.min(startA, startB);
    const maxAll = Math.max(eA, eB, minAll + 1);
    const span = Math.max(1, maxAll - minAll);
    const leftA = ((startA - minAll) / span) * 100;
    const widthA = Math.max(4, ((eA - startA) / span) * 100);
    const leftB = ((startB - minAll) / span) * 100;
    const widthB = Math.max(4, ((eB - startB) / span) * 100);
    const overlaps = startA <= eB && startB <= eA;

    return (
      <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-800 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-serif font-bold text-[#E6EAF0] flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-gold" />
            <span>Chronological Comparison Timeline</span>
          </span>
          <span
            className={`text-[11px] px-2 py-0.5 rounded border ${
              overlaps
                ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300'
                : 'bg-charcoal-900 border-charcoal-700 text-parchment-300'
            }`}
          >
            {overlaps ? 'Contemporaneous / Overlapping Spans' : 'Distinct Non-Overlapping Eras'}
          </span>
        </div>
        <div className="space-y-1.5 text-[11px]">
          <div>
            <div className="flex justify-between text-gold mb-0.5">
              <span>{labelA}</span>
              <span>
                {astroToYearString(startA)} – {astroToYearString(eA)} ({Math.max(1, eA - startA)} yrs)
              </span>
            </div>
            <div className="h-2.5 bg-charcoal-900 rounded relative overflow-hidden">
              <div
                className="h-full bg-gold rounded absolute"
                style={{ left: `${leftA}%`, width: `${widthA}%` }}
              />
            </div>
          </div>
          <div>
            <div className="flex justify-between text-sky-300 mb-0.5">
              <span>{labelB}</span>
              <span>
                {astroToYearString(startB)} – {astroToYearString(eB)} ({Math.max(1, eB - startB)} yrs)
              </span>
            </div>
            <div className="h-2.5 bg-charcoal-900 rounded relative overflow-hidden">
              <div
                className="h-full bg-sky-400 rounded absolute"
                style={{ left: `${leftB}%`, width: `${widthB}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md animate-fadeIn select-none">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Compare Historical Records"
        className="w-full max-w-6xl h-[92vh] bg-charcoal-900 border border-gold/40 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-charcoal-700 bg-charcoal-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-lg bg-gold/15 border border-gold/40 flex items-center justify-center shrink-0">
              <GitCompare className="w-5 h-5 text-gold" />
            </div>
            <div>
              <div className="text-[10px] uppercase font-serif tracking-widest text-[#E6EAF0]">
                Compare Experience
              </div>
              <h3 className="font-serif font-bold text-lg text-white">
                Historical Comparison Studio
              </h3>
              <p className="text-xs text-parchment-400">
                Compare polities, wars, battles, and historical periods with transparent reliability notes.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close comparison studio"
            className="p-1.5 rounded-lg text-parchment-400 hover:text-parchment-50 hover:bg-charcoal-800 transition-colors self-end sm:self-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Comparison Mode Tabs */}
        <div className="px-4 py-2.5 border-b border-charcoal-800 bg-charcoal-950/70 flex flex-wrap gap-1.5">
          {[
            { id: 'polities', label: 'Polities & Empires', icon: <Castle className="w-3.5 h-3.5" /> },
            { id: 'wars', label: 'Wars & Conflicts', icon: <Swords className="w-3.5 h-3.5" /> },
            { id: 'battles', label: 'Battles & Forces', icon: <Shield className="w-3.5 h-3.5" /> },
            { id: 'periods', label: 'Historical Periods', icon: <Calendar className="w-3.5 h-3.5" /> },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id as CompareMode)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-serif border transition-colors ${
                mode === tab.id
                  ? 'bg-gold text-charcoal-950 border-gold font-bold'
                  : 'bg-charcoal-900 text-parchment-300 border-charcoal-700 hover:text-parchment-100'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* BODY BY MODE */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* 1. POLITIES & EMPIRES */}
          {mode === 'polities' && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-charcoal-950 border border-gold/40 space-y-1.5">
                  <div className="text-[10px] uppercase font-serif text-[#E6EAF0] font-bold">Record A</div>
                  <select
                    value={polityKeyA}
                    onChange={(e) => setPolityKeyA(e.target.value)}
                    className="w-full bg-charcoal-900 border border-charcoal-700 rounded px-2.5 py-1.5 text-xs text-parchment-100"
                  >
                    <optgroup label="Curated Civilizations & Empires">
                      {curatedPolitiesList.map((p) => (
                        <option key={`cur:${p.id}`} value={`cur:${p.id}`}>
                          {p.name} ({p.displayPeriod})
                        </option>
                      ))}
                    </optgroup>
                    {topClioPolities.length > 0 && (
                      <optgroup label="Cliopatria Historical Polities">
                        {topClioPolities.map((cp) => (
                          <option key={`clio:${cp.id}`} value={`clio:${cp.id}`}>
                            {cp.name} ({astroToYearString(cp.startYear)}–{astroToYearString(cp.endYear)})
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </div>

                <div className="p-3 rounded-xl bg-charcoal-950 border border-sky-500/40 space-y-1.5">
                  <div className="text-[10px] uppercase font-serif text-[#E6EAF0] font-bold">Record B</div>
                  <select
                    value={polityKeyB}
                    onChange={(e) => setPolityKeyB(e.target.value)}
                    className="w-full bg-charcoal-900 border border-charcoal-700 rounded px-2.5 py-1.5 text-xs text-parchment-100"
                  >
                    <optgroup label="Curated Civilizations & Empires">
                      {curatedPolitiesList.map((p) => (
                        <option key={`cur:${p.id}`} value={`cur:${p.id}`}>
                          {p.name} ({p.displayPeriod})
                        </option>
                      ))}
                    </optgroup>
                    {topClioPolities.length > 0 && (
                      <optgroup label="Cliopatria Historical Polities">
                        {topClioPolities.map((cp) => (
                          <option key={`clio:${cp.id}`} value={`clio:${cp.id}`}>
                            {cp.name} ({astroToYearString(cp.startYear)}–{astroToYearString(cp.endYear)})
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </div>
              </div>

              {polityA && polityB && (
                <>
                  {renderChronologyBar(
                    polityA.name,
                    polityA.startYear,
                    polityA.endYear,
                    polityB.name,
                    polityB.startYear,
                    polityB.endYear
                  )}

                  {polityA.kind !== polityB.kind && (
                    <div className="p-3 rounded-lg bg-amber-950/35 border border-amber-500/40 text-xs text-amber-200 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                      <span>
                        <strong>Source Resolution Notice:</strong> Comparing a curated encyclopedic polity record with a boundary-only Cliopatria GIS entity; administrative and ruler fields are only uniformly populated for curated records.
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {[
                      { data: polityA, accent: 'border-gold/40 text-gold' },
                      { data: polityB, accent: 'border-sky-500/40 text-sky-300' },
                    ].map(({ data, accent }) => (
                      <div key={data.key} className={`p-4 rounded-xl bg-charcoal-950 border ${accent.split(' ')[0]} space-y-3`}>
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <PolityFlagEmblem
                              polityName={data.name}
                              polityType={data.type}
                              polityId={data.id}
                              year={data.startYear}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="font-serif font-bold text-base text-white truncate">
                                {data.name}
                              </div>
                              <div className="text-[11px] text-parchment-400 capitalize">
                                {data.type} · {data.periodLabel}
                              </div>
                            </div>
                          </div>
                          {data.kind === 'curated' && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenEntity(data.id);
                              }}
                              className="text-[11px] px-2 py-1 rounded bg-charcoal-800 hover:bg-charcoal-700 text-gold border border-gold/30"
                            >
                              Open Polity →
                            </button>
                          )}
                        </div>

                        <dl className="grid grid-cols-2 gap-2 text-xs">
                          <div className="p-2 rounded bg-charcoal-900 border border-charcoal-800">
                            <dt className="text-[10px] text-parchment-500 uppercase">Region</dt>
                            <dd className="text-parchment-100 capitalize mt-0.5">{data.region}</dd>
                          </div>
                          <div className="p-2 rounded bg-charcoal-900 border border-charcoal-800">
                            <dt className="text-[10px] text-parchment-500 uppercase">Capital</dt>
                            <dd className="text-parchment-100 mt-0.5">{data.capital}</dd>
                          </div>
                          <div className="p-2 rounded bg-charcoal-900 border border-charcoal-800">
                            <dt className="text-[10px] text-parchment-500 uppercase">Peak Territory</dt>
                            <dd className="text-parchment-100 mt-0.5">
                              {data.peakAreaKm2
                                ? `~${Math.round(data.peakAreaKm2).toLocaleString()} km²`
                                : 'Not quantified'}
                            </dd>
                          </div>
                          <div className="p-2 rounded bg-charcoal-900 border border-charcoal-800">
                            <dt className="text-[10px] text-parchment-500 uppercase">Documented Rulers</dt>
                            <dd className="text-parchment-100 mt-0.5">
                              {data.rulersCount !== undefined
                                ? `${data.rulersCount} curated rulers`
                                : 'N/A in polygon metadata'}
                            </dd>
                          </div>
                        </dl>

                        <div className="text-xs space-y-1">
                          <div className="text-[10px] uppercase text-parchment-500 font-serif">
                            Political &amp; Social Structure
                          </div>
                          <p className="text-parchment-300 leading-relaxed">{data.structure}</p>
                        </div>

                        <div className="text-xs space-y-1">
                          <div className="text-[10px] uppercase text-parchment-500 font-serif">Overview</div>
                          <p className="text-parchment-200 leading-relaxed">{data.overview}</p>
                        </div>

                        {data.coords && onFlyTo && (
                          <button
                            type="button"
                            onClick={() => {
                              onSelectYear(data.startYear);
                              onFlyTo(data.coords!, 4.5);
                              onClose();
                            }}
                            className="inline-flex items-center gap-1.5 text-[11px] text-gold hover:underline"
                          >
                            <Compass className="w-3.5 h-3.5" />
                            <span>Inspect territory on map ({astroToYearString(data.startYear)})</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </>
          )}

          {/* 2. WARS & CONFLICTS */}
          {mode === 'wars' && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-charcoal-950 border border-gold/40 space-y-1.5">
                  <div className="text-[10px] uppercase font-serif text-[#E6EAF0] font-bold">War A</div>
                  <select
                    value={warKeyA}
                    onChange={(e) => setWarKeyA(e.target.value)}
                    className="w-full bg-charcoal-900 border border-charcoal-700 rounded px-2.5 py-1.5 text-xs text-parchment-100"
                  >
                    <optgroup label="Curated Campaign Wars">
                      {curatedWarsList.map((w) => (
                        <option key={`cur:${w.id}`} value={`cur:${w.id}`}>
                          {w.name} ({astroToYearString(w.startDate)}–{astroToYearString(w.endDate)})
                        </option>
                      ))}
                    </optgroup>
                    {topEnrichedWars.length > 0 && (
                      <optgroup label="Global Conflicts (HistWarDB / War Atlas)">
                        {topEnrichedWars.map((ew) => (
                          <option key={`enr:${ew.id}`} value={`enr:${ew.id}`}>
                            {ew.name} ({astroToYearString(ew.startYear)}–{astroToYearString(ew.endYear)})
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </div>

                <div className="p-3 rounded-xl bg-charcoal-950 border border-sky-500/40 space-y-1.5">
                  <div className="text-[10px] uppercase font-serif text-[#E6EAF0] font-bold">War B</div>
                  <select
                    value={warKeyB}
                    onChange={(e) => setWarKeyB(e.target.value)}
                    className="w-full bg-charcoal-900 border border-charcoal-700 rounded px-2.5 py-1.5 text-xs text-parchment-100"
                  >
                    <optgroup label="Curated Campaign Wars">
                      {curatedWarsList.map((w) => (
                        <option key={`cur:${w.id}`} value={`cur:${w.id}`}>
                          {w.name} ({astroToYearString(w.startDate)}–{astroToYearString(w.endDate)})
                        </option>
                      ))}
                    </optgroup>
                    {topEnrichedWars.length > 0 && (
                      <optgroup label="Global Conflicts (HistWarDB / War Atlas)">
                        {topEnrichedWars.map((ew) => (
                          <option key={`enr:${ew.id}`} value={`enr:${ew.id}`}>
                            {ew.name} ({astroToYearString(ew.startYear)}–{astroToYearString(ew.endYear)})
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </div>
              </div>

              {warA && warB && (
                <>
                  {renderChronologyBar(
                    warA.name,
                    warA.startYear,
                    warA.endYear,
                    warB.name,
                    warB.startYear,
                    warB.endYear
                  )}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {[
                      { data: warA, accent: 'border-gold/40 text-gold' },
                      { data: warB, accent: 'border-sky-500/40 text-sky-300' },
                    ].map(({ data, accent }) => (
                      <div key={data.key} className={`p-4 rounded-xl bg-charcoal-950 border ${accent.split(' ')[0]} space-y-3`}>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-serif font-bold text-base text-white">
                              {data.name}
                            </div>
                            <div className="text-[11px] text-parchment-400">
                              {data.dateLabel} · {data.region}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              if (data.kind === 'curated' && data.rawWar) onOpenWar?.(data.rawWar.id);
                              if (data.kind === 'enriched' && data.rawEnriched)
                                onOpenEnrichedWar?.(data.rawEnriched);
                            }}
                            className="text-[11px] px-2 py-1 rounded bg-charcoal-800 hover:bg-charcoal-700 text-gold border border-gold/30 shrink-0"
                          >
                            Explore Conflict →
                          </button>
                        </div>

                        <dl className="grid grid-cols-2 gap-2 text-xs">
                          <div className="p-2 rounded bg-charcoal-900 border border-charcoal-800">
                            <dt className="text-[10px] text-parchment-500 uppercase">Indexed Battles</dt>
                            <dd className="text-parchment-100 mt-0.5 font-semibold">{data.battlesCount}</dd>
                          </div>
                          <div className="p-2 rounded bg-charcoal-900 border border-charcoal-800">
                            <dt className="text-[10px] text-parchment-500 uppercase">Belligerent Entries</dt>
                            <dd className="text-parchment-100 mt-0.5 font-semibold">{data.sidesCount}</dd>
                          </div>
                        </dl>

                        <div className="text-xs space-y-1">
                          <div className="text-[10px] uppercase text-parchment-500 font-serif">
                            Participants &amp; Sides
                          </div>
                          <p className="text-parchment-300 leading-relaxed">{data.sidesSummary}</p>
                        </div>

                        <div className="text-xs space-y-1">
                          <div className="text-[10px] uppercase text-parchment-500 font-serif">Outcome</div>
                          <p className="text-parchment-200 leading-relaxed">{data.outcome}</p>
                        </div>

                        <div className="text-xs space-y-1">
                          <div className="text-[10px] uppercase text-parchment-500 font-serif">
                            Consequences &amp; Notes
                          </div>
                          <p className="text-parchment-300 leading-relaxed">{data.consequences}</p>
                        </div>

                        <div className="text-[10px] text-parchment-500 pt-1 border-t border-charcoal-800">
                          Provenance: {data.sourceNote}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </>
          )}

          {/* 3. BATTLES & FORCES (WITH SOURCE RELIABILITY WARNING) */}
          {mode === 'battles' && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-charcoal-950 border border-gold/40 space-y-1.5">
                  <div className="text-[10px] uppercase font-serif text-[#E6EAF0] font-bold">Battle A</div>
                  <select
                    value={battleKeyA}
                    onChange={(e) => setBattleKeyA(e.target.value)}
                    className="w-full bg-charcoal-900 border border-charcoal-700 rounded px-2.5 py-1.5 text-xs text-parchment-100"
                  >
                    <optgroup label="Curated Battles">
                      {curatedBattlesList.map((b) => (
                        <option key={`cur:${b.id}`} value={`cur:${b.id}`}>
                          {b.name} ({b.dateString})
                        </option>
                      ))}
                    </optgroup>
                    {notableWikidataBattles.length > 0 && (
                      <optgroup label="Enriched Global Battles (Every Battle / War Atlas / CDB90)">
                        {notableWikidataBattles.map((wb) => (
                          <option key={`wd:${wb.qid}`} value={`wd:${wb.qid}`}>
                            {wb.name} ({wb.yearText})
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </div>

                <div className="p-3 rounded-xl bg-charcoal-950 border border-sky-500/40 space-y-1.5">
                  <div className="text-[10px] uppercase font-serif text-[#E6EAF0] font-bold">Battle B</div>
                  <select
                    value={battleKeyB}
                    onChange={(e) => setBattleKeyB(e.target.value)}
                    className="w-full bg-charcoal-900 border border-charcoal-700 rounded px-2.5 py-1.5 text-xs text-parchment-100"
                  >
                    <optgroup label="Curated Battles">
                      {curatedBattlesList.map((b) => (
                        <option key={`cur:${b.id}`} value={`cur:${b.id}`}>
                          {b.name} ({b.dateString})
                        </option>
                      ))}
                    </optgroup>
                    {notableWikidataBattles.length > 0 && (
                      <optgroup label="Enriched Global Battles (Every Battle / War Atlas / CDB90)">
                        {notableWikidataBattles.map((wb) => (
                          <option key={`wd:${wb.qid}`} value={`wd:${wb.qid}`}>
                            {wb.name} ({wb.yearText})
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </div>
              </div>

              {(reliabilityMismatch || relA.tier === 'contemporary' || relB.tier === 'contemporary') && (
                <div className="p-3.5 rounded-xl bg-amber-950/40 border border-amber-500/50 text-xs text-amber-100 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="font-serif font-bold text-[#E6EAF0]">
                      Methodological Caution: Comparing Disparate Historical Estimate Tiers
                    </div>
                    <p className="leading-relaxed text-amber-100/90">
                      Battle A uses <strong>{relA.label}</strong>, while Battle B uses{' '}
                      <strong>{relB.label}</strong>. Ancient chronicler reports often inflate army figures symbolically or polemically and must not be weighed identically against modern archival or archaeological counts.
                    </p>
                  </div>
                </div>
              )}

              {dossierA && dossierB && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[
                    {
                      key: battleKeyA,
                      dossier: dossierA,
                      rel: relA,
                      accent: 'border-gold/40 text-gold',
                    },
                    {
                      key: battleKeyB,
                      dossier: dossierB,
                      rel: relB,
                      accent: 'border-sky-500/40 text-sky-300',
                    },
                  ].map(({ key, dossier, rel, accent }) => (
                    <div key={dossier.id} className={`p-4 rounded-xl bg-charcoal-950 border ${accent.split(' ')[0]} space-y-3`}>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-[10px] uppercase text-parchment-400 font-serif">
                            {dossier.completenessLevel || 'Partially Documented'} · {rel.label}
                          </div>
                          <div className="font-serif font-bold text-base text-white">
                            {dossier.name}
                          </div>
                          <div className="text-[11px] text-parchment-400">
                            {dossier.dateString} · {dossier.locationName}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            if (key.startsWith('cur:')) {
                              onOpenBattle?.(key.slice(4));
                            } else {
                              const wb = wikidataBattles.find((x) => `wd:${x.qid}` === key);
                              if (wb) onOpenWikidataBattle?.(wb);
                            }
                          }}
                          className="text-[11px] px-2 py-1 rounded bg-charcoal-800 hover:bg-charcoal-700 text-gold border border-gold/30 shrink-0"
                        >
                          Full Dossier <ExternalLink className="w-3 h-3 inline ml-0.5" />
                        </button>
                      </div>

                      <div className="p-2.5 rounded bg-charcoal-900 border border-charcoal-800 text-xs">
                        <div className="text-[10px] uppercase text-parchment-500 font-serif">
                          Outcome ({dossier.outcome.classification})
                        </div>
                        <div className="text-parchment-100 mt-0.5 font-semibold">
                          {dossier.outcome.result}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="text-[10px] uppercase text-parchment-500 font-serif">
                          Opposing Forces &amp; Army Strength
                        </div>
                        {dossier.sides.length > 0 ? (
                          dossier.sides.map((s) => (
                            <div
                              key={s.sideKey}
                              className="p-2.5 rounded bg-charcoal-900 border border-charcoal-800 text-xs space-y-1"
                            >
                              <div className="font-serif font-bold text-white">
                                {s.polityName}
                              </div>
                              <div className="text-parchment-300">
                                Commanders:{' '}
                                {s.commanders.length > 0
                                  ? s.commanders.map((c) => c.name).join(', ')
                                  : 'Not reliably documented'}
                              </div>
                              <div className="text-parchment-300">
                                Strength:{' '}
                                <span className="text-parchment-100">
                                  {s.estimatedStrength || 'Not reliably documented'}
                                </span>
                                {s.strengthSource && (
                                  <span className="text-parchment-500 text-[10px] block">
                                    Source: {s.strengthSource}
                                  </span>
                                )}
                              </div>
                              <div className="text-parchment-400">
                                Casualties: {s.casualtiesReported || 'Not reliably documented'}
                              </div>
                            </div>
                          ))
                        ) : (
                          <div className="text-xs text-parchment-500 italic">
                            Participant strength figures not reliably documented.
                          </div>
                        )}
                      </div>

                      <div className="text-xs space-y-1">
                        <div className="text-[10px] uppercase text-parchment-500 font-serif">
                          Historical Significance
                        </div>
                        <p className="text-parchment-300 leading-relaxed">
                          {dossier.narratives.historicalSignificance ||
                            dossier.narratives.battleNarrative ||
                            'No detailed significance narrative available.'}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {/* 4. HISTORICAL PERIODS (Preserved Dual-Era Checkpoint Mode) */}
          {mode === 'periods' && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-charcoal-950/70 border border-charcoal-700 rounded-xl p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-serif font-bold text-[#E6EAF0]">ERA A:</span>
                  <select
                    value={yearA}
                    onChange={(e) => setYearA(parseInt(e.target.value, 10))}
                    className="flex-1 bg-charcoal-800 border border-charcoal-600 rounded px-2.5 py-1 text-parchment-100 font-serif focus:outline-none focus:border-gold"
                  >
                    {CHECKPOINT_YEARS.map((c) => (
                      <option key={c.astroYear} value={c.astroYear}>
                        {c.display} — {c.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectYear(yearA);
                      onClose();
                    }}
                    className="text-[11px] text-gold hover:underline font-serif shrink-0"
                  >
                    Set Map →
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="font-serif font-bold text-[#E6EAF0]">ERA B:</span>
                  <select
                    value={yearB}
                    onChange={(e) => setYearB(parseInt(e.target.value, 10))}
                    className="flex-1 bg-charcoal-800 border border-charcoal-600 rounded px-2.5 py-1 text-parchment-100 font-serif focus:outline-none focus:border-sky-400"
                  >
                    {CHECKPOINT_YEARS.map((c) => (
                      <option key={c.astroYear} value={c.astroYear}>
                        {c.display} — {c.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectYear(yearB);
                      onClose();
                    }}
                    className="text-[11px] text-sky-400 hover:underline font-serif shrink-0"
                  >
                    Set Map →
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[
                  { year: yearA, snap: snapshotA, accent: 'border-gold/40 text-gold' },
                  { year: yearB, snap: snapshotB, accent: 'border-sky-500/40 text-sky-400' },
                ].map(({ year, snap, accent }) => (
                  <div key={year} className={`p-4 rounded-xl bg-charcoal-950 border ${accent.split(' ')[0]} space-y-4`}>
                    <div>
                      <div className="text-xl font-serif font-black text-white">
                        {astroToYearString(year)}
                      </div>
                      <div className="text-xs text-parchment-400">
                        {snap.activePolities.length} Documented Polities • {snap.activeWars.length} Major Wars •{' '}
                        {snap.activeCapitals.length} Active Capitals
                      </div>
                    </div>

                    <div>
                      <h5 className="font-serif font-bold text-xs uppercase tracking-wider mb-2 text-[#E6EAF0]">
                        Dominant Polities in {astroToYearString(year)}
                      </h5>
                      <div className="space-y-1.5">
                        {snap.activePolities.map((p) => (
                          <div
                            key={p.id}
                            onClick={() => {
                              onClose();
                              onOpenEntity(p.id);
                            }}
                            className="p-2.5 rounded-lg bg-charcoal-900 border border-charcoal-800 hover:border-gold/40 cursor-pointer transition-all flex items-center justify-between text-xs"
                          >
                            <div className="flex items-center space-x-2">
                              <span
                                className="w-2.5 h-2.5 rounded-full"
                                style={{ backgroundColor: p.color }}
                              />
                              <span className="font-serif font-bold text-white">{p.name}</span>
                            </div>
                            <span className="text-[10px] text-parchment-400 capitalize">{p.type}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {snap.activeWars.length > 0 && (
                      <div>
                        <h5 className="font-serif font-bold text-xs uppercase text-red-400 tracking-wider mb-2">
                          Ongoing Conflicts
                        </h5>
                        <div className="space-y-1 text-xs">
                          {snap.activeWars.map((w) => (
                            <div
                              key={w.id}
                              onClick={() => {
                                onClose();
                                onOpenWar?.(w.id);
                              }}
                              className="p-2 rounded bg-charcoal-900 border border-charcoal-800 hover:border-red-400/40 cursor-pointer"
                            >
                              <div className="font-serif font-bold text-white">{w.name}</div>
                              <div className="text-[10px] text-parchment-400 mt-0.5">{w.outcome}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
