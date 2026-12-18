import React, { useMemo, useState } from 'react';
import {
  X,
  Swords,
  Target,
  ShieldAlert,
  BookOpen,
  Compass,
  Users,
  Clock,
  BarChart3,
  Crown,
  MapPin,
  ExternalLink,
  Info,
  Crosshair,
} from 'lucide-react';
import {
  EnrichedWarRecord,
  War,
  WikidataBattleRecord,
} from '../../types';
import { POLITIES } from '../../data/polities';
import { BATTLES } from '../../data/battles';
import { RULERS } from '../../data/rulers';
import { EVENTS } from '../../data/events';
import { HISTORICAL_SOURCES } from '../../data/sources';
import { astroToYearString } from '../../utils/dateUtils';
import { findCuratedPolityId, findRulerMatch } from '../../utils/battleAdapter';

interface WarDetailModalProps {
  war?: War | null;
  enrichedWar?: EnrichedWarRecord | null;
  wikidataBattles?: WikidataBattleRecord[];
  onClose: () => void;
  onOpenInWarZone?: (warId: string) => void;
  onFocusEnrichedWar?: (war: EnrichedWarRecord, coords?: [number, number]) => void;
  onOpenBattle: (battleId: string) => void;
  onOpenWikidataBattle?: (battle: WikidataBattleRecord) => void;
  onOpenEntity: (polityId: string) => void;
  onOpenRuler?: (rulerId: string) => void;
  onFlyTo?: (coords: [number, number], zoom?: number) => void;
}

