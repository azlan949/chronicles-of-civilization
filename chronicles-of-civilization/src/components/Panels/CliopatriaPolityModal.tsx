import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Globe,
  ExternalLink,
  Crown,
  BookOpen,
  Calendar,
  Database,
  ScrollText,
  Swords,
  Landmark,
  MapPin,
  Clock,
  Shield,
} from 'lucide-react';
import {
  CliopatriaFeatureProps,
  OttomanSultansEnriched,
  PolityDossier,
  PolityProfileSupplement,
  RulerSummary,
  SupplementalEventRecord,
} from '../../types';
import {
  loadOttomanSultansEnriched,
  loadPolityDossiers,
  loadPolityProfilesByName,
  loadSupplementalEvents,
  WhoRuledEntry,
} from '../../services/historicalDataService';
import { POLITIES } from '../../data/polities';
import { RULERS } from '../../data/rulers';
import { WARS } from '../../data/wars';
import { BATTLES } from '../../data/battles';
import { EVENTS } from '../../data/events';
import { resolvePolityFlagIdentity } from '../../data/polityFlags';
import { PolityFlagEmblem } from '../common/PolityFlagEmblem';
import { astroToYearString } from '../../utils/dateUtils';

interface CliopatriaPolityModalProps {
  polity: CliopatriaFeatureProps;
  currentYear: number;
  whoRuled?: WhoRuledEntry | null;
  rulersIndex?: RulerSummary[];
  onClose: () => void;
  onOpenCuratedPolity?: (curatedId: string) => void;
  onOpenEnrichedWarById?: (warId: string) => void;
  onOpenWikidataBattleById?: (battleIdOrQid: string) => void;
  onOpenWar?: (warId: string) => void;
  onOpenBattle?: (battleId: string) => void;
  onOpenEvent?: (eventId: string) => void;
  onOpenRuler?: (rulerId: string) => void;
}

type TabId = 'overview' | 'territory' | 'rulers' | 'wars' | 'events' | 'culture' | 'sources';

function normalizePolityKey(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
}

const POLITY_RULER_ALIASES: Record<string, string[]> = {
  'roman empire': ['roman emperor', 'emperor of rome', 'ancient rome', 'roman empire'],
  'roman republic': ['roman republic', 'roman consul', 'dictator of rome'],
  'eastern roman empire': ['byzantine emperor', 'byzantine empire', 'eastern roman empire'],
  'byzantine empire': ['byzantine emperor', 'byzantine empire', 'eastern roman empire'],
  'ottoman empire': ['ottoman sultan', 'ottoman empire'],
  'tang dynasty': ['tang dynasty', 'tang emperor'],
  'han dynasty': ['han dynasty', 'han emperor', 'chinese emperor'],
  'ming dynasty': ['ming dynasty', 'ming emperor'],
  'qing dynasty': ['qing dynasty', 'qing emperor', 'emperor of china'],
  'song dynasty': ['song dynasty', 'song emperor'],
  'abbasid caliphate': ['abbasid caliph', 'abbasid caliphate'],
  'umayyad caliphate': ['umayyad caliph', 'umayyad caliphate'],
  'rashidun caliphate': ['rashidun', 'rashidun caliph', 'caliph'],
  'achaemenid empire': ['achaemenid', 'king of persia', 'king of kings'],
  'sasanian empire': ['sasanian empire', 'emperor of the sasanian empire'],
  'mughal empire': ['mughal empire', 'mughal emperor'],
  'maurya empire': ['maurya empire', 'mauryan empire'],
  'kingdom of israel': ['kingdom of israel', 'king of israel', 'kingdom of united israel'],
  'kingdom of judah': ['king of judah', 'kingdom of judah'],
  'kingdom of england': ['king of england', 'monarch of england'],
  'kingdom of france': ['king of france', 'monarch of france'],
  'holy roman empire': ['holy roman emperor', 'holy roman empire'],
  'russian empire': ['emperor of russia', 'tsar of russia', 'russian empire'],
};

