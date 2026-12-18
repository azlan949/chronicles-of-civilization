import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Crown,
  Swords,
  BookOpen,
  Scroll,
  Award,
  Calendar,
  ChevronRight,
  Globe,
  Shield,
  Users,
  ExternalLink,
  AlertTriangle,
  Loader2,
  CheckCircle2,
  Image as ImageIcon,
} from 'lucide-react';
import {
  PortraitClassification,
  Ruler,
  RulerDossier,
  RulerSummary,
} from '../../types';
import { POLITIES } from '../../data/polities';
import { WARS } from '../../data/wars';
import { BATTLES } from '../../data/battles';
import { EVENTS } from '../../data/events';
import { RULERS } from '../../data/rulers';
import { HISTORICAL_SOURCES } from '../../data/sources';
import { astroToYearString } from '../../utils/dateUtils';

interface RulerDetailModalProps {
  ruler?: Ruler | null;
  rulerSummary?: RulerSummary | null;
  loadedDossier?: RulerDossier | null;
  isLoadingDossier?: boolean;
  rulersIndex?: RulerSummary[];
  onClose: () => void;
  onOpenEntity: (polityId: string) => void;
  onOpenCliopatriaById?: (cliopatriaPolityId: string) => void;
  onOpenWar: (warId: string) => void;
  onOpenBattle: (battleId: string) => void;
  onOpenWikidataBattleById?: (battleId: string) => void;
  onOpenEvent?: (eventId: string) => void;
  onOpenRuler?: (rulerId: string) => void;
  onSelectYear?: (year: number) => void;
  onExploreIn3D?: (
    year: number,
    coords?: [number, number],
    zoom?: number,
    polityId?: string
  ) => void;
}

const PORTRAIT_BADGE_MAP: Record<PortraitClassification, { label: string; cls: string }> = {
  sacred_calligraphy: {
    label: 'Sacred Calligraphic Identity (Aniconic Tradition — No Figural Depiction)',
    cls: 'text-emerald-200 bg-emerald-950/60 border-gold/50',
  },
  contemporary_portrait: {
    label: 'Contemporary Historical Portrait / Photo',
    cls: 'text-emerald-300 bg-emerald-950/50 border-emerald-500/35',
  },
  sculpture_or_bust: {
    label: 'Historical Sculpture / Bust / Relief',
    cls: 'text-amber-300 bg-amber-950/50 border-amber-500/35',
  },
  coin_or_seal: {
    label: 'Contemporary Coinage / Royal Seal',
    cls: 'text-sky-300 bg-sky-950/50 border-sky-500/35',
  },
  later_depiction: {
    label: 'Later Historical Depiction',
    cls: 'text-violet-300 bg-violet-950/50 border-violet-500/35',
  },
  modern_reconstruction: {
    label: 'Modern Historical Reconstruction',
    cls: 'text-parchment-300 bg-charcoal-800 border-charcoal-600',
  },
  ai_generated: {
    label: 'Digital / Synthesized Illustration',
    cls: 'text-parchment-400 bg-charcoal-800 border-charcoal-700',
  },
  unavailable: {
    label: 'Portrait Unavailable (Sovereign Emblem Shown)',
    cls: 'text-parchment-400 bg-charcoal-800 border-charcoal-700',
  },
};

function findRulerByNameFragment(
  fragment?: string,
  indexList?: RulerSummary[]
): { id: string; name: string } | undefined {
  if (!fragment) return undefined;
  const q = fragment.split('(')[0].replace(/\s*ﷺ\s*/g, '').trim().toLowerCase();
  if (q.length < 4) return undefined;
  const curated = Object.values(RULERS).find((r) => {
    const names = [r.name, ...(r.alternativeNames || [])].map((n) =>
      n.replace(/\s*ﷺ\s*/g, '').toLowerCase()
    );
    return names.some((n) => n === q || n.includes(q) || q.includes(n.split('(')[0].trim()));
  });
  if (curated) return curated;
  if (!indexList || indexList.length === 0) return undefined;
  return indexList.find((r) => {
    const names = [r.name, ...(r.alternativeNames || [])].map((n) =>
      n.replace(/\s*ﷺ\s*/g, '').toLowerCase()
    );
    return names.some((n) => n === q || n.startsWith(`${q} (`));
  });
}

function formatYearRange(
  start?: number | null,
  end?: number | null,
  approx?: boolean,
  ongoing?: boolean
): string {
  if (start === undefined || start === null) {
    if (end !== undefined && end !== null) return `Until ${astroToYearString(end)}`;
    return 'Reign dates not reliably documented';
  }
  const s = `${approx ? 'c. ' : ''}${astroToYearString(start)}`;
  if (ongoing) return `${s} – Present`;
  if (end === undefined || end === null) return `${s} – ?`;
  return `${s} – ${approx ? 'c. ' : ''}${astroToYearString(end)}`;
}

