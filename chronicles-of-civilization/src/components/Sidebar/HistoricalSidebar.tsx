import React, { useState, useMemo } from 'react';
import {
  Hourglass,
  Crown,
  Castle,
  Swords,
  Compass,
  Calendar,
  ChevronRight,
  ChevronDown,
  MapPin,
  PanelLeftClose,
  PanelLeftOpen,
  Globe,
  Search,
  ChevronLeft,
} from 'lucide-react';
import { POLITIES } from '../../data/polities';
import { RULERS } from '../../data/rulers';
import { WARS } from '../../data/wars';
import { EVENTS } from '../../data/events';
import { PolityFlagEmblem } from '../common/PolityFlagEmblem';
import {
  AncientPlace,
  CliopatriaPolityMeta,
  DynastyIndexEntry,
  EnrichedWarRecord,
  HistoricalEra,
  HistoricalRegion,
  PolityType,
  RulerCategory,
  RulerSummary,
  SupplementalEventRecord,
} from '../../types';
import { astroToYearString, CHECKPOINT_YEARS } from '../../utils/dateUtils';
import { loadSupplementalEvents } from '../../services/historicalDataService';

interface HistoricalSidebarProps {
  currentYear: number;
  onYearSelect: (year: number) => void;
  onSelectEntity: (polityId: string) => void;
  onSelectCliopatriaPolity: (polity: CliopatriaPolityMeta) => void;
  onSelectAncientPlace: (place: AncientPlace) => void;
  onSelectRuler: (rulerId: string) => void;
  onSelectWar: (warId: string) => void;
  onSelectEnrichedWar?: (war: EnrichedWarRecord) => void;
  onSelectEvent: (eventId: string) => void;
  onSelectSupplementalEvent?: (ev: SupplementalEventRecord) => void;
  onFlyTo: (coords: [number, number], zoom?: number) => void;
  selectedRegion: HistoricalRegion | 'all';
  onSelectRegion: (region: HistoricalRegion | 'all') => void;
  cliopatriaPolities: CliopatriaPolityMeta[];
  ancientPlaces: AncientPlace[];
  enrichedWars?: EnrichedWarRecord[];
  rulersIndex?: RulerSummary[];
  dynastiesIndex?: DynastyIndexEntry[];
}

function wikimediaFallbackUrl(url: string): string | null {
  // Convert /commons/thumb/a/ab/File.jpg/500px-File.jpg -> /commons/a/ab/File.jpg for <500px originals
  const m = url.match(/^(https:\/\/upload\.wikimedia\.org\/wikipedia\/commons)\/thumb\/([^/]+\/[^/]+\/[^/]+)\/\d+px-[^?]+$/);
  if (m && !m[2].toLowerCase().endsWith('.svg') && !m[2].toLowerCase().endsWith('.tif') && !m[2].toLowerCase().endsWith('.tiff')) {
    return `${m[1]}/${m[2]}`;
  }
  return null;
}

const RulerThumb: React.FC<{
  url?: string;
  name: string;
  color?: string;
  portraitType?: string;
  arabicCalligraphy?: string | null;
  arabicHonorific?: string | null;
  rulerId?: string;
}> = ({ url, name, color, portraitType, arabicCalligraphy, arabicHonorific, rulerId }) => {
  const [src, setSrc] = useState<string | undefined>(url);
  const [triedOriginal, setTriedOriginal] = useState(false);
  const [failed, setFailed] = useState(false);

  React.useEffect(() => {
    setSrc(url);
    setTriedOriginal(false);
    setFailed(false);
  }, [url]);

  if (portraitType === 'sacred_calligraphy' || arabicCalligraphy) {
    const honorific =
      arabicHonorific || (rulerId === 'prophet_muhammad' ? 'ﷺ' : 'عليه السلام');
    return (
      <div
        className="w-10 h-12 rounded-lg border border-gold/70 flex flex-col items-center justify-center shrink-0 bg-gradient-to-b from-emerald-950 via-[#08241d] to-charcoal-950 text-gold shadow-inner relative overflow-hidden"
        title={`${name} — Traditional Calligraphic Identification (Aniconic)`}
      >
        <div className="absolute inset-0.5 rounded-[5px] border border-gold/25 pointer-events-none" />
        <span
          dir="rtl"
          lang="ar"
          style={{ fontFamily: "'Amiri', 'Noto Naskh Arabic', serif" }}
          className="text-sm font-bold text-[#f7e2a0] leading-none"
        >
          {arabicCalligraphy || 'مُحَمَّدٌ'}
        </span>
        <span
          dir="rtl"
          lang="ar"
          style={{ fontFamily: "'Amiri', 'Noto Naskh Arabic', serif" }}
          className="text-[10px] text-gold leading-none mt-0.5"
        >
          {honorific}
        </span>
      </div>
    );
  }

  if (!src || failed) {
    return (
      <div
        className="w-10 h-12 rounded-lg border flex flex-col items-center justify-center shrink-0 bg-charcoal-950 text-gold"
        style={{ borderColor: color || 'rgba(212,163,83,0.4)' }}
        title="Archival Sovereign Crest"
      >
        <Crown className="w-4 h-4" />
        <span className="text-[7px] font-serif uppercase tracking-wider text-parchment-400 mt-0.5">
          {name.slice(0, 3)}
        </span>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => {
        if (!triedOriginal) {
          const fb = wikimediaFallbackUrl(src);
          if (fb && fb !== src) {
            setTriedOriginal(true);
            setSrc(fb);
            return;
          }
        }
        setFailed(true);
      }}
      className="w-10 h-12 rounded-lg object-cover border border-gold/40 bg-charcoal-950 shrink-0"
    />
  );
};

type TabType = 'eras' | 'empires' | 'places' | 'rulers' | 'wars' | 'events' | 'regions';

