import React, { useMemo, useState } from 'react';
import {
  X,
  Swords,
  MapPin,
  Users,
  Target,
  ShieldAlert,
  BookOpen,
  Compass,
  Award,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Globe,
  Crosshair,
  Shield,
  Info,
  Loader2,
} from 'lucide-react';
import {
  Battle,
  BattleDossier,
  CliopatriaPolityMeta,
  EnrichedWarRecord,
  WikidataBattleRecord,
} from '../../types';
import { POLITIES } from '../../data/polities';
import { WARS } from '../../data/wars';
import {
  adaptCuratedBattleToDossier,
  adaptWikidataBattleToDossier,
  findCliopatriaPolityMatch,
} from '../../utils/battleAdapter';
import type { BattleCommanderLink } from '../../services/historicalDataService';

interface BattleDetailModalProps {
  battle?: Battle | null;
  wikidataBattle?: WikidataBattleRecord | null;
  loadedDossier?: BattleDossier | null;
  isLoadingDossier?: boolean;
  cliopatriaPolities?: CliopatriaPolityMeta[];
  enrichedWars?: EnrichedWarRecord[];
  battleCommanderMap?: Record<string, BattleCommanderLink[]>;
  onClose: () => void;
  onOpenEntity: (polityId: string) => void;
  onOpenCliopatriaPolity?: (polity: CliopatriaPolityMeta) => void;
  onOpenWar: (warId: string) => void;
  onOpenEnrichedWar?: (war: EnrichedWarRecord) => void;
  onOpenRuler?: (rulerId: string) => void;
  onFlyTo?: (coords: [number, number], zoom?: number) => void;
  onLaunchWarZoneBattle?: (warId: string) => void;
}

const OUTCOME_BADGE_STYLES: Record<string, string> = {
  decisive: 'text-emerald-300 bg-emerald-950/50 border-emerald-500/40',
  victory: 'text-emerald-300 bg-emerald-950/40 border-emerald-500/35',
  indecisive: 'text-amber-300 bg-amber-950/45 border-amber-500/40',
  disputed: 'text-orange-300 bg-orange-950/45 border-orange-500/40',
  unknown: 'text-parchment-300 bg-charcoal-800 border-charcoal-600',
};

const OUTCOME_LABEL: Record<string, string> = {
  decisive: 'Decisive Outcome',
  victory: 'Documented Victory',
  indecisive: 'Indecisive / Stalemate',
  disputed: 'Disputed by Historians',
  unknown: 'Undetermined Outcome',
};

const OUTCOME_VALUE_STYLES: Record<string, string> = {
  Victory: OUTCOME_BADGE_STYLES.victory,
  Defeat: OUTCOME_BADGE_STYLES.victory,
  Draw: OUTCOME_BADGE_STYLES.indecisive,
  Inconclusive: OUTCOME_BADGE_STYLES.indecisive,
  Disputed: OUTCOME_BADGE_STYLES.disputed,
  Undetermined: OUTCOME_BADGE_STYLES.unknown,
};

const VERIFICATION_STATUS_LABEL: Record<string, string> = {
  verified: 'Scholarly / Multi-Source Verified',
  corroborated: 'Corroborated Record',
  single_source: 'Single-Source Synthesis',
  disputed: 'Historiographically Disputed',
  unverified: 'Unverified / Documentary Gap',
};

const METHOD_LABEL: Record<string, string> = {
  contemporary_account: 'Contemporary / Ancient Account',
  archaeological: 'Archaeological Estimate',
  modern_estimate: 'Modern Historical Estimate',
  wikipedia_infobox: 'Encyclopedia Compilation',
  wikidata: 'Wikidata Structured Claim',
  unknown: 'Unspecified Method',
};

const VERIFICATION_BADGE: Record<string, { label: string; cls: string }> = {
  verified: {
    label: 'Verified Source',
    cls: 'text-emerald-300 bg-emerald-950/40 border-emerald-500/30',
  },
  historical_estimate: {
    label: 'Historical Synthesis',
    cls: 'text-sky-300 bg-sky-950/40 border-sky-500/30',
  },
  disputed: {
    label: 'Disputed Claim',
    cls: 'text-amber-300 bg-amber-950/40 border-amber-500/30',
  },
  unknown: {
    label: 'Unverified',
    cls: 'text-parchment-400 bg-charcoal-800 border-charcoal-700',
  },
};

