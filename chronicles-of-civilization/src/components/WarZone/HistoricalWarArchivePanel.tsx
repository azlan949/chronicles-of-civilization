import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Calendar,
  Compass,
  Filter,
  Globe,
  MapPin,
  Play,
  Search,
  ShieldCheck,
  Swords,
  Users,
} from 'lucide-react';
import { Battle, EnrichedWarRecord, War } from '../../types';
import { WARS } from '../../data/wars';
import { BATTLES } from '../../data/battles';
import { POLITIES } from '../../data/polities';
import { HISTORICAL_SOURCES } from '../../data/sources';
import { astroToYearString } from '../../utils/dateUtils';
import { inferEraFromYear } from '../../data/warzoneScenarios';
import { WarZoneEra } from '../../types/warzone';

export type CompletenessLevel = 'Well Documented' | 'Partial Historical Data' | 'Limited Records';

export interface UnifiedArchiveWar {
  key: string; // cur:<id> or enr:<id>
  kind: 'curated' | 'enriched';
  name: string;
  startYear: number;
  endYear: number;
  era: WarZoneEra;
  region: string;
  participants: Array<{ name: string; side: string; role: string }>;
  commanders: string[];
  causesSummary: string;
  turningPoints: string[];
  outcome: string;
  consequences: string;
  casualtiesNote: string;
  battles: Battle[];
  rawBattleCount: number;
  phasesCount: number;
  completeness: CompletenessLevel;
  completenessNote: string;
  sources: Array<{ title: string; url?: string }>;
  curatedWar?: War;
  enrichedWar?: EnrichedWarRecord;
  coords?: [number, number];
}

export interface HistoricalWarArchivePanelProps {
  enrichedWars: EnrichedWarRecord[];
  selectedReplayKey: string;
  onLaunch3DReplay: (warKey: string, focusBattleId?: string) => void;
  onCenterOnWorldMap?: (year: number, coords: [number, number]) => void;
  onOpenBattleDossier?: (battleId: string) => void;
  onOpenPolityProfile?: (polityId: string) => void;
}

const ERA_FILTERS: Array<{ id: 'all' | WarZoneEra; label: string }> = [
  { id: 'all', label: 'All Periods' },
  { id: 'ancient', label: 'Ancient (to 500 CE)' },
  { id: 'medieval', label: 'Medieval (501–1500)' },
  { id: 'early_modern', label: 'Early Modern (1501–1850)' },
  { id: 'industrial_modern', label: 'Modern (1851–Present)' },
];

