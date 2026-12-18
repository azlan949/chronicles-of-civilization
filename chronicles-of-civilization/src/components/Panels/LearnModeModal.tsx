import React, { useMemo, useState } from 'react';
import {
  X,
  BookOpen,
  ChevronRight,
  ChevronLeft,
  Compass,
  Sparkles,
  Castle,
  Swords,
  Crown,
  Landmark,
  Clock,
  Search,
  ExternalLink,
  MapPin,
  ScrollText,
  GraduationCap,
} from 'lucide-react';
import { LEARN_MODULES } from '../../data/learnModules';
import { POLITIES } from '../../data/polities';
import { WARS } from '../../data/wars';
import { BATTLES } from '../../data/battles';
import { RULERS } from '../../data/rulers';
import { EVENTS } from '../../data/events';
import { CAPITALS } from '../../data/capitals';
import { HISTORICAL_SOURCES } from '../../data/sources';
import {
  AncientPlace,
  CliopatriaPolityMeta,
  EnrichedWarRecord,
  LearnModule,
  Polity,
  War,
  Battle,
  Ruler,
  HistoricalEvent,
  CapitalCity,
} from '../../types';
import { astroToYearString } from '../../utils/dateUtils';

type LearnCategory =
  | 'all'
  | 'civilizations'
  | 'periods'
  | 'conflicts'
  | 'rulers'
  | 'cities'
  | 'discoveries';

interface TopicChronologyItem {
  year: number;
  dateLabel: string;
  label: string;
  detail: string;
  targetType?: 'entity' | 'battle' | 'war' | 'ruler' | 'event' | 'capital';
  targetId?: string;
}

interface LearnTopic {
  id: string;
  category: Exclude<LearnCategory, 'all'>;
  title: string;
  subtitle: string;
  periodLabel: string;
  startYear: number;
  endYear?: number;
  regionLabel: string;
  coords?: [number, number];
  introduction: string;
  background?: string;
  chronology: TopicChronologyItem[];
  significance?: string;
  relatedPolities: string[];
  relatedRulers: string[];
  relatedWars: string[];
  relatedBattles: string[];
  relatedCapitals: string[];
  relatedEvents: string[];
  sourceIds: string[];
}

interface LearnModeModalProps {
  onClose: () => void;
  onApplyStep: (
    year: number,
    coords?: [number, number],
    zoom?: number,
    polityIds?: string[]
  ) => void;
  onOpenEntity?: (polityId: string) => void;
  onOpenBattle?: (battleId: string) => void;
  onOpenWar?: (warId: string) => void;
  onOpenEnrichedWar?: (war: EnrichedWarRecord) => void;
  onOpenRuler?: (rulerId: string) => void;
  onOpenEvent?: (eventId: string) => void;
  onOpenCapital?: (capitalId: string) => void;
  cliopatriaPolities?: CliopatriaPolityMeta[];
  ancientPlaces?: AncientPlace[];
  enrichedWars?: EnrichedWarRecord[];
}

const PERIOD_CHAPTERS: Array<{
  id: string;
  title: string;
  subtitle: string;
  startYear: number;
  endYear: number;
  intro: string;
  background: string;
  significance: string;
  regionLabel: string;
  coords: [number, number];
  sourceIds: string[];
}> = [
  {
    id: 'period_classical',
    title: 'Classical Antiquity & Imperial Emergence',
    subtitle: 'City-states, early bureaucratic empires, and transcontinental Silk Road foundations',
    startYear: -550,
    endYear: 220,
    regionLabel: 'Mediterranean, Near East, South Asia & East Asia',
    coords: [35.0, 48.0],
    intro:
      'Between roughly 550 BCE and 220 CE, agrarian states across Afro-Eurasia consolidated into expansive empires—the Achaemenid, Macedonian Hellenistic kingdoms, Roman Republic and Principate, Maurya and Kushan spheres, and Qin-Han dynasties—creating enduring legal, architectural, and philosophical traditions.',
    background:
      'Iron-age metallurgy, coinage, institutionalized taxation, and provincial road systems enabled rulers to govern multi-ethnic territories across thousands of kilometers while intensifying trade links across Eurasia and the Indian Ocean.',
    significance:
      'Laid legal, religious, administrative, and infrastructural baselines that persisted in successor civilizations for over a millennium.',
    sourceIds: ['cambridge_ancient_hist', 'seshat_cliopatria', 'britannica_academic'],
  },
  {
    id: 'period_late_antiquity_early_medieval',
    title: 'Late Antiquity & Early Medieval Reordering',
    subtitle: 'Imperial transformations, Caliphates, Tang cosmopolitanism, and steppe confederations',
    startYear: 221,
    endYear: 950,
    regionLabel: 'Afro-Eurasia',
    coords: [33.3, 44.4],
    intro:
      'From the fracturing of the Western Roman and Han empires to the zenith of the Tang Dynasty, Eastern Roman (Byzantine) Empire, Sasanian Persia, and the Rashidun–Abbasid Caliphates, this period reshaped religious geography and Eurasian commerce.',
    background:
      'Steppe confederation migrations, imperial succession crises, and institutional adoption of universalizing faiths reorganized Mediterranean, Near Eastern, and East Asian sovereignty.',
    significance:
      'Forged the Golden Age of Islamic scholarship in Baghdad, preserved Roman legal traditions in Constantinople, and saw Tang–Song technological innovations spread westward.',
    sourceIds: ['cambridge_medieval_hist', 'oxford_byzantine_dict', 'seshat_cliopatria'],
  },
  {
    id: 'period_high_medieval',
    title: 'The Medieval World & Trans-Eurasian Synthesis',
    subtitle: 'Pax Mongolica, Song maritime commerce, Crusades, Mali & Southeast Asian Kingdoms',
    startYear: 951,
    endYear: 1453,
    regionLabel: 'Global & Trans-Eurasian',
    coords: [47.2, 102.8],
    intro:
      'Between the mid-10th and mid-15th centuries, intensive agricultural expansion, the rise of the Mongol Empire, Song economic commercialization, West African savanna empires such as Mali, and gunpowder-era sieges reshaped world power.',
    background:
      'Competing imperial networks clashed over Levantine, Anatolian, and Steppe frontiers before the Mongol unification created unprecedented transcontinental connectivity alongside devastating plague transmission.',
    significance:
      'Culminated in the 1453 Ottoman conquest of Constantinople and accelerated Afro-Eurasian technological exchanges in printing, navigation, and siege artillery.',
    sourceIds: ['cambridge_medieval_hist', 'seshat_cliopatria', 'oxford_byzantine_dict'],
  },
  {
    id: 'period_early_modern',
    title: 'Early Modern Gunpowder Empires & Oceanic Networks',
    subtitle: 'Age of Exploration, Gunpowder Empires, Constitutional Transitions & Global Trade',
    startYear: 1454,
    endYear: 1815,
    regionLabel: 'Global Maritime & Continental',
    coords: [41.0, 28.9],
    intro:
      'Marking the integration of Old and New World maritime routes, this era encompassed the Ottoman, Safavid, and Mughal Gunpowder Empires, Ming–Qing China, Iberian and Dutch oceanic empires, and revolutions culminating in the Napoleonic Wars.',
    background:
      'Ocean-going caravels, silver circulation between the Americas, Europe, and Ming China, and centralized artillery bureaucracies redrew global wealth and balance of power.',
    significance:
      'Established worldwide maritime interdependence, early modern scientific inquiry, and the diplomatic Congress system of 1815.',
    sourceIds: ['cambridge_modern_hist', 'britannica_academic', 'war_atlas_data'],
  },
];