export const BattleDetailModal: React.FC<BattleDetailModalProps> = ({
  battle,
  wikidataBattle,
  loadedDossier,
  isLoadingDossier = false,
  cliopatriaPolities = [],
  enrichedWars = [],
  battleCommanderMap,
  onClose,
  onOpenEntity,
  onOpenCliopatriaPolity,
  onOpenWar,
  onOpenEnrichedWar,
  onOpenRuler,
  onFlyTo,
  onLaunchWarZoneBattle,
}) => {
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    background: true,
    forces: true,
    narrative: true,
    consequences: true,
    significance: true,
    sources: true,
  });

  const dossier: BattleDossier | null = useMemo(() => {
    let base: BattleDossier | null = null;
    if (battle) {
      base = adaptCuratedBattleToDossier(battle);
    } else if (wikidataBattle) {
      base = adaptWikidataBattleToDossier(wikidataBattle, loadedDossier, cliopatriaPolities);
    }
    if (!base || !battleCommanderMap) return base;
    const links =
      battleCommanderMap[base.id] ||
      (wikidataBattle?.qid ? battleCommanderMap[wikidataBattle.qid] : undefined);
    if (!links?.length) return base;
    const byCmdName = new Map<string, string>();
    for (const l of links) {
      byCmdName.set(l.commanderName.toLowerCase(), l.rulerId);
    }
    return {
      ...base,
      sides: base.sides.map((s) => ({
        ...s,
        commanders: s.commanders.map((cmd) => ({
          ...cmd,
          rulerId: cmd.rulerId || byCmdName.get(cmd.name.toLowerCase()),
        })),
      })),
    };
  }, [battle, wikidataBattle, loadedDossier, cliopatriaPolities, battleCommanderMap]);

  if (!dossier) return null;

  const toggleSection = (key: string) =>
    setExpandedSections((prev) => ({ ...prev, [key]: !prev[key] }));

  const war = dossier.associatedWarId ? WARS[dossier.associatedWarId] : undefined;
  const matchedEnrichedWar = useMemo(() => {
    if (war || !enrichedWars.length) return undefined;
    const targetName = dossier.associatedWarName?.trim().toLowerCase();
    return enrichedWars.find(
      (ew) =>
        (targetName && ew.name.toLowerCase() === targetName) ||
        (targetName && ew.parentConflict?.toLowerCase() === targetName)
    );
  }, [war, enrichedWars, dossier.associatedWarName]);
  const [lat, lng] = dossier.coordinates;
  const allCommanders = dossier.sides.flatMap((side) =>
    side.commanders.map((cmd) => ({ ...cmd, sidePolityId: side.polityId, sideName: side.polityName }))
  );

  const completeness = dossier.completenessLevel || 'Partially Documented';
  const completenessBadgeCls =
    completeness === 'Well Documented'
      ? 'text-emerald-300 bg-emerald-950/50 border-emerald-500/35'
      : completeness === 'Partially Documented'
      ? 'text-amber-300 bg-amber-950/50 border-amber-500/35'
      : 'text-parchment-300 bg-charcoal-800 border-charcoal-600';

  const hasAnyNarrative = Boolean(
    dossier.narratives.background ||
      dossier.narratives.causes ||
      dossier.narratives.forcesAndCommanders ||
      dossier.narratives.battleNarrative ||
      dossier.narratives.turningPoints
  );
  const hasAnyStrength = dossier.sides.some((s) => Boolean(s.estimatedStrength));
  const hasAnyCasualties =
    Boolean(dossier.casualtiesSummary) ||
    dossier.sides.some((s) => Boolean(s.casualtiesReported));

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-2 sm:p-5 bg-black/80 backdrop-blur-md animate-fadeIn">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="battle-encyclopedia-title"
        className="w-full max-w-4xl max-h-[92vh] bg-charcoal-900 border border-red-500/50 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* 1. Battle Overview Header */}
        <header className="p-4 sm:p-6 border-b border-charcoal-700 bg-charcoal-950 flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-red-950 border border-red-500 flex items-center justify-center shadow-lg shrink-0">
              <Swords className="w-6 h-6 text-red-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] uppercase font-serif tracking-widest text-red-300 px-2 py-0.5 rounded bg-red-950/60 border border-red-500/30">
                  {dossier.atSea ? 'Naval Engagement' : dossier.kind || 'Historical Battle'}
                </span>
                {dossier.period && (
                  <span className="text-[10px] uppercase font-serif tracking-wider text-gold/90 px-2 py-0.5 rounded bg-charcoal-800 border border-gold/25">
                    {dossier.period}
                  </span>
                )}
                <span className={`text-[10px] uppercase font-serif tracking-wider px-2 py-0.5 rounded border ${completenessBadgeCls}`}>
                  {completeness}
                </span>
                {isLoadingDossier && (
                  <span className="inline-flex items-center gap-1 text-[10px] text-sky-300 px-2 py-0.5 rounded bg-sky-950/40 border border-sky-500/30">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    Loading historical dossier…
                  </span>
                )}
              </div>

              <h2
                id="battle-encyclopedia-title"
                className="text-xl sm:text-2xl font-bold font-serif text-white leading-tight mt-1"
              >
                {dossier.name}
              </h2>

              {dossier.alternativeNames && dossier.alternativeNames.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap mt-1 text-[11px] text-parchment-400">
                  <span className="italic">Also known as:</span>
                  {dossier.alternativeNames.slice(0, 5).map((alt, i) => (
                    <span
                      key={i}
                      className="px-1.5 py-0.5 rounded bg-charcoal-800/80 border border-charcoal-700 text-parchment-200"
                    >
                      {alt}
                    </span>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-3 text-xs text-parchment-300 mt-2 flex-wrap">
                <span>
                  <strong>Date:</strong> {dossier.dateString}
                </span>
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-red-400 shrink-0" />
                  <span>{dossier.locationName}</span>
                </span>
                {onFlyTo && (
                  <button
                    type="button"
                    onClick={() => onFlyTo(dossier.coordinates, 6.5)}
                    className="inline-flex items-center gap-1 text-[11px] text-gold hover:text-gold-light px-2 py-0.5 rounded bg-charcoal-800 border border-gold/30 transition-colors"
                  >
                    <Crosshair className="w-3 h-3" />
                    <span>Center 3D Earth ({lat.toFixed(2)}°, {lng.toFixed(2)}°)</span>
                  </button>
                )}
                {war && onLaunchWarZoneBattle && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onLaunchWarZoneBattle(war.id);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] text-amber-200 hover:bg-amber-900/50 px-2 py-0.5 rounded bg-amber-950/60 border border-amber-500/40 transition-colors"
                    title="Open interactive 3D War Zone battlefield reconstruction (clearly separated from historical facts)"
                  >
                    <Swords className="w-3 h-3 text-amber-400" />
                    <span>3D Battlefield Simulation</span>
                  </button>
                )}
              </div>

              <div className="mt-2.5 flex items-center gap-2 flex-wrap">
                <span
                  className={`text-xs font-semibold border px-2.5 py-1 rounded inline-flex items-center gap-1.5 ${
                    (dossier.outcome.outcomeValue &&
                      OUTCOME_VALUE_STYLES[dossier.outcome.outcomeValue]) ||
                    OUTCOME_BADGE_STYLES[dossier.outcome.classification] ||
                    OUTCOME_BADGE_STYLES.unknown
                  }`}
                >
                  <Award className="w-3.5 h-3.5" />
                  <span>
                    {dossier.outcome.outcomeValue
                      ? `${dossier.outcome.outcomeValue}: `
                      : `${OUTCOME_LABEL[dossier.outcome.classification]}: `}
                    {dossier.outcome.winningSide
                      ? `${dossier.outcome.winningSide} Victory`
                      : dossier.outcome.result}
                  </span>
                </span>
                {dossier.outcome.verificationStatus && (
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-charcoal-800/90 border border-charcoal-700 text-parchment-300">
                    {VERIFICATION_STATUS_LABEL[dossier.outcome.verificationStatus] ||
                      dossier.outcome.verificationStatus}
                  </span>
                )}
                {war ? (
                  <button
                    type="button"
                    onClick={() => onOpenWar(war.id)}
                    className="text-xs text-gold hover:text-gold-light underline underline-offset-2 px-2 py-1"
                  >
                    Campaign: {war.name} →
                  </button>
                ) : matchedEnrichedWar && onOpenEnrichedWar ? (
                  <button
                    type="button"
                    onClick={() => onOpenEnrichedWar(matchedEnrichedWar)}
                    className="text-xs text-gold hover:text-gold-light underline underline-offset-2 px-2 py-1"
                  >
                    Conflict: {matchedEnrichedWar.name} →
                  </button>
                ) : (
                  dossier.associatedWarName && (
                    <span className="text-xs text-parchment-300 px-2 py-1 rounded bg-charcoal-800/70 border border-charcoal-700">
                      Conflict: <strong>{dossier.associatedWarName}</strong>
                    </span>
                  )
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close battle details"
            className="p-1.5 rounded-lg text-parchment-400 hover:text-parchment-50 hover:bg-charcoal-800 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Scrollable Encyclopedia Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 text-xs sm:text-sm text-parchment-200 select-text">
          {/* 1b. Overview Metadata Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-2.5 rounded-xl bg-charcoal-950 border border-charcoal-800">
              <div className="text-[10px] uppercase text-parchment-400 font-serif">Coordinates</div>
              <div className="text-xs text-parchment-100 mt-0.5 font-mono">
                {lat.toFixed(4)}°, {lng.toFixed(4)}°
              </div>
              {dossier.coordFrom && (
                <div className="text-[10px] text-parchment-400 mt-0.5">
                  {dossier.coordFrom === 'own' ? 'Battlefield site' : 'Derived locality'}
                </div>
              )}
            </div>
            <div className="p-2.5 rounded-xl bg-charcoal-950 border border-charcoal-800">
              <div className="text-[10px] uppercase text-parchment-400 font-serif">Historical Region</div>
              <div className="text-xs text-parchment-100 mt-0.5 flex items-center gap-1 capitalize">
                <Compass className="w-3.5 h-3.5 text-gold/70 shrink-0" />
                <span>{dossier.historicalRegion?.replace(/_/g, ' ') || 'Not specified'}</span>
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-charcoal-950 border border-charcoal-800">
              <div className="text-[10px] uppercase text-parchment-400 font-serif">Present-Day Country</div>
              <div className="text-xs text-parchment-100 mt-0.5 flex items-center gap-1">
                <Globe className="w-3.5 h-3.5 text-sky-300/70 shrink-0" />
                <span>{dossier.presentDayCountry || 'Unverified'}</span>
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-charcoal-950 border border-charcoal-800">
              <div className="text-[10px] uppercase text-parchment-400 font-serif">Record Provenance</div>
              <div className="text-xs text-parchment-100 mt-0.5 capitalize">
                {dossier.confidence} Archive {dossier.qid ? `· ${dossier.qid}` : ''}
              </div>
            </div>
          </div>

          {/* 2. Opposing Armies */}
          <div>
            <h3 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider mb-2.5 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-gold" />
              <span>Opposing Armies &amp; Coalitions</span>
            </h3>
            {dossier.sides.length === 0 ? (
              <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-800 text-xs text-parchment-400 italic">
                Opposing armies and coalition participants are not reliably documented in the current local dataset.
              </div>
            ) : (
              <div
                className={`grid grid-cols-1 ${
                  dossier.sides.length >= 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'
                } gap-3`}
              >
                {dossier.sides.map((side, idx) => {
                  const curatedPolity = side.polityId ? POLITIES[side.polityId] : undefined;
                  const clioMatch =
                    !curatedPolity && cliopatriaPolities.length
                      ? findCliopatriaPolityMatch(side.polityName, cliopatriaPolities)
                      : undefined;
                  const canNavigatePolity = Boolean(curatedPolity || (clioMatch && onOpenCliopatriaPolity));

                  const isClearOutcome =
                    dossier.outcome.outcomeValue !== 'Disputed' &&
                    dossier.outcome.outcomeValue !== 'Draw' &&
                    dossier.outcome.outcomeValue !== 'Inconclusive' &&
                    dossier.outcome.outcomeValue !== 'Undetermined' &&
                    dossier.outcome.classification !== 'disputed' &&
                    dossier.outcome.classification !== 'indecisive' &&
                    dossier.outcome.classification !== 'unknown';
                  const isVictorSide =
                    isClearOutcome &&
                    Boolean(
                      (dossier.outcome.winningSideId &&
                        side.factionId &&
                        dossier.outcome.winningSideId === side.factionId) ||
                        (dossier.outcome.winningSide &&
                          side.polityName.toLowerCase() === dossier.outcome.winningSide.toLowerCase())
                    );
                  const isDefeatedSide =
                    isClearOutcome &&
                    !isVictorSide &&
                    Boolean(
                      (dossier.outcome.losingSideId &&
                        side.factionId &&
                        dossier.outcome.losingSideId === side.factionId) ||
                        (dossier.outcome.defeatedSide &&
                          side.polityName.toLowerCase() === dossier.outcome.defeatedSide.toLowerCase())
                    );

                  return (
                    <div
                      key={side.sideKey || idx}
                      className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] uppercase tracking-widest text-parchment-400 font-serif">
                              Side {String.fromCharCode(65 + idx)}
                            </span>
                            {isVictorSide && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 font-semibold">
                                Victor
                              </span>
                            )}
                            {isDefeatedSide && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-950/50 border border-red-500/35 text-red-300 font-semibold">
                                Defeated
                              </span>
                            )}
                          </div>
                          {curatedPolity && (
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: curatedPolity.color }}
                            />
                          )}
                        </div>

                        {canNavigatePolity ? (
                          <button
                            type="button"
                            onClick={() => {
                              if (curatedPolity) onOpenEntity(curatedPolity.id);
                              else if (clioMatch && onOpenCliopatriaPolity) onOpenCliopatriaPolity(clioMatch);
                            }}
                            className="font-serif font-bold text-sm text-white hover:text-[#E6EAF0] transition-colors text-left underline decoration-gold/30 underline-offset-2"
                          >
                            {side.polityName} →
                          </button>
                        ) : (
                          <div className="font-serif font-bold text-sm text-white">
                            {side.polityName}
                          </div>
                        )}

                        {side.allies && side.allies.length > 0 && (
                          <div className="mt-2">
                            <div className="text-[10px] uppercase text-parchment-400">
                              Allied / Supporting Forces
                            </div>
                            <div className="flex flex-wrap gap-1 mt-1">
                              {side.allies.map((ally, aIdx) => (
                                <span
                                  key={aIdx}
                                  className="text-[11px] px-1.5 py-0.5 rounded bg-charcoal-800 border border-charcoal-700 text-parchment-200"
                                >
                                  {ally}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {side.militaryComposition && side.militaryComposition.length > 0 && (
                          <div className="mt-2">
                            <div className="text-[10px] uppercase text-parchment-400">
                              Documented Units
                            </div>
                            <ul className="text-[11px] text-parchment-300 list-disc pl-4 mt-0.5 space-y-0.5">
                              {side.militaryComposition.slice(0, 5).map((u, uIdx) => (
                                <li key={uIdx}>{u}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 3. Commanders */}
          <div>
            <h3 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider mb-2.5 flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-gold" />
              <span>Commanders &amp; Military Leadership</span>
            </h3>
            {allCommanders.length === 0 ? (
              <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-800 text-xs text-parchment-400 italic">
                Commanders are not reliably documented in the available source records.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {allCommanders.map((cmd, idx) => (
                  <div
                    key={`${cmd.name}-${idx}`}
                    className="p-3 rounded-xl bg-charcoal-950 border border-charcoal-800 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-serif font-bold text-sm text-white">
                            {cmd.name}
                          </div>
                          {cmd.title && (
                            <div className="text-[11px] text-gold/85">{cmd.title}</div>
                          )}
                        </div>
                        {cmd.role && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-950/60 border border-red-500/30 text-red-200 shrink-0">
                            {cmd.role}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-parchment-400 mt-1">
                        Force: <span className="text-parchment-200">{cmd.polityName || cmd.sideName}</span>
                      </div>
                      {cmd.bio && (
                        <p className="text-[11px] text-parchment-300 mt-1.5 line-clamp-3 leading-relaxed">
                          {cmd.bio}
                        </p>
                      )}
                    </div>
                    {cmd.rulerId && onOpenRuler && (
                      <button
                        type="button"
                        onClick={() => onOpenRuler(cmd.rulerId!)}
                        className="mt-2 text-left text-[11px] text-gold hover:text-gold-light underline underline-offset-2"
                      >
                        Inspect full ruler biography →
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 4. Military Strength */}
          <div>
            <h3 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider mb-2.5 flex items-center gap-1.5">
              <Target className="w-4 h-4 text-gold" />
              <span>Estimated Military Strength</span>
            </h3>
            {!hasAnyStrength ? (
              <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-800 text-xs text-parchment-400 italic">
                Not reliably documented. Historical troop figures for this engagement are absent or unverifiable in local sources.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {dossier.sides.map((side, idx) => (
                  <div
                    key={`str-${side.sideKey || idx}`}
                    className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-800 space-y-2"
                  >
                    <div className="font-serif font-bold text-xs text-white">
                      {side.polityName}
                    </div>
                    {!side.estimatedStrength ? (
                      <div className="text-xs text-parchment-400 italic">Not reliably documented.</div>
                    ) : (
                      <>
                        {side.strengthBreakdown && side.strengthBreakdown.length > 0 ? (
                          <ul className="space-y-1.5 text-xs">
                            {side.strengthBreakdown.map((est, eIdx) => (
                              <li
                                key={eIdx}
                                className="p-2 rounded-lg bg-charcoal-900 border border-charcoal-800"
                              >
                                <div className="text-parchment-100 font-medium">{est.value}</div>
                                <div className="flex items-center gap-2 flex-wrap mt-1 text-[10px] text-parchment-400">
                                  {est.estimationMethod && (
                                    <span className="px-1.5 py-0.5 rounded bg-charcoal-800 border border-charcoal-700 text-parchment-300">
                                      {METHOD_LABEL[est.estimationMethod] || est.estimationMethod}
                                    </span>
                                  )}
                                  {est.source && <span>Source: {est.source}</span>}
                                </div>
                                {est.uncertaintyNotes && (
                                  <div className="text-[10px] text-amber-300/90 italic mt-1">
                                    {est.uncertaintyNotes}
                                  </div>
                                )}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <div className="text-xs text-parchment-200">{side.estimatedStrength}</div>
                        )}
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 5. Battle Narrative (Background, Forces, Chronological Narrative) */}
          <div className="space-y-3">
            <h3 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-gold" />
              <span>Historical Account &amp; Battle Narrative</span>
            </h3>

            {!hasAnyNarrative ? (
              <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-800 text-xs text-parchment-400 italic">
                Detailed prose narrative is not available in the local offline archive for this engagement. Consult the linked Wikidata/Wikipedia records below for external reading.
              </div>
            ) : (
              <>
                {dossier.narratives.background && (
                  <div className="rounded-xl bg-charcoal-950 border border-charcoal-700 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => toggleSection('background')}
                      className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-charcoal-900/60 transition-colors"
                    >
                      <span className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider">
                        1. Historical Background &amp; Strategic Context
                      </span>
                      {expandedSections.background ? (
                        <ChevronUp className="w-4 h-4 text-parchment-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-parchment-400" />
                      )}
                    </button>
                    {expandedSections.background && (
                      <div className="px-4 pb-4 text-xs sm:text-sm leading-relaxed text-parchment-200 whitespace-pre-line border-t border-charcoal-800/80 pt-3">
                        {dossier.narratives.background}
                      </div>
                    )}
                  </div>
                )}

                {dossier.narratives.causes && (
                  <div className="rounded-xl bg-charcoal-950 border border-charcoal-700 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => toggleSection('causes')}
                      className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-charcoal-900/60 transition-colors"
                    >
                      <span className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider">
                        Causes &amp; Political Motivations
                      </span>
                      {expandedSections.causes !== false ? (
                        <ChevronUp className="w-4 h-4 text-parchment-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-parchment-400" />
                      )}
                    </button>
                    {expandedSections.causes !== false && (
                      <div className="px-4 pb-4 text-xs sm:text-sm leading-relaxed text-parchment-200 whitespace-pre-line border-t border-charcoal-800/80 pt-3">
                        {dossier.narratives.causes}
                      </div>
                    )}
                  </div>
                )}

                {dossier.narratives.forcesAndCommanders && (
                  <div className="rounded-xl bg-charcoal-950 border border-charcoal-700 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => toggleSection('forces')}
                      className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-charcoal-900/60 transition-colors"
                    >
                      <span className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider">
                        2. Forces, Dispositions &amp; Command
                      </span>
                      {expandedSections.forces ? (
                        <ChevronUp className="w-4 h-4 text-parchment-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-parchment-400" />
                      )}
                    </button>
                    {expandedSections.forces && (
                      <div className="px-4 pb-4 text-xs sm:text-sm leading-relaxed text-parchment-200 whitespace-pre-line border-t border-charcoal-800/80 pt-3">
                        {dossier.narratives.forcesAndCommanders}
                      </div>
                    )}
                  </div>
                )}

                {dossier.narratives.battleNarrative && (
                  <div className="rounded-xl bg-charcoal-950 border border-charcoal-700 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => toggleSection('narrative')}
                      className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-charcoal-900/60 transition-colors"
                    >
                      <span className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider">
                        3. Chronological Course of the Battle
                      </span>
                      {expandedSections.narrative ? (
                        <ChevronUp className="w-4 h-4 text-parchment-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-parchment-400" />
                      )}
                    </button>
                    {expandedSections.narrative && (
                      <div className="px-4 pb-4 text-xs sm:text-sm leading-relaxed text-parchment-200 whitespace-pre-line border-t border-charcoal-800/80 pt-3">
                        {dossier.narratives.battleNarrative}
                      </div>
                    )}
                  </div>
                )}

                {dossier.narratives.turningPoints && (
                  <div className="rounded-xl bg-charcoal-950 border border-charcoal-700 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => toggleSection('turningPoints')}
                      className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-charcoal-900/60 transition-colors"
                    >
                      <span className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider">
                        Turning Points &amp; Tactical Climax
                      </span>
                      {expandedSections.turningPoints !== false ? (
                        <ChevronUp className="w-4 h-4 text-parchment-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-parchment-400" />
                      )}
                    </button>
                    {expandedSections.turningPoints !== false && (
                      <div className="px-4 pb-4 text-xs sm:text-sm leading-relaxed text-parchment-200 whitespace-pre-line border-t border-charcoal-800/80 pt-3">
                        {dossier.narratives.turningPoints}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          {/* 6. Victory, Outcome & Consequences */}
          <div className="rounded-xl bg-charcoal-950 border border-charcoal-700 p-4 space-y-3">
            <h3 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider flex items-center gap-1.5">
              <Award className="w-4 h-4 text-gold" />
              <span>4. Victory, Outcome &amp; Aftermath</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <div className="p-2.5 rounded-lg bg-charcoal-900 border border-charcoal-800">
                <div className="text-[10px] uppercase text-parchment-400">Result Classification</div>
                <div className="text-xs font-semibold text-parchment-100 mt-0.5">
                  {dossier.outcome.outcomeValue || OUTCOME_LABEL[dossier.outcome.classification]}
                </div>
                <div className="text-[10px] text-parchment-400 mt-0.5">
                  {OUTCOME_LABEL[dossier.outcome.classification]}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-charcoal-900 border border-charcoal-800">
                <div className="text-[10px] uppercase text-parchment-400">Winning Side</div>
                <div
                  className={`text-xs font-semibold mt-0.5 ${
                    dossier.outcome.winningSide ? 'text-emerald-300' : 'text-parchment-300 italic'
                  }`}
                >
                  {dossier.outcome.outcomeValue === 'Disputed' ||
                  dossier.outcome.classification === 'disputed'
                    ? 'Disputed across sources'
                    : dossier.outcome.outcomeValue === 'Draw' ||
                      dossier.outcome.outcomeValue === 'Inconclusive' ||
                      dossier.outcome.classification === 'indecisive'
                    ? 'None (Draw / Inconclusive)'
                    : dossier.outcome.winningSide || 'Undetermined'}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-charcoal-900 border border-charcoal-800">
                <div className="text-[10px] uppercase text-parchment-400">Defeated Side</div>
                <div className="text-xs text-parchment-200 mt-0.5">
                  {dossier.outcome.outcomeValue === 'Disputed' ||
                  dossier.outcome.classification === 'disputed'
                    ? 'Contested across sources'
                    : dossier.outcome.outcomeValue === 'Draw' ||
                      dossier.outcome.outcomeValue === 'Inconclusive' ||
                      dossier.outcome.classification === 'indecisive'
                    ? 'None (No side defeated)'
                    : dossier.outcome.defeatedSide || 'Not reliably established'}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-charcoal-900 border border-charcoal-800">
                <div className="text-[10px] uppercase text-parchment-400">Source Confidence</div>
                <div className="text-xs font-semibold text-parchment-100 mt-0.5 capitalize">
                  {dossier.outcome.outcomeConfidence || 'medium'}
                </div>
                {dossier.outcome.verificationStatus && (
                  <div className="text-[10px] text-parchment-400 mt-0.5">
                    {VERIFICATION_STATUS_LABEL[dossier.outcome.verificationStatus] ||
                      dossier.outcome.verificationStatus}
                  </div>
                )}
              </div>
            </div>

            {dossier.outcome.result && (
              <div className="p-2.5 rounded-lg bg-charcoal-900/70 border border-charcoal-800 text-xs text-parchment-200">
                <strong className="text-parchment-100">Documented Outcome Summary: </strong>
                {dossier.outcome.result}
              </div>
            )}

            {dossier.outcome.perspectiveNotes && (
              <div className="p-3 rounded-lg bg-sky-950/20 border border-sky-500/30 text-xs text-sky-200 leading-relaxed">
                <strong>Historiographical Perspective:</strong> {dossier.outcome.perspectiveNotes}
              </div>
            )}

            {dossier.outcome.disputedNotes && (
              <div className="p-3 rounded-lg bg-amber-950/25 border border-amber-500/35 text-xs text-amber-200 leading-relaxed">
                <strong>Historical Debate &amp; Uncertainty:</strong> {dossier.outcome.disputedNotes}
              </div>
            )}

            {(dossier.outcome.consequences || dossier.narratives.consequences) && (
              <div className="text-xs sm:text-sm leading-relaxed text-parchment-200 whitespace-pre-line">
                {dossier.outcome.consequences || dossier.narratives.consequences}
              </div>
            )}
          </div>

          {/* 7. Casualties and Losses */}
          <div className="rounded-xl bg-charcoal-950 border border-amber-500/35 p-4 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-serif font-bold text-[#E6EAF0]">
              <ShieldAlert className="w-4 h-4 text-amber-300" />
              <span>CASUALTIES, LOSSES &amp; HISTORICAL ESTIMATES</span>
            </div>

            {!hasAnyCasualties ? (
              <div className="text-xs text-parchment-400 italic">
                Not reliably documented. Surviving sources do not preserve verified casualty figures for this engagement.
              </div>
            ) : (
              <div className="space-y-2">
                {dossier.sides.some((s) => s.casualtiesReported) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {dossier.sides.map((side, idx) =>
                      side.casualtiesReported ? (
                        <div
                          key={`cas-${idx}`}
                          className="p-2.5 rounded-lg bg-charcoal-900 border border-charcoal-800"
                        >
                          <div className="font-serif font-bold text-xs text-white">
                            {side.polityName}
                          </div>
                          <div className="text-xs text-parchment-200 mt-1">
                            {side.casualtiesReported}
                          </div>
                        </div>
                      ) : null
                    )}
                  </div>
                )}
                {dossier.casualtiesSummary && (
                  <div className="text-xs text-parchment-200 leading-relaxed">
                    <strong>Reported &amp; Compiled Figures:</strong> {dossier.casualtiesSummary}
                  </div>
                )}
                <div className="text-[11px] text-parchment-400 italic">
                  Note: Pre-modern casualty totals often mix contemporary chronicle claims with modern demographic estimates; exact counts remain approximate unless corroborated by muster rolls or archaeology.
                </div>
              </div>
            )}
          </div>

          {/* 8. Historical Significance */}
          {dossier.narratives.historicalSignificance && (
            <div className="rounded-xl bg-charcoal-950 border border-gold/35 p-4 space-y-2">
              <h3 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider">
                5. Historical Significance &amp; Long-Term Legacy
              </h3>
              <p className="text-xs sm:text-sm leading-relaxed text-parchment-100 whitespace-pre-line">
                {dossier.narratives.historicalSignificance}
              </p>
            </div>
          )}

          {/* Source Coverage Transparency */}
          {dossier.missingFields && dossier.missingFields.length > 0 && (
            <div className="rounded-xl bg-charcoal-950 border border-charcoal-800 p-3 text-xs text-parchment-300 flex items-start gap-2.5">
              <Info className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-parchment-200">Historical Source Gaps: </span>
                <span className="text-parchment-400">
                  {dossier.missingFields.join(' · ')} not reliably preserved across integrated archives.
                </span>
              </div>
            </div>
          )}

          {/* 9. Sources and References */}
          {dossier.sources.length > 0 && (
            <div className="rounded-xl bg-charcoal-950 border border-charcoal-800 p-4">
              <button
                type="button"
                onClick={() => toggleSection('sources')}
                className="w-full flex items-center justify-between text-left"
              >
                <span className="text-xs uppercase font-serif text-[#E6EAF0] font-bold flex items-center gap-1.5 tracking-wider">
                  <BookOpen className="w-4 h-4 text-gold/80" />
                  <span>Sources, Citations &amp; Verification ({dossier.sources.length})</span>
                </span>
                {expandedSections.sources ? (
                  <ChevronUp className="w-4 h-4 text-parchment-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-parchment-400" />
                )}
              </button>
              {expandedSections.sources && (
                <ul className="mt-3 space-y-2 text-xs">
                  {dossier.sources.map((src, sIdx) => {
                    const badge = VERIFICATION_BADGE[src.verificationLevel] || VERIFICATION_BADGE.unknown;
                    return (
                      <li
                        key={sIdx}
                        className="p-2.5 rounded-lg bg-charcoal-900 border border-charcoal-800 flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-parchment-100">
                            {src.url ? (
                              <a
                                href={src.url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-sky-300 hover:underline inline-flex items-center gap-1"
                              >
                                <span>{src.title}</span>
                                <ExternalLink className="w-3 h-3 shrink-0" />
                              </a>
                            ) : (
                              src.title
                            )}
                          </div>
                          {(src.authorOrInstitution || src.publicationDate) && (
                            <div className="text-[11px] text-parchment-300 mt-0.5">
                              {[src.authorOrInstitution, src.publicationDate].filter(Boolean).join(' · ')}
                            </div>
                          )}
                          {src.supports && (
                            <div className="text-[10px] text-parchment-400 mt-0.5">
                              Supports: {src.supports}
                            </div>
                          )}
                        </div>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded border shrink-0 ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </li>
                    );
                  })}
                  <li className="pt-2 border-t border-charcoal-800/70 flex items-center justify-between text-[10px] text-parchment-400 flex-wrap gap-2">
                    <span>
                      Dataset ID: <code className="text-parchment-200">{dossier.id}</code>
                      {dossier.qid ? ` · Wikidata: ${dossier.qid}` : ''}
                    </span>
                    <span>
                      Completeness: <strong className="text-parchment-200">{completeness}</strong>
                      {dossier.lastUpdated ? ` · Updated ${dossier.lastUpdated}` : ''}
                    </span>
                  </li>
                </ul>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