export const RulerDetailModal: React.FC<RulerDetailModalProps> = ({
  ruler,
  rulerSummary,
  loadedDossier,
  isLoadingDossier = false,
  rulersIndex = [],
  onClose,
  onOpenEntity,
  onOpenCliopatriaById,
  onOpenWar,
  onOpenBattle,
  onOpenWikidataBattleById,
  onOpenEvent,
  onOpenRuler,
  onSelectYear,
  onExploreIn3D,
}) => {
  const activeId = loadedDossier?.id || ruler?.id || rulerSummary?.id || '';
  const scrollBodyRef = useRef<HTMLDivElement>(null);
  const rawPortraitUrl =
    loadedDossier?.portraitUrl || loadedDossier?.portrait?.url || rulerSummary?.portraitUrl || null;
  const [activePortraitSrc, setActivePortraitSrc] = useState<string | null>(rawPortraitUrl);
  const [triedOriginalPortrait, setTriedOriginalPortrait] = useState(false);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setActivePortraitSrc(rawPortraitUrl);
    setTriedOriginalPortrait(false);
    setImgError(false);
  }, [activeId, rawPortraitUrl]);

  useEffect(() => {
    if (scrollBodyRef.current) scrollBodyRef.current.scrollTop = 0;
  }, [activeId]);

  const name = loadedDossier?.name || ruler?.name || rulerSummary?.name || 'Historical Ruler';
  const nativeNames = loadedDossier?.nativeName || rulerSummary?.nativeName || [];
  const alternativeNames = Array.from(
    new Set([
      ...(ruler?.alternativeNames || []),
      ...(loadedDossier?.alternativeNames || rulerSummary?.alternativeNames || []),
    ])
  );
  const titles = loadedDossier?.titles || rulerSummary?.titles || [];
  const polityId = ruler?.polityId || loadedDossier?.polityId || rulerSummary?.polityId || '';
  const polity = POLITIES[polityId];
  const polityName =
    polity?.name || loadedDossier?.polityName || rulerSummary?.polityName || 'Historic Polity';
  const clioPolityIds =
    loadedDossier?.cliopatriaPolityIds || rulerSummary?.cliopatriaPolityIds || [];
  const dynasty = ruler?.dynasty || loadedDossier?.dynasty || rulerSummary?.dynasty;

  const reignStart =
    ruler?.reignStart ?? loadedDossier?.reignStart ?? rulerSummary?.reignStart ?? null;
  const reignEnd =
    ruler?.reignEnd ?? loadedDossier?.reignEnd ?? rulerSummary?.reignEnd ?? null;
  const reignApprox = Boolean(loadedDossier?.reignApprox ?? rulerSummary?.reignApprox);
  const reignOngoing = Boolean(loadedDossier?.reignOngoing ?? rulerSummary?.reignOngoing);
  const birthYear =
    ruler?.birthYear ?? loadedDossier?.birthYear ?? rulerSummary?.birthYear ?? null;
  const deathYear =
    ruler?.deathYear ?? loadedDossier?.deathYear ?? rulerSummary?.deathYear ?? null;

  const wikidataId = loadedDossier?.wikidataId || rulerSummary?.wikidataId || ruler?.wikidataId;
  const rulerCategory =
    ruler?.rulerCategory || loadedDossier?.rulerCategory || rulerSummary?.rulerCategory || 'monarch';
  const gender = loadedDossier?.gender || rulerSummary?.gender;
  const verificationStatus =
    loadedDossier?.verificationStatus ||
    rulerSummary?.verificationStatus ||
    (ruler ? 'Verified' : 'Unverified');

  const portraitMeta = loadedDossier?.portrait;
  const portraitUrl = activePortraitSrc;
  const isPropheticProfile =
    activeId === 'prophet_muhammad' ||
    rulerCategory === 'prophet_community_leader' ||
    loadedDossier?.portraitType === 'sacred_calligraphy' ||
    rulerSummary?.portraitType === 'sacred_calligraphy' ||
    ruler?.portraitType === 'sacred_calligraphy';
  const portraitType: PortraitClassification = isPropheticProfile
    ? 'sacred_calligraphy'
    : portraitUrl && !imgError
      ? portraitMeta?.type || rulerSummary?.portraitType || 'later_depiction'
      : 'unavailable';
  const portraitBadge = PORTRAIT_BADGE_MAP[portraitType] || PORTRAIT_BADGE_MAP.unavailable;
  const calligraphicName =
    loadedDossier?.arabicCalligraphy || rulerSummary?.arabicCalligraphy || ruler?.arabicCalligraphy || 'مُحَمَّدٌ';
  const calligraphicHonorific =
    loadedDossier?.arabicHonorific ||
    rulerSummary?.arabicHonorific ||
    ruler?.arabicHonorific ||
    (activeId === 'prophet_muhammad' ? 'ﷺ' : 'عليه السلام');

  const curatedSources = (ruler?.sources || [])
    .map((sId) => HISTORICAL_SOURCES[sId])
    .filter(Boolean);

  const relatedWars = useMemo(() => {
    const rLast = name.split(' ')[0].toLowerCase();
    return Object.values(WARS).filter((w) => {
      if (
        w.commanders.some(
          (c) =>
            (activeId && c.rulerId === activeId) ||
            (rLast.length > 3 && c.name.toLowerCase().includes(rLast))
        )
      ) {
        return true;
      }
      if (
        polity &&
        reignStart !== null &&
        reignEnd !== null &&
        w.combatants.some((c) => c.polityId === polity.id) &&
        w.startDate <= reignEnd &&
        w.endDate >= reignStart
      ) {
        return true;
      }
      return false;
    });
  }, [activeId, name, polity, reignStart, reignEnd]);

  const curatedRelatedBattles = useMemo(() => {
    if (!ruler && !polity) return [];
    const firstWord = name.split(' ')[0].toLowerCase();
    const rs = reignStart ?? -4000;
    const re = reignEnd ?? 2100;
    return Object.values(BATTLES)
      .filter((b) => {
        if (b.year < rs - 2 || b.year > re + 2) return false;
        if (ruler?.majorBattles.includes(b.id)) return true;
        if (polity && b.combatants.some((c) => c.polityId === polity.id)) return true;
        if (
          firstWord.length > 3 &&
          b.combatants.some((c) => c.commanders.some((cmd) => cmd.toLowerCase().includes(firstWord)))
        ) {
          return true;
        }
        return false;
      })
      .sort((a, b) => a.year - b.year);
  }, [ruler, polity, name, reignStart, reignEnd]);

  const dossierBattles = loadedDossier?.battleParticipation || [];

  const mergedMilitaryStats = useMemo(() => {
    let victories = 0;
    let defeats = 0;
    let disputedOrDraw = 0;
    const seenIds = new Set<string>();

    for (const db of dossierBattles) {
      seenIds.add(db.battleId);
      if (db.outcomeForRulerSide === 'Victory') victories += 1;
      else if (db.outcomeForRulerSide === 'Defeat') defeats += 1;
      else if (
        db.outcomeForRulerSide === 'Disputed' ||
        db.outcomeForRulerSide === 'Draw' ||
        db.outcomeForRulerSide === 'Inconclusive'
      ) {
        disputedOrDraw += 1;
      }
    }
    for (const b of curatedRelatedBattles) {
      if (seenIds.has(b.id)) continue;
      seenIds.add(b.id);
      if (
        b.outcome === 'Disputed' ||
        b.outcome === 'Inconclusive' ||
        b.outcome === 'Draw' ||
        b.outcome === 'Undetermined'
      ) {
        disputedOrDraw += 1;
      } else if (polity && b.winningSideId === polity.id) {
        victories += 1;
      } else if (polity && b.losingSideId === polity.id) {
        defeats += 1;
      }
    }
    return {
      victories: Math.max(victories, rulerSummary?.victoriesCount || 0),
      defeats: Math.max(defeats, rulerSummary?.defeatsCount || 0),
      disputedOrDraw: Math.max(disputedOrDraw, rulerSummary?.otherOutcomeCount || 0),
    };
  }, [dossierBattles, curatedRelatedBattles, polity, rulerSummary]);

  const relatedEvents = useMemo(() => {
    if (!polity && !ruler) return [];
    const rs = reignStart ?? -4000;
    const re = reignEnd ?? 2100;
    return Object.values(EVENTS)
      .filter(
        (ev) =>
          (activeId && ev.rulerIds?.includes(activeId)) ||
          (polity && ev.polityIds.includes(polity.id) && ev.year >= rs && ev.year <= re)
      )
      .sort((a, b) => a.year - b.year);
  }, [activeId, polity, ruler, reignStart, reignEnd]);

  const contemporaryRulers = useMemo(() => {
    if (reignStart === null) return [];
    const re = reignOngoing ? 2026 : (reignEnd ?? reignStart);
    if (rulersIndex.length > 0) {
      const sameReg = rulersIndex.filter(
        (r) =>
          r.id !== activeId &&
          r.reignStart !== null &&
          r.reignStart <= re &&
          (r.reignOngoing ? 2026 : (r.reignEnd ?? r.reignStart)) >= reignStart &&
          r.victoriesCount + (r.portraitUrl ? 1 : 0) > 0
      );
      return sameReg.slice(0, 8);
    }
    return Object.values(RULERS)
      .filter((r) => r.id !== activeId && r.reignStart <= re && r.reignEnd >= reignStart)
      .slice(0, 6)
      .map((r) => ({
        id: r.id,
        name: r.name,
        polityName: POLITIES[r.polityId]?.name || r.polityId,
      }));
  }, [rulersIndex, activeId, reignStart, reignEnd, reignOngoing]);

  const opposingFigures = useMemo(() => {
    const out: Array<{ name: string; polityName: string; polityId?: string; rulerId?: string }> = [];
    const seen = new Set<string>();
    const selfNames = new Set(
      [name, ...nativeNames, ...alternativeNames]
        .map((n) => n.replace(/\s*ﷺ\s*/g, '').replace(/^prophet\s+/i, '').trim().toLowerCase())
        .filter((n) => n.length >= 3)
    );
    for (const b of curatedRelatedBattles) {
      for (const c of b.combatants) {
        if (polityId && c.polityId === polityId) continue;
        for (const cmd of c.commanders) {
          const clean = cmd.replace(/[†*]+/g, '').trim();
          const k = clean.toLowerCase();
          if (!clean || seen.has(k)) continue;
          if (
            selfNames.has(k) ||
            (activeId === 'prophet_muhammad' &&
              (/^(prophet\s+)?muhammad$/i.test(k) ||
                c.polityId === 'first_islamic_state' ||
                /muslims of medina|early muslim/i.test(c.label)))
          ) {
            continue;
          }
          seen.add(k);
          const matchedR = findRulerByNameFragment(clean, rulersIndex);
          out.push({
            name: clean,
            polityName: c.label,
            polityId: c.polityId,
            rulerId: matchedR?.id,
          });
        }
      }
    }
    return out;
  }, [curatedRelatedBattles, polityId, activeId, name, nativeNames, alternativeNames, rulersIndex]);

  const predRulerCurated = useMemo(
    () => findRulerByNameFragment(ruler?.predecessor, rulersIndex),
    [ruler?.predecessor, rulersIndex]
  );
  const succRulerCurated = useMemo(
    () => findRulerByNameFragment(ruler?.successor, rulersIndex),
    [ruler?.successor, rulersIndex]
  );

  const predecessors: Array<{ name: string; rulerId?: string }> = useMemo(() => {
    if (loadedDossier?.predecessors?.length) return loadedDossier.predecessors;
    if (ruler?.predecessor) {
      return [{ name: ruler.predecessor, rulerId: predRulerCurated?.id }];
    }
    return [];
  }, [loadedDossier?.predecessors, ruler?.predecessor, predRulerCurated]);

  const successors: Array<{ name: string; rulerId?: string }> = useMemo(() => {
    if (loadedDossier?.successors?.length) return loadedDossier.successors;
    if (ruler?.successor) {
      return [{ name: ruler.successor, rulerId: succRulerCurated?.id }];
    }
    return [];
  }, [loadedDossier?.successors, ruler?.successor, succRulerCurated]);

  const reignTimeline = useMemo(() => {
    const rows: Array<{
      year: number;
      label: string;
      kind: 'reign' | 'battle' | 'event';
      refId?: string;
      isCuratedBattle?: boolean;
      roleTag?: string;
    }> = [];
    const distinctReigns: Array<{ startYear: number; endYear: number | null; ongoing?: boolean; title?: string; entryCircumstance?: string; exitCircumstance?: string }> = [];
    if (loadedDossier?.reigns?.length) {
      for (const rg of loadedDossier.reigns) {
        if (rg.startYear === null || rg.startYear === undefined) continue;
        // Skip coarse spanning summary entry when multiple specific reigns exist (e.g. 1444-1481 over 1444-1446 + 1451-1481)
        const coversSeparateReigns =
          loadedDossier.reigns.length > 1 &&
          rg.endYear !== null &&
          loadedDossier.reigns.some(
            (other) =>
              other !== rg &&
              other.startYear !== null &&
              other.endYear !== null &&
              other.startYear >= rg.startYear! &&
              other.endYear <= rg.endYear! &&
              other.endYear - other.startYear < rg.endYear! - rg.startYear! - 2
          );
        if (coversSeparateReigns) continue;
        const already = distinctReigns.find(
          (d) =>
            d.startYear === rg.startYear &&
            d.endYear === rg.endYear
        );
        if (!already) {
          distinctReigns.push({
            startYear: rg.startYear,
            endYear: rg.endYear,
            ongoing: rg.ongoing,
            title: rg.title,
            entryCircumstance: rg.entryCircumstance,
            exitCircumstance: rg.exitCircumstance,
          });
        }
      }
    }
    if (distinctReigns.length > 1) {
      distinctReigns.sort((a, b) => a.startYear - b.startYear);
      distinctReigns.forEach((rg, idx) => {
        const ordinal = idx === 0 ? 'First Reign' : idx === 1 ? 'Second Reign' : `Reign ${idx + 1}`;
        rows.push({
          year: rg.startYear,
          label: rg.entryCircumstance
            ? `${ordinal} Begins (${rg.entryCircumstance})`
            : `${ordinal} Begins${rg.title ? ` — ${rg.title}` : ''}`,
          kind: 'reign',
        });
        if (rg.endYear !== null && !rg.ongoing) {
          rows.push({
            year: rg.endYear,
            label: rg.exitCircumstance
              ? `${ordinal} Ends (${rg.exitCircumstance})`
              : `${ordinal} Ends`,
            kind: 'reign',
          });
        }
      });
    } else if (reignStart !== null) {
      rows.push({
        year: reignStart,
        label: loadedDossier?.reigns?.[0]?.entryCircumstance
          ? `Term / Accession (${loadedDossier.reigns[0].entryCircumstance})`
          : rulerCategory === 'political_leader'
          ? 'Assumed Office'
          : 'Accession / Start of Reign',
        kind: 'reign',
      });
    }
    const addedB = new Set<string>();
    for (const db of dossierBattles) {
      addedB.add(db.battleId);
      rows.push({
        year: db.year,
        label: `⚔ ${db.battleName} (${db.outcomeForRulerSide})`,
        kind: 'battle',
        refId: db.battleId,
        isCuratedBattle: Boolean(BATTLES[db.battleId]),
        roleTag: db.role === 'personal_commander' ? 'Cmdr' : undefined,
      });
    }
    for (const b of curatedRelatedBattles) {
      if (addedB.has(b.id)) continue;
      rows.push({
        year: b.year,
        label: `⚔ ${b.name}${b.outcome ? ` (${b.outcome})` : ''}`,
        kind: 'battle',
        refId: b.id,
        isCuratedBattle: true,
      });
    }
    for (const ev of relatedEvents) {
      rows.push({ year: ev.year, label: `★ ${ev.name}`, kind: 'event', refId: ev.id });
    }
    if (distinctReigns.length <= 1 && reignEnd !== null && !reignOngoing) {
      rows.push({
        year: reignEnd,
        label: loadedDossier?.reigns?.[0]?.exitCircumstance
          ? `End of Reign (${loadedDossier.reigns[0].exitCircumstance})`
          : 'End of Reign',
        kind: 'reign',
      });
    }
    return rows.sort((a, b) => a.year - b.year);
  }, [
    reignStart,
    reignEnd,
    reignOngoing,
    loadedDossier?.reigns,
    dossierBattles,
    curatedRelatedBattles,
    relatedEvents,
  ]);

  const reignMidpoint =
    reignStart !== null && reignEnd !== null
      ? Math.round((reignStart + (reignOngoing ? 2024 : reignEnd)) / 2)
      : reignStart ?? birthYear ?? null;

  const bioSections = loadedDossier?.biography;
  const legacyText =
    bioSections?.legacy ||
    ruler?.historicalLegacy ||
    loadedDossier?.shortSummary ||
    rulerSummary?.shortSummary;
  const hasRichBio = Boolean(
    bioSections?.summary ||
      bioSections?.earlyLife ||
      bioSections?.riseToPower ||
      bioSections?.reign ||
      bioSections?.achievements ||
      bioSections?.militaryCareer ||
      legacyText
  );

  const fatherRel = loadedDossier?.parents?.find((p) => p.relation === 'father');
  const motherRel = loadedDossier?.parents?.find((p) => p.relation === 'mother');
  const hasFamily = Boolean(
    fatherRel ||
      motherRel ||
      (loadedDossier?.spouses && loadedDossier.spouses.length > 0) ||
      (loadedDossier?.children && loadedDossier.children.length > 0)
  );

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-fadeIn select-none">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={name}
        className="w-full max-w-4xl max-h-[90vh] bg-charcoal-900 border border-gold/50 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header with Authenticated Portrait or Archival Crest */}
        <div className="p-4 sm:p-6 border-b border-charcoal-700 bg-charcoal-950 flex items-start justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            <div className="flex flex-col items-center shrink-0 gap-1">
              {isPropheticProfile ? (
                <div
                  className="w-24 h-28 sm:w-28 sm:h-32 rounded-xl border-2 border-gold flex flex-col items-center justify-center shadow-lg relative overflow-hidden bg-gradient-to-br from-[#07211b] via-[#0b2e26] to-[#08131a]"
                  title={`${name} — Traditional Aniconic Calligraphic Representation`}
                >
                  {/* Geometric Islamic star/octagram framing border (pure ornament, no figural imagery) */}
                  <svg
                    viewBox="0 0 100 116"
                    className="absolute inset-0 w-full h-full pointer-events-none opacity-35"
                    aria-hidden="true"
                  >
                    <rect x="6" y="6" width="88" height="104" rx="8" fill="none" stroke="#d4af37" strokeWidth="1.1" />
                    <rect x="11" y="11" width="78" height="94" rx="5" fill="none" stroke="#d4af37" strokeWidth="0.6" strokeDasharray="3 2" />
                    <polygon points="50,14 55,22 64,22 57,28 60,36 50,31 40,36 43,28 36,22 45,22" fill="none" stroke="#d4af37" strokeWidth="0.7" opacity="0.5" />
                  </svg>
                  <div
                    dir="rtl"
                    lang="ar"
                    style={{ fontFamily: "'Amiri', 'Noto Naskh Arabic', serif" }}
                    className="relative z-10 text-3xl sm:text-4xl font-bold text-[#fae7a5] tracking-normal drop-shadow-[0_2px_6px_rgba(212,175,55,0.45)] leading-none text-center px-1"
                  >
                    {calligraphicName}
                  </div>
                  <div
                    dir="rtl"
                    lang="ar"
                    style={{ fontFamily: "'Amiri', 'Noto Naskh Arabic', serif" }}
                    className={`relative z-10 text-gold font-semibold leading-none mt-1.5 ${
                      calligraphicHonorific.length > 3 ? 'text-base sm:text-lg' : 'text-xl sm:text-2xl'
                    }`}
                  >
                    {calligraphicHonorific}
                  </div>
                </div>
              ) : portraitUrl && !imgError ? (
                <img
                  src={portraitUrl}
                  alt={name}
                  referrerPolicy="no-referrer"
                  onError={() => {
                    if (!triedOriginalPortrait && portraitUrl) {
                      const m = portraitUrl.match(
                        /^(https:\/\/upload\.wikimedia\.org\/wikipedia\/commons)\/thumb\/([^/]+\/[^/]+\/[^/]+)\/\d+px-[^?]+$/
                      );
                      if (m && !/\.(svg|tiff?)$/i.test(m[2])) {
                        setTriedOriginalPortrait(true);
                        setActivePortraitSrc(`${m[1]}/${m[2]}`);
                        return;
                      }
                    }
                    setImgError(true);
                  }}
                  className="w-20 h-24 sm:w-24 sm:h-28 rounded-xl border-2 border-gold/60 object-cover shadow-lg bg-charcoal-900"
                />
              ) : (
                <div
                  className="w-20 h-24 sm:w-24 sm:h-28 rounded-xl border-2 flex flex-col items-center justify-center shadow-lg relative overflow-hidden"
                  style={{
                    borderColor: polity?.color || '#d4a353',
                    background: `radial-gradient(circle at 30% 30%, ${
                      polity?.color || '#d4a353'
                    }33, #0b0e14)`,
                  }}
                  title="Archival Sovereign Crest (no verified historical portrait available)"
                >
                  <Crown className="w-8 h-8 text-gold" />
                  <span className="text-[9px] uppercase tracking-wider text-parchment-300 font-serif mt-1 px-1 text-center truncate w-full">
                    {polityName.slice(0, 8)}
                  </span>
                </div>
              )}
              <span
                className={`text-[9px] px-1.5 py-0.5 rounded border text-center max-w-[7rem] leading-tight ${portraitBadge.cls}`}
                title={portraitBadge.label}
              >
                {isPropheticProfile ? (
                  'Calligraphy (Aniconic)'
                ) : (
                  <>
                    <ImageIcon className="w-2.5 h-2.5 inline mr-0.5" />
                    {portraitType === 'unavailable' ? 'Emblem' : portraitType.replace(/_/g, ' ')}
                  </>
                )}
              </span>
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 mb-1">
                <span className="text-[10px] uppercase font-serif tracking-wider px-2 py-0.5 rounded bg-charcoal-800 border border-gold/30 text-gold">
                  {rulerCategory === 'prophet_community_leader'
                    ? activeId === 'prophet_muhammad'
                      ? 'Prophet & Foundational Community Leader'
                      : 'Prophet & Sovereign Ruler'
                    : rulerCategory === 'political_leader'
                    ? 'Head of State / Political Leader'
                    : rulerCategory.replace(/_/g, ' ')}
                </span>
                {gender === 'female' && (
                  <span className="text-[10px] uppercase font-serif px-2 py-0.5 rounded bg-amber-950/50 border border-amber-400/40 text-amber-200">
                    Female Ruler
                  </span>
                )}
                <span
                  className={`text-[10px] px-2 py-0.5 rounded border inline-flex items-center gap-1 ${
                    verificationStatus === 'Verified'
                      ? 'text-emerald-300 bg-emerald-950/40 border-emerald-500/30'
                      : verificationStatus === 'Disputed'
                      ? 'text-amber-300 bg-amber-950/40 border-amber-500/30'
                      : 'text-parchment-300 bg-charcoal-800 border-charcoal-700'
                  }`}
                >
                  <CheckCircle2 className="w-3 h-3" />
                  {verificationStatus}
                </span>
                {wikidataId && (
                  <a
                    href={`https://www.wikidata.org/wiki/${wikidataId}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[10px] font-mono text-sky-300 hover:underline px-1.5 py-0.5 rounded bg-charcoal-900 border border-charcoal-700"
                  >
                    {wikidataId}
                  </a>
                )}
              </div>

              <h2 className="text-xl sm:text-2xl font-bold font-serif text-white leading-tight">
                {name}
              </h2>
              {isPropheticProfile && (
                <div className="mt-1">
                  <span
                    dir="rtl"
                    lang="ar"
                    style={{ fontFamily: "'Amiri', 'Noto Naskh Arabic', serif" }}
                    className="inline-block text-2xl sm:text-3xl font-bold text-[#fae7a5] leading-snug"
                  >
                    {calligraphicName} {calligraphicHonorific}
                  </span>
                </div>
              )}
              {nativeNames.length > 0 && (
                <div className="text-xs text-gold/80 mt-0.5">{nativeNames.join(' · ')}</div>
              )}
              {alternativeNames.length > 0 && (
                <div className="text-xs text-parchment-400 mt-0.5">
                  {alternativeNames.slice(0, 6).join(' • ')}
                </div>
              )}
              {titles.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {titles.slice(0, 4).map((t, i) => (
                    <span
                      key={i}
                      className="text-[10px] px-1.5 py-0.5 rounded bg-charcoal-800 text-parchment-200 border border-charcoal-700"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              )}

              <div className="flex items-center space-x-3 text-xs text-parchment-300 mt-2 flex-wrap gap-y-1">
                <span>
                  <strong>
                    {activeId === 'prophet_muhammad'
                      ? 'Medinan Leadership:'
                      : rulerCategory === 'political_leader'
                      ? 'Term in Office:'
                      : 'Reign:'}
                  </strong>{' '}
                  {loadedDossier?.reignDisplay ||
                    ruler?.reignDisplay ||
                    rulerSummary?.reignDisplay ||
                    formatYearRange(reignStart, reignEnd, reignApprox, reignOngoing)}
                </span>
                {(birthYear !== null || deathYear !== null) && (
                  <span className="text-parchment-400">
                    ({loadedDossier?.birthApprox ? 'c. ' : ''}
                    {birthYear !== null ? astroToYearString(birthYear) : '?'} –{' '}
                    {deathYear !== null ? astroToYearString(deathYear) : 'Living / ?'})
                  </span>
                )}
                {dynasty && (
                  <span>
                    <strong>{activeId === 'prophet_muhammad' ? 'Clan / Tribe:' : 'Dynasty:'}</strong> {dynasty}
                  </span>
                )}
                {polity ? (
                  <button
                    type="button"
                    onClick={() => onOpenEntity(polity.id)}
                    className="text-gold hover:underline cursor-pointer font-serif font-semibold"
                  >
                    {polity.name} →
                  </button>
                ) : clioPolityIds[0] && onOpenCliopatriaById ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenCliopatriaById(clioPolityIds[0]);
                    }}
                    className="text-gold hover:underline cursor-pointer font-serif font-semibold"
                  >
                    {polityName} →
                  </button>
                ) : (
                  <span className="text-parchment-200 font-serif font-semibold">{polityName}</span>
                )}
              </div>

              {/* 3D & Timeline Action Hooks */}
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                {reignMidpoint !== null && onExploreIn3D && (
                  <button
                    type="button"
                    onClick={() => {
                      const focusCoords: [number, number] | undefined =
                        polity?.capitalCoords || (isPropheticProfile ? [24.4672, 39.6111] : undefined);
                      onExploreIn3D(reignMidpoint, focusCoords, 4.2, polity?.id);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-gold text-charcoal-950 font-serif font-bold text-xs hover:bg-gold-light shadow"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>
                      Explore {rulerCategory === 'political_leader' ? 'Era' : 'Reign'} on 3D Globe ({astroToYearString(reignMidpoint)})
                    </span>
                  </button>
                )}
                {reignMidpoint !== null && !onExploreIn3D && onSelectYear && (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectYear(reignMidpoint);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 border border-gold/40 text-xs text-gold font-serif"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Jump Timeline ({astroToYearString(reignMidpoint)})</span>
                  </button>
                )}
                {loadedDossier?.wikipediaUrl && (
                  <a
                    href={loadedDossier.wikipediaUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 border border-charcoal-700 text-[11px] text-sky-300"
                  >
                    <span>Wikipedia</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close ruler details"
            className="p-1.5 rounded-lg text-parchment-400 hover:text-parchment-50 hover:bg-charcoal-800 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div ref={scrollBodyRef} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 text-xs sm:text-sm text-parchment-200 select-text">
          {isLoadingDossier && (
            <div className="p-3 rounded-xl bg-charcoal-950 border border-gold/30 flex items-center gap-2 text-xs text-gold">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Loading full archival biography, family genealogy, battle history &amp; citations...</span>
            </div>
          )}

          {/* Honest Portrait Provenance / Aniconic Tradition Strip */}
          {isPropheticProfile ? (
            <div className="p-3 rounded-xl border text-[11px] flex flex-wrap items-center justify-between gap-2 text-emerald-200 bg-emerald-950/40 border-gold/45">
              <div>
                <strong>Visual Tradition:</strong> Respectful Calligraphic Representation (Aniconic Tradition — no portrait, illustration, or visual human depiction of {name} is shown).
              </div>
            </div>
          ) : (
            portraitUrl &&
            !imgError && (
              <div
                className={`p-3 rounded-xl border text-[11px] flex flex-wrap items-center justify-between gap-2 ${portraitBadge.cls}`}
              >
                <div>
                  <strong>Visual Classification:</strong> {portraitBadge.label}
                  {portraitMeta?.creator ? ` · Creator/Attributed: ${portraitMeta.creator}` : ''}
                  {portraitMeta?.dateOriginal ? ` · Date: ${portraitMeta.dateOriginal}` : ''}
                  {portraitMeta?.license ? ` · License: ${portraitMeta.license}` : ''}
                </div>
                {portraitMeta?.sourceUrl && (
                  <a
                    href={portraitMeta.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 underline hover:opacity-80 shrink-0"
                  >
                    Commons Source <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            )
          )}

          {/* Dynastic Succession & Seat Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700 text-xs">
            <div>
              <div className="text-[10px] text-parchment-400 uppercase font-serif">
                Predecessor(s)
              </div>
              {predecessors.length > 0 ? (
                <div className="flex flex-col gap-0.5 mt-0.5">
                  {predecessors.map((pr, idx) =>
                    pr.rulerId && onOpenRuler ? (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => onOpenRuler(pr.rulerId!)}
                        className="font-semibold text-gold hover:underline text-left"
                      >
                        {pr.name} →
                      </button>
                    ) : (
                      <div key={idx} className="font-semibold text-parchment-100">
                        {pr.name}
                      </div>
                    )
                  )}
                </div>
              ) : (
                <div className="text-parchment-400 italic mt-0.5">Not reliably documented</div>
              )}
            </div>

            <div>
              <div className="text-[10px] text-parchment-400 uppercase font-serif">
                Successor(s)
              </div>
              {successors.length > 0 ? (
                <div className="flex flex-col gap-0.5 mt-0.5">
                  {successors.map((sc, idx) =>
                    sc.rulerId && onOpenRuler ? (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => onOpenRuler(sc.rulerId!)}
                        className="font-semibold text-gold hover:underline text-left"
                      >
                        {sc.name} →
                      </button>
                    ) : (
                      <div key={idx} className="font-semibold text-parchment-100">
                        {sc.name}
                      </div>
                    )
                  )}
                </div>
              ) : (
                <div className="text-parchment-400 italic mt-0.5">Not reliably documented</div>
              )}
            </div>

            <div>
              <div className="text-[10px] text-parchment-400 uppercase font-serif">
                Seat / Birth &amp; Death
              </div>
              <div className="font-semibold text-parchment-100 mt-0.5">
                {ruler?.capital || loadedDossier?.capital || polity?.capitalName || polityName}
              </div>
              {(loadedDossier?.birthPlace || loadedDossier?.deathPlace) && (
                <div className="text-[10px] text-parchment-400 mt-0.5">
                  {loadedDossier.birthPlace ? `Born: ${loadedDossier.birthPlace}` : ''}
                  {loadedDossier.birthPlace && loadedDossier.deathPlace ? ' · ' : ''}
                  {loadedDossier.deathPlace ? `Died: ${loadedDossier.deathPlace}` : ''}
                </div>
              )}
            </div>
          </div>

          {/* Family & Dynastic Relations (when documented in Dossier) */}
          {hasFamily && loadedDossier && (
            <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700 space-y-2 text-xs">
              <h4 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-gold" />
                <span>Family &amp; Dynastic Genealogy</span>
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {fatherRel && (
                  <div>
                    <span className="text-parchment-400">Father: </span>
                    {fatherRel.rulerId && onOpenRuler ? (
                      <button
                        type="button"
                        onClick={() => onOpenRuler(fatherRel.rulerId!)}
                        className="text-gold hover:underline font-medium"
                      >
                        {fatherRel.name} →
                      </button>
                    ) : (
                      <span className="text-parchment-100">{fatherRel.name}</span>
                    )}
                  </div>
                )}
                {motherRel && (
                  <div>
                    <span className="text-parchment-400">Mother: </span>
                    {motherRel.rulerId && onOpenRuler ? (
                      <button
                        type="button"
                        onClick={() => onOpenRuler(motherRel.rulerId!)}
                        className="text-gold hover:underline font-medium"
                      >
                        {motherRel.name} →
                      </button>
                    ) : (
                      <span className="text-parchment-100">{motherRel.name}</span>
                    )}
                  </div>
                )}
                {loadedDossier.spouses && loadedDossier.spouses.length > 0 && (
                  <div>
                    <span className="text-parchment-400">Spouse(s): </span>
                    <span className="inline-flex flex-wrap gap-1.5">
                      {loadedDossier.spouses.map((sp, i) =>
                        sp.rulerId && onOpenRuler ? (
                          <button
                            key={i}
                            type="button"
                            onClick={() => onOpenRuler(sp.rulerId!)}
                            className="text-gold hover:underline"
                          >
                            {sp.name}
                            {i < loadedDossier.spouses!.length - 1 ? ',' : ''}
                          </button>
                        ) : (
                          <span key={i} className="text-parchment-100">
                            {sp.name}
                            {i < loadedDossier.spouses!.length - 1 ? ',' : ''}
                          </span>
                        )
                      )}
                    </span>
                  </div>
                )}
                {loadedDossier.children && loadedDossier.children.length > 0 && (
                  <div>
                    <span className="text-parchment-400">Children: </span>
                    <span className="inline-flex flex-wrap gap-1.5">
                      {loadedDossier.children.map((ch, i) =>
                        ch.rulerId && onOpenRuler ? (
                          <button
                            key={i}
                            type="button"
                            onClick={() => onOpenRuler(ch.rulerId!)}
                            className="text-gold hover:underline"
                          >
                            {ch.name}
                            {i < loadedDossier.children!.length - 1 ? ',' : ''}
                          </button>
                        ) : (
                          <span key={i} className="text-parchment-100">
                            {ch.name}
                            {i < loadedDossier.children!.length - 1 ? ',' : ''}
                          </span>
                        )
                      )}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Multiple Reign Spells (non-consecutive terms / multiple titles) */}
          {loadedDossier?.reigns && loadedDossier.reigns.length > 1 && (
            <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700 space-y-2 text-xs">
              <h4 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider">
                Documented Reigns &amp; Offices Held ({loadedDossier.reigns.length})
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {loadedDossier.reigns.map((rg, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-lg bg-charcoal-900 border border-charcoal-800"
                  >
                    <div className="font-semibold text-parchment-100">
                      {rg.title || 'Reign'} — {rg.polityName}
                    </div>
                    <div className="text-[11px] text-gold mt-0.5">
                      {formatYearRange(rg.startYear, rg.endYear, rg.approximate, rg.ongoing)}
                    </div>
                    {(rg.entryCircumstance || rg.exitCircumstance || rg.notes) && (
                      <div className="text-[10px] text-parchment-400 mt-0.5">
                        {[
                          rg.entryCircumstance ? `Entry: ${rg.entryCircumstance}` : null,
                          rg.exitCircumstance ? `Exit: ${rg.exitCircumstance}` : null,
                          rg.notes,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Documented Military Record */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="p-2.5 rounded-xl bg-charcoal-950 border border-emerald-500/30">
              <div className="text-[10px] uppercase text-emerald-300 font-serif">
                Documented Victories
              </div>
              <div className="text-lg font-serif font-bold text-emerald-200 mt-0.5">
                {mergedMilitaryStats.victories}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-charcoal-950 border border-red-500/30">
              <div className="text-[10px] uppercase text-red-300 font-serif">
                Documented Defeats
              </div>
              <div className="text-lg font-serif font-bold text-red-200 mt-0.5">
                {mergedMilitaryStats.defeats}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-charcoal-950 border border-amber-500/30">
              <div className="text-[10px] uppercase text-amber-300 font-serif">
                Disputed / Inconclusive
              </div>
              <div className="text-lg font-serif font-bold text-amber-200 mt-0.5">
                {mergedMilitaryStats.disputedOrDraw}
              </div>
            </div>
          </div>

          {/* Structured Non-Template Historical Biography */}
          <div className="p-4 rounded-xl bg-charcoal-950 border border-charcoal-700 space-y-3">
            <h4 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider flex items-center gap-1.5">
              <Award className="w-4 h-4 text-gold" />
              <span>Historical Biography &amp; Legacy</span>
            </h4>
            {!hasRichBio ? (
              <p className="text-xs text-parchment-400 italic">
                Extended multi-paragraph narrative is not available in locally cached archival datasets for this ruler; verified reign dates, titles, and cited primary records appear above and below.
              </p>
            ) : (
              <div className="space-y-2.5 leading-relaxed text-parchment-200 text-xs sm:text-sm">
                {bioSections?.summary && <p>{bioSections.summary}</p>}
                {bioSections?.earlyLife && (
                  <div>
                    <div className="text-[10px] uppercase font-serif text-[#E6EAF0] font-semibold tracking-wider mb-0.5">
                      Early Life &amp; Origin
                    </div>
                    <p>{bioSections.earlyLife}</p>
                  </div>
                )}
                {bioSections?.riseToPower && (
                  <div>
                    <div className="text-[10px] uppercase font-serif text-[#E6EAF0] font-semibold tracking-wider mb-0.5">
                      {isPropheticProfile ? 'Beginning of Revelation & Early Makkan Period' : 'Rise to Power & Accession'}
                    </div>
                    <p>{bioSections.riseToPower}</p>
                  </div>
                )}
                {bioSections?.reign && (
                  <div>
                    <div className="text-[10px] uppercase font-serif text-[#E6EAF0] font-semibold tracking-wider mb-0.5">
                      {isPropheticProfile ? 'Community Leadership & Constitution of Madinah' : 'Reign & Administration'}
                    </div>
                    <p className="whitespace-pre-line">{bioSections.reign}</p>
                  </div>
                )}
                {bioSections?.achievements && (
                  <div>
                    <div className="text-[10px] uppercase font-serif text-[#E6EAF0] font-semibold tracking-wider mb-0.5">
                      {isPropheticProfile ? 'Farewell Pilgrimage, Institutions & Passing' : 'Achievements & Patronage'}
                    </div>
                    <p>{bioSections.achievements}</p>
                  </div>
                )}
                {bioSections?.militaryCareer && (
                  <div>
                    <div className="text-[10px] uppercase font-serif text-[#E6EAF0] font-semibold tracking-wider mb-0.5">
                      Military Campaigns
                    </div>
                    <p>{bioSections.militaryCareer}</p>
                  </div>
                )}
                {legacyText && legacyText !== bioSections?.summary && (
                  <div>
                    <div className="text-[10px] uppercase font-serif text-[#E6EAF0] font-semibold tracking-wider mb-0.5">
                      Historical Legacy &amp; Assessment
                    </div>
                    <p>{legacyText}</p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Disputed Chronology / Historiographical Caveats */}
          {loadedDossier?.disputes && loadedDossier.disputes.length > 0 && (
            <div className="p-3.5 rounded-xl bg-amber-950/20 border border-amber-500/35 space-y-1.5 text-xs">
              <div className="font-serif font-bold uppercase text-[#E6EAF0] tracking-wider flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-300" />
                <span>Chronological Uncertainty &amp; Historiographical Disagreements</span>
              </div>
              <ul className="space-y-1 text-parchment-200 pl-4 list-disc">
                {loadedDossier.disputes.map((disp, idx) => (
                  <li key={idx}>{disp}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Interactive Chronological Reign Timeline */}
          {reignTimeline.length > 0 && (
            <div className="p-4 rounded-xl bg-charcoal-950 border border-charcoal-700 space-y-2">
              <h4 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-gold" />
                <span>Interactive Reign Timeline</span>
              </h4>
              <div className="space-y-1.5 border-l-2 border-gold/30 pl-3 ml-1">
                {reignTimeline.slice(0, 30).map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[11px] text-gold shrink-0 w-20">
                        {astroToYearString(item.year)}
                      </span>
                      {item.kind === 'battle' && item.refId ? (
                        <button
                          type="button"
                          onClick={() => {
                            if (item.isCuratedBattle) {
                              onClose();
                              onOpenBattle(item.refId!);
                            } else if (onOpenWikidataBattleById) {
                              onClose();
                              onOpenWikidataBattleById(item.refId!);
                            }
                          }}
                          className="text-parchment-100 hover:text-gold text-left truncate underline decoration-gold/30"
                        >
                          {item.label}
                          {item.roleTag ? ` [${item.roleTag}]` : ''}
                        </button>
                      ) : item.kind === 'event' && item.refId && onOpenEvent ? (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenEvent(item.refId!);
                          }}
                          className="text-parchment-100 hover:text-gold text-left truncate underline decoration-gold/30"
                        >
                          {item.label}
                        </button>
                      ) : (
                        <span className="text-parchment-300 font-medium">{item.label}</span>
                      )}
                    </div>
                    {onSelectYear && (
                      <button
                        type="button"
                        onClick={() => {
                          onSelectYear(item.year);
                          onClose();
                        }}
                        className="text-[10px] text-sky-300 hover:underline shrink-0"
                      >
                        View Year
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Major Institutional & Legal Reforms */}
          {ruler && ruler.majorReforms.length > 0 && (
            <div className="p-4 rounded-xl bg-charcoal-950 border border-charcoal-700">
              <h4 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider mb-2 flex items-center gap-1.5">
                <Scroll className="w-4 h-4 text-gold" />
                <span>Major Reforms &amp; State Initiatives</span>
              </h4>
              <ul className="text-xs text-parchment-300 space-y-1.5 pl-4 list-disc">
                {ruler.majorReforms.map((reform, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {reform}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Contemporary Rulers & Opposing Commanders */}
          {(contemporaryRulers.length > 0 || opposingFigures.length > 0) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {contemporaryRulers.length > 0 && (
                <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700 space-y-2">
                  <h4 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-gold" />
                    <span>Contemporary Rulers</span>
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {contemporaryRulers.map((cr) => (
                      <button
                        key={cr.id}
                        type="button"
                        onClick={() => onOpenRuler?.(cr.id)}
                        className="px-2 py-1 rounded bg-charcoal-900 border border-charcoal-800 hover:border-gold/50 text-[11px] text-parchment-200 transition-colors"
                      >
                        {cr.name} ({cr.polityName})
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {opposingFigures.length > 0 && (
                <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700 space-y-2">
                  <h4 className="font-serif font-bold text-xs uppercase text-red-400 tracking-wider flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-red-400" />
                    <span>Opposing Commanders &amp; Rivals</span>
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {opposingFigures.slice(0, 6).map((op, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => {
                          if (op.rulerId && onOpenRuler) onOpenRuler(op.rulerId);
                          else if (op.polityId && POLITIES[op.polityId]) onOpenEntity(op.polityId);
                        }}
                        className="px-2 py-1 rounded bg-charcoal-900 border border-charcoal-800 hover:border-red-400/50 text-[11px] text-parchment-200 transition-colors"
                      >
                        {op.name} ({op.polityName})
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Connected Wars */}
          {relatedWars.length > 0 && (
            <div className="p-4 rounded-xl bg-charcoal-950 border border-charcoal-700 space-y-2">
              <h4 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider flex items-center gap-1.5">
                <Swords className="w-4 h-4 text-red-400" />
                <span>Associated Wars &amp; Military Campaigns ({relatedWars.length})</span>
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {relatedWars.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenWar(w.id);
                    }}
                    className="p-2.5 rounded-lg bg-charcoal-900 border border-charcoal-800 hover:border-red-400/50 text-left flex items-center justify-between gap-2 text-xs transition-colors"
                  >
                    <span className="font-semibold text-parchment-100 truncate">{w.name}</span>
                    <ChevronRight className="w-3.5 h-3.5 text-parchment-400 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Sources */}
          {(curatedSources.length > 0 || (loadedDossier?.sources && loadedDossier.sources.length > 0)) && (
            <div>
              <div className="text-[10px] uppercase font-serif text-[#E6EAF0] font-bold mb-1.5 flex items-center gap-1">
                <BookOpen className="w-3.5 h-3.5 text-gold/70" />
                <span>Documented Historical &amp; Research Sources</span>
              </div>
              <ul className="text-xs text-parchment-300 space-y-1.5 pl-4 list-disc">
                {curatedSources.map((s) => (
                  <li key={s.id}>
                    <strong>{s.title}</strong> — {s.author} ({s.publication || s.institution})
                  </li>
                ))}
                {(loadedDossier?.sources || []).map((ds, i) => (
                  <li key={`${ds.id}_${i}`}>
                    <strong>{ds.title}</strong>
                    {ds.authorOrInstitution ? ` — ${ds.authorOrInstitution}` : ''}
                    {ds.license ? ` [${ds.license}]` : ''}
                    {ds.sourceLevel ? ` (Tier L${ds.sourceLevel})` : ''}
                    {ds.url && (
                      <>
                        {' '}
                        <a
                          href={ds.url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-sky-300 hover:underline inline-flex items-center gap-0.5"
                        >
                          Source <ExternalLink className="w-3 h-3" />
                        </a>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