const CATEGORY_TABS: Array<{ id: LearnCategory; label: string; icon: React.ReactNode }> = [
  { id: 'all', label: 'All Topics', icon: <BookOpen className="w-3.5 h-3.5" /> },
  { id: 'civilizations', label: 'Empires & States', icon: <Castle className="w-3.5 h-3.5" /> },
  { id: 'periods', label: 'Historical Periods', icon: <Clock className="w-3.5 h-3.5" /> },
  { id: 'conflicts', label: 'Wars & Battles', icon: <Swords className="w-3.5 h-3.5" /> },
  { id: 'rulers', label: 'Rulers & Dynasties', icon: <Crown className="w-3.5 h-3.5" /> },
  { id: 'cities', label: 'Ancient Cities & Capitals', icon: <Landmark className="w-3.5 h-3.5" /> },
  { id: 'discoveries', label: 'Discoveries, Culture & Law', icon: <ScrollText className="w-3.5 h-3.5" /> },
];

function buildLearnTopics(): LearnTopic[] {
  const topics: LearnTopic[] = [];

  // 1. Historical Period Chapters (derived dynamically from normalized datasets)
  for (const ch of PERIOD_CHAPTERS) {
    const activePolities = Object.values(POLITIES)
      .filter((p) => p.endDate >= ch.startYear && p.startDate <= ch.endYear)
      .sort((a, b) => a.startDate - b.startDate);
    const activeWars = Object.values(WARS)
      .filter((w) => w.endDate >= ch.startYear && w.startDate <= ch.endYear)
      .sort((a, b) => a.startDate - b.startDate);
    const activeEvents = Object.values(EVENTS)
      .filter((e) => e.year >= ch.startYear && e.year <= ch.endYear)
      .sort((a, b) => a.year - b.year);
    const activeRulers = Object.values(RULERS)
      .filter((r) => r.reignEnd >= ch.startYear && r.reignStart <= ch.endYear)
      .sort((a, b) => a.reignStart - b.reignStart);
    const activeCapitals = Object.values(CAPITALS).filter((c) =>
      c.periods.some((pr) => pr.validUntil >= ch.startYear && pr.validFrom <= ch.endYear)
    );

    const chronology: TopicChronologyItem[] = [
      ...activeEvents.slice(0, 6).map((ev) => ({
        year: ev.year,
        dateLabel: ev.dateString,
        label: ev.name,
        detail: ev.description,
        targetType: 'event' as const,
        targetId: ev.id,
      })),
      ...activeWars.slice(0, 4).map((w) => ({
        year: w.startDate,
        dateLabel: `${astroToYearString(w.startDate)}–${astroToYearString(w.endDate)}`,
        label: w.name,
        detail: w.outcome,
        targetType: 'war' as const,
        targetId: w.id,
      })),
    ].sort((a, b) => a.year - b.year);

    topics.push({
      id: ch.id,
      category: 'periods',
      title: ch.title,
      subtitle: ch.subtitle,
      periodLabel: `${astroToYearString(ch.startYear)} – ${astroToYearString(ch.endYear)}`,
      startYear: ch.startYear,
      endYear: ch.endYear,
      regionLabel: ch.regionLabel,
      coords: ch.coords,
      introduction: ch.intro,
      background: ch.background,
      chronology,
      significance: ch.significance,
      relatedPolities: activePolities.slice(0, 10).map((p) => p.id),
      relatedRulers: activeRulers.slice(0, 8).map((r) => r.id),
      relatedWars: activeWars.slice(0, 6).map((w) => w.id),
      relatedBattles: [],
      relatedCapitals: activeCapitals.slice(0, 8).map((c) => c.id),
      relatedEvents: activeEvents.map((e) => e.id),
      sourceIds: ch.sourceIds,
    });
  }

  // 2. Civilizations & Empires (POLITIES)
  for (const p of Object.values(POLITIES) as Polity[]) {
    const linkedEvents = (p.events || [])
      .map((id) => EVENTS[id])
      .filter((e): e is HistoricalEvent => Boolean(e));
    const linkedBattles = (p.battles || [])
      .map((id) => BATTLES[id])
      .filter((b): b is Battle => Boolean(b));
    const linkedWars = (p.wars || [])
      .map((id) => WARS[id])
      .filter((w): w is War => Boolean(w));

    const chronology: TopicChronologyItem[] = [
      {
        year: p.startDate,
        dateLabel: astroToYearString(p.startDate),
        label: `Emergence of ${p.name}`,
        detail: p.rise,
      },
      ...linkedBattles.map((b) => ({
        year: b.year,
        dateLabel: b.dateString,
        label: b.name,
        detail: `${b.result} (${b.locationName})`,
        targetType: 'battle' as const,
        targetId: b.id,
      })),
      ...linkedEvents.map((ev) => ({
        year: ev.year,
        dateLabel: ev.dateString,
        label: ev.name,
        detail: ev.description,
        targetType: 'event' as const,
        targetId: ev.id,
      })),
      ...linkedWars.map((w) => ({
        year: w.startDate,
        dateLabel: `${astroToYearString(w.startDate)}–${astroToYearString(w.endDate)}`,
        label: w.name,
        detail: w.causes.map((c) => c.description).join(' ') || w.outcome,
        targetType: 'war' as const,
        targetId: w.id,
      })),
      {
        year: p.endDate,
        dateLabel: astroToYearString(p.endDate),
        label: `Decline & Transition`,
        detail: p.end || p.decline,
      },
    ].sort((a, b) => a.year - b.year);

    const cultureSummary = p.culture
      ? `Languages: ${p.culture.primaryLanguages.join(', ')}. Architecture & Society: ${p.culture.architecturalStyle}. ${p.culture.socialStructure}`
      : undefined;

    topics.push({
      id: `polity_${p.id}`,
      category: 'civilizations',
      title: p.name,
      subtitle:
        p.alternativeNames.length > 0
          ? `Also known as: ${p.alternativeNames.slice(0, 3).join(', ')}`
          : `${p.type.toUpperCase()} · ${p.region.replace(/_/g, ' ')}`,
      periodLabel: p.displayPeriod || `${astroToYearString(p.startDate)} – ${astroToYearString(p.endDate)}`,
      startYear: p.startDate,
      endYear: p.endDate,
      regionLabel: `${p.region.replace(/_/g, ' ')} · Capital: ${p.capitalName}`,
      coords: p.capitalCoords,
      introduction: p.overview,
      background: [p.rise, p.expansion, cultureSummary].filter(Boolean).join(' '),
      chronology,
      significance: [p.decline, p.end].filter(Boolean).join(' '),
      relatedPolities: [p.id],
      relatedRulers: p.rulers || [],
      relatedWars: p.wars || [],
      relatedBattles: p.battles || [],
      relatedCapitals: p.capitalId && CAPITALS[p.capitalId] ? [p.capitalId] : [],
      relatedEvents: p.events || [],
      sourceIds: p.sourceIds || [],
    });
  }

  // 3. Major Wars (WARS)
  for (const w of Object.values(WARS) as War[]) {
    const linkedBattles = (w.battleIds || [])
      .map((id) => BATTLES[id])
      .filter((b): b is Battle => Boolean(b));
    const causesSummary = w.causes.map((c) => c.description).join(' ');
    const combatantNames = w.combatants.map((c) => `${POLITIES[c.polityId]?.name || c.polityId} (${c.role.replace(/_/g, ' ')})`);
    const chronology: TopicChronologyItem[] = [
      {
        year: w.startDate,
        dateLabel: astroToYearString(w.startDate),
        label: `Outbreak of ${w.name}`,
        detail: causesSummary || w.outcome,
      },
      ...w.phases.map((ph) => ({
        year: ph.startYear,
        dateLabel: `${astroToYearString(ph.startYear)} – ${astroToYearString(ph.endYear)}`,
        label: `Phase ${ph.phase}: ${ph.title}`,
        detail: ph.description,
      })),
      ...linkedBattles.map((b) => ({
        year: b.year,
        dateLabel: b.dateString,
        label: b.name,
        detail: `${b.result} — ${b.significance}`,
        targetType: 'battle' as const,
        targetId: b.id,
      })),
    ].sort((a, b) => a.year - b.year);

    const firstCoord = w.campaignMapVectors?.[0]?.points?.[0] || linkedBattles[0]?.coordinates;

    topics.push({
      id: `war_${w.id}`,
      category: 'conflicts',
      title: w.name,
      subtitle:
        w.alternativeNames.length > 0
          ? w.alternativeNames.join(' · ')
          : `Military Conflict · ${w.region.replace(/_/g, ' ')}`,
      periodLabel: `${astroToYearString(w.startDate)} – ${astroToYearString(w.endDate)}`,
      startYear: w.startDate,
      endYear: w.endDate,
      regionLabel: w.region.replace(/_/g, ' '),
      coords: firstCoord,
      introduction: causesSummary || w.outcome,
      background: combatantNames.join(' vs. '),
      chronology,
      significance: `${w.outcome} Consequences: ${w.consequences}`,
      relatedPolities: Array.from(new Set(w.combatants.map((c) => c.polityId))),
      relatedRulers: [],
      relatedWars: [w.id],
      relatedBattles: w.battleIds || [],
      relatedCapitals: [],
      relatedEvents: [],
      sourceIds: w.sourceIds || [],
    });
  }

  // 4. Key Battles (BATTLES)
  for (const b of Object.values(BATTLES) as Battle[]) {
    const sideLabels = b.combatants.map((c) => c.label);
    topics.push({
      id: `battle_${b.id}`,
      category: 'conflicts',
      title: b.name,
      subtitle: `${b.locationName} · ${sideLabels.join(' vs. ')}`,
      periodLabel: b.dateString,
      startYear: b.year,
      regionLabel: b.locationName,
      coords: b.coordinates,
      introduction: b.background || b.significance,
      background:
        b.warId && WARS[b.warId]
          ? `Part of ${WARS[b.warId].name}. ${b.forces}`
          : b.forces,
      chronology: [
        {
          year: b.year,
          dateLabel: b.dateString,
          label: `Engagement at ${b.locationName}`,
          detail: b.course || b.result,
          targetType: 'battle',
          targetId: b.id,
        },
      ],
      significance: `${b.result} ${b.significance}`,
      relatedPolities: b.combatants.map((c) => c.polityId),
      relatedRulers: [],
      relatedWars: b.warId ? [b.warId] : [],
      relatedBattles: [b.id],
      relatedCapitals: [],
      relatedEvents: [],
      sourceIds: b.sourceIds || [],
    });
  }

  // 5. Rulers & Dynasties (RULERS)
  for (const r of Object.values(RULERS) as Ruler[]) {
    const polity = POLITIES[r.polityId];
    topics.push({
      id: `ruler_${r.id}`,
      category: 'rulers',
      title: r.name,
      subtitle: `${r.dynasty || 'Sovereign'} · ${polity?.name || 'Historic Polity'}`,
      periodLabel: `Reign: ${astroToYearString(r.reignStart)} – ${astroToYearString(r.reignEnd)}`,
      startYear: r.reignStart,
      endYear: r.reignEnd,
      regionLabel: r.capital || polity?.capitalName || 'Documented realm',
      coords: polity?.capitalCoords,
      introduction: r.historicalLegacy,
      background:
        r.majorReforms.length > 0
          ? `Key Reforms & Governance: ${r.majorReforms.join('; ')}. Predecessor: ${r.predecessor || 'Not documented'}. Successor: ${r.successor || 'Not documented'}.`
          : undefined,
      chronology: [
        {
          year: r.reignStart,
          dateLabel: astroToYearString(r.reignStart),
          label: `Accession of ${r.name}`,
          detail: `Assumed leadership${r.capital ? ` centered at ${r.capital}` : ''}.`,
        },
        ...(r.majorBattles || [])
          .map((id) => BATTLES[id])
          .filter((b): b is Battle => Boolean(b))
          .map((b) => ({
            year: b.year,
            dateLabel: b.dateString,
            label: b.name,
            detail: b.result,
            targetType: 'battle' as const,
            targetId: b.id,
          })),
        {
          year: r.reignEnd,
          dateLabel: astroToYearString(r.reignEnd),
          label: `End of Reign`,
          detail: r.successor ? `Succeeded by ${r.successor}.` : 'End of documented rule.',
        },
      ].sort((a, b) => a.year - b.year),
      significance: r.historicalLegacy,
      relatedPolities: polity ? [polity.id] : [],
      relatedRulers: [r.id],
      relatedWars: (r.majorWars || []).filter((id) => Boolean(WARS[id])),
      relatedBattles: (r.majorBattles || []).filter((id) => Boolean(BATTLES[id])),
      relatedCapitals: polity?.capitalId && CAPITALS[polity.capitalId] ? [polity.capitalId] : [],
      relatedEvents: (r.majorEvents || []).filter((id) => Boolean(EVENTS[id])),
      sourceIds: r.sources || [],
    });
  }

  // 6. Ancient Cities & Capitals (CAPITALS)
  for (const c of Object.values(CAPITALS) as CapitalCity[]) {
    const firstYear = c.periods[0]?.validFrom ?? -500;
    const lastYear = c.periods[c.periods.length - 1]?.validUntil;
    topics.push({
      id: `capital_${c.id}`,
      category: 'cities',
      title: c.name,
      subtitle:
        c.ancientNames.length > 0
          ? `Historical names: ${c.ancientNames.map((a) => a.name).join(', ')}`
          : 'Historical Capital & Urban Center',
      periodLabel: `${astroToYearString(firstYear)} – ${lastYear ? astroToYearString(lastYear) : 'Present'}`,
      startYear: firstYear,
      endYear: lastYear,
      regionLabel: `${c.coordinates[0].toFixed(2)}°, ${c.coordinates[1].toFixed(2)}°`,
      coords: c.coordinates,
      introduction: c.significance,
      background: `Served as capital across ${c.periods.length} documented polity phases: ${c.periods
        .map((pr) => `${POLITIES[pr.polityId]?.name || pr.polityId} (${astroToYearString(pr.validFrom)}–${astroToYearString(pr.validUntil)})`)
        .join('; ')}.`,
      chronology: c.periods
        .map((pr) => ({
          year: pr.validFrom,
          dateLabel: `${astroToYearString(pr.validFrom)} – ${astroToYearString(pr.validUntil)}`,
          label: `Capital of ${POLITIES[pr.polityId]?.name || pr.polityId}`,
          detail: pr.isPrimaryCapital ? 'Primary imperial seat' : 'Regional or seasonal capital',
          targetType: 'entity' as const,
          targetId: pr.polityId,
        }))
        .sort((a, b) => a.year - b.year),
      significance: c.significance,
      relatedPolities: Array.from(new Set(c.periods.map((pr) => pr.polityId).filter((id) => Boolean(POLITIES[id])))),
      relatedRulers: (c.relatedRulers || []).filter((id) => Boolean(RULERS[id])),
      relatedWars: [],
      relatedBattles: [],
      relatedCapitals: [c.id],
      relatedEvents: (c.majorEvents || []).filter((id) => Boolean(EVENTS[id])),
      sourceIds: c.sourceIds || [],
    });
  }

  // 7. Discoveries, Law, Cultural & Political Milestones (EVENTS)
  for (const ev of Object.values(EVENTS) as HistoricalEvent[]) {
    topics.push({
      id: `event_${ev.id}`,
      category: 'discoveries',
      title: ev.name,
      subtitle: `${ev.category.toUpperCase()} · ${ev.locationName}`,
      periodLabel: ev.dateString,
      startYear: ev.year,
      regionLabel: ev.locationName,
      coords: ev.coordinates,
      introduction: ev.description,
      background:
        ev.participants.length > 0
          ? `Key Participants: ${ev.participants.join(', ')}.`
          : undefined,
      chronology: [
        {
          year: ev.year,
          dateLabel: ev.dateString,
          label: ev.name,
          detail: ev.description,
          targetType: 'event',
          targetId: ev.id,
        },
      ],
      significance: ev.historicalSignificance,
      relatedPolities: (ev.polityIds || []).filter((id) => Boolean(POLITIES[id])),
      relatedRulers: (ev.rulerIds || []).filter((id) => Boolean(RULERS[id])),
      relatedWars: (ev.relatedWarIds || []).filter((id) => Boolean(WARS[id])),
      relatedBattles: [],
      relatedCapitals: [],
      relatedEvents: [ev.id],
      sourceIds: ev.sourceIds || [],
    });
  }

  return topics;
}