export const CliopatriaPolityModal: React.FC<CliopatriaPolityModalProps> = ({
  polity,
  currentYear,
  whoRuled,
  rulersIndex = [],
  onClose,
  onOpenCuratedPolity,
  onOpenEnrichedWarById,
  onOpenWikidataBattleById,
  onOpenWar,
  onOpenBattle,
  onOpenEvent,
  onOpenRuler,
}) => {
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [profiles, setProfiles] = useState<Record<string, PolityProfileSupplement>>({});
  const [dossiers, setDossiers] = useState<Record<string, PolityDossier>>({});
  const [dossiersLoading, setDossiersLoading] = useState<boolean>(true);
  const [ottomanData, setOttomanData] = useState<OttomanSultansEnriched | null>(null);
  const [supplementalEvents, setSupplementalEvents] = useState<SupplementalEventRecord[]>([]);

  const isOttoman = polity.name.toLowerCase().includes('ottoman');

  useEffect(() => {
    setActiveTab('overview');
  }, [polity.id]);

  useEffect(() => {
    let active = true;
    loadPolityProfilesByName().then((p) => { if (active) setProfiles(p); });
    loadPolityDossiers()
      .then((d) => { if (active) setDossiers(d); })
      .finally(() => { if (active) setDossiersLoading(false); });
    loadSupplementalEvents().then((e) => { if (active) setSupplementalEvents(e); });
    if (isOttoman) {
      loadOttomanSultansEnriched().then((o) => { if (active) setOttomanData(o); });
    }
    return () => { active = false; };
  }, [isOttoman]);

  const curatedPolity = useMemo(() => {
    if (polity.curatedPolityId && POLITIES[polity.curatedPolityId]) {
      return POLITIES[polity.curatedPolityId];
    }
    const nKey = normalizePolityKey(polity.name);
    return Object.values(POLITIES).find(
      (p) =>
        normalizePolityKey(p.name) === nKey ||
        p.alternativeNames.some((a) => normalizePolityKey(a) === nKey)
    );
  }, [polity.curatedPolityId, polity.name]);

  const dossier: PolityDossier | null = useMemo(() => {
    if (dossiers[polity.id]) return dossiers[polity.id];
    const pId = polity.polityId;
    if (pId && dossiers[pId]) return dossiers[pId];
    const nKey = normalizePolityKey(polity.name);
    for (const d of Object.values(dossiers)) {
      if (normalizePolityKey(d.name) === nKey) return d;
    }
    return null;
  }, [dossiers, polity.id, polity.polityId, polity.name]);

  const matchedProfile = useMemo(() => {
    const key = normalizePolityKey(polity.name);
    if (profiles[key]) return profiles[key];
    if (polity.wikipedia) {
      const wKey = normalizePolityKey(polity.wikipedia);
      if (profiles[wKey]) return profiles[wKey];
    }
    const core = key.replace(/\b(empire|kingdom|dynasty|caliphate|sultanate|republic)\b/g, '').trim();
    if (core.length >= 4 && profiles[core]) return profiles[core];
    return null;
  }, [polity.name, polity.wikipedia, profiles]);

  const linkedExpandedRulers = useMemo(() => {
    if (!rulersIndex.length) return [];
    const polId = polity.polityId || polity.id;
    const wqid = polity.wikidataId;
    const pname = normalizePolityKey(polity.name);
    const aliasList = POLITY_RULER_ALIASES[pname] || [pname];
    const startBound = (dossier?.startYear ?? polity.fromYear) - 25;
    const endBound = (dossier?.endYear ?? polity.toYear) + 25;
    return rulersIndex
      .filter((r) => {
        const directMatch =
          (r.cliopatriaPolityIds && r.cliopatriaPolityIds.includes(polId)) ||
          (wqid && r.polityQids && r.polityQids.includes(wqid)) ||
          (curatedPolity && r.polityId === curatedPolity.id);
        if (directMatch) return true;
        const rPol = normalizePolityKey(r.polityName);
        const rTitles = (r.titles || []).map((t) => normalizePolityKey(t));
        const aliasHit = aliasList.some((al) => rPol === al || rPol.includes(al) || rTitles.includes(al));
        if (!aliasHit) return false;
        if (r.reignStart !== null && (r.reignStart > endBound || (r.reignEnd ?? r.reignStart) < startBound)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => (a.reignStart ?? 9999) - (b.reignStart ?? 9999));
  }, [rulersIndex, polity.polityId, polity.id, polity.wikidataId, polity.name, polity.fromYear, polity.toYear, dossier, curatedPolity]);

  const combinedRulers = useMemo(() => {
    type PolRulerRow = {
      id?: string;
      name: string;
      title: string;
      from: number | null;
      to: number | null;
      dynasty?: string;
      detail?: string;
      url?: string;
      portraitType?: string;
      arabicCalligraphy?: string | null;
      arabicHonorific?: string | null;
    };
    const byNorm = new Map<string, PolRulerRow>();
    const normalizeK = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

    if (curatedPolity) {
      for (const rId of curatedPolity.rulers) {
        const cr = RULERS[rId];
        if (!cr) continue;
        byNorm.set(normalizeK(cr.name), {
          id: cr.id,
          name: cr.name,
          title: cr.rulerCategory === 'prophet_community_leader' ? 'Prophet & Leader' : cr.dynasty || 'Sovereign Ruler',
          from: cr.reignStart,
          to: cr.reignEnd,
          dynasty: cr.dynasty,
          detail: cr.historicalLegacy?.slice(0, 110),
          portraitType: cr.portraitType,
          arabicCalligraphy: cr.arabicCalligraphy,
          arabicHonorific: cr.arabicHonorific,
        });
      }
    }

    if (isOttoman && ottomanData?.sultans?.length) {
      ottomanData.sultans.forEach((s) => {
        byNorm.set(normalizeK(s.name), {
          name: `${s.sultanNo ? `#${s.sultanNo} ` : ''}${s.name}`,
          title: `${s.title}${s.epithet ? ` — ${s.epithet}` : ''}`,
          from: s.reignStart,
          to: s.reignEnd,
          dynasty: 'House of Osman',
          detail: `Peak ${s.peakAreaKm2.toLocaleString()} km² · Gains: +${s.gainsCount} / Losses: -${s.lossesCount}`,
          url: ottomanData.doi,
        });
      });
    }
    for (const r of whoRuled?.rulers || []) {
      const k = normalizeK(r.name);
      if (!byNorm.has(k)) {
        byNorm.set(k, {
          name: r.name,
          title: r.title,
          from: r.from,
          to: r.to,
          detail: undefined,
          url: r.source?.url,
        });
      }
    }
    for (const er of linkedExpandedRulers) {
      const k = normalizeK(er.name);
      const existing = byNorm.get(k);
      if (existing) {
        existing.id = er.id;
        existing.portraitType = er.portraitType;
        existing.arabicCalligraphy = er.arabicCalligraphy;
        existing.arabicHonorific = er.arabicHonorific;
        if (!existing.dynasty && er.dynasty) existing.dynasty = er.dynasty;
      } else {
        byNorm.set(k, {
          id: er.id,
          name: er.name,
          title: er.titles?.[0] || er.rulerCategory.replace(/_/g, ' '),
          from: er.reignStart,
          to: er.reignEnd,
          dynasty: er.dynasty || undefined,
          detail: er.victoriesCount > 0 ? `${er.victoriesCount} documented victories` : undefined,
          portraitType: er.portraitType,
          arabicCalligraphy: er.arabicCalligraphy,
          arabicHonorific: er.arabicHonorific,
        });
      }
    }
    return Array.from(byNorm.values()).sort((a, b) => (a.from ?? 9999) - (b.from ?? 9999));
  }, [curatedPolity, isOttoman, ottomanData, whoRuled, linkedExpandedRulers]);

  const combinedEvents = useMemo(() => {
    const out: { id?: string; year: number | null; title: string; description: string; url?: string }[] = [];
    const seenTitle = new Set<string>();
    const addEv = (ev: { id?: string; year: number | null; title: string; description: string; url?: string }) => {
      const tk = normalizePolityKey(ev.title);
      if (!tk || seenTitle.has(tk)) return;
      seenTitle.add(tk);
      out.push(ev);
    };

    if (curatedPolity) {
      for (const eId of curatedPolity.events) {
        const ce = EVENTS[eId];
        if (ce) addEv({ id: ce.id, year: ce.year, title: ce.name, description: ce.description });
      }
      for (const ce of Object.values(EVENTS)) {
        if (ce.polityIds?.includes(curatedPolity.id)) {
          addEv({ id: ce.id, year: ce.year, title: ce.name, description: ce.description });
        }
      }
    }
    if (isOttoman && ottomanData?.events?.length) {
      ottomanData.events.forEach((e) =>
        addEv({ year: e.year, title: e.name, description: e.description || e.type, url: ottomanData.doi })
      );
    }
    for (const e of whoRuled?.events || []) {
      addEv({ year: e.year ?? null, title: e.title || 'Historical Event', description: e.description || '', url: e.source?.url });
    }
    // Match HistoryMap / supplemental events by polity name tokens inside lifespan window
    const startBound = (dossier?.startYear ?? polity.fromYear) - 10;
    const endBound = (dossier?.endYear ?? polity.toYear) + 10;
    const pname = normalizePolityKey(polity.name);
    const coreTokens = pname
      .replace(/\b(the|empire|kingdom|dynasty|caliphate|sultanate|republic)\b/g, ' ')
      .trim()
      .split(/\s+/)
      .filter((t) => t.length >= 5);
    if (coreTokens.length > 0) {
      for (const se of supplementalEvents) {
        if (se.year < startBound || se.year > endBound) continue;
        const hay = `${se.name} ${se.description} ${se.locationName}`.toLowerCase();
        if (coreTokens.some((t) => new RegExp(`\\b${t}\\b`, 'i').test(hay))) {
          addEv({ year: se.year, title: se.name, description: se.description });
        }
      }
    }
    return out.sort((a, b) => (a.year ?? 9999) - (b.year ?? 9999));
  }, [curatedPolity, isOttoman, ottomanData, whoRuled, supplementalEvents, dossier, polity.fromYear, polity.toYear, polity.name]);

  const combinedWars = useMemo(() => {
    const out: Array<{ id: string; name: string; startYear: number | null; endYear: number | null; side?: string; isCurated?: boolean }> = [];
    const seen = new Set<string>();
    if (curatedPolity) {
      for (const wId of curatedPolity.wars) {
        const w = WARS[wId];
        if (w && !seen.has(w.id)) {
          seen.add(w.id);
          out.push({ id: w.id, name: w.name, startYear: w.startDate, endYear: w.endDate, isCurated: true });
        }
      }
    }
    for (const w of dossier?.linkedWars || []) {
      if (!seen.has(w.id)) {
        seen.add(w.id);
        out.push(w);
      }
    }
    return out;
  }, [curatedPolity, dossier?.linkedWars]);

  const combinedBattles = useMemo(() => {
    const out: Array<{ id: string; qid?: string | null; name: string; year: number; location?: string | null; outcomeSummary?: string | null; isCurated?: boolean }> = [];
    const seen = new Set<string>();
    if (curatedPolity) {
      for (const bId of curatedPolity.battles) {
        const b = BATTLES[bId];
        if (b && !seen.has(b.name.toLowerCase())) {
          seen.add(b.name.toLowerCase());
          out.push({ id: b.id, name: b.name, year: b.year, location: b.locationName, outcomeSummary: b.result, isCurated: true });
        }
      }
    }
    for (const b of dossier?.linkedBattles || []) {
      if (!seen.has(b.name.toLowerCase())) {
        seen.add(b.name.toLowerCase());
        out.push(b);
      }
    }
    return out;
  }, [curatedPolity, dossier?.linkedBattles]);

  const extractText = dossier?.extract || matchedProfile?.extract || curatedPolity?.overview || '';
  const summaryLine = dossier?.summary || matchedProfile?.summary || '';
  const flagIdentity = resolvePolityFlagIdentity(polity.name, dossier?.polityType || curatedPolity?.type, polity.fillColor);
  const completeness = dossier?.completenessLevel || (extractText ? 'Partially Documented' : 'Limited Historical Records');

  const completenessCls =
    completeness === 'Well Documented'
      ? 'text-emerald-300 bg-emerald-950/50 border-emerald-500/40'
      : completeness === 'Partially Documented'
      ? 'text-amber-300 bg-amber-950/50 border-amber-500/40'
      : 'text-parchment-300 bg-charcoal-800 border-charcoal-600';

  const tabs: { id: TabId; label: string }[] = [
    { id: 'overview', label: '1. Overview' },
    { id: 'territory', label: '2. Territory' },
    { id: 'rulers', label: `3. Rulers (${combinedRulers.length})` },
    { id: 'wars', label: `4. Wars & Battles (${combinedWars.length + combinedBattles.length})` },
    { id: 'events', label: `5. Events (${combinedEvents.length})` },
    { id: 'culture', label: '6. Culture & Gov' },
    { id: 'sources', label: '7. Sources' },
  ];

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-2 sm:p-5 bg-black/80 backdrop-blur-md animate-fadeIn select-none">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="cliopatria-polity-title"
        className="w-full max-w-4xl max-h-[90vh] bg-charcoal-900 border border-gold/40 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        <header className="p-4 sm:p-5 border-b border-charcoal-700 bg-charcoal-950 flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-start gap-3.5 min-w-0">
            <PolityFlagEmblem
              polityName={polity.name}
              polityType={dossier?.polityType || curatedPolity?.type}
              fallbackColor={polity.fillColor}
              polityId={polity.curatedPolityId || polity.polityId || polity.id}
              wikidataId={polity.wikidataId}
              year={
                polity.fromYear != null &&
                polity.toYear != null &&
                (currentYear < polity.fromYear || currentYear > polity.toYear)
                  ? Math.round((polity.fromYear + polity.toYear) / 2)
                  : currentYear
              }
              size="lg"
              showBadge
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] uppercase font-serif tracking-widest text-gold px-2 py-0.5 rounded bg-charcoal-800 border border-gold/25">
                  {dossier?.polityType || 'Historical Polity'}
                </span>
                {dossier?.region && (
                  <span className="text-[10px] px-2 py-0.5 rounded bg-charcoal-800 border border-charcoal-700 text-parchment-200">
                    {dossier.region}
                    {dossier.subregion ? ` · ${dossier.subregion}` : ''}
                  </span>
                )}
                <span className={`text-[10px] uppercase font-serif px-2 py-0.5 rounded border ${completenessCls}`}>
                  {completeness}
                </span>
              </div>
              <h2
                id="cliopatria-polity-title"
                className="font-serif font-bold text-lg sm:text-2xl text-white mt-1"
              >
                {polity.name}
              </h2>
              {dossier?.alternatives && dossier.alternatives.length > 0 && (
                <div className="text-[11px] text-parchment-400 mt-0.5">
                  Also known as: {dossier.alternatives.join(' · ')}
                </div>
              )}
              <div className="flex items-center gap-4 text-xs text-parchment-300 mt-1.5 flex-wrap">
                <span className="flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-gold" />
                  <span>
                    {astroToYearString(dossier?.startYear ?? polity.fromYear)} –{' '}
                    {astroToYearString(dossier?.endYear ?? polity.toYear)}
                  </span>
                </span>
                {(dossier?.maxAreaKm2 || polity.areaKm2) ? (
                  <span>
                    Peak / Snapshot Area:{' '}
                    <strong>{Math.round(dossier?.maxAreaKm2 || polity.areaKm2 || 0).toLocaleString()} km²</strong>
                  </span>
                ) : null}
                {dossier?.capitals && dossier.capitals.length > 0 && (
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-amber-400" />
                    <span>Capital: {dossier.capitals[0]}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close polity details"
            className="p-1.5 rounded-lg text-parchment-400 hover:text-parchment-50 hover:bg-charcoal-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* 7-Section Encyclopedia Tabs */}
        <nav className="flex items-center gap-1 px-4 pt-2 border-b border-charcoal-800 bg-charcoal-950/60 overflow-x-auto shrink-0">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3 py-2 text-xs font-serif whitespace-nowrap border-b-2 transition-colors ${
                activeTab === t.id
                  ? 'border-gold text-white font-bold'
                  : 'border-transparent text-parchment-400 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 text-xs sm:text-sm text-parchment-200 select-text">
          {polity.curatedPolityId && onOpenCuratedPolity && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCuratedPolity(polity.curatedPolityId!);
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-gold hover:bg-gold-light text-charcoal-950 font-serif font-bold text-xs flex items-center justify-center gap-2 transition-colors shadow"
            >
              <BookOpen className="w-4 h-4" />
              <span>Open Expanded Curated Civilization Dossier</span>
            </button>
          )}

          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-4">
              {extractText ? (
                <div className="p-4 rounded-xl bg-charcoal-950 border border-gold/30 space-y-2">
                  <h3 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider flex items-center gap-1.5">
                    <ScrollText className="w-3.5 h-3.5 text-gold" />
                    <span>Historical Background &amp; Significance</span>
                  </h3>
                  {summaryLine && (
                    <div className="text-xs text-amber-200/90 italic">{summaryLine}</div>
                  )}
                  <p className="text-xs sm:text-sm leading-relaxed text-parchment-100">{extractText}</p>
                </div>
              ) : dossiersLoading ? (
                <div className="p-4 rounded-xl bg-charcoal-950 border border-charcoal-800 text-xs text-gold/80 italic">
                  Loading historical dossier and primary repository records...
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-charcoal-950 border border-charcoal-800 text-xs text-parchment-400">
                  Detailed encyclopedic summary for this historical state is recorded primarily in specialized regional registers; inspect metadata and linked conflicts below.
                </div>
              )}

              <div className="p-3.5 rounded-xl bg-charcoal-950 border border-gold/25 text-xs flex items-start gap-2.5">
                <Shield className="w-4 h-4 text-gold shrink-0 mt-0.5" />
                <div>
                  <div className="font-serif font-bold text-[#E6EAF0]">
                    {flagIdentity.label} · <span className="text-parchment-300 font-normal">{flagIdentity.authenticityLabel}</span>
                  </div>
                  <div className="text-parchment-300 mt-0.5">{flagIdentity.historicalNote}</div>
                </div>
              </div>

              {curatedPolity && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-800">
                    <div className="text-[10px] uppercase font-serif text-[#E6EAF0] font-bold mb-1">Origins &amp; Foundation</div>
                    <p className="text-parchment-300 leading-relaxed">{curatedPolity.rise}</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-800">
                    <div className="text-[10px] uppercase font-serif text-[#E6EAF0] font-bold mb-1">Expansion &amp; Development</div>
                    <p className="text-parchment-300 leading-relaxed">{curatedPolity.expansion}</p>
                  </div>
                </div>
              )}

              {(dossier?.precededBy?.length || dossier?.succeededBy?.length) ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-800">
                    <div className="text-[10px] uppercase font-serif text-parchment-400 font-bold mb-1">
                      Preceded By / Foundations
                    </div>
                    <div className="text-parchment-100">
                      {dossier.precededBy.length > 0
                        ? dossier.precededBy.join(' · ')
                        : 'Not reliably documented'}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-800">
                    <div className="text-[10px] uppercase font-serif text-parchment-400 font-bold mb-1">
                      Succeeded By / Legacy States
                    </div>
                    <div className="text-parchment-100">
                      {dossier.succeededBy.length > 0
                        ? dossier.succeededBy.join(' · ')
                        : 'Not reliably documented'}
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          )}

          {/* TAB 2: TERRITORY */}
          {activeTab === 'territory' && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-800">
                  <div className="text-[10px] uppercase text-parchment-400 font-serif">Temporal Span</div>
                  <div className="text-parchment-100 font-semibold mt-1">
                    {astroToYearString(dossier?.startYear ?? polity.fromYear)} –{' '}
                    {astroToYearString(dossier?.endYear ?? polity.toYear)}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-800">
                  <div className="text-[10px] uppercase text-parchment-400 font-serif">Peak / Snapshot Extent</div>
                  <div className="text-parchment-100 font-semibold mt-1">
                    {dossier?.maxAreaKm2 || polity.areaKm2
                      ? `${Math.round(dossier?.maxAreaKm2 || polity.areaKm2 || 0).toLocaleString()} km²`
                      : 'Not reliably quantified'}
                    {dossier?.territoryHistory?.peakYear !== undefined
                      ? ` (${astroToYearString(dossier.territoryHistory.peakYear)})`
                      : ''}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-800">
                  <div className="text-[10px] uppercase text-parchment-400 font-serif">Recorded Capitals</div>
                  <div className="text-parchment-100 font-semibold mt-1">
                    {dossier?.capitals && dossier.capitals.length > 0
                      ? dossier.capitals.join(', ')
                      : curatedPolity?.capitalName || 'Not specified in authority index'}
                  </div>
                </div>
              </div>

              {dossier?.territoryHistory && (
                <div className="p-4 rounded-xl bg-charcoal-950 border border-gold/30 space-y-3">
                  <div className="text-[10px] uppercase font-serif text-[#E6EAF0] font-bold">
                    Cliopatria Spatial Evolution ({dossier.territoryHistory.snapshotCount} Mapped Intervals)
                  </div>
                  <p className="text-parchment-200 leading-relaxed">{dossier.territoryHistory.narrative}</p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {dossier.territoryHistory.timeline.map((pt, idx) => (
                      <div key={idx} className="p-2 rounded bg-charcoal-900 border border-charcoal-800">
                        <div className="font-mono text-[10px] text-gold">
                          {astroToYearString(pt.fromYear)}
                        </div>
                        <div className="text-parchment-100 font-semibold mt-0.5">
                          ~{pt.areaKm2.toLocaleString()} km²
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {isOttoman && ottomanData?.sampleTerritorialChanges?.length ? (
                <div className="p-4 rounded-xl bg-charcoal-950 border border-gold/30 space-y-2">
                  <div className="text-[10px] uppercase font-serif text-[#E6EAF0] font-bold">
                    Documented Territorial Gains &amp; Losses ({ottomanData.territorialChangesCount} total shifts · Padişahlar Atlası CC BY 4.0)
                  </div>
                  <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                    {ottomanData.sampleTerritorialChanges.slice(0, 24).map((tc, i) => (
                      <div
                        key={i}
                        className="p-2 rounded bg-charcoal-900 border border-charcoal-800 flex items-center justify-between gap-2"
                      >
                        <div>
                          <span className="font-mono text-gold mr-2">{tc.year} CE</span>
                          <span className="text-parchment-100 font-medium">{tc.region || 'Province'}</span>
                          {tc.reason && <span className="text-parchment-400 ml-2">— {tc.reason}</span>}
                        </div>
                        <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-charcoal-800 text-parchment-200 shrink-0">
                          {tc.action || 'change'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : !dossier?.territoryHistory ? (
                <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-800 text-parchment-300 leading-relaxed">
                  Cliopatria represents territorial extent across historical snapshot intervals; maximum extent is not assumed uniform across every year of existence. Use the main map timeline to observe border expansion and contraction across snapshots.
                </div>
              ) : null}
            </div>
          )}

          {/* TAB 3: RULERS & DYNASTIES */}
          {activeTab === 'rulers' && (
            <div className="space-y-2.5">
              {combinedRulers.length > 0 ? (
                combinedRulers.slice(0, 120).map((r, idx) => (
                  <div
                    key={r.id || idx}
                    className="p-3 rounded-xl bg-charcoal-950 border border-charcoal-800 flex items-start justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-serif font-bold text-parchment-100 flex items-center gap-1.5 flex-wrap">
                        {r.portraitType === 'sacred_calligraphy' || r.arabicCalligraphy ? (
                          <span
                            dir="rtl"
                            lang="ar"
                            style={{ fontFamily: "'Amiri', 'Noto Naskh Arabic', serif" }}
                            className="text-xs px-1.5 py-0.5 rounded bg-emerald-950 border border-gold/40 text-[#fae7a5]"
                          >
                            {r.arabicCalligraphy} {r.arabicHonorific || 'عليه السلام'}
                          </span>
                        ) : (
                          <Crown className="w-3.5 h-3.5 text-gold shrink-0" />
                        )}
                        <span>{r.name}</span>
                        {r.dynasty && (
                          <span className="text-[10px] font-normal px-1.5 py-0.5 rounded bg-charcoal-800 text-gold/80">
                            {r.dynasty}
                          </span>
                        )}
                      </div>
                      <div className="text-parchment-300 mt-0.5">{r.title}</div>
                      <div className="text-[11px] text-parchment-400 mt-0.5">
                        Reign: {r.from !== null ? astroToYearString(r.from) : '?'} –{' '}
                        {r.to !== null ? astroToYearString(r.to) : 'Present'}
                        {r.detail ? ` · ${r.detail}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {r.id && onOpenRuler && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenRuler(r.id!);
                          }}
                          className="px-2.5 py-1 rounded bg-charcoal-800 hover:bg-charcoal-700 text-gold border border-gold/30 text-[11px]"
                        >
                          Profile →
                        </button>
                      )}
                      {r.url && (
                        <a
                          href={r.url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] text-sky-300 hover:underline shrink-0 inline-flex items-center gap-1"
                        >
                          Source <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-4 rounded-xl bg-charcoal-950 border border-charcoal-800 text-xs text-parchment-400">
                  Chronological ruler list is not reliably linked in local WhoRuled or curated authority indexes for this specific polity ID.
                </div>
              )}
            </div>
          )}

          {/* TAB 4: WARS & BATTLES */}
          {activeTab === 'wars' && (
            <div className="space-y-4 text-xs">
              {combinedWars.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[10px] uppercase font-serif text-[#E6EAF0] font-bold">
                    Documented Wars &amp; Multi-Year Conflicts ({combinedWars.length})
                  </div>
                  {combinedWars.map((w) => (
                    <div
                      key={w.id}
                      className="p-3 rounded-xl bg-charcoal-950 border border-charcoal-800 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="font-serif font-bold text-white flex items-center gap-1.5">
                          <Swords className="w-3.5 h-3.5 text-red-400" />
                          <span>{w.name}</span>
                        </div>
                        <div className="text-parchment-400 mt-0.5">
                          {w.startYear !== null ? astroToYearString(w.startYear) : '?'} –{' '}
                          {w.endYear !== null ? astroToYearString(w.endYear) : '?'}
                          {w.side ? ` · ${w.side}` : ''}
                        </div>
                      </div>
                      {(w.isCurated && onOpenWar) || onOpenEnrichedWarById ? (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            if (w.isCurated && onOpenWar) onOpenWar(w.id);
                            else onOpenEnrichedWarById?.(w.id);
                          }}
                          className="px-2.5 py-1 rounded bg-charcoal-800 hover:bg-charcoal-700 text-gold border border-gold/30 shrink-0"
                        >
                          Inspect War →
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}

              {combinedBattles.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[10px] uppercase font-serif text-red-300 font-bold">
                    Linked Historical Battles ({combinedBattles.length})
                  </div>
                  {combinedBattles.map((b) => (
                    <div
                      key={b.id}
                      className="p-3 rounded-xl bg-charcoal-950 border border-charcoal-800 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="font-serif font-bold text-parchment-100 flex items-center gap-1.5">
                          <Swords className="w-3.5 h-3.5 text-amber-400" />
                          <span>{b.name}</span>
                        </div>
                        <div className="text-parchment-400 mt-0.5">
                          {astroToYearString(b.year)}
                          {b.location ? ` · ${b.location}` : ''}
                          {b.outcomeSummary ? ` · ${b.outcomeSummary}` : ''}
                        </div>
                      </div>
                      {(b.isCurated && onOpenBattle) || onOpenWikidataBattleById ? (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            if (b.isCurated && onOpenBattle) onOpenBattle(b.id);
                            else onOpenWikidataBattleById?.(b.qid || b.id);
                          }}
                          className="px-2.5 py-1 rounded bg-charcoal-800 hover:bg-charcoal-700 text-gold border border-gold/30 shrink-0"
                        >
                          Inspect Battle →
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}

              {combinedWars.length === 0 && combinedBattles.length === 0 && (
                <div className="p-4 rounded-xl bg-charcoal-950 border border-charcoal-800 text-parchment-400">
                  No major wars or battles matched this polity identifier directly in local authority records; check Major Events or search the War Registry in the sidebar.
                </div>
              )}
            </div>
          )}

          {/* TAB 5: MAJOR EVENTS */}
          {activeTab === 'events' && (
            <div className="space-y-2.5 text-xs">
              {combinedEvents.length > 0 ? (
                combinedEvents.slice(0, 50).map((ev, i) => (
                  <div
                    key={ev.id || i}
                    className="p-3 rounded-xl bg-charcoal-950 border border-charcoal-800 space-y-1 flex items-start justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-serif font-bold text-parchment-100 flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-gold shrink-0" />
                          <span>{ev.title}</span>
                        </span>
                        {ev.year !== null && (
                          <span className="font-mono text-gold shrink-0">
                            {astroToYearString(ev.year)}
                          </span>
                        )}
                      </div>
                      {ev.description && <p className="text-parchment-300 leading-relaxed mt-1">{ev.description}</p>}
                    </div>
                    {ev.id && onOpenEvent && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenEvent(ev.id!);
                        }}
                        className="px-2 py-1 rounded bg-charcoal-800 hover:bg-charcoal-700 text-gold border border-gold/30 shrink-0 text-[11px]"
                      >
                        Details →
                      </button>
                    )}
                  </div>
                ))
              ) : (
                <div className="p-4 rounded-xl bg-charcoal-950 border border-charcoal-800 text-parchment-400">
                  No dated polity events matched this record within the local event corpus.
                </div>
              )}
            </div>
          )}

          {/* TAB 6: CULTURE & GOVERNMENT */}
          {activeTab === 'culture' && (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-800">
                  <div className="text-[10px] uppercase font-serif text-[#E6EAF0] font-bold flex items-center gap-1 mb-1">
                    <Landmark className="w-3.5 h-3.5 text-gold" /> Government Type
                  </div>
                  <div className="text-parchment-100">
                    {dossier?.government?.length
                      ? dossier.government.join(' · ')
                      : curatedPolity?.type || 'Not reliably documented in authority index'}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-800">
                  <div className="text-[10px] uppercase font-serif text-[#E6EAF0] font-bold flex items-center gap-1 mb-1">
                    <Shield className="w-3.5 h-3.5 text-gold" /> Languages
                  </div>
                  <div className="text-parchment-100">
                    {dossier?.languages?.length
                      ? dossier.languages.join(' · ')
                      : curatedPolity?.culture.primaryLanguages.join(' · ') || 'Not reliably documented'}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-800">
                  <div className="text-[10px] uppercase font-serif text-[#E6EAF0] font-bold flex items-center gap-1 mb-1">
                    <Globe className="w-3.5 h-3.5 text-gold" /> Religions / Faiths
                  </div>
                  <div className="text-parchment-100">
                    {dossier?.religions?.length
                      ? dossier.religions.join(' · ')
                      : curatedPolity?.culture.religions.join(' · ') || 'Not reliably documented'}
                  </div>
                </div>
              </div>
              {curatedPolity && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-800">
                    <div className="text-[10px] uppercase font-serif text-[#E6EAF0] font-bold mb-1">Architecture &amp; Engineering</div>
                    <p className="text-parchment-300 leading-relaxed">{curatedPolity.culture.architecturalStyle}</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-800">
                    <div className="text-[10px] uppercase font-serif text-[#E6EAF0] font-bold mb-1">Society &amp; Administration</div>
                    <p className="text-parchment-300 leading-relaxed">{curatedPolity.culture.socialStructure}</p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 7: SOURCES & EXTERNAL IDENTIFIERS */}
          {activeTab === 'sources' && (
            <div className="space-y-4 text-xs">
              <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700 space-y-2">
                <h3 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5 text-gold" />
                  <span>Preserved External Identifiers (Cliopatria &amp; Linked Metadata)</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="p-2.5 rounded-lg bg-charcoal-900 border border-charcoal-800">
                    <div className="text-[10px] uppercase text-parchment-400">Record ID</div>
                    <div className="text-parchment-100 font-mono text-[11px] mt-0.5 break-all">
                      {polity.id}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-charcoal-900 border border-charcoal-800">
                    <div className="text-[10px] uppercase text-parchment-400">Wikidata QID</div>
                    <div className="text-parchment-100 mt-0.5">
                      {polity.wikidataId ? (
                        <a
                          href={`https://www.wikidata.org/wiki/${polity.wikidataId}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-sky-300 hover:underline inline-flex items-center gap-1"
                        >
                          {polity.wikidataId}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="text-parchment-500">Not linked in source</span>
                      )}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-charcoal-900 border border-charcoal-800">
                    <div className="text-[10px] uppercase text-parchment-400">
                      SeshatID (Cliopatria Metadata)
                    </div>
                    <div className="text-parchment-100 font-mono text-[11px] mt-0.5">
                      {polity.seshatId || <span className="text-parchment-500">Not recorded</span>}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-charcoal-900 border border-charcoal-800">
                    <div className="text-[10px] uppercase text-parchment-400">Wikipedia Authority</div>
                    <div className="text-parchment-100 mt-0.5">
                      {polity.wikipedia ? (
                        <a
                          href={`https://en.wikipedia.org/wiki/${encodeURIComponent(
                            polity.wikipedia.replace(/ /g, '_')
                          )}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-sky-300 hover:underline inline-flex items-center gap-1"
                        >
                          {polity.wikipedia}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="text-parchment-500">Not recorded</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {dossier?.sources && dossier.sources.length > 0 && (
                <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700 space-y-2">
                  <div className="font-serif font-bold text-[#E6EAF0] uppercase text-[11px]">
                    Source Attribution Registry ({dossier.sources.length})
                  </div>
                  <ul className="space-y-1.5">
                    {dossier.sources.map((src, i) => (
                      <li key={i} className="flex items-center justify-between gap-2 text-parchment-200 border-b border-charcoal-800/70 pb-1 last:border-none">
                        <span>{src.title}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-charcoal-800 text-gold shrink-0">
                          {src.license}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