export const WarDetailModal: React.FC<WarDetailModalProps> = ({
  war,
  enrichedWar,
  wikidataBattles = [],
  onClose,
  onOpenInWarZone,
  onFocusEnrichedWar,
  onOpenBattle,
  onOpenWikidataBattle,
  onOpenEntity,
  onOpenRuler,
  onFlyTo,
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'sides' | 'timeline'>('overview');

  const model = useMemo(() => {
    if (war) {
      const curatedBattles = war.battleIds.map((id) => BATTLES[id]).filter(Boolean);
      const matchedWikidata = wikidataBattles
        .filter(
          (wb) =>
            wb.war &&
            (wb.war.toLowerCase().includes(war.name.toLowerCase()) ||
              war.name.toLowerCase().includes(wb.war.toLowerCase())) &&
            !curatedBattles.some((cb) => cb.name.toLowerCase() === wb.name.toLowerCase())
        )
        .slice(0, 30);

      const sideGroups: {
        sideLabel: string;
        accent: 'blue' | 'red' | 'amber';
        members: {
          name: string;
          polityId?: string;
          role: string;
          entryYear?: number;
          exitYear?: number;
        }[];
      }[] = [
        {
          sideLabel: 'Coalition / Side A',
          accent: 'blue',
          members: war.combatants
            .filter((c) => c.side === 'side_a')
            .map((c) => ({
              name: POLITIES[c.polityId]?.name || c.polityId,
              polityId: c.polityId,
              role: c.role.replace(/_/g, ' '),
            })),
        },
        {
          sideLabel: 'Coalition / Side B',
          accent: 'red',
          members: war.combatants
            .filter((c) => c.side === 'side_b')
            .map((c) => ({
              name: POLITIES[c.polityId]?.name || c.polityId,
              polityId: c.polityId,
              role: c.role.replace(/_/g, ' '),
            })),
        },
      ];

      // Interactive chronological timeline items
      const timelineItems: {
        year: number;
        dateLabel: string;
        title: string;
        kind: 'start' | 'phase' | 'battle' | 'turning_point' | 'event' | 'end';
        description?: string;
        coords?: [number, number];
        curatedBattleId?: string;
        wikidataBattle?: WikidataBattleRecord;
      }[] = [
        {
          year: war.startDate,
          dateLabel: astroToYearString(war.startDate),
          title: `Outbreak of ${war.name}`,
          kind: 'start' as const,
          description: war.causes[0]?.description,
          coords: war.campaignMapVectors?.[0]?.points[0],
        },
        ...war.phases.map((p) => ({
          year: p.startYear,
          dateLabel: `${astroToYearString(p.startYear)} – ${astroToYearString(p.endYear)}`,
          title: `Phase ${p.phase}: ${p.title}`,
          kind: 'phase' as const,
          description: p.description,
        })),
        ...curatedBattles.map((b) => ({
          year: b.year,
          dateLabel: b.dateString,
          title: b.name,
          kind: 'battle' as const,
          description: `${b.result} · ${b.locationName}`,
          coords: b.coordinates,
          curatedBattleId: b.id,
        })),
        ...matchedWikidata.slice(0, 15).map((wb) => ({
          year: wb.year,
          dateLabel: wb.yearText,
          title: wb.name,
          kind: 'battle' as const,
          description: [
            wb.winningSide
              ? `Victor: ${wb.winningSide} (${wb.outcomeValue || 'Victory'})`
              : wb.outcomeSummary,
            wb.location || wb.country,
          ]
            .filter(Boolean)
            .join(' · '),
          coords: wb.coordinates,
          wikidataBattle: wb,
        })),
        ...Object.values(EVENTS)
          .filter((ev) => ev.relatedWarIds?.includes(war.id))
          .map((ev) => ({
            year: ev.year,
            dateLabel: ev.dateString,
            title: `Political / Treaty Milestone: ${ev.name}`,
            kind: 'event' as const,
            description: ev.description,
            coords: ev.coordinates,
          })),
        {
          year: war.endDate,
          dateLabel: astroToYearString(war.endDate),
          title: `Conclusion of ${war.name}`,
          kind: 'end' as const,
          description: war.outcome,
        },
      ].sort((a, b) => a.year - b.year);

      const sources = war.sourceIds
        .map((id) => HISTORICAL_SOURCES[id])
        .filter(Boolean)
        .map((s) => ({
          title: s.title,
          meta: [s.author, s.institution || s.publication, s.year].filter(Boolean).join(' · '),
          url: s.doiOrUrl,
          license: s.license,
        }));

      const durationYears = Math.max(1, war.endDate - war.startDate + 1);
      const totalCasualties = war.casualtiesEstimated;

      return {
        isCurated: true as const,
        name: war.name,
        alternativeNames: war.alternativeNames,
        startYear: war.startDate,
        endYear: war.endDate,
        durationYears,
        datePrecision: 'Documented',
        region: war.region.replace(/_/g, ' '),
        conflictType: 'Major Historical Campaign / War',
        parentConflict: undefined as string | undefined,
        causes: war.causes,
        turningPoints: war.turningPoints,
        outcome: war.outcome,
        consequences: war.consequences,
        casualtiesText: totalCasualties,
        casualtiesNote: war.casualtiesCertainty,
        sideGroups,
        commanders: war.commanders.map((c) => {
          const matchedRuler = c.rulerId ? RULERS[c.rulerId] : findRulerMatch(c.name);
          return {
            name: c.name,
            polityName: POLITIES[c.polityId]?.name || c.polityId,
            polityId: c.polityId,
            side: c.side === 'side_a' ? 'Side A' : 'Side B',
            rulerId: matchedRuler?.id,
          };
        }),
        timelineItems,
        battleCount: curatedBattles.length + matchedWikidata.length,
        sources,
        hasCampaignVectors: Boolean(war.campaignMapVectors?.length),
        description: undefined as string | undefined,
        wikipediaUrl: undefined as string | undefined,
        firstCoords: curatedBattles[0]?.coordinates || war.campaignMapVectors?.[0]?.points[0],
      };
    }

    if (enrichedWar) {
      const battleById = new Map<string, WikidataBattleRecord>();
      for (const wb of wikidataBattles) {
        battleById.set(wb.id, wb);
      }
      const linkedBattles = enrichedWar.battleIds
        .map((id) => battleById.get(id))
        .filter((b): b is WikidataBattleRecord => Boolean(b))
        .sort((a, b) => a.year - b.year);

      // Group HistWarDB participants dynamically by side (supports 2+ coalitions + unassigned)
      const bySide = new Map<string, typeof enrichedWar.participants>();
      for (const p of enrichedWar.participants) {
        const key = p.side || 'Participating Belligerents';
        if (!bySide.has(key)) bySide.set(key, []);
        bySide.get(key)!.push(p);
      }
      const sideGroups = Array.from(bySide.entries()).map(([sideLabel, list], idx) => ({
        sideLabel,
        accent: (idx === 0 ? 'blue' : idx === 1 ? 'red' : 'amber') as 'blue' | 'red' | 'amber',
        members: list.map((p) => ({
          name: p.name,
          polityId: findCuratedPolityId(p.name),
          role: `${p.role}${p.viaCoalition ? ' (via coalition)' : ''}`,
          entryYear: p.entryYear,
          exitYear: p.exitYear,
          casualties: p.casualties,
        })),
      }));

      const timelineItems: {
        year: number;
        dateLabel: string;
        title: string;
        kind: 'start' | 'phase' | 'battle' | 'turning_point' | 'event' | 'end';
        description?: string;
        coords?: [number, number];
        curatedBattleId?: string;
        wikidataBattle?: WikidataBattleRecord;
      }[] = [
        {
          year: enrichedWar.startYear,
          dateLabel: astroToYearString(enrichedWar.startYear),
          title: `Conflict Initiation: ${enrichedWar.name}`,
          kind: 'start',
          coords: linkedBattles[0]?.coordinates,
        },
        ...linkedBattles.slice(0, 35).map((b) => ({
          year: b.year,
          dateLabel: b.yearText,
          title: b.name,
          kind: 'battle' as const,
          description: [
            b.winningSide
              ? `Victor: ${b.winningSide} (${b.outcomeValue || 'Victory'})`
              : b.outcomeSummary,
            b.location || b.country,
          ]
            .filter(Boolean)
            .join(' · '),
          coords: b.coordinates,
          wikidataBattle: b,
        })),
        {
          year: enrichedWar.endYear,
          dateLabel: astroToYearString(enrichedWar.endYear),
          title: `End of Documented Hostilities (${astroToYearString(enrichedWar.endYear)})`,
          kind: 'end',
        },
      ];

      const reportedCasSum = enrichedWar.participants.reduce(
        (acc, p) => acc + (p.casualties || 0),
        0
      );
      const battleCasHi = linkedBattles.reduce((acc, b) => acc + (b.casualtiesHigh || 0), 0);

      return {
        isCurated: false as const,
        name: enrichedWar.name,
        alternativeNames: [],
        startYear: enrichedWar.startYear,
        endYear: enrichedWar.endYear,
        durationYears: Math.max(1, enrichedWar.endYear - enrichedWar.startYear + 1),
        datePrecision:
          enrichedWar.datePrecision === 'estimated' ? 'Estimated / Uncertain' : 'Documented',
        region: enrichedWar.region || 'Multi-regional / Global',
        conflictType: (enrichedWar.conflictType || 'Historical War').replace(/_/g, ' '),
        parentConflict: enrichedWar.parentConflict,
        causes: [],
        turningPoints: [],
        outcome:
          enrichedWar.outcomeSummary ||
          (linkedBattles.length > 0
            ? `Includes ${linkedBattles.length} geolocated engagements across ${astroToYearString(
                enrichedWar.startYear
              )} – ${astroToYearString(enrichedWar.endYear)}. Individual battle outcomes vary; see timeline records below.`
            : 'See linked battle records and external sources for full political settlement details.'),
        consequences: enrichedWar.outcomeStatus
          ? `Verification Status: ${enrichedWar.outcomeStatus.replace(/_/g, ' ')}. Individual engagement victories do not by themselves determine overall conflict outcome.`
          : ('See constituent battle dossiers for documented outcomes and aftermath.' as string | undefined),
        casualtiesText:
          reportedCasSum > 0
            ? `${reportedCasSum.toLocaleString()} participant casualties compiled via HistWarDB / Wikidata (incomplete across all combatants).`
            : battleCasHi > 0
            ? `Compiled engagement losses sum up to ~${battleCasHi.toLocaleString()} across documented sub-battles (Every Battle dataset).`
            : undefined,
        casualtiesNote:
          'Incomplete conflict records or missing casualty figures reflect documentary gaps and must never be interpreted as indicating low intensity or peace in unrecorded years.',
        sideGroups,
        commanders: [],
        timelineItems,
        battleCount: Math.max(enrichedWar.battleCount, linkedBattles.length),
        sources: enrichedWar.sources.map((s) => ({
          title: s.title,
          meta: `License: ${s.license}`,
          url: s.url,
          license: s.license,
        })),
        hasCampaignVectors: false,
        description: enrichedWar.description,
        wikipediaUrl: enrichedWar.wikipediaUrl,
        firstCoords: linkedBattles[0]?.coordinates,
      };
    }

    return null;
  }, [war, enrichedWar, wikidataBattles]);

  if (!model) return null;

  const participantCount = model.sideGroups.reduce((sum, g) => sum + g.members.length, 0);

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-2 sm:p-5 bg-black/80 backdrop-blur-md animate-fadeIn">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="war-explorer-title"
        className="w-full max-w-4xl max-h-[92vh] bg-charcoal-900 border border-red-500/50 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <header className="p-4 sm:p-6 border-b border-charcoal-700 bg-charcoal-950 flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-red-950 border border-red-500 flex items-center justify-center shadow-lg shrink-0">
              <Swords className="w-6 h-6 text-red-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] uppercase font-serif tracking-widest text-red-300 px-2 py-0.5 rounded bg-red-950/60 border border-red-500/30">
                  {model.conflictType}
                </span>
                <span className="text-[10px] uppercase font-serif tracking-wider text-gold/90 px-2 py-0.5 rounded bg-charcoal-800 border border-gold/25">
                  Date Precision: {model.datePrecision}
                </span>
                {model.parentConflict && (
                  <span className="text-[10px] text-parchment-300 px-2 py-0.5 rounded bg-charcoal-800 border border-charcoal-700">
                    Part of: {model.parentConflict}
                  </span>
                )}
              </div>

              <h2
                id="war-explorer-title"
                className="text-xl sm:text-2xl font-bold font-serif text-white leading-tight mt-1"
              >
                {model.name}
              </h2>

              {model.alternativeNames.length > 0 && (
                <div className="text-[11px] text-parchment-400 mt-1">
                  Also known as: {model.alternativeNames.join(' · ')}
                </div>
              )}

              <div className="flex items-center gap-3 text-xs text-parchment-300 mt-1.5 flex-wrap">
                <span>
                  <strong>Dates:</strong> {astroToYearString(model.startYear)} –{' '}
                  {astroToYearString(model.endYear)} ({model.durationYears}{' '}
                  {model.durationYears === 1 ? 'yr' : 'yrs'})
                </span>
                <span className="capitalize flex items-center gap-1">
                  <Compass className="w-3.5 h-3.5 text-gold/70" />
                  <span>{model.region}</span>
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {war ? (
              <>
                {onOpenInWarZone && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenInWarZone(war.id);
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-red-900 hover:bg-red-800 text-red-100 text-xs font-serif font-bold transition-all border border-red-500 shadow flex items-center gap-1.5"
                  >
                    <Swords className="w-3.5 h-3.5" />
                    <span>Explore in War Zone →</span>
                  </button>
                )}
              </>
            ) : (
              enrichedWar &&
              onFocusEnrichedWar && (
                <button
                  type="button"
                  onClick={() => onFocusEnrichedWar(enrichedWar, model.firstCoords)}
                  className="px-3 py-1.5 rounded-lg bg-red-900 hover:bg-red-800 text-red-100 text-xs font-serif font-bold transition-all border border-red-500 shadow flex items-center gap-1.5"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>Show on Map</span>
                </button>
              )
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close war details"
              className="p-1.5 rounded-lg text-parchment-400 hover:text-parchment-50 hover:bg-charcoal-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Sub-Navigation Tabs */}
        <div className="grid grid-cols-3 border-b border-charcoal-700 bg-charcoal-950/70 text-xs font-serif uppercase tracking-wider shrink-0">
          {[
            { key: 'overview', label: 'Overview & Analysis' },
            { key: 'sides', label: `Belligerents & Coalitions (${participantCount})` },
            { key: 'timeline', label: `Interactive Timeline (${model.timelineItems.length})` },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key as typeof activeTab)}
              className={`py-2.5 px-3 transition-colors ${
                activeTab === tab.key
                  ? 'border-b-2 border-red-400 text-white font-bold bg-charcoal-900'
                  : 'text-parchment-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 text-xs sm:text-sm text-parchment-200 select-text">
          {activeTab === 'overview' && (
            <>
              {/* Statistics Cards (15E) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-charcoal-950 border border-charcoal-800">
                  <div className="text-[10px] uppercase text-parchment-400 flex items-center gap-1">
                    <Clock className="w-3 h-3 text-gold" /> Duration
                  </div>
                  <div className="text-base font-serif font-bold text-parchment-50 mt-0.5">
                    {model.durationYears} {model.durationYears === 1 ? 'Year' : 'Years'}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-charcoal-950 border border-charcoal-800">
                  <div className="text-[10px] uppercase text-parchment-400 flex items-center gap-1">
                    <Swords className="w-3 h-3 text-red-400" /> Battles
                  </div>
                  <div className="text-base font-serif font-bold text-parchment-50 mt-0.5">
                    {model.battleCount} Documented
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-charcoal-950 border border-charcoal-800">
                  <div className="text-[10px] uppercase text-parchment-400 flex items-center gap-1">
                    <Users className="w-3 h-3 text-sky-300" /> Polities
                  </div>
                  <div className="text-base font-serif font-bold text-parchment-50 mt-0.5">
                    {participantCount || 'Unassigned'}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-charcoal-950 border border-charcoal-800">
                  <div className="text-[10px] uppercase text-parchment-400 flex items-center gap-1">
                    <BarChart3 className="w-3 h-3 text-emerald-400" /> Commanders
                  </div>
                  <div className="text-base font-serif font-bold text-parchment-50 mt-0.5">
                    {model.commanders.length > 0 ? model.commanders.length : 'See Battles'}
                  </div>
                </div>
              </div>

              {/* Historical Overview Description */}
              {model.description && (
                <div className="p-4 rounded-xl bg-charcoal-950 border border-gold/25 space-y-1.5">
                  <div className="text-[10px] uppercase font-serif font-bold text-[#E6EAF0] tracking-wider flex items-center justify-between gap-2">
                    <span>Historical Conflict Summary &amp; Strategic Context</span>
                    {model.wikipediaUrl && (
                      <a
                        href={model.wikipediaUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sky-300 hover:underline inline-flex items-center gap-1 font-normal normal-case"
                      >
                        Article <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm text-parchment-200 leading-relaxed">{model.description}</p>
                </div>
              )}

              {/* Causes */}
              {model.causes.length > 0 && (
                <div>
                  <h3 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider mb-2 flex items-center gap-1.5">
                    <Target className="w-4 h-4 text-gold" />
                    <span>Documented Historical Causes</span>
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {model.causes.map((cause, idx) => (
                      <div key={idx} className="p-3 rounded-xl bg-charcoal-950 border border-charcoal-700">
                        <div className="text-[10px] uppercase font-serif font-bold text-[#E6EAF0] mb-1">
                          {cause.category} Cause
                        </div>
                        <p className="text-xs text-parchment-300 leading-relaxed">{cause.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Turning Points & Outcome */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {model.turningPoints.length > 0 && (
                  <div className="p-4 rounded-xl bg-charcoal-950 border border-charcoal-700">
                    <h4 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider mb-2">
                      Strategic Turning Points
                    </h4>
                    <ul className="text-xs text-parchment-300 space-y-1.5 pl-4 list-disc">
                      {model.turningPoints.map((tp, idx) => (
                        <li key={idx} className="leading-relaxed">
                          {tp}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div
                  className={`p-4 rounded-xl bg-charcoal-950 border border-charcoal-700 ${
                    model.turningPoints.length === 0 ? 'md:col-span-2' : ''
                  }`}
                >
                  <h4 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider mb-2">
                    Outcome &amp; Territorial / Political Consequences
                  </h4>
                  <p className="text-xs sm:text-sm text-parchment-100 leading-relaxed font-medium">
                    {model.outcome}
                  </p>
                  {model.consequences && (
                    <p className="text-xs text-parchment-300 leading-relaxed mt-2">
                      {model.consequences}
                    </p>
                  )}
                </div>
              </div>

              {/* Casualties & Completeness Disclosure */}
              <div className="p-4 rounded-xl bg-charcoal-950 border border-amber-500/35 text-xs space-y-1.5">
                <div className="flex items-center gap-1.5 text-[#E6EAF0] font-serif font-bold">
                  <ShieldAlert className="w-4 h-4 text-amber-400" />
                  <span>CASUALTY ESTIMATES &amp; DATA INTERPRETATION NOTE</span>
                </div>
                <div className="text-parchment-200 leading-relaxed">
                  {model.casualtiesText || 'Aggregate war casualty totals are not reliably documented across integrated datasets.'}
                </div>
                {model.casualtiesNote && (
                  <div className="text-[11px] text-parchment-400 italic border-t border-charcoal-800 pt-1.5">
                    {model.casualtiesNote}
                  </div>
                )}
              </div>

              {/* War Geography Disclaimer */}
              <div className="p-3 rounded-xl bg-charcoal-950 border border-charcoal-800 text-[11px] text-parchment-300 flex items-start gap-2">
                <Info className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" />
                <span>
                  {model.hasCampaignVectors
                    ? 'The map displays verified battle locations alongside reconstructed campaign march corridors (dashed amber paths). Missing front lines are intentionally omitted.'
                    : 'The map displays verified geolocated battles from Wikidata/Every Battle without inventing front lines or unverified troop routes.'}
                </span>
              </div>

              {/* Sources */}
              {model.sources.length > 0 && (
                <div className="p-4 rounded-xl bg-charcoal-950 border border-charcoal-800">
                  <div className="text-xs uppercase font-serif text-[#E6EAF0] font-bold mb-2 flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4 text-gold/80" />
                    <span>Sources &amp; References ({model.sources.length})</span>
                  </div>
                  <ul className="space-y-1.5 text-xs">
                    {model.sources.slice(0, 10).map((s, idx) => (
                      <li key={idx} className="flex items-center justify-between gap-2 text-parchment-300">
                        <div>
                          {s.url ? (
                            <a
                              href={s.url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-sky-300 hover:underline inline-flex items-center gap-1"
                            >
                              <span>{s.title}</span>
                              <ExternalLink className="w-3 h-3 shrink-0" />
                            </a>
                          ) : (
                            <span>{s.title}</span>
                          )}
                          {s.meta && <span className="text-[10px] text-parchment-400 ml-2">({s.meta})</span>}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}

          {activeTab === 'sides' && (
            <div className="space-y-4">
              {model.sideGroups.length === 0 ? (
                <div className="p-4 rounded-xl bg-charcoal-950 border border-charcoal-800 text-xs text-parchment-400 italic">
                  Belligerent coalition structure is not decomposed by side in the current local dataset; inspect individual battle dossiers in the Timeline tab for side-by-side armies.
                </div>
              ) : (
                <div
                  className={`grid grid-cols-1 ${
                    model.sideGroups.length >= 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'
                  } gap-4`}
                >
                  {model.sideGroups.map((group) => {
                    const borderCls =
                      group.accent === 'blue'
                        ? 'border-blue-500/40'
                        : group.accent === 'red'
                        ? 'border-red-500/40'
                        : 'border-amber-500/40';
                    const titleCls =
                      group.accent === 'blue'
                        ? 'text-blue-400'
                        : group.accent === 'red'
                        ? 'text-red-400'
                        : 'text-amber-300';
                    return (
                      <div key={group.sideLabel} className={`p-3.5 rounded-xl bg-charcoal-950 border ${borderCls}`}>
                        <div className={`font-serif font-bold text-xs uppercase tracking-wider mb-2 ${titleCls}`}>
                          {group.sideLabel} ({group.members.length})
                        </div>
                        <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                          {group.members.map((m, idx) => (
                            <div
                              key={`${m.name}-${idx}`}
                              className="p-2 rounded-lg bg-charcoal-900 border border-charcoal-800 flex flex-col gap-0.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                {m.polityId ? (
                                  <button
                                    type="button"
                                    onClick={() => onOpenEntity(m.polityId!)}
                                    className="font-semibold text-parchment-100 hover:text-gold text-left underline decoration-gold/30"
                                  >
                                    {m.name} →
                                  </button>
                                ) : (
                                  <span className="font-semibold text-parchment-100">{m.name}</span>
                                )}
                                <span className="text-[10px] text-parchment-400 capitalize">{m.role}</span>
                              </div>
                              {(m.entryYear !== undefined || m.exitYear !== undefined) && (
                                <div className="text-[10px] text-parchment-400">
                                  Active in conflict:{' '}
                                  {m.entryYear !== undefined ? astroToYearString(m.entryYear) : '?'} –{' '}
                                  {m.exitYear !== undefined ? astroToYearString(m.exitYear) : '?'}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {model.commanders.length > 0 && (
                <div className="p-4 rounded-xl bg-charcoal-950 border border-charcoal-800">
                  <h4 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider mb-2.5 flex items-center gap-1.5">
                    <Crown className="w-4 h-4 text-gold" />
                    <span>Principal Commanders &amp; Leaders</span>
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                    {model.commanders.map((cmd, idx) => (
                      <div key={idx} className="p-2.5 rounded-lg bg-charcoal-900 border border-charcoal-800">
                        <div className="font-serif font-bold text-xs text-white">{cmd.name}</div>
                        <div className="text-[10px] text-parchment-400 mt-0.5">
                          {cmd.polityName} · {cmd.side}
                        </div>
                        {cmd.rulerId && onOpenRuler && (
                          <button
                            type="button"
                            onClick={() => onOpenRuler(cmd.rulerId!)}
                            className="text-[10px] text-gold hover:underline mt-1"
                          >
                            Open Ruler Biography →
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'timeline' && (
            <div className="relative pl-6 space-y-3 before:content-[''] before:absolute before:left-2 before:top-2 before:bottom-2 before:w-[2px] before:bg-red-500/35">
              {model.timelineItems.map((item, idx) => (
                <div key={idx} className="relative">
                  <div
                    className={`absolute -left-[25px] top-3 w-3 h-3 rounded-full border-2 ${
                      item.kind === 'battle'
                        ? 'bg-red-600 border-red-300'
                        : item.kind === 'event'
                        ? 'bg-gold border-charcoal-950'
                        : 'bg-charcoal-800 border-gold/60'
                    }`}
                  />
                  <div className="p-3 rounded-xl bg-charcoal-950 border border-charcoal-800 hover:border-red-500/40 transition-colors">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="font-serif font-bold text-xs sm:text-sm text-parchment-100">
                        {item.kind === 'battle' ? `⚔ ${item.title}` : item.title}
                      </span>
                      <span className="text-[10px] font-serif text-gold px-2 py-0.5 rounded bg-charcoal-900 border border-gold/25">
                        {item.dateLabel}
                      </span>
                    </div>
                    {item.description && (
                      <p className="text-xs text-parchment-300 mt-1 leading-relaxed">{item.description}</p>
                    )}
                    {(item.curatedBattleId || item.wikidataBattle || item.coords) && (
                      <div className="flex items-center gap-3 mt-2 pt-1.5 border-t border-charcoal-800/80 text-[11px]">
                        {item.curatedBattleId && (
                          <button
                            type="button"
                            onClick={() => onOpenBattle(item.curatedBattleId!)}
                            className="text-red-300 hover:text-gold font-semibold underline underline-offset-2"
                          >
                            Open Battle Dossier →
                          </button>
                        )}
                        {item.wikidataBattle && onOpenWikidataBattle && (
                          <button
                            type="button"
                            onClick={() => onOpenWikidataBattle(item.wikidataBattle!)}
                            className="text-red-300 hover:text-gold font-semibold underline underline-offset-2"
                          >
                            Open Battle Dossier →
                          </button>
                        )}
                        {item.coords && onFlyTo && (
                          <button
                            type="button"
                            onClick={() => onFlyTo(item.coords!, 6)}
                            className="text-parchment-300 hover:text-gold inline-flex items-center gap-1"
                          >
                            <MapPin className="w-3 h-3" /> Locate on Map
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
