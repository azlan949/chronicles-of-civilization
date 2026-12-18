import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Crown,
  Landmark,
  Swords,
  Scroll,
  Compass,
  ShieldAlert,
  Play,
  ExternalLink,
  ChevronRight,
  Clock,
  Map as MapIcon,
  Award,
} from 'lucide-react';
import { OttomanSultansEnriched, Polity, PolityTerritory, RulerSummary } from '../../types';
import { RULERS } from '../../data/rulers';
import { WARS } from '../../data/wars';
import { BATTLES } from '../../data/battles';
import { EVENTS } from '../../data/events';
import { CAPITALS } from '../../data/capitals';
import { POLITY_TERRITORIES } from '../../data/territoriesGeoJson';
import { HISTORICAL_SOURCES } from '../../data/sources';
import { HISTORICAL_CLAIMS } from '../../data/disputes';
import { loadOttomanSultansEnriched } from '../../services/historicalDataService';
import { astroToYearString } from '../../utils/dateUtils';
import { PolityFlagEmblem } from '../common/PolityFlagEmblem';

interface EntityDetailModalProps {
  polity: Polity;
  rulersIndex?: RulerSummary[];
  onClose: () => void;
  onWatchHistory: (polity: Polity) => void;
  onOpenRuler: (rulerId: string) => void;
  onOpenWar: (warId: string) => void;
  onOpenBattle: (battleId: string) => void;
  onOpenEvent?: (eventId: string) => void;
  onOpenCapital?: (capitalId: string) => void;
  onExploreTerritoryOnMap?: (year: number, coords?: [number, number]) => void;
  onOpenWarZone?: (warId?: string, polity?: Polity) => void;
}

type EntityTab =
  | 'overview'
  | 'timeline'
  | 'rulers'
  | 'territories'
  | 'military'
  | 'culture'
  | 'sources';