export const HistoricalSidebar: React.FC<HistoricalSidebarProps> = ({
  currentYear,
  onYearSelect,
  onSelectEntity,
  onSelectCliopatriaPolity,
  onSelectAncientPlace,
  onSelectRuler,
  onSelectWar,
  onSelectEnrichedWar,
  onSelectEvent,
  onSelectSupplementalEvent,
  onFlyTo,
  selectedRegion,
  onSelectRegion,
  cliopatriaPolities,
  ancientPlaces,
  enrichedWars = [],
  rulersIndex = [],
  dynastiesIndex = [],
}) => {
  const [activeTab, setActiveTab] = useState<TabType>('empires');
  const [isOpen, setIsOpen] = useState<boolean>(() =>
    typeof window === 'undefined' ? true : window.innerWidth >= 768
  );
  const [polityTypeFilter, setPolityTypeFilter] = useState<PolityType | 'all'>('all');
  const [polityFilterText, setPolityFilterText] = useState('');
  const [placeFilterText, setPlaceFilterText] = useState('');
  const [warFilterText, setWarFilterText] = useState('');
  const [warScope, setWarScope] = useState<'all' | 'active' | 'curated'>('all');
  const [eventFilterText, setEventFilterText] = useState('');
  const [supplementalEvents, setSupplementalEvents] = useState<SupplementalEventRecord[]>([]);
  const [expandedEra, setExpandedEra] = useState<string | null>('medieval');

  React.useEffect(() => {
    loadSupplementalEvents().then(setSupplementalEvents);
  }, []);
  const [rulerSearchText, setRulerSearchText] = useState('');
  const [rulerEraFilter, setRulerEraFilter] = useState<HistoricalEra | 'all'>('all');
  const [rulerRoleFilter, setRulerRoleFilter] = useState<RulerCategory | 'all'>('all');
  const [rulerDynastyFilter, setRulerDynastyFilter] = useState<string>('all');
  const [rulerYearOnly, setRulerYearOnly] = useState(false);
  const [rulerFemaleOnly, setRulerFemaleOnly] = useState(false);
  const [rulerPortraitOnly, setRulerPortraitOnly] = useState(false);
  const [rulerPage, setRulerPage] = useState(0);

  const normalizedRulersCatalog: RulerSummary[] = useMemo(() => {
    if (rulersIndex.length > 0) return rulersIndex;
    // Fallback to curated RULERS before async rulers-index finishes loading
    return Object.values(RULERS).map((r) => ({
      id: r.id,
      shard: 0,
      wikidataId: r.wikidataId,
      name: r.name,
      alternativeNames: r.alternativeNames,
      titles: r.alternativeNames.length ? [r.alternativeNames[0]] : ['Sovereign'],
      rulerCategory: r.rulerCategory || ('monarch' as const),
      arabicCalligraphy: r.arabicCalligraphy,
      polityId: r.polityId,
      polityName: POLITIES[r.polityId]?.name || (r.polityId === 'first_islamic_state' ? 'Early Muslim Community (Madinah)' : r.polityId),
      region: POLITIES[r.polityId]?.region || (r.polityId === 'first_islamic_state' ? 'middle_east' : 'europe'),
      era: r.reignStart < -500 ? 'ancient' : r.reignStart < 284 ? 'classical' : r.reignStart < 600 ? 'late_antiquity' : r.reignStart < 1453 ? 'medieval' : r.reignStart < 1789 ? 'early_modern' : 'modern',
      reignStart: r.reignStart,
      reignEnd: r.reignEnd,
      reignDisplay: r.reignDisplay ?? null,
      reignSpans: r.reignSpans,
      birthYear: r.birthYear ?? null,
      deathYear: r.deathYear ?? null,
      dynasty: r.dynasty,
      portraitType: r.portraitType || ('unavailable' as const),
      portraitVerification: 'unavailable' as const,
      shortSummary: r.historicalLegacy,
      hasFullBiography: true,
      battleIds: r.majorBattles,
      warIds: r.majorWars,
      victoriesCount: 0,
      defeatsCount: 0,
      otherOutcomeCount: 0,
      verificationStatus: 'Verified' as const,
      sourceIds: r.sources,
    }));
  }, [rulersIndex]);

  const filteredRulers = useMemo(() => {
    const q = rulerSearchText.trim().toLowerCase();
    return normalizedRulersCatalog.filter((r) => {
      if (selectedRegion !== 'all') {
        const regStr = String(r.region);
        const regMap =
          selectedRegion === 'north_africa'
            ? regStr === 'africa' || regStr === 'north_africa'
            : selectedRegion === 'south_america' || selectedRegion === 'central_america' || selectedRegion === 'north_america'
            ? regStr === 'americas' || regStr === selectedRegion
            : regStr === selectedRegion;
        if (!regMap) return false;
      }
      if (rulerEraFilter !== 'all' && r.era !== rulerEraFilter) return false;
      if (rulerRoleFilter !== 'all' && r.rulerCategory !== rulerRoleFilter) return false;
      if (rulerDynastyFilter !== 'all' && (r.dynasty || '') !== rulerDynastyFilter) return false;
      if (rulerFemaleOnly && r.gender !== 'female') return false;
      if (rulerPortraitOnly && !r.portraitUrl) return false;
      if (rulerYearOnly) {
        if (r.reignSpans && r.reignSpans.length > 0) {
          const inAnySpan = r.reignSpans.some(([s, e]) => currentYear >= s && currentYear <= e);
          if (!inAnySpan) return false;
        } else {
          if (r.reignStart === null) return false;
          const endY = r.reignOngoing ? 2026 : (r.reignEnd ?? r.reignStart);
          if (currentYear < r.reignStart || currentYear > endY) return false;
        }
      }
      if (q) {
        const hit =
          r.name.toLowerCase().includes(q) ||
          (r.nativeName && r.nativeName.some((n) => n.toLowerCase().includes(q))) ||
          (r.alternativeNames && r.alternativeNames.some((a) => a.toLowerCase().includes(q))) ||
          (r.dynasty && r.dynasty.toLowerCase().includes(q)) ||
          r.polityName.toLowerCase().includes(q) ||
          (r.titles && r.titles.some((t) => t.toLowerCase().includes(q))) ||
          (r.wikidataId && r.wikidataId.toLowerCase() === q);
        if (!hit) return false;
      }
      return true;
    });
  }, [
    normalizedRulersCatalog,
    selectedRegion,
    rulerEraFilter,
    rulerRoleFilter,
    rulerDynastyFilter,
    rulerFemaleOnly,
    rulerPortraitOnly,
    rulerYearOnly,
    currentYear,
    rulerSearchText,
  ]);

  const RULERS_PAGE_SIZE = 24;
  const totalRulerPages = Math.max(1, Math.ceil(filteredRulers.length / RULERS_PAGE_SIZE));
  const safeRulerPage = Math.min(rulerPage, totalRulerPages - 1);
  const pagedRulers = filteredRulers.slice(
    safeRulerPage * RULERS_PAGE_SIZE,
    (safeRulerPage + 1) * RULERS_PAGE_SIZE
  );

  const [polityScopeMode, setPolityScopeMode] = useState<'year' | 'all'>('year');
  const [polityLimit, setPolityLimit] = useState<number>(40);

  const matchesExpandedRegion = (cpRegion?: string) => {
    if (selectedRegion === 'all') return true;
    if (!cpRegion) return false;
    if (selectedRegion === 'north_africa' || selectedRegion === 'sub_saharan_africa') {
      return cpRegion === 'africa' || cpRegion === selectedRegion;
    }
    if (
      selectedRegion === 'north_america' ||
      selectedRegion === 'central_america' ||
      selectedRegion === 'south_america'
    ) {
      return cpRegion === 'americas' || cpRegion === selectedRegion;
    }
    return cpRegion === selectedRegion;
  };

  const politiesList = Object.values(POLITIES).filter((p) => {
    if (selectedRegion !== 'all' && p.region !== selectedRegion) return false;
    if (polityTypeFilter !== 'all' && p.type !== polityTypeFilter) return false;
    if (
      polityFilterText.trim() &&
      !p.name.toLowerCase().includes(polityFilterText.trim().toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const filteredCliopatriaPolities = useMemo(() => {
    const q = polityFilterText.trim().toLowerCase();
    return cliopatriaPolities.filter((cp) => {
      if (!matchesExpandedRegion(cp.region)) return false;
      if (polityTypeFilter !== 'all' && cp.polityType && cp.polityType !== polityTypeFilter) {
        return false;
      }
      if (q) {
        return (
          cp.name.toLowerCase().includes(q) ||
          (cp.wikidataId ? cp.wikidataId.toLowerCase().includes(q) : false)
        );
      }
      if (polityScopeMode === 'all') return true;
      return currentYear >= cp.startYear && currentYear <= cp.endYear;
    });
  }, [cliopatriaPolities, currentYear, polityFilterText, selectedRegion, polityTypeFilter, polityScopeMode]);

  const activeCliopatriaPolities = useMemo(
    () => filteredCliopatriaPolities.slice(0, polityLimit),
    [filteredCliopatriaPolities, polityLimit]
  );

  const filteredAncientPlaces = useMemo(() => {
    const q = placeFilterText.trim().toLowerCase();
    const list = q
      ? ancientPlaces.filter(
          (p) =>
            p.title.toLowerCase().includes(q) ||
            p.altNames.some((an) => an.name.toLowerCase().includes(q)) ||
            p.placeTypes.some((pt) => pt.toLowerCase().includes(q))
        )
      : ancientPlaces;
    return list.slice(0, 50);
  }, [ancientPlaces, placeFilterText]);

  const rulersList = Object.values(RULERS);
  const warsList = Object.values(WARS);
  const filteredCuratedWars = useMemo(() => {
    const q = warFilterText.trim().toLowerCase();
    return warsList.filter((w) => {
      if (warScope === 'active' && !(currentYear >= w.startDate && currentYear <= w.endDate)) {
        return false;
      }
      if (!q) return true;
      return (
        w.name.toLowerCase().includes(q) ||
        w.region.toLowerCase().includes(q) ||
        w.alternativeNames.some((a) => a.toLowerCase().includes(q))
      );
    });
  }, [warsList, warFilterText, warScope, currentYear]);

  const filteredGlobalWars = useMemo(() => {
    if (warScope === 'curated') return [];
    const curatedNames = new Set(warsList.map((w) => w.name.toLowerCase()));
    const q = warFilterText.trim().toLowerCase();
    return enrichedWars
      .filter((ew) => {
        if (curatedNames.has(ew.name.toLowerCase())) return false;
        if (warScope === 'active') {
          const end = ew.endYear ?? ew.startYear;
          if (!(currentYear >= ew.startYear && currentYear <= end)) return false;
        }
        if (!q) return true;
        return (
          ew.name.toLowerCase().includes(q) ||
          (ew.region || '').toLowerCase().includes(q) ||
          ew.participants.some((p) => p.name.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => (b.battleCount + b.participants.length * 2) - (a.battleCount + a.participants.length * 2))
      .slice(0, 60);
  }, [enrichedWars, warsList, warFilterText, warScope, currentYear]);
  const eventsList = Object.values(EVENTS);
  const filteredSupplementalEvents = useMemo(() => {
    const q = eventFilterText.trim().toLowerCase();
    const curatedNames = new Set(eventsList.map((e) => e.name.toLowerCase()));
    return supplementalEvents
      .filter((se) => {
        if (curatedNames.has(se.name.toLowerCase())) return false;
        if (!q) return true;
        return (
          se.name.toLowerCase().includes(q) ||
          se.description.toLowerCase().includes(q) ||
          se.locationName.toLowerCase().includes(q) ||
          se.category.toLowerCase().includes(q)
        );
      })
      .slice(0, 80);
  }, [supplementalEvents, eventsList, eventFilterText]);
  const filteredCuratedEvents = useMemo(() => {
    const q = eventFilterText.trim().toLowerCase();
    if (!q) return eventsList;
    return eventsList.filter(
      (ev) =>
        ev.name.toLowerCase().includes(q) ||
        ev.description.toLowerCase().includes(q) ||
        ev.locationName.toLowerCase().includes(q)
    );
  }, [eventsList, eventFilterText]);

  if (!isOpen) {
    return (
      <div className="absolute top-20 left-3 z-20">
        <button
          onClick={() => setIsOpen(true)}
          className="p-2.5 rounded-lg bg-charcoal-900/90 text-gold border border-gold/40 shadow-museum hover:bg-charcoal-800 transition-colors flex items-center gap-1.5"
          title="Open Historical Archives Navigation"
        >
          <PanelLeftOpen className="w-5 h-5" />
          <span className="text-xs font-serif hidden sm:inline">Archives</span>
        </button>
      </div>
    );
  }

  return (
    <aside className="w-80 md:w-96 bg-charcoal-900/95 backdrop-blur-md border-r border-gold/25 flex flex-col h-full z-20 shadow-museum select-none shrink-0 relative transition-all max-sm:absolute max-sm:inset-y-0 max-sm:left-0 max-sm:h-auto max-sm:w-[min(20rem,85vw)]">
      {/* Sidebar Header & Close Toggle */}
      <div className="p-3 border-b border-charcoal-700 flex items-center justify-between bg-charcoal-950/80">
        <div className="flex items-center space-x-2">
          <Castle className="w-4 h-4 text-gold" />
          <span className="text-xs font-serif font-bold text-white tracking-wider uppercase">
            Historical Chronicles
          </span>
        </div>
        <button
          onClick={() => setIsOpen(false)}
          className="p-1 rounded text-parchment-400 hover:text-gold hover:bg-charcoal-800 transition-colors"
          title="Collapse Navigation"
        >
          <PanelLeftClose className="w-4 h-4" />
        </button>
      </div>

      {/* Tabs Navigation */}
      <div
        data-tour="sidebar-tabs"
        className="grid grid-cols-7 border-b border-charcoal-700 bg-charcoal-950 text-center text-[10px] font-serif uppercase tracking-wider"
      >
        {[
          { key: 'eras', label: 'Eras', icon: Hourglass },
          { key: 'empires', label: 'Polities', icon: Castle },
          { key: 'places', label: 'Places', icon: MapPin },
          { key: 'rulers', label: 'Rulers', icon: Crown },
          { key: 'wars', label: 'Wars', icon: Swords },
          { key: 'events', label: 'Events', icon: Calendar },
          { key: 'regions', label: 'Regions', icon: Compass },
        ].map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setActiveTab(key as TabType)}
            className={`py-2 px-1 flex flex-col items-center justify-center gap-1 transition-all ${
              activeTab === key
                ? 'border-b-2 border-gold text-white font-bold bg-charcoal-900'
                : 'text-parchment-400 hover:text-white hover:bg-charcoal-850'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Tab Contents */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {/* 1. ERAS & PERIODS */}
        {activeTab === 'eras' && (
          <div className="space-y-2">
            <div className="text-[10px] uppercase tracking-wider text-[#E6EAF0] font-serif font-bold">
              Civilizational Epochs (3400 BCE – 2024 CE)
            </div>
            {[
              {
                id: 'ancient',
                title: 'Ancient World',
                range: '3400 – 500 BCE',
                checkpoints: ['3000 BCE', '1500 BCE', '1000 BCE', '500 BCE'],
              },
              {
                id: 'classical',
                title: 'Classical Antiquity',
                range: '500 BCE – 284 CE',
                checkpoints: ['331 BCE', '1 CE'],
              },
              {
                id: 'late_antiquity',
                title: 'Late Antiquity',
                range: '284 – 600 CE',
                checkpoints: ['476 CE'],
              },
              {
                id: 'medieval',
                title: 'Middle Ages',
                range: '600 – 1453 CE',
                checkpoints: ['622 CE', '750 CE', '1000 CE', '1200 CE', '1453 CE'],
              },
              {
                id: 'early_modern',
                title: 'Early Modern Era',
                range: '1453 – 1789 CE',
                checkpoints: ['1500 CE', '1600 CE', '1700 CE'],
              },
              {
                id: 'industrial',
                title: 'Age of Revolutions',
                range: '1789 – 1914 CE',
                checkpoints: ['1800 CE', '1900 CE'],
              },
              {
                id: 'modern',
                title: 'Modern & Contemporary',
                range: '1914 – 2024 CE',
                checkpoints: ['1945 CE', '2000 CE'],
              },
            ].map((era) => {
              const isExpanded = expandedEra === era.id;
              return (
                <div
                  key={era.id}
                  className="rounded-lg bg-charcoal-950 border border-charcoal-700 overflow-hidden"
                >
                  <div
                    onClick={() => setExpandedEra(isExpanded ? null : era.id)}
                    className="p-2.5 flex items-center justify-between cursor-pointer hover:bg-charcoal-800 transition-colors"
                  >
                    <div>
                      <div className="font-serif font-bold text-xs text-white">
                        {era.title}
                      </div>
                      <div className="text-[10px] text-parchment-400">{era.range}</div>
                    </div>
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4 text-gold" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-parchment-400" />
                    )}
                  </div>

                  {isExpanded && (
                    <div className="p-2.5 pt-0 border-t border-charcoal-800 bg-charcoal-900/60 space-y-2 mt-1">
                      <div className="text-[10px] text-parchment-300">
                        Jump to epoch checkpoint:
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {era.checkpoints.map((cp) => {
                          const item = CHECKPOINT_YEARS.find((c) => c.display === cp);
                          return (
                            <button
                              key={cp}
                              onClick={() => item && onYearSelect(item.astroYear)}
                              className="px-2 py-1 rounded bg-charcoal-800 hover:bg-gold hover:text-charcoal-950 text-xs font-serif text-parchment-200 border border-charcoal-700 transition-all"
                            >
                              {cp}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* 2. EMPIRES & POLITIES (Curated + Cliopatria) */}
        {activeTab === 'empires' && (
          <div className="space-y-3">
            <input
              type="text"
              value={polityFilterText}
              onChange={(e) => setPolityFilterText(e.target.value)}
              placeholder="Filter curated & Cliopatria polities..."
              className="w-full px-2.5 py-1.5 rounded-lg bg-charcoal-950 border border-charcoal-700 text-xs text-parchment-100 placeholder-parchment-500 focus:outline-none focus:border-gold"
            />

            <div className="flex items-center space-x-1 overflow-x-auto pb-1 text-[10px]">
              {['all', 'empire', 'kingdom', 'monarchy', 'caliphate', 'dynasty'].map((t) => (
                <button
                  key={t}
                  onClick={() => setPolityTypeFilter(t as any)}
                  className={`px-2 py-0.5 rounded capitalize shrink-0 font-serif ${
                    polityTypeFilter === t
                      ? 'bg-gold text-charcoal-950 font-bold'
                      : 'bg-charcoal-800 text-parchment-300 hover:text-parchment-50'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className="text-[10px] text-parchment-400 uppercase font-serif">
              Curated Civilizations ({politiesList.length})
            </div>

            <div className="space-y-2">
              {politiesList.map((polity) => {
                const isActive =
                  currentYear >= polity.startDate && currentYear <= polity.endDate;
                return (
                  <div
                    key={polity.id}
                    onClick={() => {
                      onSelectEntity(polity.id);
                      if (polity.capitalCoords) onFlyTo(polity.capitalCoords, 4.5);
                    }}
                    className={`p-2.5 rounded-lg border cursor-pointer transition-all ${
                      isActive
                        ? 'bg-charcoal-950 border-gold shadow-glow-gold'
                        : 'bg-charcoal-950/60 border-charcoal-700 hover:border-gold/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center space-x-2 min-w-0">
                        <PolityFlagEmblem
                          polityName={polity.name}
                          polityType={polity.type}
                          fallbackColor={polity.color}
                          polityId={polity.id}
                          year={
                            currentYear >= polity.startDate && currentYear <= polity.endDate
                              ? currentYear
                              : Math.round((polity.startDate + polity.endDate) / 2)
                          }
                          size="sm"
                        />
                        <span className="font-serif font-bold text-xs text-white truncate">
                          {polity.name}
                        </span>
                      </div>
                      <span className="text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-charcoal-800 text-gold/80 font-serif shrink-0">
                        {polity.type}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-parchment-400 mt-1">
                      <span>
                        {polity.displayPeriod ||
                          `${astroToYearString(polity.startDate)} – ${astroToYearString(
                            polity.endDate
                          )}`}
                      </span>
                      <span>Capital: {polity.capitalName.split(' ')[0]}</span>
                    </div>

                    {isActive && (
                      <div className="mt-2 pt-1.5 border-t border-charcoal-800 flex items-center justify-between text-[10px] text-emerald-400">
                        <span className="flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                          Active in {astroToYearString(currentYear)}
                        </span>
                        <span className="text-gold font-serif">Inspect →</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {cliopatriaPolities.length > 0 && (
              <div className="pt-3 mt-2 border-t border-charcoal-700 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[10px] uppercase tracking-wider text-[#E6EAF0] font-serif font-bold flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-gold" />
                    <span>
                      Global Polities ({filteredCliopatriaPolities.length})
                    </span>
                  </div>
                  <div className="inline-flex rounded-md bg-charcoal-950 border border-charcoal-700 p-0.5 text-[9px]">
                    <button
                      type="button"
                      onClick={() => {
                        setPolityScopeMode('year');
                        setPolityLimit(40);
                      }}
                      className={`px-1.5 py-0.5 rounded font-semibold transition-colors ${
                        polityScopeMode === 'year'
                          ? 'bg-gold/20 text-gold'
                          : 'text-parchment-400 hover:text-parchment-200'
                      }`}
                    >
                      In {astroToYearString(currentYear)}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPolityScopeMode('all');
                        setPolityLimit(40);
                      }}
                      className={`px-1.5 py-0.5 rounded font-semibold transition-colors ${
                        polityScopeMode === 'all'
                          ? 'bg-gold/20 text-gold'
                          : 'text-parchment-400 hover:text-parchment-200'
                      }`}
                    >
                      All Verified
                    </button>
                  </div>
                </div>
                {activeCliopatriaPolities.length === 0 ? (
                  <p className="text-[10px] text-parchment-400 italic py-2">
                    No indexed polities match the selected filters. Try switching to All Verified or clearing filters.
                  </p>
                ) : (
                  activeCliopatriaPolities.map((cp) => (
                    <button
                      key={cp.id}
                      onClick={() => {
                        onSelectCliopatriaPolity(cp);
                        if (cp.centroid) {
                          onFlyTo([cp.centroid[1], cp.centroid[0]], 4.5);
                        }
                      }}
                      className="w-full p-2 rounded-lg bg-charcoal-950/70 border border-charcoal-700 hover:border-gold/45 text-left transition-colors flex items-center gap-2.5"
                    >
                      <PolityFlagEmblem
                        polityName={cp.name}
                        polityType={cp.polityType}
                        fallbackColor="#3c342a"
                        polityId={cp.curatedPolityId || cp.id}
                        wikidataId={cp.wikidataId}
                        year={
                          polityScopeMode === 'year'
                            ? currentYear
                            : Math.round((cp.startYear + cp.endYear) / 2)
                        }
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="font-serif font-bold text-xs text-white truncate">
                          {cp.name}
                        </div>
                        <div className="text-[10px] text-parchment-400 mt-0.5 flex items-center justify-between gap-2">
                          <span className="truncate">
                            {astroToYearString(cp.startYear)} – {astroToYearString(cp.endYear)}
                            {cp.region ? ` • ${cp.region.replace(/_/g, ' ')}` : ''}
                          </span>
                          {cp.wikidataId && (
                            <span className="font-mono text-sky-300/80 shrink-0">{cp.wikidataId}</span>
                          )}
                        </div>
                      </div>
                    </button>
                  ))
                )}
                {filteredCliopatriaPolities.length > activeCliopatriaPolities.length && (
                  <button
                    type="button"
                    onClick={() => setPolityLimit((prev) => prev + 60)}
                    className="w-full py-1.5 rounded-lg bg-charcoal-900 hover:bg-charcoal-800 border border-gold/30 text-[10px] text-gold font-serif font-semibold transition-colors"
                  >
                    Load more polities ({filteredCliopatriaPolities.length - activeCliopatriaPolities.length} remaining)
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* 3. ANCIENT CITIES & HISTORICAL PLACES (PLEIADES) */}
        {activeTab === 'places' && (
          <div className="space-y-2.5">
            <div className="text-[10px] uppercase tracking-wider text-[#E6EAF0] font-serif font-bold flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-amber-300" />
              <span>Pleiades Ancient Cities &amp; Places</span>
            </div>
            <p className="text-[10px] text-parchment-400 leading-relaxed">
              Gazetteer of {ancientPlaces.length.toLocaleString()} validated historical settlements,
              ports, forts, and sanctuaries (CC BY 3.0; Mediterranean, Near East, &amp; Europe focus).
            </p>
            <input
              type="text"
              value={placeFilterText}
              onChange={(e) => setPlaceFilterText(e.target.value)}
              placeholder="Search Athens, Babylon, Petra, port..."
              className="w-full px-2.5 py-1.5 rounded-lg bg-charcoal-950 border border-charcoal-700 text-xs text-parchment-100 placeholder-parchment-500 focus:outline-none focus:border-amber-400"
            />
            <div className="space-y-1.5">
              {filteredAncientPlaces.map((ap) => (
                <button
                  key={ap.id}
                  onClick={() => {
                    onSelectAncientPlace(ap);
                    onFlyTo(ap.coordinates, 6.5);
                  }}
                  className="w-full p-2.5 rounded-lg bg-charcoal-950/75 border border-charcoal-700 hover:border-amber-400/50 text-left transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-serif font-bold text-xs text-white truncate">
                      {ap.title}
                    </span>
                    <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-charcoal-800 text-amber-300 shrink-0">
                      {ap.placeTypes[0] || 'site'}
                    </span>
                  </div>
                  <div className="text-[10px] text-parchment-400 mt-0.5 flex items-center justify-between">
                    <span>Pleiades #{ap.pleiadesId}</span>
                    <span>Precision: {ap.locationPrecision}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 4. RULERS */}
        {activeTab === 'rulers' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[10px] uppercase tracking-wider text-[#E6EAF0] font-serif font-bold flex items-center gap-1.5">
                <Crown className="w-3.5 h-3.5 text-gold" />
                <span>Global Historical Rulers</span>
              </div>
              <span className="text-[10px] text-parchment-400 font-mono">
                {filteredRulers.length.toLocaleString()} / {normalizedRulersCatalog.length.toLocaleString()}
              </span>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-parchment-400 absolute left-2.5 top-2 pointer-events-none" />
              <input
                type="text"
                value={rulerSearchText}
                onChange={(e) => {
                  setRulerSearchText(e.target.value);
                  setRulerPage(0);
                }}
                placeholder="Search ruler, dynasty, title, empire, 中文..."
                className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-charcoal-950 border border-charcoal-700 text-xs text-parchment-100 placeholder-parchment-500 focus:outline-none focus:border-gold"
              />
            </div>

            {/* Quick filter pills */}
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => {
                  setRulerYearOnly((v) => !v);
                  setRulerPage(0);
                }}
                className={`px-2 py-0.5 rounded text-[10px] border transition-colors ${
                  rulerYearOnly
                    ? 'bg-gold/20 border-gold text-gold font-semibold'
                    : 'bg-charcoal-950 border-charcoal-700 text-parchment-300 hover:border-gold/40'
                }`}
              >
                In {astroToYearString(currentYear)}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRulerFemaleOnly((v) => !v);
                  setRulerPage(0);
                }}
                className={`px-2 py-0.5 rounded text-[10px] border transition-colors ${
                  rulerFemaleOnly
                    ? 'bg-amber-950/60 border-amber-400 text-amber-200 font-semibold'
                    : 'bg-charcoal-950 border-charcoal-700 text-parchment-300 hover:border-amber-400/40'
                }`}
              >
                Female Rulers
              </button>
              <button
                type="button"
                onClick={() => {
                  setRulerPortraitOnly((v) => !v);
                  setRulerPage(0);
                }}
                className={`px-2 py-0.5 rounded text-[10px] border transition-colors ${
                  rulerPortraitOnly
                    ? 'bg-sky-950/50 border-sky-400 text-sky-200 font-semibold'
                    : 'bg-charcoal-950 border-charcoal-700 text-parchment-300 hover:border-sky-400/40'
                }`}
              >
                With Portrait
              </button>
            </div>

            {/* Era / Role / Dynasty selects */}
            <div className="grid grid-cols-2 gap-1.5 text-[10px]">
              <select
                value={rulerEraFilter}
                onChange={(e) => {
                  setRulerEraFilter(e.target.value as HistoricalEra | 'all');
                  setRulerPage(0);
                }}
                aria-label="Filter rulers by era"
                className="px-2 py-1 rounded bg-charcoal-950 border border-charcoal-700 text-parchment-200 focus:outline-none focus:border-gold"
              >
                <option value="all">All Eras</option>
                <option value="ancient">Ancient (&lt;500 BCE)</option>
                <option value="classical">Classical Antiquity</option>
                <option value="late_antiquity">Late Antiquity</option>
                <option value="medieval">Middle Ages</option>
                <option value="early_modern">Early Modern</option>
                <option value="modern">Modern</option>
              </select>
              <select
                value={rulerRoleFilter}
                onChange={(e) => {
                  setRulerRoleFilter(e.target.value as RulerCategory | 'all');
                  setRulerPage(0);
                }}
                aria-label="Filter rulers by category"
                className="px-2 py-1 rounded bg-charcoal-950 border border-charcoal-700 text-parchment-200 focus:outline-none focus:border-gold"
              >
                <option value="all">All Roles</option>
                <option value="prophet_community_leader">Prophets &amp; Community Founders</option>
                <option value="monarch">Monarchs</option>
                <option value="sovereign_ruler">Sovereign Rulers</option>
                <option value="regent">Regents</option>
                <option value="co_ruler">Co-Rulers</option>
                <option value="political_leader">Heads of State / PMs</option>
              </select>
            </div>

            {dynastiesIndex.length > 0 && (
              <div className="space-y-1.5">
                <select
                  value={rulerDynastyFilter}
                  onChange={(e) => {
                    setRulerDynastyFilter(e.target.value);
                    setRulerPage(0);
                  }}
                  aria-label="Filter rulers by dynasty"
                  className="w-full px-2 py-1 rounded bg-charcoal-950 border border-charcoal-700 text-[10px] text-parchment-200 focus:outline-none focus:border-gold"
                >
                  <option value="all">All Dynasties &amp; Houses ({dynastiesIndex.length})</option>
                  {dynastiesIndex.slice(0, 120).map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name} ({d.rulerCount})
                    </option>
                  ))}
                </select>
                {rulerDynastyFilter !== 'all' && (() => {
                  const activeDyn = dynastiesIndex.find((d) => d.name === rulerDynastyFilter);
                  if (!activeDyn) return null;
                  const dynText = activeDyn.description || activeDyn.summary;
                  return (
                    <div className="p-2.5 rounded-lg bg-charcoal-950/90 border border-gold/30 text-[10px] space-y-1">
                      <div className="flex items-start gap-2">
                        {activeDyn.emblemUrl && (
                          <img
                            src={activeDyn.emblemUrl}
                            alt={activeDyn.name}
                            className="w-7 h-7 object-contain rounded bg-charcoal-900 border border-gold/25 shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="font-serif font-bold text-white truncate">{activeDyn.name}</div>
                          {activeDyn.founders && activeDyn.founders.length > 0 && (
                            <div className="text-parchment-400 truncate">
                              Founder: <span className="text-parchment-200">{activeDyn.founders.join(', ')}</span>
                            </div>
                          )}
                        </div>
                      </div>
                      {dynText && (
                        <p className="text-parchment-300 leading-snug line-clamp-3">{dynText}</p>
                      )}
                    </div>
                  );
                })()}
              </div>
            )}

            {/* Ruler Cards List */}
            {pagedRulers.length === 0 ? (
              <div className="text-xs text-parchment-500 italic p-3 border border-charcoal-800 rounded-lg">
                No historical rulers match the active filters.
              </div>
            ) : (
              <div className="space-y-2">
                {pagedRulers.map((ruler) => {
                  const endY = ruler.reignOngoing ? 2026 : (ruler.reignEnd ?? ruler.reignStart);
                  const isReigning =
                    ruler.reignStart !== null &&
                    endY !== null &&
                    currentYear >= ruler.reignStart &&
                    currentYear <= endY;
                  const curatedPolity = POLITIES[ruler.polityId];
                  return (
                    <div
                      key={ruler.id}
                      onClick={() => {
                        onSelectRuler(ruler.id);
                        if (ruler.reignStart !== null) {
                          onYearSelect(ruler.reignStart);
                        }
                        if (curatedPolity?.capitalCoords) {
                          onFlyTo(curatedPolity.capitalCoords, 5);
                        } else if (ruler.id === 'prophet_muhammad') {
                          onFlyTo([24.4672, 39.6111], 5);
                        } else if (ruler.id === 'ruler_Q41370' || ruler.id === 'ruler_Q37085') {
                          onFlyTo([31.7767, 35.2345], 5);
                        }
                      }}
                      className={`p-2 rounded-lg border cursor-pointer transition-all flex items-start gap-2.5 ${
                        isReigning
                          ? 'bg-charcoal-950 border-gold shadow-glow-gold'
                          : 'bg-charcoal-950/65 border-charcoal-700 hover:border-gold/50'
                      }`}
                    >
                      <RulerThumb
                        url={ruler.portraitType === 'sacred_calligraphy' ? undefined : (ruler.portraitUrl ?? undefined)}
                        name={ruler.name}
                        color={curatedPolity?.color}
                        portraitType={ruler.portraitType}
                        arabicCalligraphy={ruler.arabicCalligraphy}
                        arabicHonorific={ruler.arabicHonorific}
                        rulerId={ruler.id}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-1">
                          <span className="font-serif font-bold text-xs text-white leading-tight truncate">
                            {ruler.name}
                          </span>
                          <span
                            className={`text-[8px] uppercase px-1.5 py-0.5 rounded shrink-0 border ${
                              ruler.verificationStatus === 'Verified'
                                ? 'text-emerald-300 bg-emerald-950/40 border-emerald-500/30'
                                : ruler.verificationStatus === 'Disputed'
                                ? 'text-amber-300 bg-amber-950/40 border-amber-500/30'
                                : 'text-parchment-300 bg-charcoal-800 border-charcoal-700'
                            }`}
                          >
                            {ruler.rulerCategory === 'prophet_community_leader'
                              ? 'prophet & leader'
                              : ruler.rulerCategory === 'political_leader'
                              ? 'leader'
                              : ruler.rulerCategory.replace(/_/g, ' ')}
                          </span>
                        </div>
                        {ruler.nativeName && ruler.nativeName[0] && (
                          <div className="text-[10px] text-parchment-400 truncate">
                            {ruler.nativeName[0]}
                          </div>
                        )}
                        <div className="text-[10px] text-parchment-300 mt-0.5 truncate">
                          {ruler.polityName}
                          {ruler.dynasty ? ` • ${ruler.dynasty}` : ''}
                        </div>
                        <div className="text-[10px] text-gold/90 mt-0.5 flex items-center justify-between gap-1">
                          <span className="truncate">
                            {ruler.reignDisplay
                              ? ruler.reignDisplay
                              : ruler.reignStart !== null
                              ? `${ruler.reignApprox ? 'c. ' : ''}${astroToYearString(ruler.reignStart)} – ${
                                  ruler.reignOngoing
                                    ? 'Present'
                                    : ruler.reignEnd !== null
                                    ? astroToYearString(ruler.reignEnd)
                                    : '?'
                                }`
                              : ruler.birthYear !== null && ruler.birthYear !== undefined
                              ? `Life: ${astroToYearString(ruler.birthYear)}${
                                  ruler.deathYear !== null && ruler.deathYear !== undefined
                                    ? ` – ${astroToYearString(ruler.deathYear)}`
                                    : ''
                                }`
                              : 'Dates undated'}
                          </span>
                          {ruler.victoriesCount > 0 && (
                            <span className="text-[9px] text-emerald-300 shrink-0 font-mono">
                              ⚔ {ruler.victoriesCount}W{ruler.defeatsCount > 0 ? `/${ruler.defeatsCount}L` : ''}
                            </span>
                          )}
                        </div>
                        {ruler.shortSummary && (
                          <p className="text-[10px] text-parchment-400 mt-1 line-clamp-2 leading-snug">
                            {ruler.shortSummary}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Pagination Footer */}
            {totalRulerPages > 1 && (
              <div className="flex items-center justify-between pt-2 border-t border-charcoal-800 text-[10px]">
                <button
                  type="button"
                  disabled={safeRulerPage === 0}
                  onClick={() => setRulerPage((p) => Math.max(0, p - 1))}
                  className="px-2 py-1 rounded bg-charcoal-950 border border-charcoal-700 text-parchment-200 disabled:opacity-40 inline-flex items-center gap-1"
                >
                  <ChevronLeft className="w-3 h-3" /> Prev
                </button>
                <span className="text-parchment-400 font-mono">
                  Page {safeRulerPage + 1} / {totalRulerPages}
                </span>
                <button
                  type="button"
                  disabled={safeRulerPage >= totalRulerPages - 1}
                  onClick={() => setRulerPage((p) => Math.min(totalRulerPages - 1, p + 1))}
                  className="px-2 py-1 rounded bg-charcoal-950 border border-charcoal-700 text-parchment-200 disabled:opacity-40 inline-flex items-center gap-1"
                >
                  Next <ChevronRight className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* 5. WARS & CONFLICTS */}
        {activeTab === 'wars' && (
          <div className="space-y-2.5">
            <div className="text-[10px] uppercase tracking-wider text-red-400 font-serif font-bold flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Swords className="w-3.5 h-3.5" />
                <span>Historical Wars &amp; Conflicts</span>
              </span>
              <span className="text-[9px] text-parchment-500 font-normal">
                {warsList.length + enrichedWars.length} indexed
              </span>
            </div>

            <input
              type="text"
              value={warFilterText}
              onChange={(e) => setWarFilterText(e.target.value)}
              placeholder="Search wars, belligerents, regions..."
              className="w-full px-2.5 py-1.5 rounded bg-charcoal-950 border border-charcoal-700 text-xs text-parchment-100 placeholder-parchment-500 focus:outline-none focus:border-red-400/50"
            />

            <div className="flex gap-1">
              {[
                { key: 'all', label: 'All Sources' },
                { key: 'active', label: `Active (${astroToYearString(currentYear)})` },
                { key: 'curated', label: 'Campaign Maps' },
              ].map((s) => (
                <button
                  key={s.key}
                  onClick={() => setWarScope(s.key as 'all' | 'active' | 'curated')}
                  className={`flex-1 py-1 px-1.5 rounded text-[9px] font-serif uppercase border transition-colors ${
                    warScope === s.key
                      ? 'bg-red-950/60 border-red-400/60 text-red-200'
                      : 'bg-charcoal-950 border-charcoal-800 text-parchment-400 hover:text-parchment-200'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {filteredCuratedWars.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[9px] uppercase tracking-wider text-parchment-500 font-serif">
                  Curated War Campaigns ({filteredCuratedWars.length})
                </div>
                {filteredCuratedWars.map((war) => {
                  const isOngoing =
                    currentYear >= war.startDate && currentYear <= war.endDate;
                  return (
                    <div
                      key={war.id}
                      onClick={() => {
                        onSelectWar(war.id);
                        onYearSelect(war.startDate);
                      }}
                      className={`p-2.5 rounded-lg border cursor-pointer transition-all ${
                        isOngoing
                          ? 'bg-red-950/30 border-red-500 shadow-glow-gold'
                          : 'bg-charcoal-950/60 border-charcoal-700 hover:border-red-400/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-serif font-bold text-xs text-white">
                          {war.name}
                        </span>
                        <span className="text-[9px] uppercase px-1.5 py-0.2 rounded bg-charcoal-800 text-red-300 shrink-0">
                          {war.region}
                        </span>
                      </div>
                      <div className="text-[10px] text-parchment-400 mt-0.5">
                        {astroToYearString(war.startDate)} – {astroToYearString(war.endDate)}
                      </div>
                      <p className="text-[10px] text-parchment-300/80 mt-1 line-clamp-2">
                        {war.outcome}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}

            {filteredGlobalWars.length > 0 && (
              <div className="space-y-1.5 pt-1 border-t border-charcoal-800">
                <div className="text-[9px] uppercase tracking-wider text-[#E6EAF0] font-serif font-bold">
                  Global Conflicts · HistWarDB &amp; War Atlas (showing {filteredGlobalWars.length})
                </div>
                {filteredGlobalWars.map((ew) => (
                  <div
                    key={ew.id}
                    onClick={() => {
                      onSelectEnrichedWar?.(ew);
                      onYearSelect(ew.startYear);
                    }}
                    className="p-2.5 rounded-lg bg-charcoal-950/60 border border-charcoal-700 hover:border-red-400/40 cursor-pointer transition-all"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-serif font-bold text-xs text-white">
                        {ew.name}
                      </span>
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-charcoal-800 text-parchment-300 shrink-0">
                        {ew.battleCount} battles
                      </span>
                    </div>
                    <div className="text-[10px] text-parchment-400 mt-0.5 flex items-center justify-between">
                      <span>{astroToYearString(ew.startYear)} – {astroToYearString(ew.endYear)}</span>
                      <span className="text-parchment-500">{ew.region || 'Global'}</span>
                    </div>
                    {ew.participants.length > 0 && (
                      <div className="text-[10px] text-parchment-300/80 mt-1 line-clamp-1">
                        Belligerents: {ew.participants.slice(0, 4).map((p) => p.name).join(', ')}
                        {ew.participants.length > 4 ? ` +${ew.participants.length - 4}` : ''}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {filteredCuratedWars.length === 0 && filteredGlobalWars.length === 0 && (
              <div className="text-xs text-parchment-500 italic p-3 border border-charcoal-800 rounded">
                No historical wars match the current filter.
              </div>
            )}
          </div>
        )}

        {/* 6. EVENTS */}
        {activeTab === 'events' && (
          <div className="space-y-2.5">
            <div className="text-[10px] uppercase tracking-wider text-[#E6EAF0] font-serif font-bold flex items-center justify-between gap-1.5">
              <span className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-gold" />
                <span>Epochal World Events</span>
              </span>
              <span className="text-[9px] text-parchment-500 font-normal">
                {eventsList.length + supplementalEvents.length} documented
              </span>
            </div>

            <input
              type="text"
              value={eventFilterText}
              onChange={(e) => setEventFilterText(e.target.value)}
              placeholder="Search global events, treaties, inventions..."
              className="w-full px-2.5 py-1.5 rounded bg-charcoal-950 border border-charcoal-700 text-xs text-parchment-100 placeholder-parchment-500 focus:outline-none focus:border-gold"
            />

            {filteredCuratedEvents.map((event) => (
              <div
                key={event.id}
                onClick={() => {
                  onSelectEvent(event.id);
                  onYearSelect(event.year);
                  if (event.coordinates) onFlyTo(event.coordinates, 5);
                }}
                className="p-2.5 rounded-lg bg-charcoal-950/70 border border-charcoal-700 hover:border-gold/40 cursor-pointer transition-all"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-serif font-bold text-xs text-white">
                    ★ {event.name}
                  </span>
                  <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-charcoal-800 text-parchment-400 shrink-0">
                    {event.category}
                  </span>
                </div>
                <div className="text-[10px] text-parchment-300 mt-0.5">
                  {event.dateString} • {event.locationName}
                </div>
                <p className="text-[10px] text-parchment-300/70 mt-1 line-clamp-2">
                  {event.description}
                </p>
              </div>
            ))}

            {filteredSupplementalEvents.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-charcoal-800">
                <div className="text-[9px] uppercase tracking-wider text-[#E6EAF0] font-serif font-bold">
                  Global Chronicles &amp; Milestones (showing {filteredSupplementalEvents.length})
                </div>
                {filteredSupplementalEvents.map((se) => (
                  <div
                    key={se.id}
                    onClick={() => {
                      onSelectSupplementalEvent?.(se);
                      onYearSelect(se.year);
                      if (se.coordinates) onFlyTo(se.coordinates, 5);
                    }}
                    className="p-2.5 rounded-lg bg-charcoal-950/60 border border-charcoal-700 hover:border-gold/40 cursor-pointer transition-all"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-serif font-bold text-xs text-white">
                        ★ {se.name}
                      </span>
                      <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-charcoal-800 text-parchment-400 shrink-0">
                        {se.category}
                      </span>
                    </div>
                    <div className="text-[10px] text-gold/80 mt-0.5">
                      {se.dateString} • {se.locationName}
                    </div>
                    <p className="text-[10px] text-parchment-300/75 mt-1 line-clamp-2">
                      {se.description}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 7. REGIONS */}
        {activeTab === 'regions' && (
          <div className="space-y-2">
            <div className="text-[10px] uppercase tracking-wider text-[#E6EAF0] font-serif font-bold">
              Filter by Geographic Theater
            </div>
            {[
              { id: 'all', label: 'Global (All Continents)', coords: [32.0, 35.0], zoom: 2.5 },
              { id: 'europe', label: 'Europe', coords: [48.0, 15.0], zoom: 4 },
              { id: 'middle_east', label: 'Middle East & Levant', coords: [32.0, 44.0], zoom: 4.5 },
              { id: 'east_asia', label: 'East Asia', coords: [35.0, 110.0], zoom: 4 },
              { id: 'south_asia', label: 'South Asia & India', coords: [22.0, 78.0], zoom: 4.5 },
              { id: 'central_asia', label: 'Central Asia & Steppe', coords: [45.0, 75.0], zoom: 4 },
              { id: 'north_africa', label: 'North Africa & Nile', coords: [28.0, 25.0], zoom: 4 },
              { id: 'south_america', label: 'South America (Andes)', coords: [-14.0, -70.0], zoom: 4 },
              { id: 'central_america', label: 'Central America (Mesoamerica)', coords: [19.0, -98.0], zoom: 5 },
            ].map((reg) => (
              <button
                key={reg.id}
                onClick={() => {
                  onSelectRegion(reg.id as any);
                  onFlyTo(reg.coords as [number, number], reg.zoom);
                }}
                className={`w-full p-2 rounded-lg text-left text-xs font-serif transition-all flex items-center justify-between ${
                  selectedRegion === reg.id
                    ? 'bg-gold/20 text-gold font-bold border border-gold/40'
                    : 'bg-charcoal-950 text-parchment-200 border border-charcoal-700 hover:bg-charcoal-800'
                }`}
              >
                <span>{reg.label}</span>
                <ChevronRight className="w-3.5 h-3.5 text-parchment-400" />
              </button>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
};