export const LearnModeModal: React.FC<LearnModeModalProps> = ({
  onClose,
  onApplyStep,
  onOpenEntity,
  onOpenBattle,
  onOpenWar,
  onOpenEnrichedWar,
  onOpenRuler,
  onOpenEvent,
  onOpenCapital,
  cliopatriaPolities = [],
  ancientPlaces = [],
  enrichedWars = [],
}) => {
  const [experienceTab, setExperienceTab] = useState<'topics' | 'walkthroughs'>('topics');
  const [activeCategory, setActiveCategory] = useState<LearnCategory>('all');
  const [searchText, setSearchText] = useState('');

  const allTopics = useMemo(() => buildLearnTopics(), []);
  const filteredTopics = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return allTopics.filter((t) => {
      if (activeCategory !== 'all' && t.category !== activeCategory) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.subtitle.toLowerCase().includes(q) ||
        t.regionLabel.toLowerCase().includes(q) ||
        t.introduction.toLowerCase().includes(q)
      );
    });
  }, [allTopics, activeCategory, searchText]);

  const [selectedTopicId, setSelectedTopicId] = useState<string>(allTopics[0]?.id || '');
  const selectedTopic = useMemo(
    () =>
      filteredTopics.find((t) => t.id === selectedTopicId) ||
      filteredTopics[0] ||
      allTopics[0],
    [filteredTopics, selectedTopicId, allTopics]
  );

  // Walkthroughs state (preserved LEARN_MODULES experience)
  const [selectedModule, setSelectedModule] = useState<LearnModule>(LEARN_MODULES[0]);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const step = selectedModule.steps[currentStepIndex];

  const handleStepChange = (index: number) => {
    setCurrentStepIndex(index);
    const targetStep = selectedModule.steps[index];
    if (targetStep) {
      onApplyStep(
        targetStep.year,
        targetStep.targetCoords,
        targetStep.zoom,
        targetStep.highlightPolities
      );
    }
  };

  const handleTimelineJump = (item: TopicChronologyItem) => {
    onApplyStep(item.year);
    if (item.targetType === 'entity' && item.targetId && onOpenEntity) onOpenEntity(item.targetId);
    if (item.targetType === 'battle' && item.targetId && onOpenBattle) onOpenBattle(item.targetId);
    if (item.targetType === 'war' && item.targetId && onOpenWar) onOpenWar(item.targetId);
    if (item.targetType === 'ruler' && item.targetId && onOpenRuler) onOpenRuler(item.targetId);
    if (item.targetType === 'event' && item.targetId && onOpenEvent) onOpenEvent(item.targetId);
    if (item.targetType === 'capital' && item.targetId && onOpenCapital) onOpenCapital(item.targetId);
  };

  return (
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-fadeIn select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Learn Historical Library"
    >
      <div className="w-full max-w-6xl h-[90vh] bg-charcoal-900 border border-gold/40 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-charcoal-700 bg-charcoal-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start space-x-3">
            <div className="w-10 h-10 rounded-lg bg-gold/15 border border-gold/40 flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5 text-gold" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] uppercase font-serif tracking-widest text-[#E6EAF0] px-2 py-0.5 rounded bg-charcoal-800 border border-gold/20">
                  Learn Experience
                </span>
                <span className="text-xs text-parchment-400">
                  {allTopics.length} Curated Topics · {LEARN_MODULES.length} Guided Walkthroughs ·{' '}
                  {cliopatriaPolities.length > 0 ? `${cliopatriaPolities.length} Cliopatria Polities · ` : ''}
                  {ancientPlaces.length > 0 ? `${ancientPlaces.length.toLocaleString()} Ancient Places` : 'Sourced Encyclopedia'}
                </span>
              </div>
              <h3 className="font-serif font-bold text-lg text-white mt-0.5">
                Chronicles Academy &amp; Historical Study Guide
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex rounded-lg bg-charcoal-900 border border-charcoal-700 p-0.5 text-xs font-serif">
              <button
                type="button"
                onClick={() => setExperienceTab('topics')}
                className={`px-3 py-1.5 rounded-md transition-colors ${
                  experienceTab === 'topics'
                    ? 'bg-gold text-charcoal-950 font-bold'
                    : 'text-parchment-300 hover:text-parchment-100'
                }`}
              >
                Topic Encyclopedia ({allTopics.length})
              </button>
              <button
                type="button"
                onClick={() => setExperienceTab('walkthroughs')}
                className={`px-3 py-1.5 rounded-md transition-colors ${
                  experienceTab === 'walkthroughs'
                    ? 'bg-gold text-charcoal-950 font-bold'
                    : 'text-parchment-300 hover:text-parchment-100'
                }`}
              >
                Guided Walkthroughs ({LEARN_MODULES.length})
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Learn Modal"
              className="p-1.5 rounded text-parchment-400 hover:text-parchment-100 hover:bg-charcoal-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* EXPERIENCE 1: TOPIC ENCYCLOPEDIA */}
        {experienceTab === 'topics' && (
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Category Filter Bar */}
            <div className="px-4 py-2.5 border-b border-charcoal-800 bg-charcoal-950/70 flex flex-wrap items-center gap-1.5">
              {CATEGORY_TABS.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-serif transition-colors border ${
                    activeCategory === cat.id
                      ? 'bg-gold/15 border-gold/50 text-white font-bold'
                      : 'bg-charcoal-900 border-charcoal-800 text-parchment-300 hover:text-white'
                  }`}
                >
                  {cat.icon}
                  <span>{cat.label}</span>
                </button>
              ))}
              <div className="ml-auto relative min-w-[200px] flex-1 sm:flex-initial">
                <Search className="w-3.5 h-3.5 text-parchment-400 absolute left-2.5 top-2" />
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Filter topics, regions, periods..."
                  className="w-full pl-8 pr-3 py-1 rounded-md bg-charcoal-900 border border-charcoal-700 text-xs text-parchment-100 placeholder-parchment-500 focus:outline-none focus:border-gold/50"
                />
              </div>
            </div>

            {/* Split Topic List + Full Topic Page */}
            <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
              {/* Topic Selector Sidebar */}
              <div className="w-full md:w-80 border-b md:border-b-0 md:border-r border-charcoal-800 overflow-y-auto bg-charcoal-950/40 p-2.5 space-y-1.5 max-h-48 md:max-h-none shrink-0">
                {filteredTopics.map((topic) => {
                  const isActive = selectedTopic?.id === topic.id;
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => setSelectedTopicId(topic.id)}
                      className={`w-full text-left p-2.5 rounded-lg border transition-all ${
                        isActive
                          ? 'bg-gold/15 border-gold/60 text-parchment-50 shadow-sm'
                          : 'bg-charcoal-900/60 border-charcoal-800 text-parchment-300 hover:border-charcoal-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-wider text-parchment-400">
                        <span className="text-gold">{topic.category}</span>
                        <span>{topic.periodLabel}</span>
                      </div>
                      <div className="font-serif font-bold text-xs mt-0.5 text-white">
                        {topic.title}
                      </div>
                      <div className="text-[11px] text-parchment-400 line-clamp-1 mt-0.5">
                        {topic.subtitle}
                      </div>
                    </button>
                  );
                })}
                {filteredTopics.length === 0 && (
                  <div className="text-xs text-parchment-500 p-4 text-center italic">
                    No historical topics match "{searchText}".
                  </div>
                )}
              </div>

              {/* Structured Topic Page */}
              {selectedTopic && (
                <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 bg-charcoal-900/50">
                  <div className="border-b border-charcoal-800 pb-4">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[10px] uppercase font-serif tracking-widest px-2 py-0.5 rounded bg-gold/10 text-gold border border-gold/30">
                        {selectedTopic.category} · {selectedTopic.periodLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onApplyStep(
                            selectedTopic.startYear,
                            selectedTopic.coords,
                            4.5,
                            selectedTopic.relatedPolities
                          );
                          onClose();
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gold hover:bg-gold-light text-charcoal-950 font-serif font-bold text-xs transition-colors"
                      >
                        <Compass className="w-3.5 h-3.5" />
                        <span>Locate on Map &amp; Set {astroToYearString(selectedTopic.startYear)}</span>
                      </button>
                    </div>
                    <h2 className="font-serif font-bold text-2xl text-white mt-2">
                      {selectedTopic.title}
                    </h2>
                    <p className="text-xs text-parchment-300 mt-1">{selectedTopic.subtitle}</p>
                    <div className="flex items-center gap-2 text-xs text-parchment-400 mt-2">
                      <MapPin className="w-3.5 h-3.5 text-gold shrink-0" />
                      <span>Geographical Context: {selectedTopic.regionLabel}</span>
                    </div>
                  </div>

                  {/* Introduction */}
                  <section className="space-y-1.5">
                    <h4 className="text-xs uppercase tracking-wider font-serif font-bold text-[#E6EAF0]">
                      1. Introduction &amp; Overview
                    </h4>
                    <p className="text-sm text-parchment-200 leading-relaxed">
                      {selectedTopic.introduction}
                    </p>
                  </section>

                  {/* Historical Background */}
                  {selectedTopic.background && (
                    <section className="space-y-1.5">
                      <h4 className="text-xs uppercase tracking-wider font-serif font-bold text-[#E6EAF0]">
                        2. Historical Background &amp; Society
                      </h4>
                      <p className="text-sm text-parchment-200 leading-relaxed">
                        {selectedTopic.background}
                      </p>
                    </section>
                  )}

                  {/* Chronological Development */}
                  {selectedTopic.chronology.length > 0 && (
                    <section className="space-y-2">
                      <h4 className="text-xs uppercase tracking-wider font-serif font-bold text-[#E6EAF0]">
                        3. Chronological Development
                      </h4>
                      <div className="space-y-2 border-l-2 border-gold/30 pl-3.5">
                        {selectedTopic.chronology.map((item, idx) => (
                          <div
                            key={`${item.year}_${idx}`}
                            className="p-2.5 rounded-lg bg-charcoal-950/70 border border-charcoal-800"
                          >
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="text-xs font-serif font-bold text-white">
                                {item.label}
                              </span>
                              <div className="flex items-center gap-2">
                                <span className="text-[11px] font-mono text-gold">
                                  {item.dateLabel}
                                </span>
                                {item.targetId && item.targetType && (
                                  <button
                                    type="button"
                                    onClick={() => handleTimelineJump(item)}
                                    className="text-[10px] px-2 py-0.5 rounded bg-charcoal-800 hover:bg-charcoal-700 text-gold border border-gold/30"
                                  >
                                    Open Record →
                                  </button>
                                )}
                              </div>
                            </div>
                            <p className="text-xs text-parchment-300 mt-1 leading-relaxed">
                              {item.detail}
                            </p>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Connected Entities & Navigational Topics */}
                  {(selectedTopic.relatedPolities.length > 0 ||
                    selectedTopic.relatedRulers.length > 0 ||
                    selectedTopic.relatedWars.length > 0 ||
                    selectedTopic.relatedBattles.length > 0 ||
                    selectedTopic.relatedCapitals.length > 0) && (
                    <section className="space-y-2">
                      <h4 className="text-xs uppercase tracking-wider font-serif font-bold text-[#E6EAF0]">
                        4. Related People, States, Battles &amp; Cities
                      </h4>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedTopic.relatedPolities.map((id) =>
                          POLITIES[id] ? (
                            <button
                              key={`p_${id}`}
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenEntity?.(id);
                              }}
                              className="px-2.5 py-1 rounded bg-charcoal-950 border border-gold/30 text-xs text-gold hover:bg-gold/10"
                            >
                              Polity: {POLITIES[id].name} →
                            </button>
                          ) : null
                        )}
                        {selectedTopic.relatedRulers.map((id) =>
                          RULERS[id] ? (
                            <button
                              key={`r_${id}`}
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenRuler?.(id);
                              }}
                              className="px-2.5 py-1 rounded bg-charcoal-950 border border-amber-500/30 text-xs text-amber-200 hover:bg-amber-950/40"
                            >
                              Ruler: {RULERS[id].name} →
                            </button>
                          ) : null
                        )}
                        {selectedTopic.relatedWars.map((id) =>
                          WARS[id] ? (
                            <button
                              key={`w_${id}`}
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenWar?.(id);
                              }}
                              className="px-2.5 py-1 rounded bg-charcoal-950 border border-red-500/30 text-xs text-red-200 hover:bg-red-950/40"
                            >
                              War: {WARS[id].name} →
                            </button>
                          ) : null
                        )}
                        {selectedTopic.relatedBattles.map((id) =>
                          BATTLES[id] ? (
                            <button
                              key={`b_${id}`}
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenBattle?.(id);
                              }}
                              className="px-2.5 py-1 rounded bg-charcoal-950 border border-red-400/30 text-xs text-red-300 hover:bg-red-950/40"
                            >
                              Battle: {BATTLES[id].name} →
                            </button>
                          ) : null
                        )}
                        {selectedTopic.relatedCapitals.map((id) =>
                          CAPITALS[id] ? (
                            <button
                              key={`c_${id}`}
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenCapital?.(id);
                              }}
                              className="px-2.5 py-1 rounded bg-charcoal-950 border border-emerald-500/30 text-xs text-emerald-200 hover:bg-emerald-950/40"
                            >
                              City: {CAPITALS[id].name} →
                            </button>
                          ) : null
                        )}
                      </div>
                    </section>
                  )}

                  {/* Significance */}
                  {selectedTopic.significance && (
                    <section className="p-4 rounded-xl bg-charcoal-950 border border-gold/30 space-y-1.5">
                      <h4 className="text-xs uppercase tracking-wider font-serif font-bold text-[#E6EAF0] flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-gold" />
                        <span>5. Historical Significance</span>
                      </h4>
                      <p className="text-sm text-parchment-200 leading-relaxed">
                        {selectedTopic.significance}
                      </p>
                    </section>
                  )}

                  {/* Highlight major Global Conflicts from enrichedWars if topic is Period */}
                  {selectedTopic.category === 'periods' && enrichedWars.length > 0 && onOpenEnrichedWar && (
                    <section className="space-y-2">
                      <h4 className="text-xs uppercase tracking-wider font-serif font-bold text-[#E6EAF0]">
                        Documented Global Conflicts During This Period
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {enrichedWars
                          .filter(
                            (ew) =>
                              ew.startYear !== null &&
                              ew.startYear >= selectedTopic.startYear &&
                              ew.startYear <= (selectedTopic.endYear ?? selectedTopic.startYear)
                          )
                          .slice(0, 6)
                          .map((ew) => (
                            <button
                              key={ew.id}
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenEnrichedWar(ew);
                              }}
                              className="text-left p-2.5 rounded-lg bg-charcoal-950 border border-charcoal-800 hover:border-red-400/50"
                            >
                              <div className="text-xs font-serif font-bold text-white">
                                {ew.name}
                              </div>
                              <div className="text-[11px] text-parchment-400 mt-0.5">
                                {astroToYearString(ew.startYear)} – {astroToYearString(ew.endYear)} · {ew.battleCount} battles · {ew.region || 'Global'}
                              </div>
                            </button>
                          ))}
                      </div>
                    </section>
                  )}

                  {/* Sources & Attribution */}
                  <section className="space-y-2 pt-2 border-t border-charcoal-800">
                    <h4 className="text-xs uppercase tracking-wider font-serif font-bold text-[#E6EAF0]">
                      6. Sources &amp; Further Reading
                    </h4>
                    {selectedTopic.sourceIds.length > 0 ? (
                      <div className="space-y-1.5">
                        {selectedTopic.sourceIds.map((srcId) => {
                          const src = HISTORICAL_SOURCES[srcId];
                          if (!src) return null;
                          return (
                            <div
                              key={srcId}
                              className="text-xs text-parchment-300 bg-charcoal-950/70 border border-charcoal-800 rounded p-2.5 flex items-start justify-between gap-2"
                            >
                              <div>
                                <div className="font-semibold text-parchment-100">
                                  {src.title}
                                </div>
                                <div className="text-[11px] text-parchment-400">
                                  {src.author} ({src.year}) · {src.publication}
                                  {src.license ? ` · License: ${src.license}` : ''}
                                </div>
                              </div>
                              {src.doiOrUrl && (
                                <a
                                  href={src.doiOrUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[11px] text-gold hover:underline shrink-0"
                                >
                                  Reference <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs text-parchment-500 italic">
                        Compiled from normalized Chronicles of Civilization historical records.
                      </p>
                    )}
                  </section>
                </div>
              )}
            </div>
          </div>
        )}

        {/* EXPERIENCE 2: GUIDED INTERACTIVE WALKTHROUGHS */}
        {experienceTab === 'walkthroughs' && (
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Module Switcher Bar */}
            <div className="flex border-b border-charcoal-700 bg-charcoal-950/60 p-2.5 gap-2 overflow-x-auto text-xs">
              {LEARN_MODULES.map((mod) => (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => {
                    setSelectedModule(mod);
                    setCurrentStepIndex(0);
                    const s1 = mod.steps[0];
                    onApplyStep(s1.year, s1.targetCoords, s1.zoom, s1.highlightPolities);
                  }}
                  className={`px-3 py-1.5 rounded-lg whitespace-nowrap font-serif transition-all ${
                    selectedModule.id === mod.id
                      ? 'bg-gold text-charcoal-950 font-bold shadow'
                      : 'bg-charcoal-800 text-parchment-300 hover:text-parchment-100'
                  }`}
                >
                  {mod.title} ({mod.estimatedMinutes} min)
                </button>
              ))}
            </div>

            {/* Step Progress Bar */}
            <div className="px-6 pt-4 pb-2 border-b border-charcoal-800 flex items-center justify-between text-xs">
              <div className="flex items-center space-x-2">
                {selectedModule.steps.map((_s, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleStepChange(idx)}
                    className={`w-7 h-7 rounded-full flex items-center justify-center font-serif text-xs font-bold transition-all ${
                      currentStepIndex === idx
                        ? 'bg-gold text-charcoal-950 shadow-glow-gold'
                        : currentStepIndex > idx
                        ? 'bg-emerald-950 text-emerald-400 border border-emerald-500/40'
                        : 'bg-charcoal-800 text-parchment-400'
                    }`}
                  >
                    {idx + 1}
                  </button>
                ))}
              </div>

              <div className="text-xs text-gold font-serif">
                Step {currentStepIndex + 1} of {selectedModule.steps.length} •{' '}
                {astroToYearString(step.year)}
              </div>
            </div>

            {/* Step Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
              <div>
                <div className="text-xs text-parchment-400">{selectedModule.subtitle}</div>
                <h4 className="font-serif font-bold text-lg text-white mt-0.5">
                  {step.title}
                </h4>
              </div>

              <p className="text-sm text-parchment-200 leading-relaxed">
                {step.narrativeText}
              </p>

              <div className="p-4 rounded-xl bg-charcoal-950 border border-gold/30 space-y-2">
                <div className="text-xs font-serif font-bold text-[#E6EAF0] uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-gold" />
                  <span>Core Historical Takeaways</span>
                </div>
                <ul className="text-xs text-parchment-300 space-y-1.5 pl-4 list-disc">
                  {step.keyInsights.map((ki, i) => (
                    <li key={i} className="leading-relaxed">
                      {ki}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="text-xs text-parchment-400 italic">
                <strong>Source Citation:</strong> {step.sourceReference}
              </div>
            </div>

            {/* Step Navigation Footer */}
            <div className="p-4 border-t border-charcoal-700 bg-charcoal-950 flex items-center justify-between">
              <button
                type="button"
                disabled={currentStepIndex === 0}
                onClick={() => handleStepChange(currentStepIndex - 1)}
                className="px-3.5 py-1.5 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 disabled:opacity-40 disabled:pointer-events-none text-xs text-parchment-200 font-serif flex items-center gap-1"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous Step</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (currentStepIndex < selectedModule.steps.length - 1) {
                    handleStepChange(currentStepIndex + 1);
                  } else {
                    onClose();
                  }
                }}
                className="px-4 py-1.5 rounded-lg bg-gold hover:bg-gold-light text-charcoal-950 text-xs font-serif font-bold flex items-center gap-1 shadow"
              >
                <span>
                  {currentStepIndex < selectedModule.steps.length - 1
                    ? 'Next Step & Sync Map'
                    : 'Finish Walkthrough'}
                </span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