export const EntityDetailModal: React.FC<EntityDetailModalProps> = ({
  polity,
  rulersIndex = [],
  onClose,
  onWatchHistory,
  onOpenRuler,
  onOpenWar,
  onOpenBattle,
  onOpenEvent,
  onOpenCapital,
  onExploreTerritoryOnMap,
  onOpenWarZone,
}) => {
  const [activeTab, setActiveTab] = useState<EntityTab>('overview');
  const [ottomanSupplement, setOttomanSupplement] = useState<OttomanSultansEnriched | null>(null);

  useEffect(() => {
    if (polity.id === 'ottoman_empire') {
      loadOttomanSultansEnriched().then(setOttomanSupplement);
    }
  }, [polity.id]);

  const rulers = useMemo(
    () =>
      polity.rulers
        .map((rId) => RULERS[rId])
        .filter(Boolean)
        .sort((a, b) => a.reignStart - b.reignStart),
    [polity.rulers]
  );

  // Expanded sovereigns matched from global rulersIndex (deduplicated against curated RULERS)
  const expandedPolityRulers = useMemo(() => {
    if (!rulersIndex.length) return [];
    const curatedIds = new Set(rulers.map((r) => r.id));
    const pNameLower = polity.name.toLowerCase();
    const pStart = polity.startDate;
    const pEnd = polity.endDate;
    return rulersIndex
      .filter((r) => {
        if (curatedIds.has(r.id)) return false;
        const polMatch =
          r.polityId === polity.id ||
          r.polityName.toLowerCase() === pNameLower ||
          r.polityName.toLowerCase().includes(pNameLower) ||
          polity.rulers.includes(r.id);
        if (!polMatch) return false;
        if (r.reignStart !== null && (r.reignStart > pEnd + 15 || (r.reignEnd ?? r.reignStart) < pStart - 15)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => (a.reignStart ?? 9999) - (b.reignStart ?? 9999));
  }, [rulersIndex, rulers, polity.id, polity.name, polity.startDate, polity.endDate, polity.rulers]);

  // Group rulers by dynasty cleanly while preserving chronological order
  const dynastyGroups = useMemo(() => {
    const groups: { dynasty: string; spanStart: number; spanEnd: number; members: typeof rulers }[] = [];
    for (const r of rulers) {
      const dyn = r.dynasty || 'Recorded Sovereigns';
      const existing = groups.find((g) => g.dynasty === dyn);
      if (existing) {
        existing.members.push(r);
        existing.spanStart = Math.min(existing.spanStart, r.reignStart);
        existing.spanEnd = Math.max(existing.spanEnd, r.reignEnd);
      } else {
        groups.push({ dynasty: dyn, spanStart: r.reignStart, spanEnd: r.reignEnd, members: [r] });
      }
    }
    return groups;
  }, [rulers]);

  const wars = useMemo(() => polity.wars.map((wId) => WARS[wId]).filter(Boolean), [polity.wars]);
  const battles = useMemo(() => polity.battles.map((bId) => BATTLES[bId]).filter(Boolean), [polity.battles]);
  const events = useMemo(() => {
    const linked = new Map<string, typeof EVENTS[string]>();
    for (const eId of polity.events) {
      if (EVENTS[eId]) linked.set(eId, EVENTS[eId]);
    }
    for (const ev of Object.values(EVENTS)) {
      if (ev.polityIds?.includes(polity.id)) linked.set(ev.id, ev);
    }
    return Array.from(linked.values()).sort((a, b) => a.year - b.year);
  }, [polity.events, polity.id]);

  const territories: PolityTerritory[] = useMemo(
    () =>
      POLITY_TERRITORIES.filter((t) => t.polityId === polity.id).sort(
        (a, b) => a.validFrom - b.validFrom
      ),
    [polity.id]
  );

  const capitals = useMemo(
    () =>
      Object.values(CAPITALS).filter(
        (c) => c.id === polity.capitalId || c.periods.some((pr) => pr.polityId === polity.id)
      ),
    [polity.capitalId, polity.id]
  );

  const sources = polity.sourceIds.map((sId) => HISTORICAL_SOURCES[sId]).filter(Boolean);
  const entityDisputes = Object.values(HISTORICAL_CLAIMS).filter((c) => c.entityId === polity.id);

  // Unified chronological timeline for this civilization
  const chronology = useMemo(() => {
    const list: {
      year: number;
      dateLabel: string;
      kind: 'foundation' | 'ruler' | 'war' | 'battle' | 'event' | 'decline';
      title: string;
      detail: string;
      action?: () => void;
      actionLabel?: string;
    }[] = [
      {
        year: polity.startDate,
        dateLabel: astroToYearString(polity.startDate),
        kind: 'foundation',
        title: `Origins & Rise of ${polity.name}`,
        detail: polity.rise,
      },
      ...rulers.map((r) => ({
        year: r.reignStart,
        dateLabel: `${astroToYearString(r.reignStart)} – ${astroToYearString(r.reignEnd)}`,
        kind: 'ruler' as const,
        title: `Reign of ${r.name}`,
        detail: r.historicalLegacy,
        action: () => onOpenRuler(r.id),
        actionLabel: 'Open Ruler',
      })),
      ...wars.map((w) => ({
        year: w.startDate,
        dateLabel: `${astroToYearString(w.startDate)} – ${astroToYearString(w.endDate)}`,
        kind: 'war' as const,
        title: w.name,
        detail: w.outcome,
        action: () => onOpenWar(w.id),
        actionLabel: 'Open War',
      })),
      ...battles.map((b) => ({
        year: b.year,
        dateLabel: b.dateString,
        kind: 'battle' as const,
        title: b.name,
        detail: `${b.result} · ${b.locationName}`,
        action: () => onOpenBattle(b.id),
        actionLabel: 'Open Battle',
      })),
      ...events.map((ev) => ({
        year: ev.year,
        dateLabel: ev.dateString,
        kind: 'event' as const,
        title: ev.name,
        detail: ev.description,
        action: onOpenEvent ? () => onOpenEvent(ev.id) : undefined,
        actionLabel: onOpenEvent ? 'Open Event' : undefined,
      })),
      {
        year: polity.endDate,
        dateLabel: astroToYearString(polity.endDate),
        kind: 'decline',
        title: `Transformation & Dissolution`,
        detail: polity.end || polity.decline,
      },
    ];
    return list.sort((a, b) => a.year - b.year);
  }, [polity, rulers, wars, battles, events, onOpenRuler, onOpenWar, onOpenBattle, onOpenEvent]);

  const foundingRuler = rulers[0];

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-fadeIn select-none">
      <section
        role="dialog"
        aria-modal="true"
        aria-label={`Civilization profile: ${polity.name}`}
        className="w-full max-w-5xl h-[91vh] bg-charcoal-900 border border-gold/40 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header with Historical Banner / Flag */}
        <div className="p-4 sm:p-5 border-b border-charcoal-700 bg-charcoal-950 flex items-start justify-between gap-4">
          <div className="flex items-start space-x-4">
            <PolityFlagEmblem
              polityName={polity.name}
              polityType={polity.type}
              fallbackColor={polity.symbol.colors[0] || polity.color}
              polityId={polity.id}
              year={Math.round((polity.startDate + polity.endDate) / 2)}
              size="lg"
              showBadge
            />

            <div>
              <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                <h2 className="text-xl sm:text-2xl font-bold font-serif text-white leading-tight">
                  {polity.name}
                </h2>
                <span className="text-[10px] uppercase tracking-widest px-2 py-0.5 rounded bg-charcoal-800 text-gold font-serif border border-gold/30">
                  {polity.type}
                </span>
                <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-charcoal-800 text-parchment-300 border border-charcoal-700">
                  {polity.certainty.replace(/_/g, ' ')}
                </span>
              </div>

              {polity.alternativeNames.length > 0 && (
                <div className="text-xs text-parchment-400 mt-0.5">
                  Also known as: {polity.alternativeNames.join(' • ')}
                </div>
              )}

              <div className="flex items-center flex-wrap gap-x-4 gap-y-1 text-xs text-parchment-300 mt-2">
                <span>
                  <strong>Lifespan:</strong>{' '}
                  {polity.displayPeriod ||
                    `${astroToYearString(polity.startDate)} – ${astroToYearString(polity.endDate)}`}
                </span>
                <span>
                  <strong>Primary Capital:</strong> {polity.capitalName}
                </span>
                {foundingRuler && (
                  <span>
                    <strong>Earliest Listed Ruler:</strong> {foundingRuler.name}
                  </span>
                )}
                <span className="capitalize">
                  <strong>Region:</strong> {polity.region.replace(/_/g, ' ')}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-2 shrink-0">
            {onOpenWarZone && (
              <button
                type="button"
                onClick={() => onOpenWarZone(wars[0]?.id, polity)}
                className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-950/80 hover:bg-red-900 border border-red-500/50 text-red-100 text-xs font-serif font-bold transition-all"
                title="Open in War Zone & Strategy Sandbox"
              >
                <Swords className="w-3.5 h-3.5 text-red-300" />
                <span>War Zone</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onWatchHistory(polity)}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gold hover:bg-gold-light text-charcoal-950 text-xs font-serif font-bold transition-all shadow"
              title="Automatically animate this entity across its historical lifespan"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Watch Lifespan</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close civilization profile"
              className="p-1.5 rounded-lg text-parchment-400 hover:text-parchment-50 hover:bg-charcoal-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-charcoal-700 bg-charcoal-950/70 text-[11px] font-serif uppercase tracking-wider px-4 sm:px-6 overflow-x-auto shrink-0">
          {[
            { key: 'overview', label: 'Overview & Legacy' },
            { key: 'timeline', label: `Timeline (${chronology.length})` },
            { key: 'rulers', label: `Rulers & Dynasties (${rulers.length})` },
            { key: 'territories', label: `Territories & Cities (${territories.length + capitals.length})` },
            { key: 'military', label: `Wars & Battles (${wars.length + battles.length})` },
            { key: 'culture', label: 'Culture & System' },
            { key: 'sources', label: `Sources (${sources.length})` },
          ].map(({ key, label }) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key as EntityTab)}
              className={`py-3 px-3.5 border-b-2 font-bold whitespace-nowrap transition-all ${
                activeTab === key
                  ? 'border-gold text-white bg-charcoal-900'
                  : 'border-transparent text-parchment-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Tab Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 text-sm text-parchment-200 select-text">
          {/* 1. OVERVIEW & LEGACY */}
          {activeTab === 'overview' && (
            <div className="space-y-5">
              <div>
                <h4 className="font-serif font-bold text-white text-base mb-1.5">
                  Historical Overview &amp; Significance
                </h4>
                <p className="leading-relaxed text-parchment-200">{polity.overview}</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
                  <h5 className="font-serif font-bold text-xs text-[#E6EAF0] uppercase tracking-wider mb-1">
                    Origins &amp; Foundation
                  </h5>
                  <p className="text-xs leading-relaxed text-parchment-300">{polity.rise}</p>
                </div>

                <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
                  <h5 className="font-serif font-bold text-xs text-[#E6EAF0] uppercase tracking-wider mb-1">
                    Territorial Development &amp; Expansion
                  </h5>
                  <p className="text-xs leading-relaxed text-parchment-300">{polity.expansion}</p>
                </div>

                <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
                  <h5 className="font-serif font-bold text-xs text-[#E6EAF0] uppercase tracking-wider mb-1">
                    Internal Strain &amp; Decline
                  </h5>
                  <p className="text-xs leading-relaxed text-parchment-300">{polity.decline}</p>
                </div>

                <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
                  <h5 className="font-serif font-bold text-xs text-red-400 uppercase tracking-wider mb-1">
                    Dissolution &amp; End
                  </h5>
                  <p className="text-xs leading-relaxed text-parchment-300">{polity.end}</p>
                </div>
              </div>

              {/* Heraldry / Standard */}
              <div className="p-3.5 rounded-xl bg-charcoal-950 border border-gold/30 text-xs flex items-start gap-2.5">
                <Scroll className="w-4 h-4 text-gold shrink-0 mt-0.5" />
                <div>
                  <div className="font-serif font-bold text-[#E6EAF0]">
                    Historical Standard / Symbol: {polity.symbol.label}
                  </div>
                  <div className="text-parchment-200 mt-0.5">{polity.symbol.description}</div>
                  <div className="text-[11px] text-parchment-400/80 mt-1 italic">
                    Authentication: {polity.symbol.authenticityNote}
                  </div>
                </div>
              </div>

              {/* Scholarly Disputes */}
              {entityDisputes.length > 0 && (
                <div className="p-4 rounded-xl bg-charcoal-950 border border-amber-500/40 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-serif font-bold text-[#E6EAF0]">
                    <ShieldAlert className="w-4 h-4 text-amber-400" />
                    <span>HISTORICAL SCHOLARLY DISPUTES</span>
                  </div>
                  {entityDisputes.map((disp) => (
                    <div key={disp.id} className="text-xs space-y-1 pt-1 border-t border-charcoal-800">
                      <div className="font-semibold text-parchment-100">{disp.topic}</div>
                      <div className="text-parchment-300 pl-2 border-l-2 border-amber-500/50">
                        <strong>Interpretation A:</strong> {disp.claimA.description}
                        <div className="text-[10px] text-parchment-400 italic">Source: {disp.claimA.source}</div>
                      </div>
                      <div className="text-parchment-300 pl-2 border-l-2 border-sky-500/50">
                        <strong>Interpretation B:</strong> {disp.claimB.description}
                        <div className="text-[10px] text-parchment-400 italic">Source: {disp.claimB.source}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 2. CHRONOLOGICAL TIMELINE */}
          {activeTab === 'timeline' && (
            <div className="space-y-3">
              <div className="text-xs text-parchment-400 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-gold" />
                <span>Chronological developments connecting rulers, wars, decisive battles, and major state events.</span>
              </div>
              <div className="border-l-2 border-gold/30 pl-4 space-y-2.5">
                {chronology.map((item, idx) => (
                  <div
                    key={`${item.kind}_${item.year}_${idx}`}
                    className="p-3 rounded-xl bg-charcoal-950 border border-charcoal-800 flex items-start justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-[10px] uppercase font-serif tracking-wider">
                        <span className="text-gold">{item.dateLabel}</span>
                        <span className="px-1.5 py-0.5 rounded bg-charcoal-800 text-parchment-300">
                          {item.kind}
                        </span>
                      </div>
                      <div className="font-serif font-bold text-xs text-parchment-100 mt-1">
                        {item.title}
                      </div>
                      <p className="text-xs text-parchment-300 mt-0.5 leading-relaxed">{item.detail}</p>
                    </div>
                    {item.action && item.actionLabel && (
                      <button
                        type="button"
                        onClick={item.action}
                        className="px-2.5 py-1 rounded bg-charcoal-800 hover:bg-charcoal-700 border border-gold/30 text-[11px] text-gold shrink-0"
                      >
                        {item.actionLabel} →
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3. RULERS & DYNASTIES */}
          {activeTab === 'rulers' && (
            <div className="space-y-4">
              <div className="p-3 rounded-xl bg-charcoal-950 border border-charcoal-800 text-xs text-parchment-300">
                Chronologically grouped by dynasty. Note: listed sovereigns represent key curated figures and do not claim exhaustive regnal completeness where succession records are partial.
              </div>
              {dynastyGroups.length === 0 && expandedPolityRulers.length === 0 ? (
                <div className="text-xs text-parchment-500 italic p-4 border border-charcoal-800 rounded-xl">
                  No individual ruler biographies are currently linked in the local ruler registry for this state.
                </div>
              ) : (
                dynastyGroups.map((grp) => (
                  <div key={grp.dynasty} className="space-y-2">
                    <div className="flex items-center justify-between border-b border-charcoal-800 pb-1.5">
                      <h5 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider flex items-center gap-1.5">
                        <Crown className="w-3.5 h-3.5 text-gold" />
                        <span>{grp.dynasty}</span>
                      </h5>
                      <span className="text-[11px] text-parchment-400">
                        {astroToYearString(grp.spanStart)} – {astroToYearString(grp.spanEnd)}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {grp.members.map((ruler) => {
                        const reignYrs = Math.max(1, ruler.reignEnd - ruler.reignStart);
                        return (
                          <div
                            key={ruler.id}
                            onClick={() => onOpenRuler(ruler.id)}
                            className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700 hover:border-gold/50 cursor-pointer transition-all flex items-start justify-between gap-2"
                          >
                            <div className="space-y-1">
                              <div className="font-serif font-bold text-sm text-white">
                                {ruler.name}
                              </div>
                              <div className="text-[11px] text-gold">
                                Reign:{' '}
                                {ruler.reignDisplay
                                  ? ruler.reignDisplay
                                  : `${astroToYearString(ruler.reignStart)} – ${astroToYearString(ruler.reignEnd)} (${reignYrs} yrs)`}
                              </div>
                              {ruler.birthYear !== undefined && ruler.deathYear !== undefined && (
                                <div className="text-[10px] text-parchment-400">
                                  Life: {astroToYearString(ruler.birthYear)} – {astroToYearString(ruler.deathYear)} · Certainty:{' '}
                                  {ruler.certainty.replace(/_/g, ' ')}
                                </div>
                              )}
                              <p className="text-xs text-parchment-300 line-clamp-2 leading-relaxed">
                                {ruler.historicalLegacy}
                              </p>
                            </div>
                            <ChevronRight className="w-4 h-4 text-parchment-400 shrink-0 mt-1" />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}

              {expandedPolityRulers.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-charcoal-800">
                  <div className="flex items-center justify-between border-b border-charcoal-800 pb-1.5">
                    <h5 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider flex items-center gap-1.5">
                      <Crown className="w-3.5 h-3.5 text-gold" />
                      <span>Global Archive Sovereigns &amp; Officeholders ({expandedPolityRulers.length})</span>
                    </h5>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto pr-1">
                    {expandedPolityRulers.slice(0, 80).map((er) => (
                      <div
                        key={er.id}
                        onClick={() => onOpenRuler(er.id)}
                        className="p-3 rounded-xl bg-charcoal-950 border border-charcoal-700 hover:border-gold/50 cursor-pointer transition-all flex items-start justify-between gap-2"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="font-serif font-bold text-xs text-white truncate flex items-center gap-1.5">
                            {er.portraitType === 'sacred_calligraphy' && er.arabicCalligraphy ? (
                              <span
                                className="text-amber-200 font-bold"
                                dir="rtl"
                                lang="ar"
                                style={{ fontFamily: "'Amiri', 'Noto Naskh Arabic', serif" }}
                              >
                                {er.arabicCalligraphy} {er.arabicHonorific || ''}
                              </span>
                            ) : null}
                            <span className="truncate">{er.name}</span>
                          </div>
                          <div className="text-[11px] text-gold truncate">
                            {er.reignDisplay
                              ? er.reignDisplay
                              : `${er.reignStart !== null ? astroToYearString(er.reignStart) : '?'} – ${
                                  er.reignOngoing
                                    ? 'Present'
                                    : er.reignEnd !== null
                                    ? astroToYearString(er.reignEnd)
                                    : '?'
                                }`}
                            {er.dynasty ? ` · ${er.dynasty}` : ''}
                          </div>
                          {er.shortSummary && (
                            <p className="text-[11px] text-parchment-300 line-clamp-2">{er.shortSummary}</p>
                          )}
                        </div>
                        <ChevronRight className="w-4 h-4 text-parchment-400 shrink-0 mt-1" />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {ottomanSupplement && ottomanSupplement.sultans.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-charcoal-800">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h5 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider">
                      Complete Ottoman Reign Chronology ({ottomanSupplement.sultans.length} Reigns · Padişahlar Atlası CC BY 4.0)
                    </h5>
                    <a
                      href={ottomanSupplement.doi}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] text-sky-300 hover:underline inline-flex items-center gap-1"
                    >
                      Zenodo DOI <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
                    {ottomanSupplement.sultans.map((s) => (
                      <div
                        key={s.reignSeq}
                        className="p-2.5 rounded-lg bg-charcoal-950 border border-charcoal-800 text-xs"
                      >
                        <div className="font-serif font-bold text-parchment-100">
                          {s.sultanNo ? `#${s.sultanNo} ` : ''}
                          {s.name}
                          {s.epithet ? ` (${s.epithet})` : ''}
                        </div>
                        <div className="text-[11px] text-gold">
                          {s.reignStart}–{s.reignEnd} CE · {s.title}
                        </div>
                        <div className="text-[10px] text-parchment-400">
                          Peak territory: {s.peakAreaKm2.toLocaleString()} km² · Gains: +{s.gainsCount} / Losses: -{s.lossesCount}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 4. TERRITORIES & CAPITALS */}
          {activeTab === 'territories' && (
            <div className="space-y-5">
              {capitals.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider flex items-center gap-1.5">
                    <Landmark className="w-3.5 h-3.5 text-gold" />
                    <span>Historical Capitals &amp; Imperial Seats</span>
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {capitals.map((cap) => (
                      <div
                        key={cap.id}
                        className="p-3 rounded-xl bg-charcoal-950 border border-charcoal-700 flex items-start justify-between gap-2"
                      >
                        <div>
                          <div className="font-serif font-bold text-xs text-white">{cap.name}</div>
                          <div className="text-[11px] text-parchment-400 mt-0.5 line-clamp-2">
                            {cap.significance}
                          </div>
                        </div>
                        {onOpenCapital && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenCapital(cap.id);
                            }}
                            className="text-[11px] text-gold hover:underline shrink-0"
                          >
                            Details →
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <h4 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider flex items-center gap-1.5">
                  <MapIcon className="w-3.5 h-3.5 text-gold" />
                  <span>Documented Territorial Phases ({territories.length})</span>
                </h4>
                {territories.length === 0 ? (
                  <div className="text-xs text-parchment-400 italic p-3 rounded bg-charcoal-950 border border-charcoal-800">
                    Use "Watch Lifespan" or toggle Historical Territories (Cliopatria) on the main map to inspect spatial boundaries across years.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {territories.map((t) => (
                      <div
                        key={t.id}
                        className="p-3 rounded-xl bg-charcoal-950 border border-charcoal-700 flex items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-serif font-bold text-parchment-100">
                              {astroToYearString(t.validFrom)} – {astroToYearString(t.validUntil)}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-charcoal-800 text-gold text-[10px] uppercase">
                              {t.controlType.replace(/_/g, ' ')}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-charcoal-800 text-parchment-300 text-[10px] uppercase">
                              {t.certainty.replace(/_/g, ' ')}
                            </span>
                          </div>
                          {t.notes && <p className="text-parchment-300 mt-1">{t.notes}</p>}
                        </div>
                        {onExploreTerritoryOnMap && (
                          <button
                            type="button"
                            onClick={() => {
                              onExploreTerritoryOnMap(t.validFrom, t.labelPosition || polity.capitalCoords);
                              onClose();
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-charcoal-800 hover:bg-charcoal-700 border border-gold/30 text-gold shrink-0"
                          >
                            <Compass className="w-3.5 h-3.5" />
                            <span>Inspect Map</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 5. WARS & BATTLES */}
          {activeTab === 'military' && (
            <div className="space-y-4">
              {wars.length > 0 && (
                <div>
                  <h4 className="font-serif font-bold text-xs uppercase text-red-400 tracking-wider mb-2 flex items-center gap-1.5">
                    <Swords className="w-4 h-4" />
                    <span>Documented Wars &amp; Campaigns</span>
                  </h4>
                  <div className="space-y-2">
                    {wars.map((war) => (
                      <div
                        key={war.id}
                        onClick={() => onOpenWar(war.id)}
                        className="p-3 rounded-xl bg-charcoal-950 border border-charcoal-700 hover:border-red-400/40 cursor-pointer transition-all flex items-center justify-between"
                      >
                        <div>
                          <div className="font-serif font-bold text-sm text-white">{war.name}</div>
                          <div className="text-xs text-parchment-400">
                            {astroToYearString(war.startDate)} – {astroToYearString(war.endDate)}
                          </div>
                          <p className="text-xs text-parchment-300 mt-1 line-clamp-2">{war.outcome}</p>
                        </div>
                        <ChevronRight className="w-4 h-4 text-parchment-400 shrink-0" />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {battles.length > 0 && (
                <div>
                  <h4 className="font-serif font-bold text-xs uppercase text-red-400 tracking-wider mb-2">
                    Documented Battles &amp; Engagements ({battles.length})
                  </h4>
                  <div className="space-y-2">
                    {battles.map((battle) => {
                      const isWin = battle.winningSideId && battle.winningSideId === polity.id;
                      const isLoss = battle.losingSideId && battle.losingSideId === polity.id;
                      const isUncertain =
                        battle.outcome === 'Disputed' ||
                        battle.outcome === 'Inconclusive' ||
                        battle.outcome === 'Draw' ||
                        battle.outcome === 'Undetermined';
                      const resultCls = isUncertain
                        ? 'text-amber-300/90'
                        : isLoss
                        ? 'text-red-300/90'
                        : isWin
                        ? 'text-emerald-400/90'
                        : 'text-parchment-200';
                      return (
                        <div
                          key={battle.id}
                          onClick={() => onOpenBattle(battle.id)}
                          className="p-3 rounded-xl bg-charcoal-950 border border-charcoal-700 hover:border-gold/40 cursor-pointer transition-all flex items-center justify-between"
                        >
                          <div>
                            <div className="font-serif font-bold text-sm text-white">{battle.name}</div>
                            <div className="text-xs text-parchment-400">
                              {battle.dateString} • {battle.locationName}
                            </div>
                            <div className={`text-xs mt-0.5 font-medium ${resultCls}`}>
                              {battle.outcome ? `[${battle.outcome}] ` : ''}
                              {battle.result}
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-parchment-400 shrink-0" />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {events.length > 0 && (
                <div>
                  <h4 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider mb-2 flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5 text-gold" />
                    <span>Major State &amp; Historical Events ({events.length})</span>
                  </h4>
                  <div className="space-y-2">
                    {events.map((ev) => (
                      <div
                        key={ev.id}
                        onClick={() => onOpenEvent?.(ev.id)}
                        className="p-3 rounded-xl bg-charcoal-950 border border-charcoal-700 hover:border-gold/40 cursor-pointer transition-all"
                      >
                        <div className="font-serif font-bold text-xs text-white">
                          ★ {ev.name} ({ev.dateString})
                        </div>
                        <p className="text-xs text-parchment-300 mt-0.5">{ev.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 6. CULTURE & POLITICAL SYSTEM */}
          {activeTab === 'culture' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
                  <h5 className="font-serif font-bold text-xs text-[#E6EAF0] uppercase tracking-wider mb-1">
                    Primary Languages
                  </h5>
                  <ul className="text-xs text-parchment-200 list-disc pl-4 space-y-0.5">
                    {polity.culture.primaryLanguages.map((lang, idx) => (
                      <li key={idx}>{lang}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
                  <h5 className="font-serif font-bold text-xs text-[#E6EAF0] uppercase tracking-wider mb-1">
                    Religions &amp; Faith Traditions
                  </h5>
                  <ul className="text-xs text-parchment-200 list-disc pl-4 space-y-0.5">
                    {polity.culture.religions.map((rel, idx) => (
                      <li key={idx}>{rel}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
                <h5 className="font-serif font-bold text-xs text-[#E6EAF0] uppercase tracking-wider mb-1">
                  Political System &amp; Social Structure
                </h5>
                <p className="text-xs leading-relaxed text-parchment-200">{polity.culture.socialStructure}</p>
              </div>

              <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
                <h5 className="font-serif font-bold text-xs text-[#E6EAF0] uppercase tracking-wider mb-1">
                  Architecture &amp; Monumental Engineering
                </h5>
                <p className="text-xs leading-relaxed text-parchment-200">{polity.culture.architecturalStyle}</p>
              </div>

              <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
                <h5 className="font-serif font-bold text-xs text-[#E6EAF0] uppercase tracking-wider mb-1">
                  Literature, Philosophy &amp; Fine Arts
                </h5>
                <p className="text-xs leading-relaxed text-parchment-200">{polity.culture.artAndLiterature}</p>
              </div>
            </div>
          )}

          {/* 7. SOURCES */}
          {activeTab === 'sources' && (
            <div className="space-y-3">
              <div className="text-xs text-parchment-400">
                Academic databases, primary chronicles, and peer-reviewed historical publications referenced for this polity.
              </div>
              <div className="space-y-2">
                {sources.map((src) => (
                  <div key={src.id} className="p-3 rounded-xl bg-charcoal-950 border border-charcoal-700 text-xs">
                    <div className="font-serif font-bold text-sm text-white">{src.title}</div>
                    <div className="text-parchment-300 mt-0.5">
                      <strong>Author / Editor:</strong> {src.author}
                    </div>
                    {src.institution && (
                      <div className="text-parchment-400 mt-0.5">
                        <strong>Institution:</strong> {src.institution}
                      </div>
                    )}
                    {src.doiOrUrl && (
                      <a
                        href={src.doiOrUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-gold hover:underline mt-1.5 text-[11px]"
                      >
                        <span>Access Repository / Source</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {src.attributionNote && (
                      <div className="mt-1.5 text-[10px] text-parchment-400/80 italic border-t border-charcoal-800 pt-1">
                        {src.attributionNote}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