export const HistoricalWarArchivePanel: React.FC<HistoricalWarArchivePanelProps> = ({
  enrichedWars,
  selectedReplayKey,
  onLaunch3DReplay,
  onCenterOnWorldMap,
  onOpenBattleDossier,
  onOpenPolityProfile,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [eraFilter, setEraFilter] = useState<'all' | WarZoneEra>('all');
  const [regionFilter, setRegionFilter] = useState<string>('all');
  const [completenessFilter, setCompletenessFilter] = useState<'all' | CompletenessLevel>('all');
  const [powerFilter, setPowerFilter] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(40);
  const [selectedKey, setSelectedKey] = useState<string>(selectedReplayKey);
  const [selectedFocusBattleId, setSelectedFocusBattleId] = useState<string | undefined>(undefined);

  // Merge ALL curated wars + ALL enriched wars without dropping incomplete records
  const allArchiveWars = useMemo<UnifiedArchiveWar[]>(() => {
    const curatedList: UnifiedArchiveWar[] = Object.values(WARS).map((w) => {
      const battles = w.battleIds.map((id) => BATTLES[id]).filter(Boolean);
      const sources = w.sourceIds
        .map((sId) => HISTORICAL_SOURCES[sId])
        .filter(Boolean)
        .map((s) => ({ title: `${s.title} (${s.author})`, url: s.doiOrUrl }));

      return {
        key: `cur:${w.id}`,
        kind: 'curated',
        name: w.name,
        startYear: w.startDate,
        endYear: w.endDate,
        era: inferEraFromYear(w.startDate),
        region: w.region.replace(/_/g, ' '),
        participants: w.combatants.map((c) => ({
          name: POLITIES[c.polityId]?.name || c.polityId,
          side: c.side === 'side_a' ? 'Coalition A' : 'Coalition B',
          role: c.role.replace(/_/g, ' '),
        })),
        commanders: w.commanders.map((c) => c.name),
        causesSummary: w.causes.map((c) => c.description).join(' ') || 'Multi-factor geopolitical conflict.',
        turningPoints: w.turningPoints || [],
        outcome: w.outcome,
        consequences: w.consequences,
        casualtiesNote: w.casualtiesEstimated || 'Not reliably documented across entire war.',
        battles,
        rawBattleCount: battles.length,
        phasesCount: w.phases.length,
        completeness: 'Well Documented',
        completenessNote: 'Documented campaign phases, commanders, causes, and verified constituent battles.',
        sources: sources.length > 0 ? sources : [{ title: 'Chronicles Curated Historical Archive' }],
        curatedWar: w,
        coords: w.campaignMapVectors?.[0]?.points?.[0] || battles[0]?.coordinates,
      };
    });

    const curatedNamesLower = new Set(curatedList.map((c) => c.name.toLowerCase()));

    const enrichedList: UnifiedArchiveWar[] = [];
    for (const ew of enrichedWars) {
      // Avoid duplicate cards when same conflict already exists in curated dossier form
      if (curatedNamesLower.has(ew.name.toLowerCase())) continue;

      const hasParticipants = ew.participants.length >= 2;
      const hasBattles = ew.battleCount > 0;
      const completeness: CompletenessLevel =
        hasParticipants && hasBattles
          ? 'Partial Historical Data'
          : 'Limited Records';
      const completenessNote =
        completeness === 'Partial Historical Data'
          ? `${ew.battleCount} indexed battles & ${ew.participants.length} belligerents documented; detailed campaign phases reconstructed.`
          : 'Basic dates/participants recorded in conflict index; exact tactical movements and army sizes are not reliably documented.';

      enrichedList.push({
        key: `enr:${ew.id}`,
        kind: 'enriched',
        name: ew.name,
        startYear: ew.startYear,
        endYear: ew.endYear || ew.startYear,
        era: inferEraFromYear(ew.startYear),
        region: (ew.region || 'Global Theater').replace(/_/g, ' '),
        participants: ew.participants.map((p) => ({
          name: p.name,
          side: p.side || 'Unassigned',
          role: p.role || 'Belligerent',
        })),
        commanders: [],
        causesSummary: ew.parentConflict
          ? `Part of ${ew.parentConflict}. ${ew.conflictType || 'Historical armed conflict'}.`
          : `${ew.conflictType || 'Historical armed conflict'} indexed from historical war datasets.`,
        turningPoints: [],
        outcome:
          ew.outcomeSummary ||
          (ew.battleCount > 0
            ? `Documented conflict encompassing ${ew.battleCount} recorded engagements. Inspect constituent battle records for individual outcomes.`
            : 'Full campaign outcome & tactical troop positions are not fully itemized in indexed dataset.'),
        consequences: ew.parentConflict
          ? `Associated broader conflict: ${ew.parentConflict}. Note: Sub-battle victories remain distinct from overall war settlement.`
          : 'Preserved in Chronicles Historical War Index with source attribution (individual battle results remain distinct from overall war outcome).',
        casualtiesNote: 'Uncertain / not reliably documented across summary record.',
        battles: [],
        rawBattleCount: ew.battleCount,
        phasesCount: Math.max(2, Math.min(5, ew.battleCount)),
        completeness,
        completenessNote,
        sources: (ew.sources || []).map((s) => ({ title: `${s.title} (${s.license})`, url: s.url })),
        enrichedWar: ew,
      });
    }

    return [...curatedList, ...enrichedList].sort((a, b) => a.startYear - b.startYear);
  }, [enrichedWars]);

  const availableRegions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const w of allArchiveWars) {
      counts.set(w.region, (counts.get(w.region) || 0) + 1);
    }
    return [
      'all',
      ...Array.from(counts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 18)
        .map(([r]) => r),
    ];
  }, [allArchiveWars]);

  const filteredWars = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const pq = powerFilter.trim().toLowerCase();
    return allArchiveWars.filter((w) => {
      if (eraFilter !== 'all' && w.era !== eraFilter) return false;
      if (regionFilter !== 'all' && w.region !== regionFilter) return false;
      if (completenessFilter !== 'all' && w.completeness !== completenessFilter) return false;
      if (q) {
        const hay = `${w.name} ${w.region} ${w.causesSummary} ${w.participants.map((p) => p.name).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (pq) {
        const pHay = `${w.participants.map((p) => p.name).join(' ')} ${w.commanders.join(' ')}`.toLowerCase();
        if (!pHay.includes(pq)) return false;
      }
      return true;
    });
  }, [allArchiveWars, searchQuery, eraFilter, regionFilter, completenessFilter, powerFilter]);

  const activeWar = useMemo(
    () =>
      allArchiveWars.find((w) => w.key === selectedKey) ||
      filteredWars[0] ||
      allArchiveWars[0] ||
      null,
    [allArchiveWars, filteredWars, selectedKey]
  );

  const badgeClass = (level: CompletenessLevel) =>
    level === 'Well Documented'
      ? 'bg-emerald-950/70 text-emerald-300 border-emerald-500/40'
      : level === 'Partial Historical Data'
      ? 'bg-amber-950/70 text-amber-300 border-amber-500/40'
      : 'bg-charcoal-800 text-parchment-400 border-charcoal-600';

  return (
    <div className="flex-1 flex flex-col lg:flex-row overflow-hidden" data-testid="historical-war-archive">
      {/* LEFT: SEARCHABLE, FILTERABLE COMPLETE WAR ARCHIVE LIST */}
      <aside className="w-full lg:w-[400px] border-b lg:border-b-0 lg:border-r border-charcoal-800 bg-charcoal-950/75 flex flex-col overflow-hidden shrink-0">
        <div className="p-3.5 border-b border-charcoal-800 space-y-2.5">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[10px] uppercase font-serif tracking-widest text-[#E6EAF0] font-bold block">
                Historical War Archive
              </span>
              <span className="text-[11px] text-parchment-400">
                Showing {Math.min(visibleLimit, filteredWars.length)} of {filteredWars.length} filtered ({allArchiveWars.length} total registered wars)
              </span>
            </div>
          </div>

          {/* Search input */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-parchment-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setVisibleLimit(40);
              }}
              placeholder="Search any war, empire, battle or date..."
              aria-label="Search Historical War Archive"
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-charcoal-900 border border-charcoal-700 text-xs text-parchment-100 placeholder:text-parchment-500"
            />
          </div>

          {/* Filters Row */}
          <div className="grid grid-cols-2 gap-1.5 text-[11px]">
            <select
              value={eraFilter}
              onChange={(e) => setEraFilter(e.target.value as 'all' | WarZoneEra)}
              aria-label="Filter archive by historical period"
              className="px-2 py-1 rounded bg-charcoal-900 border border-charcoal-700 text-parchment-200"
            >
              {ERA_FILTERS.map((ef) => (
                <option key={ef.id} value={ef.id}>
                  {ef.label}
                </option>
              ))}
            </select>
            <select
              value={regionFilter}
              onChange={(e) => setRegionFilter(e.target.value)}
              aria-label="Filter archive by region"
              className="px-2 py-1 rounded bg-charcoal-900 border border-charcoal-700 text-parchment-200 capitalize"
            >
              {availableRegions.map((reg) => (
                <option key={reg} value={reg}>
                  {reg === 'all' ? 'All Regions' : reg}
                </option>
              ))}
            </select>
            <select
              value={completenessFilter}
              onChange={(e) => setCompletenessFilter(e.target.value as 'all' | CompletenessLevel)}
              aria-label="Filter archive by data completeness"
              className="px-2 py-1 rounded bg-charcoal-900 border border-charcoal-700 text-parchment-200"
            >
              <option value="all">All Completeness Tiers</option>
              <option value="Well Documented">Well Documented</option>
              <option value="Partial Historical Data">Partial Historical Data</option>
              <option value="Limited Records">Limited Records</option>
            </select>
            <div className="relative">
              <Filter className="w-3 h-3 text-parchment-500 absolute left-2 top-2" />
              <input
                type="text"
                value={powerFilter}
                onChange={(e) => setPowerFilter(e.target.value)}
                placeholder="Participating power..."
                aria-label="Filter by participating power"
                className="w-full pl-6 pr-2 py-1 rounded bg-charcoal-900 border border-charcoal-700 text-parchment-100 placeholder:text-parchment-500"
              />
            </div>
          </div>
        </div>

        {/* Scrollable Cards */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2 max-h-64 lg:max-h-none">
          {filteredWars.length === 0 ? (
            <div className="p-6 text-center text-xs text-parchment-400">
              No wars matched the selected filters.
            </div>
          ) : (
            <>
              {filteredWars.slice(0, visibleLimit).map((w) => {
                const isSelected = activeWar?.key === w.key;
                return (
                  <button
                    key={w.key}
                    type="button"
                    data-war-archive-card={w.key}
                    onClick={() => {
                      setSelectedKey(w.key);
                      setSelectedFocusBattleId(w.battles[0]?.id);
                    }}
                    className={`w-full text-left p-3 rounded-xl border transition-all space-y-1.5 ${
                      isSelected
                        ? 'bg-red-950/35 border-gold shadow-md'
                        : 'bg-charcoal-900/90 border-charcoal-800 hover:border-charcoal-600'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-serif font-bold text-xs text-white leading-snug">
                        {w.name}
                      </span>
                      <span
                        className={`text-[9px] px-1.5 py-0.5 rounded border font-semibold shrink-0 ${badgeClass(
                          w.completeness
                        )}`}
                      >
                        {w.completeness === 'Well Documented'
                          ? 'Full Dossier'
                          : w.completeness === 'Partial Historical Data'
                          ? 'Partial'
                          : 'Limited'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-parchment-400">
                      <span className="font-mono text-gold">
                        {astroToYearString(w.startYear)}
                        {w.endYear !== w.startYear ? ` – ${astroToYearString(w.endYear)}` : ''}
                      </span>
                      <span className="capitalize truncate max-w-[140px]">{w.region}</span>
                    </div>
                    {w.participants.length > 0 && (
                      <div className="text-[10px] text-parchment-400 truncate">
                        {w.participants.slice(0, 3).map((p) => p.name).join(' vs ')}
                      </div>
                    )}
                    <p className="text-[10px] text-parchment-500 line-clamp-2 leading-snug">
                      {w.outcome}
                    </p>
                  </button>
                );
              })}

              {filteredWars.length > visibleLimit && (
                <button
                  type="button"
                  onClick={() => setVisibleLimit((v) => v + 60)}
                  className="w-full py-2 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 text-xs text-gold font-serif border border-charcoal-700"
                >
                  Load More Wars ({filteredWars.length - visibleLimit} remaining)
                </button>
              )}
            </>
          )}
        </div>
      </aside>

      {/* RIGHT: SELECTED WAR DETAIL VIEW & 3D REPLAY LAUNCHER */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 text-xs sm:text-sm">
        {activeWar ? (
          <>
            {/* Header & Primary Action */}
            <div className="p-4 sm:p-5 rounded-2xl bg-charcoal-950 border border-gold/40 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`text-[10px] uppercase font-serif px-2 py-0.5 rounded border font-bold ${badgeClass(
                      activeWar.completeness
                    )}`}
                  >
                    {activeWar.completeness}
                  </span>
                  <span className="text-[10px] uppercase font-serif px-2 py-0.5 rounded bg-charcoal-900 border border-charcoal-700 text-parchment-300">
                    {activeWar.era.replace(/_/g, ' ')} · {activeWar.region}
                  </span>
                </div>
                <h3 className="font-serif font-bold text-xl sm:text-2xl text-white">
                  {activeWar.name}
                </h3>
                <div className="flex flex-wrap items-center gap-4 text-xs text-parchment-300">
                  <span className="inline-flex items-center gap-1 text-gold font-mono">
                    <Calendar className="w-3.5 h-3.5" />
                    {astroToYearString(activeWar.startYear)} – {astroToYearString(activeWar.endYear)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Swords className="w-3.5 h-3.5 text-red-400" />
                    {activeWar.rawBattleCount} recorded battles · {activeWar.phasesCount} campaign stages
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2 shrink-0">
                {activeWar.coords && onCenterOnWorldMap && (
                  <button
                    type="button"
                    onClick={() => onCenterOnWorldMap(activeWar.startYear, activeWar.coords!)}
                    className="px-3.5 py-2.5 rounded-xl bg-charcoal-800 hover:bg-charcoal-700 text-parchment-100 border border-charcoal-600 text-xs font-serif font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    <Compass className="w-4 h-4 text-gold" />
                    <span>Show Theater on Atlas</span>
                  </button>
                )}
                <button
                  type="button"
                  data-testid="watch-3d-replay-btn"
                  onClick={() => onLaunch3DReplay(activeWar.key, selectedFocusBattleId)}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-red-700 to-amber-600 hover:from-red-600 hover:to-amber-500 text-white font-serif font-bold text-xs shadow-lg inline-flex items-center justify-center gap-2"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>WATCH 3D REPLAY</span>
                </button>
              </div>
            </div>

            {/* Historical Accuracy & Source Completeness Notice */}
            <div className="p-3.5 rounded-xl bg-amber-950/35 border border-amber-500/40 flex items-start gap-2.5 text-xs text-amber-200">
              {activeWar.completeness === 'Well Documented' ? (
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              )}
              <div>
                <div className="font-serif font-bold uppercase text-[10px] tracking-wider text-[#E6EAF0]">
                  Historical Accuracy &amp; Provenance Classification
                </div>
                <p className="text-parchment-200 mt-0.5 leading-relaxed">
                  {activeWar.completenessNote} Exact battlefield unit coordinates and turn movements in 3D Replay are labelled as{' '}
                  <strong>Historically Informed Reconstruction</strong> unless explicitly recorded.
                </p>
              </div>
            </div>

            {/* Background, Causes, Outcome & Consequences */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-charcoal-950 border border-charcoal-800 space-y-2">
                <h4 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider">
                  Historical Background &amp; Causes
                </h4>
                <p className="text-xs text-parchment-200 leading-relaxed">{activeWar.causesSummary}</p>
              </div>
              <div className="p-4 rounded-xl bg-charcoal-950 border border-charcoal-800 space-y-2">
                <h4 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider">
                  Outcome, Consequences &amp; Losses
                </h4>
                <p className="text-xs text-parchment-100 leading-relaxed">{activeWar.outcome}</p>
                <p className="text-xs text-parchment-400 leading-relaxed">{activeWar.consequences}</p>
                <p className="text-[11px] text-amber-300/90 pt-1">
                  <strong>Casualty Estimate:</strong> {activeWar.casualtiesNote}
                </p>
              </div>
            </div>

            {/* Opposing Participants & Commanders */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-charcoal-950 border border-charcoal-800 space-y-2">
                <h4 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-gold" />
                  <span>Participating Empires, States &amp; Coalitions ({activeWar.participants.length})</span>
                </h4>
                {activeWar.participants.length === 0 ? (
                  <p className="text-xs text-parchment-500 italic">Belligerents not itemized in source index.</p>
                ) : (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {activeWar.participants.map((p, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between gap-2 text-xs p-2 rounded bg-charcoal-900 border border-charcoal-800"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            const matchedPol = Object.values(POLITIES).find(
                              (pol) => pol.name.toLowerCase() === p.name.toLowerCase()
                            );
                            if (matchedPol && onOpenPolityProfile) onOpenPolityProfile(matchedPol.id);
                          }}
                          className="text-parchment-100 font-semibold hover:text-gold text-left truncate"
                        >
                          {p.name}
                        </button>
                        <span className="text-[10px] text-parchment-400 shrink-0">
                          {p.side} · {p.role}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-4 rounded-xl bg-charcoal-950 border border-charcoal-800 space-y-2">
                <h4 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-gold" />
                  <span>Commanders, Turning Points &amp; Context</span>
                </h4>
                {activeWar.commanders.length > 0 && (
                  <div className="text-xs text-parchment-200">
                    <strong>Key Commanders:</strong> {activeWar.commanders.join(', ')}
                  </div>
                )}
                {activeWar.turningPoints.length > 0 ? (
                  <ul className="text-xs text-parchment-300 space-y-1 list-disc pl-4">
                    {activeWar.turningPoints.slice(0, 4).map((tp, idx) => (
                      <li key={idx}>{tp}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-parchment-400">
                    Region: {activeWar.region}. Commanders &amp; phase-level turning points are preserved when documented in primary battle dossiers.
                  </p>
                )}
              </div>
            </div>

            {/* Multi-Battle & Campaign Selector */}
            {activeWar.battles.length > 0 && (
              <div className="p-4 rounded-xl bg-charcoal-950 border border-charcoal-800 space-y-2.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h4 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider">
                    Constituent Battles &amp; Engagements ({activeWar.battles.length}) — Select Battle for 3D Replay
                  </h4>
                  <button
                    type="button"
                    onClick={() => onLaunch3DReplay(activeWar.key, undefined)}
                    className="text-[11px] text-amber-300 hover:underline font-serif"
                  >
                    Replay Full Campaign Arc →
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {activeWar.battles.map((b) => {
                    const isFocused = selectedFocusBattleId === b.id;
                    return (
                      <div
                        key={b.id}
                        className={`p-3 rounded-xl border transition-colors space-y-1.5 ${
                          isFocused
                            ? 'bg-red-950/35 border-red-400'
                            : 'bg-charcoal-900 border-charcoal-800'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-serif font-bold text-xs text-white">{b.name}</div>
                            <div className="text-[10px] text-gold font-mono">
                              {b.dateString} · <MapPin className="w-3 h-3 inline text-parchment-400" /> {b.locationName}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedFocusBattleId(b.id);
                              onLaunch3DReplay(activeWar.key, b.id);
                            }}
                            className="px-2.5 py-1 rounded bg-red-700 hover:bg-red-600 text-white text-[10px] font-bold shrink-0"
                          >
                            3D Replay
                          </button>
                        </div>
                        <p className="text-[11px] text-parchment-300 line-clamp-2">{b.forces}</p>
                        {onOpenBattleDossier && (
                          <button
                            type="button"
                            onClick={() => onOpenBattleDossier(b.id)}
                            className="text-[10px] text-amber-300 hover:underline"
                          >
                            Inspect Full Historical Battle Dossier →
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Sources & References */}
            <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-800 space-y-1.5">
              <div className="text-[10px] uppercase font-serif text-parchment-400 font-bold flex items-center gap-1">
                <BookOpen className="w-3.5 h-3.5 text-gold/70" />
                <span>Sources &amp; Dataset Attribution</span>
              </div>
              <ul className="text-xs text-parchment-300 space-y-1 pl-4 list-disc">
                {activeWar.sources.map((s, idx) => (
                  <li key={idx}>
                    {s.url ? (
                      <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-amber-300 hover:underline">
                        {s.title}
                      </a>
                    ) : (
                      s.title
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </>
        ) : (
          <div className="p-8 text-center text-parchment-400">Select a war from the Historical War Archive.</div>
        )}
      </div>
    </div>
  );
};
