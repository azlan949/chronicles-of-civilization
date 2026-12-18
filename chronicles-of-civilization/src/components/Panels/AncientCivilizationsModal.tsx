import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Compass,
  Crown,
  Globe,
  Landmark,
  Layers,
  MapPin,
  Pickaxe,
  Scroll,
  Search,
  Shield,
  Sparkles,
  Swords,
  Users,
  X,
  ArrowLeft,
  ArrowUpRight,
  Clock,
  Info,
  Camera,
  Palette,
  AlertTriangle,
  ExternalLink,
} from 'lucide-react';
import {
  AncientCivilization,
  AncientCivRegion,
  CliopatriaFeatureProps,
  EnrichedWarRecord,
  MapLayerState,
  WikidataBattleRecord,
} from '../../types';
import { astroToYearString } from '../../utils/dateUtils';
import { getHistoricalSnapshot } from '../../services/historyEngine';
import { AtlasBasemapTheme, HistoricalMap } from '../Map/HistoricalMap';
import { AncientCivGlobePin, Earth3DGlobe } from '../Map/Earth3DGlobe';
import { POLITIES } from '../../data/polities';

const ALL_REGIONS: ('All Regions' | AncientCivRegion)[] = [
  'All Regions',
  'Africa',
  'Mesopotamia & Near East',
  'South Asia',
  'East Asia',
  'Southeast Asia',
  'Europe',
  'Central Asia & Steppe',
  'The Americas',
  'Oceania',
];

const REGION_COLORS: Record<AncientCivRegion, string> = {
  Africa: '#d97706',
  'Mesopotamia & Near East': '#c2410c',
  'South Asia': '#059669',
  'East Asia': '#dc2626',
  'Southeast Asia': '#0d9488',
  Europe: '#2563eb',
  'Central Asia & Steppe': '#9333ea',
  'The Americas': '#16a34a',
  Oceania: '#0284c7',
};

type ProfileTab =
  | 'overview'
  | 'geography'
  | 'society'
  | 'architecture'
  | 'rulers_wars'
  | 'visuals'
  | 'sources';

type VisualSubTab = 'photos' | 'artefacts' | 'reconstructions';

interface AncientCivilizationsModalProps {
  civilizations: AncientCivilization[];
  initialSelectedCivId?: string | null;
  warsCatalog: EnrichedWarRecord[];
  battlesCatalog: WikidataBattleRecord[];
  atlasTheme?: AtlasBasemapTheme;
  initialMapMode?: 'globe3d' | 'atlas';
  onClose: () => void;
  onJumpToWorldAtlas: (lat: number, lng: number, year: number, polityId?: string | null) => void;
  onOpenCliopatriaPolity?: (props: CliopatriaFeatureProps) => void;
  onOpenRuler: (rulerId: string) => void;
  onOpenWar: (warId: string) => void;
  onOpenBattle: (battleId: string) => void;
  onOpenPlace: (lat: number, lng: number, title: string, placeId?: string) => void;
}

const RECENT_STORAGE_KEY = 'chronicles_recent_ancient_civs_v1';

const REGION_FOCUS_COORDS: Record<'All Regions' | AncientCivRegion, { coords: [number, number]; zoom: number }> = {
  'All Regions': { coords: [26, 22], zoom: 1.9 },
  Africa: { coords: [14, 20], zoom: 2.8 },
  'Mesopotamia & Near East': { coords: [33, 44], zoom: 3.6 },
  'South Asia': { coords: [22, 78], zoom: 3.4 },
  'East Asia': { coords: [35, 114], zoom: 3.2 },
  'Southeast Asia': { coords: [12, 104], zoom: 3.5 },
  Europe: { coords: [44, 14], zoom: 3.4 },
  'Central Asia & Steppe': { coords: [43, 72], zoom: 3.2 },
  'The Americas': { coords: [8, -82], zoom: 2.5 },
  Oceania: { coords: [-14, 168], zoom: 2.8 },
};

const NOOP = () => {};

export const AncientCivilizationsModal: React.FC<AncientCivilizationsModalProps> = ({
  civilizations,
  initialSelectedCivId,
  warsCatalog,
  battlesCatalog,
  atlasTheme = 'parchment',
  initialMapMode = 'globe3d',
  onClose,
  onJumpToWorldAtlas,
  onOpenCliopatriaPolity,
  onOpenRuler,
  onOpenWar,
  onOpenBattle,
  onOpenPlace,
}) => {
  const [selectedRegion, setSelectedRegion] = useState<'All Regions' | AncientCivRegion>('All Regions');
  const [eraFilter, setEraFilter] = useState<'all' | 'bronze' | 'iron' | 'classical' | 'late'>('all');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAllInGlobal, setShowAllInGlobal] = useState(false);
  const [brokenImgUrls, setBrokenImgUrls] = useState<Record<string, boolean>>({});
  const [selectedCivId, setSelectedCivId] = useState<string | null>(initialSelectedCivId ?? null);
  const [activeTab, setActiveTab] = useState<ProfileTab>('overview');
  const [mapMode, setMapMode] = useState<'historical' | 'modern' | 'sites'>('historical');
  const [atlasEngine, setAtlasEngine] = useState<'globe3d' | 'atlas'>(initialMapMode);
  const [homeMapYear, setHomeMapYear] = useState<number>(-400);
  const [detailMapYear, setDetailMapYear] = useState<number>(-1500);
  const [showPleiadesSites, setShowPleiadesSites] = useState<boolean>(true);
  const [visualSubTab, setVisualSubTab] = useState<VisualSubTab>('photos');
  const [recentIds, setRecentIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(RECENT_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (initialSelectedCivId) {
      setSelectedCivId(initialSelectedCivId);
      setActiveTab('overview');
    }
  }, [initialSelectedCivId]);

  const selectedCiv = useMemo(
    () => civilizations.find((c) => c.id === selectedCivId) || null,
    [civilizations, selectedCivId]
  );

  // Sync interactive historical map year automatically with eraFilter & selectedCiv
  useEffect(() => {
    const eraYearMap: Record<typeof eraFilter, number> = {
      all: -400,
      bronze: -1600,
      iron: -750,
      classical: -100,
      late: 750,
    };
    setHomeMapYear(eraYearMap[eraFilter]);
  }, [eraFilter]);

  useEffect(() => {
    if (selectedCiv) {
      setDetailMapYear(Math.round((selectedCiv.startYear + selectedCiv.endYear) / 2));
    }
  }, [selectedCiv]);

  const effectiveMapYear = selectedCiv ? detailMapYear : homeMapYear;
  const embeddedSnapshot = useMemo(
    () => getHistoricalSnapshot(effectiveMapYear),
    [effectiveMapYear]
  );

  const embeddedLayers = useMemo<MapLayerState>(
    () => ({
      territories: true,
      borders: true,
      ancientPlaces: selectedCiv ? (mapMode === 'sites' || showPleiadesSites) : showPleiadesSites,
      capitals: true,
      battles: false,
      campaigns: false,
      events: false,
      modernBorders: selectedCiv ? mapMode === 'modern' : false,
      ancientRoads: true,
      aqueductsCanals: false,
      inlandWaterways: false,
      cshapesBorders: false,
    }),
    [selectedCiv, mapMode, showPleiadesSites]
  );

  const embeddedFlyTo = useMemo(() => {
    if (selectedCiv) {
      return {
        coords: selectedCiv.centerCoords,
        zoom: selectedCiv.approxRadiusKm > 900 ? 3.5 : 4.6,
        timestamp: selectedCiv.startYear * 17 + effectiveMapYear,
      };
    }
    const focus = REGION_FOCUS_COORDS[selectedRegion];
    return {
      coords: focus.coords,
      zoom: focus.zoom,
      timestamp: selectedRegion.length * 13 + eraFilter.length,
    };
  }, [selectedCiv, selectedRegion, eraFilter, effectiveMapYear]);

  const embeddedCivPins = useMemo<AncientCivGlobePin[]>(() => {
    if (selectedCiv) {
      const pins: AncientCivGlobePin[] = [
        {
          id: selectedCiv.id,
          name: selectedCiv.name,
          region: selectedCiv.region,
          color: REGION_COLORS[selectedCiv.region],
          coords: selectedCiv.centerCoords,
          dateDisplay: selectedCiv.dateDisplay,
          selected: true,
        },
      ];
      selectedCiv.linkedPlaces.forEach((pl, i) => {
        pins.push({
          id: `site:${pl.id || i}:${pl.title}`,
          name: pl.title,
          region: pl.modernCountry || selectedCiv.region,
          color: '#34d399',
          coords: pl.coordinates,
          dateDisplay: pl.kind || 'Archaeological Site',
        });
      });
      return pins;
    }
    return []; // filled dynamically after filteredCivs memo
  }, [selectedCiv]);

  const warMap = useMemo(() => {
    const m = new Map<string, EnrichedWarRecord>();
    for (const w of warsCatalog) m.set(w.id, w);
    return m;
  }, [warsCatalog]);

  const battleMap = useMemo(() => {
    const m = new Map<string, WikidataBattleRecord>();
    for (const b of battlesCatalog) m.set(b.id, b);
    return m;
  }, [battlesCatalog]);

  const openCivilization = (id: string) => {
    setSelectedCivId(id);
    setActiveTab('overview');
    setVisualSubTab('photos');
    setRecentIds((prev) => {
      const next = [id, ...prev.filter((x) => x !== id)].slice(0, 6);
      try {
        localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
  };

  const regionCounts = useMemo(() => {
    const counts: Record<string, number> = { 'All Regions': civilizations.length };
    for (const c of civilizations) {
      counts[c.region] = (counts[c.region] || 0) + 1;
    }
    return counts;
  }, [civilizations]);

  const classifications = useMemo(() => {
    const s = new Set(civilizations.map((c) => c.classification));
    return ['all', ...Array.from(s)];
  }, [civilizations]);

  const filteredCivs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return civilizations.filter((c) => {
      if (selectedRegion !== 'All Regions' && c.region !== selectedRegion) return false;
      if (classFilter !== 'all' && c.classification !== classFilter) return false;
      if (eraFilter === 'bronze' && c.startYear > -1200) return false;
      if (eraFilter === 'iron' && (c.endYear < -1200 || c.startYear > -500)) return false;
      if (eraFilter === 'classical' && (c.endYear < -500 || c.startYear > 500)) return false;
      if (eraFilter === 'late' && c.endYear < 500) return false;
      if (q) {
        const haystack = [
          c.name,
          ...c.alternativeNames,
          ...(c.scriptsAndNativeNames || []),
          c.region,
          c.subregion,
          ...c.geography.majorCities,
          ...c.geography.modernCountries,
          ...c.linkedRulers.map((r) => r.name),
          c.overview,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [civilizations, selectedRegion, eraFilter, classFilter, searchQuery]);

  const recentlyViewedCivs = useMemo(
    () =>
      recentIds
        .map((id) => civilizations.find((c) => c.id === id))
        .filter((c): c is AncientCivilization => Boolean(c)),
    [recentIds, civilizations]
  );

  // Map pins for currently filtered civilizations (for Home Atlas)
  const homeCivPins = useMemo<AncientCivGlobePin[]>(
    () =>
      filteredCivs.map((c) => ({
        id: c.id,
        name: c.name,
        region: c.region,
        color: REGION_COLORS[c.region],
        coords: c.centerCoords,
        dateDisplay: c.dateDisplay,
        selected: c.id === selectedCivId,
      })),
    [filteredCivs, selectedCivId]
  );

  const handlePinSelect = (pinId: string) => {
    if (pinId.startsWith('site:')) {
      if (!selectedCiv) return;
      const parts = pinId.split(':');
      const idxOrId = parts[1];
      const title = parts.slice(2).join(':');
      const place =
        selectedCiv.linkedPlaces.find((p, i) => (p.id ? p.id === idxOrId : String(i) === idxOrId)) ||
        selectedCiv.linkedPlaces.find((p) => p.title === title);
      if (place) {
        onOpenPlace(place.coordinates[0], place.coordinates[1], place.title, place.id);
      }
      return;
    }
    openCivilization(pinId);
  };

  const handleEmbeddedCliopatriaClick = (props: CliopatriaFeatureProps) => {
    const matched = civilizations.find(
      (c) =>
        c.cliopatriaId === props.id ||
        c.name.toLowerCase() === (props.name || '').toLowerCase()
    );
    if (matched) {
      openCivilization(matched.id);
    } else if (onOpenCliopatriaPolity) {
      onOpenCliopatriaPolity(props);
    }
  };

  const handleEmbeddedCuratedClick = (polity: { id: string; name: string }) => {
    const matched = civilizations.find((c) => c.curatedPolityId === polity.id);
    if (matched) {
      openCivilization(matched.id);
    } else {
      const yr = POLITIES[polity.id]?.startDate ?? effectiveMapYear;
      const crd = POLITIES[polity.id]?.capitalCoords ?? [30, 30];
      onJumpToWorldAtlas(crd[0], crd[1], yr, polity.id);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Ancient Civilizations Encyclopedia"
      className="fixed inset-0 z-[1500] bg-charcoal-950/95 backdrop-blur-md flex flex-col overflow-hidden"
      data-tour="ancient-civ-modal"
    >
      {/* Top Encyclopedia Header */}
      <div className="shrink-0 border-b border-charcoal-800 bg-charcoal-900/95 px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {selectedCiv ? (
            <button
              onClick={() => setSelectedCivId(null)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 border border-charcoal-700 text-xs font-medium text-parchment-100 transition-colors shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-gold" />
              <span>All Civilizations</span>
            </button>
          ) : (
            <div className="w-9 h-9 rounded-lg bg-amber-950/70 border border-amber-700/60 flex items-center justify-center shrink-0">
              <Landmark className="w-5 h-5 text-amber-300" />
            </div>
          )}
          <div className="min-w-0">
            <h2 className="font-serif font-bold text-base sm:text-lg text-white tracking-wide truncate flex items-center gap-2">
              {selectedCiv ? selectedCiv.name : 'ANCIENT CIVILIZATIONS'}
              {!selectedCiv && (
                <span className="hidden sm:inline-block text-[10px] uppercase tracking-widest px-2 py-0.5 rounded bg-charcoal-800 border border-gold/30 text-[#E6EAF0] font-sans font-semibold">
                  Global Encyclopedia
                </span>
              )}
            </h2>
            <p className="text-[11px] text-parchment-400 truncate">
              {selectedCiv
                ? `${selectedCiv.region} · ${selectedCiv.subregion} · ${selectedCiv.dateDisplay}`
                : `${civilizations.length} documented civilizations & complex societies across all 9 global regions`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {selectedCiv && (
            <button
              onClick={() => {
                const midYear = Math.round((selectedCiv.startYear + selectedCiv.endYear) / 2);
                const polityTarget = selectedCiv.cliopatriaId || selectedCiv.curatedPolityId || null;
                onJumpToWorldAtlas(
                  selectedCiv.centerCoords[0],
                  selectedCiv.centerCoords[1],
                  midYear,
                  polityTarget
                );
              }}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gold hover:bg-amber-400 text-charcoal-950 text-xs font-bold transition-colors shadow"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Open in World Atlas ({astroToYearString(Math.round((selectedCiv.startYear + selectedCiv.endYear) / 2))})</span>
            </button>
          )}
          <button
            onClick={onClose}
            aria-label="Close Ancient Civilizations Encyclopedia"
            className="p-2 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 border border-charcoal-700 text-parchment-300 hover:text-parchment-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Content */}
      {!selectedCiv ? (
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-6">
          {/* Controls Row: Search + Era + Classification */}
          <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
            <div className="lg:col-span-5">
              <div className="relative">
                <Search className="w-4 h-4 text-parchment-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search civilizations, rulers, capitals, scripts, or modern countries..."
                  className="w-full h-[42px] pl-9 pr-4 py-2 rounded-xl bg-charcoal-900 border border-charcoal-700 focus:border-gold text-xs sm:text-sm text-parchment-100 placeholder-parchment-500 outline-none"
                />
              </div>
            </div>

            <div className="lg:col-span-4 flex flex-wrap items-center gap-1.5 bg-charcoal-900 border border-charcoal-800 rounded-xl p-1.5">
              {(
                [
                  ['all', 'All Eras'],
                  ['bronze', '<1200 BCE'],
                  ['iron', '1200–500 BCE'],
                  ['classical', '500 BCE–500 CE'],
                  ['late', 'Post-500 CE'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  onClick={() => setEraFilter(val)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
                    eraFilter === val
                      ? 'bg-gold text-charcoal-950 font-bold'
                      : 'text-parchment-300 hover:bg-charcoal-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="lg:col-span-3">
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="w-full h-full min-h-[42px] px-3 py-2 rounded-xl bg-charcoal-900 border border-charcoal-700 text-xs text-parchment-100 outline-none"
              >
                {classifications.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls === 'all' ? 'All Political / Cultural Types' : cls}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Global Region Filter Tabs (All 9 World Regions) */}
          <div className="max-w-7xl mx-auto flex flex-wrap gap-2">
            {ALL_REGIONS.map((reg) => {
              const active = selectedRegion === reg;
              const dotColor = reg === 'All Regions' ? '#d4af37' : REGION_COLORS[reg];
              return (
                <button
                  key={reg}
                  onClick={() => setSelectedRegion(reg)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-medium transition-all ${
                    active
                      ? 'bg-amber-950/80 border-gold text-gold shadow-sm'
                      : 'bg-charcoal-900/80 border-charcoal-700 text-parchment-300 hover:border-charcoal-500'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: dotColor }}
                  />
                  <span>{reg}</span>
                  <span className="text-[10px] opacity-75">({regionCounts[reg] || 0})</span>
                </button>
              );
            })}
          </div>

          {/* Interactive Historical World Atlas (3D Globe & 2D MapLibre — Replaces Static Schematic Map) */}
          <div className="max-w-7xl mx-auto rounded-2xl bg-charcoal-900/85 border border-gold/30 p-3 sm:p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Compass className="w-4 h-4 text-gold" />
                <span className="text-xs font-serif font-bold uppercase tracking-wider text-[#E6EAF0]">
                  Interactive Historical World Atlas ({filteredCivs.length} matched societies · {astroToYearString(homeMapYear)})
                </span>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex items-center bg-charcoal-950 rounded-lg p-0.5 border border-charcoal-700 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setAtlasEngine('globe3d')}
                    className={`px-2 py-1 rounded-md font-serif transition-all ${
                      atlasEngine === 'globe3d'
                        ? 'bg-gold text-charcoal-950 font-bold'
                        : 'text-parchment-300 hover:text-gold'
                    }`}
                  >
                    3D Globe
                  </button>
                  <button
                    type="button"
                    onClick={() => setAtlasEngine('atlas')}
                    className={`px-2 py-1 rounded-md font-serif transition-all ${
                      atlasEngine === 'atlas'
                        ? 'bg-gold text-charcoal-950 font-bold'
                        : 'text-parchment-300 hover:text-gold'
                    }`}
                  >
                    2D Map
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPleiadesSites((v) => !v)}
                  className={`px-2 py-1 rounded-lg border text-[11px] font-medium transition-colors ${
                    showPleiadesSites
                      ? 'bg-amber-950/80 border-amber-500/60 text-amber-200'
                      : 'bg-charcoal-950 border-charcoal-700 text-parchment-400'
                  }`}
                >
                  Sites &amp; Roads: {showPleiadesSites ? 'ON' : 'OFF'}
                </button>
                <div className="flex items-center gap-1.5 text-[10px] text-parchment-300 bg-charcoal-950 px-2 py-1 rounded-lg border border-charcoal-800">
                  <span>Year:</span>
                  <input
                    type="range"
                    min={-3200}
                    max={1400}
                    step={50}
                    value={homeMapYear}
                    onChange={(e) => setHomeMapYear(Number(e.target.value))}
                    className="w-24 accent-amber-400"
                    aria-label="Ancient Civilizations historical atlas year"
                  />
                  <span className="font-mono text-gold font-bold min-w-[64px]">
                    {astroToYearString(homeMapYear)}
                  </span>
                </div>
              </div>
            </div>
            <div
              className="relative w-full h-[320px] sm:h-[380px] overflow-hidden rounded-xl bg-charcoal-950 border border-charcoal-800"
              data-testid="ancient-civ-live-atlas"
            >
              {atlasEngine === 'globe3d' ? (
                <Earth3DGlobe
                  snapshot={embeddedSnapshot}
                  activeLayers={embeddedLayers}
                  flyToCoords={embeddedFlyTo}
                  atlasTheme={atlasTheme}
                  quality="medium"
                  initialCenter={REGION_FOCUS_COORDS[selectedRegion].coords ? {
                    lat: REGION_FOCUS_COORDS[selectedRegion].coords[0],
                    lng: REGION_FOCUS_COORDS[selectedRegion].coords[1],
                    zoom: REGION_FOCUS_COORDS[selectedRegion].zoom,
                  } : undefined}
                  ancientCivPins={homeCivPins}
                  onSelectAncientCivPin={handlePinSelect}
                  onHoverTerritory={NOOP}
                  onLeaveTerritory={NOOP}
                  onSelectTerritory={handleEmbeddedCuratedClick}
                  onSelectCliopatriaPolity={handleEmbeddedCliopatriaClick}
                  onSelectAncientPlace={(pid) => onOpenPlace(0, 0, 'Ancient Site', pid)}
                  onSelectBattle={NOOP}
                  onSelectWikidataBattle={NOOP}
                  onSelectEvent={NOOP}
                  onSelectCapital={NOOP}
                  onMapClickCoordinates={NOOP}
                  onSwitchTo2DAtlas={() => setAtlasEngine('atlas')}
                />
              ) : (
                <HistoricalMap
                  snapshot={embeddedSnapshot}
                  activeLayers={embeddedLayers}
                  flyToCoords={embeddedFlyTo}
                  atlasTheme={atlasTheme}
                  initialCenter={{
                    lat: REGION_FOCUS_COORDS[selectedRegion].coords[0],
                    lng: REGION_FOCUS_COORDS[selectedRegion].coords[1],
                    zoom: REGION_FOCUS_COORDS[selectedRegion].zoom,
                  }}
                  ancientCivPins={homeCivPins}
                  onSelectAncientCivPin={handlePinSelect}
                  onHoverTerritory={NOOP}
                  onLeaveTerritory={NOOP}
                  onSelectTerritory={handleEmbeddedCuratedClick}
                  onSelectCliopatriaPolity={handleEmbeddedCliopatriaClick}
                  onSelectAncientPlace={(pid) => onOpenPlace(0, 0, 'Ancient Site', pid)}
                  onSelectBattle={NOOP}
                  onSelectWikidataBattle={NOOP}
                  onSelectEvent={NOOP}
                  onSelectCapital={NOOP}
                  onMapClickCoordinates={NOOP}
                />
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-parchment-400">
              <span>
                Displaying live Cliopatria territories, AWMC ancient roads, Pleiades settlements, and clickable civilization markers synchronized to {astroToYearString(homeMapYear)}.
              </span>
              <button
                type="button"
                onClick={() =>
                  onJumpToWorldAtlas(
                    REGION_FOCUS_COORDS[selectedRegion].coords[0],
                    REGION_FOCUS_COORDS[selectedRegion].coords[1],
                    homeMapYear,
                    null
                  )
                }
                className="text-gold hover:underline font-serif font-semibold flex items-center gap-1"
              >
                Open in Full-Screen World Atlas <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Recently Explored Strip */}
          {recentlyViewedCivs.length > 0 && (
            <div className="max-w-7xl mx-auto space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-parchment-400 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-gold" />
                <span>Recently Explored</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {recentlyViewedCivs.map((rc) => (
                  <button
                    key={rc.id}
                    onClick={() => openCivilization(rc.id)}
                    className="px-3 py-1.5 rounded-lg bg-charcoal-900 hover:bg-charcoal-800 border border-charcoal-700 text-xs text-parchment-200 flex items-center gap-2 transition-colors"
                  >
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: REGION_COLORS[rc.region] }}
                    />
                    <span className="font-medium">{rc.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Civilizations Grid */}
          {(() => {
            const shouldLimit =
              !showAllInGlobal &&
              selectedRegion === 'All Regions' &&
              !searchQuery.trim() &&
              eraFilter === 'all' &&
              classFilter === 'all' &&
              filteredCivs.length > 24;
            const visibleList = shouldLimit ? filteredCivs.slice(0, 24) : filteredCivs;
            return (
              <>
                <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pb-4">
                  {visibleList.map((civ) => {
                    const candidateImg =
                      civ.visuals.archaeologicalPhotos[0]?.imageUrl ||
                      civ.visuals.artefacts[0]?.imageUrl ||
                      null;
                    const heroPhoto =
                      candidateImg && !brokenImgUrls[candidateImg] ? candidateImg : null;
                    const regColor = REGION_COLORS[civ.region];
                    return (
                      <div
                        key={civ.id}
                        data-civ-card={civ.id}
                        onClick={() => openCivilization(civ.id)}
                        className="group rounded-2xl bg-charcoal-900 border border-charcoal-800 hover:border-gold/60 overflow-hidden cursor-pointer transition-all flex flex-col shadow-lg"
                      >
                        <div className="relative h-40 bg-charcoal-950 overflow-hidden shrink-0">
                          {heroPhoto ? (
                            <img
                              src={heroPhoto}
                              alt={civ.name}
                              loading="lazy"
                              decoding="async"
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setBrokenImgUrls((prev) => ({ ...prev, [heroPhoto]: true }))
                              }
                              className="w-full h-full object-cover opacity-85 group-hover:opacity-100 group-hover:scale-105 transition-all duration-300"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-charcoal-900 to-charcoal-950">
                              <Landmark className="w-10 h-10 text-charcoal-700" />
                            </div>
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-charcoal-950 via-charcoal-950/35 to-transparent pointer-events-none" />
                          <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
                            <span
                              className="px-2 py-0.5 rounded-full text-[10px] font-bold text-white shadow"
                              style={{ backgroundColor: regColor }}
                            >
                              {civ.region}
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-charcoal-950/85 text-parchment-200 border border-charcoal-700">
                              {civ.classification}
                            </span>
                          </div>
                          {civ.scholarlyCaveat && (
                            <span
                              title={civ.scholarlyCaveat}
                              className="absolute top-2.5 right-2.5 px-1.5 py-0.5 rounded bg-amber-950/90 border border-amber-600/60 text-amber-200 text-[9px] font-semibold"
                            >
                              Scholarly Note
                            </span>
                          )}
                          <div className="absolute bottom-2.5 left-3 right-3">
                            <h3 className="font-serif font-bold text-base text-white leading-tight group-hover:text-white transition-colors">
                              {civ.name}
                            </h3>
                            <div className="text-[11px] text-amber-200/90 font-medium mt-0.5">
                              {civ.dateDisplay}
                            </div>
                          </div>
                        </div>

                        <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                          <div className="space-y-2">
                            {civ.scriptsAndNativeNames && civ.scriptsAndNativeNames.length > 0 && (
                              <div className="text-[11px] text-gold/90 font-medium truncate">
                                {civ.scriptsAndNativeNames[0]}
                              </div>
                            )}
                            <p className="text-xs text-parchment-300 leading-relaxed line-clamp-3">
                              {civ.overview}
                            </p>
                          </div>

                          <div className="pt-2.5 border-t border-charcoal-800 flex items-center justify-between text-[11px] text-parchment-400">
                            <span className="truncate max-w-[65%]">
                              {civ.geography.modernCountries.slice(0, 3).join(', ')}
                            </span>
                            <span className="text-gold font-semibold flex items-center gap-0.5 shrink-0">
                              Read Dossier <ArrowUpRight className="w-3 h-3" />
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                {shouldLimit && (
                  <div className="max-w-7xl mx-auto pb-8 flex justify-center">
                    <button
                      onClick={() => setShowAllInGlobal(true)}
                      className="px-5 py-2.5 rounded-xl bg-charcoal-900 hover:bg-charcoal-800 border border-gold/50 text-xs font-serif font-bold text-gold transition-colors"
                    >
                      Load Remaining {filteredCivs.length - 24} Civilizations (Showing 24 of {filteredCivs.length})
                    </button>
                  </div>
                )}
              </>
            );
          })()}
        </div>
      ) : (
        /* Detailed Civilization Profile */
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Sub-navigation Tabs */}
          <div className="shrink-0 bg-charcoal-900/70 border-b border-charcoal-800 px-4 sm:px-6 py-2 flex items-center gap-1.5 overflow-x-auto">
            {(
              [
                ['overview', 'Overview & Timeline', BookOpen],
                ['geography', 'Geography & Sites', MapPin],
                ['society', 'Government, Society & Culture', Users],
                ['architecture', 'Architecture, Trade & Science', Pickaxe],
                ['rulers_wars', 'Rulers, Wars & Battles', Swords],
                ['visuals', 'Visual Archive (3 Categories)', Camera],
                ['sources', 'Sources & References', Scroll],
              ] as const
            ).map(([tid, label, Icon]) => {
              const active = activeTab === tid;
              return (
                <button
                  key={tid}
                  onClick={() => setActiveTab(tid)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-gold text-charcoal-950 font-bold'
                      : 'text-parchment-300 hover:bg-charcoal-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
            <div className="max-w-6xl mx-auto space-y-6 pb-8">
              {/* Scholarly Debate / Caveat Alert Banner */}
              {selectedCiv.scholarlyCaveat && (
                <div className="rounded-xl bg-amber-950/40 border border-amber-700/60 p-3.5 flex items-start gap-3">
                  <Info className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                  <div className="text-xs text-amber-100/90 leading-relaxed">
                    <span className="font-bold text-amber-300">Scholarly Context &amp; Chronological Note: </span>
                    {selectedCiv.scholarlyCaveat}
                  </div>
                </div>
              )}

              {activeTab === 'overview' && (
                <div className="space-y-6">
                  {/* Top Summary Hero */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                    <div className="lg:col-span-2 rounded-2xl bg-charcoal-900 border border-charcoal-800 p-5 space-y-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="px-2.5 py-0.5 rounded-full text-xs font-bold text-white"
                          style={{ backgroundColor: REGION_COLORS[selectedCiv.region] }}
                        >
                          {selectedCiv.region}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-xs bg-charcoal-800 border border-charcoal-700 text-parchment-200">
                          {selectedCiv.classification}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-xs bg-charcoal-800 border border-charcoal-700 text-amber-300">
                          {selectedCiv.historicalPeriod}
                        </span>
                      </div>

                      {selectedCiv.alternativeNames.length > 0 && (
                        <div className="text-xs text-parchment-400">
                          <span className="font-semibold text-parchment-300">Also known as: </span>
                          {selectedCiv.alternativeNames.join(' · ')}
                        </div>
                      )}

                      {selectedCiv.scriptsAndNativeNames && selectedCiv.scriptsAndNativeNames.length > 0 && (
                        <div className="text-xs text-gold font-medium">
                          Native / Endonym Scripts: {selectedCiv.scriptsAndNativeNames.join(' · ')}
                        </div>
                      )}

                      <div className="space-y-2">
                        <h4 className="font-serif font-bold text-sm text-[#E6EAF0] uppercase tracking-wider">
                          Historical Overview
                        </h4>
                        <p className="text-sm text-parchment-100 leading-relaxed">{selectedCiv.overview}</p>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-charcoal-800">
                        <div className="space-y-1">
                          <h5 className="text-xs font-bold text-[#E6EAF0] uppercase">Origins &amp; Founding</h5>
                          <p className="text-xs text-parchment-300 leading-relaxed">
                            {selectedCiv.foundingCircumstances}
                          </p>
                        </div>
                        <div className="space-y-1">
                          <h5 className="text-xs font-bold text-[#E6EAF0] uppercase">World Historical Significance</h5>
                          <p className="text-xs text-parchment-300 leading-relaxed">{selectedCiv.significance}</p>
                        </div>
                      </div>
                    </div>

                    {/* Fact Box + Photo */}
                    <div className="rounded-2xl bg-charcoal-900 border border-charcoal-800 overflow-hidden flex flex-col">
                      {selectedCiv.visuals.archaeologicalPhotos[0]?.imageUrl &&
                        !brokenImgUrls[selectedCiv.visuals.archaeologicalPhotos[0].imageUrl] && (
                        <div className="relative h-44 bg-charcoal-950">
                          <img
                            src={selectedCiv.visuals.archaeologicalPhotos[0].imageUrl}
                            alt={selectedCiv.visuals.archaeologicalPhotos[0].title}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setBrokenImgUrls((prev) => ({
                                ...prev,
                                [selectedCiv.visuals.archaeologicalPhotos[0].imageUrl!]: true,
                              }))
                            }
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-charcoal-950 to-transparent px-3 py-2 text-[10px] text-parchment-300">
                            {selectedCiv.visuals.archaeologicalPhotos[0].title} · Archaeological Site
                          </div>
                        </div>
                      )}
                      <div className="p-4 space-y-2.5 text-xs flex-1">
                        <div>
                          <span className="text-parchment-400 block text-[10px] uppercase">Time Span</span>
                          <span className="text-parchment-100 font-semibold">{selectedCiv.dateDisplay}</span>
                        </div>
                        <div>
                          <span className="text-parchment-400 block text-[10px] uppercase">Major Capitals / Centers</span>
                          <span className="text-parchment-200">
                            {selectedCiv.geography.capitals.map((c) => c.name).join('; ')}
                          </span>
                        </div>
                        <div>
                          <span className="text-parchment-400 block text-[10px] uppercase">Present-Day Nations</span>
                          <span className="text-parchment-200">
                            {selectedCiv.geography.modernCountries.join(', ')}
                          </span>
                        </div>
                        <button
                          onClick={() => {
                            const midYear = Math.round((selectedCiv.startYear + selectedCiv.endYear) / 2);
                            const polityTarget =
                              selectedCiv.cliopatriaId || selectedCiv.curatedPolityId || null;
                            onJumpToWorldAtlas(
                              selectedCiv.centerCoords[0],
                              selectedCiv.centerCoords[1],
                              midYear,
                              polityTarget
                            );
                          }}
                          className="w-full mt-2 py-2 px-3 rounded-lg bg-gold hover:bg-amber-400 text-charcoal-950 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <Globe className="w-3.5 h-3.5" />
                          <span>Explore on World Map</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Chronological Development & Interactive Timeline */}
                  <div className="rounded-2xl bg-charcoal-900 border border-charcoal-800 p-5 space-y-4">
                    <h4 className="font-serif font-bold text-sm text-[#E6EAF0] uppercase tracking-wider flex items-center gap-2">
                      <Clock className="w-4 h-4 text-gold" />
                      <span>Civilization Chronology &amp; Turning Points</span>
                    </h4>
                    <div className="space-y-3 border-l-2 border-amber-700/50 ml-2 pl-4">
                      {selectedCiv.timeline.map((item, idx) => (
                        <div
                          key={`${item.year}-${idx}`}
                          className="relative rounded-xl bg-charcoal-950 border border-charcoal-800 p-3.5 space-y-1"
                        >
                          <span className="w-2.5 h-2.5 rounded-full bg-gold absolute -left-[22px] top-4 border-2 border-charcoal-900" />
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-bold text-amber-300">{item.dateLabel}</span>
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] uppercase px-2 py-0.5 rounded bg-charcoal-800 text-parchment-400">
                                {item.kind}
                              </span>
                              {item.battleQid && (
                                <button
                                  onClick={() => onOpenBattle(item.battleQid!)}
                                  className="text-[10px] font-bold text-gold hover:underline flex items-center gap-1"
                                >
                                  Inspect Battle <ArrowUpRight className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>
                          <div className="font-serif font-bold text-sm text-white">{item.title}</div>
                          <p className="text-xs text-parchment-300 leading-relaxed">{item.description}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Connected Civilizations + Decline & Legacy */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    <div className="rounded-2xl bg-charcoal-900 border border-charcoal-800 p-5 space-y-3">
                      <h4 className="font-serif font-bold text-sm text-[#E6EAF0] uppercase tracking-wider flex items-center gap-2">
                        <Layers className="w-4 h-4 text-gold" />
                        <span>Connections &amp; Historical Continuity</span>
                      </h4>
                      {selectedCiv.relationships.length === 0 ? (
                        <p className="text-xs text-parchment-400">No cross-civilization links cataloged yet.</p>
                      ) : (
                        <div className="space-y-2.5">
                          {selectedCiv.relationships.map((rel, i) => (
                            <div
                              key={i}
                              onClick={() => {
                                if (rel.targetId && civilizations.some((c) => c.id === rel.targetId)) {
                                  openCivilization(rel.targetId);
                                }
                              }}
                              className={`p-3 rounded-xl bg-charcoal-950 border border-charcoal-800 ${
                                rel.targetId && civilizations.some((c) => c.id === rel.targetId)
                                  ? 'hover:border-gold/60 cursor-pointer'
                                  : ''
                              } transition-colors`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-serif font-bold text-xs text-white">
                                  {rel.name}
                                </span>
                                <span className="text-[10px] uppercase px-2 py-0.5 rounded bg-charcoal-800 text-amber-300">
                                  {rel.relationType.replace(/_/g, ' ')}
                                </span>
                              </div>
                              <p className="text-xs text-parchment-300 mt-1 leading-relaxed">{rel.note}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="rounded-2xl bg-charcoal-900 border border-charcoal-800 p-5 space-y-3">
                      <h4 className="font-serif font-bold text-sm text-[#E6EAF0] uppercase tracking-wider">
                        Decline, Transformations &amp; Legacy
                      </h4>
                      <div className="space-y-2.5 text-xs">
                        <div>
                          <span className="font-bold text-[#E6EAF0] block">Internal &amp; Political Transitions</span>
                          <p className="text-parchment-300 leading-relaxed mt-0.5">
                            {selectedCiv.declineAndLegacy.internalFactors}
                          </p>
                        </div>
                        <div>
                          <span className="font-bold text-[#E6EAF0] block">External Pressures</span>
                          <p className="text-parchment-300 leading-relaxed mt-0.5">
                            {selectedCiv.declineAndLegacy.externalPressures}
                          </p>
                        </div>
                        <div>
                          <span className="font-bold text-[#E6EAF0] block">Enduring Legacy</span>
                          <p className="text-parchment-300 leading-relaxed mt-0.5">
                            {selectedCiv.declineAndLegacy.enduringLegacy}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'geography' && (
                <div className="space-y-5">
                  <div className="rounded-2xl bg-charcoal-900 border border-charcoal-800 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h4 className="font-serif font-bold text-sm text-[#E6EAF0] uppercase tracking-wider flex items-center gap-2">
                        <Compass className="w-4 h-4 text-gold" />
                        <span>Historical Geography &amp; Regional Extent</span>
                      </h4>
                      <div className="flex gap-1.5 bg-charcoal-950 p-1 rounded-lg border border-charcoal-800">
                        {(
                          [
                            ['historical', 'Historical Extent'],
                            ['modern', 'Present-Day Overlap'],
                            ['sites', `Archaeological Sites (${selectedCiv.linkedPlaces.length})`],
                          ] as const
                        ).map(([m, label]) => (
                          <button
                            key={m}
                            onClick={() => setMapMode(m)}
                            className={`px-2.5 py-1 rounded text-[11px] font-medium ${
                              mapMode === m
                                ? 'bg-gold text-charcoal-950 font-bold'
                                : 'text-parchment-300 hover:bg-charcoal-800'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <p className="text-xs sm:text-sm text-parchment-200 leading-relaxed">
                      {selectedCiv.geography.extentSummary}
                    </p>

                    {/* Interactive Regional World Map (3D / 2D ChronoAtlas Synchronized to Selected Civilization) */}
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-parchment-300">
                        <div className="flex items-center gap-1.5 bg-charcoal-950 rounded-lg p-0.5 border border-charcoal-700">
                          <button
                            type="button"
                            onClick={() => setAtlasEngine('globe3d')}
                            className={`px-2 py-1 rounded font-serif ${
                              atlasEngine === 'globe3d'
                                ? 'bg-gold text-charcoal-950 font-bold'
                                : 'text-parchment-300 hover:text-gold'
                            }`}
                          >
                            3D Globe
                          </button>
                          <button
                            type="button"
                            onClick={() => setAtlasEngine('atlas')}
                            className={`px-2 py-1 rounded font-serif ${
                              atlasEngine === 'atlas'
                                ? 'bg-gold text-charcoal-950 font-bold'
                                : 'text-parchment-300 hover:text-gold'
                            }`}
                          >
                            2D Map
                          </button>
                        </div>
                        <div className="flex items-center gap-2 bg-charcoal-950 px-2.5 py-1 rounded-lg border border-charcoal-800">
                          <span>Era Snapshot:</span>
                          <input
                            type="range"
                            min={Math.min(selectedCiv.startYear, -3200)}
                            max={Math.max(selectedCiv.endYear, selectedCiv.startYear + 50)}
                            step={25}
                            value={detailMapYear}
                            onChange={(e) => setDetailMapYear(Number(e.target.value))}
                            className="w-28 accent-amber-400"
                          />
                          <span className="font-mono text-gold font-bold">
                            {astroToYearString(detailMapYear)}
                          </span>
                        </div>
                      </div>
                      <div
                        className="relative w-full h-[320px] sm:h-[360px] rounded-xl bg-charcoal-950 border border-charcoal-800 overflow-hidden"
                        data-testid="ancient-civ-detail-live-atlas"
                      >
                        {atlasEngine === 'globe3d' ? (
                          <Earth3DGlobe
                            snapshot={embeddedSnapshot}
                            activeLayers={embeddedLayers}
                            selectedEntityId={selectedCiv.curatedPolityId || selectedCiv.cliopatriaId || undefined}
                            flyToCoords={embeddedFlyTo}
                            atlasTheme={atlasTheme}
                            quality="medium"
                            initialCenter={{
                              lat: selectedCiv.centerCoords[0],
                              lng: selectedCiv.centerCoords[1],
                              zoom: selectedCiv.approxRadiusKm > 900 ? 3.5 : 4.6,
                            }}
                            ancientCivPins={embeddedCivPins}
                            onSelectAncientCivPin={handlePinSelect}
                            onHoverTerritory={NOOP}
                            onLeaveTerritory={NOOP}
                            onSelectTerritory={handleEmbeddedCuratedClick}
                            onSelectCliopatriaPolity={handleEmbeddedCliopatriaClick}
                            onSelectAncientPlace={(pid) => onOpenPlace(0, 0, 'Ancient Site', pid)}
                            onSelectBattle={NOOP}
                            onSelectWikidataBattle={NOOP}
                            onSelectEvent={NOOP}
                            onSelectCapital={NOOP}
                            onMapClickCoordinates={NOOP}
                            onSwitchTo2DAtlas={() => setAtlasEngine('atlas')}
                          />
                        ) : (
                          <HistoricalMap
                            snapshot={embeddedSnapshot}
                            activeLayers={embeddedLayers}
                            selectedEntityId={selectedCiv.curatedPolityId || selectedCiv.cliopatriaId || undefined}
                            flyToCoords={embeddedFlyTo}
                            atlasTheme={atlasTheme}
                            initialCenter={{
                              lat: selectedCiv.centerCoords[0],
                              lng: selectedCiv.centerCoords[1],
                              zoom: selectedCiv.approxRadiusKm > 900 ? 3.5 : 4.6,
                            }}
                            ancientCivPins={embeddedCivPins}
                            onSelectAncientCivPin={handlePinSelect}
                            onHoverTerritory={NOOP}
                            onLeaveTerritory={NOOP}
                            onSelectTerritory={handleEmbeddedCuratedClick}
                            onSelectCliopatriaPolity={handleEmbeddedCliopatriaClick}
                            onSelectAncientPlace={(pid) => onOpenPlace(0, 0, 'Ancient Site', pid)}
                            onSelectBattle={NOOP}
                            onSelectWikidataBattle={NOOP}
                            onSelectEvent={NOOP}
                            onSelectCapital={NOOP}
                            onMapClickCoordinates={NOOP}
                          />
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                      <div className="p-3 rounded-xl bg-charcoal-950 border border-charcoal-800">
                        <span className="text-[10px] font-bold uppercase text-[#E6EAF0]">Core Regions</span>
                        <ul className="mt-1.5 space-y-1 text-parchment-300">
                          {selectedCiv.geography.coreRegions.map((r, i) => (
                            <li key={i}>• {r}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="p-3 rounded-xl bg-charcoal-950 border border-charcoal-800">
                        <span className="text-[10px] font-bold uppercase text-[#E6EAF0]">Major Centers &amp; Cities</span>
                        <ul className="mt-1.5 space-y-1 text-parchment-300">
                          {selectedCiv.geography.majorCities.map((r, i) => (
                            <li key={i}>• {r}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="p-3 rounded-xl bg-charcoal-950 border border-charcoal-800">
                        <span className="text-[10px] font-bold uppercase text-[#E6EAF0]">Rivers &amp; Seas</span>
                        <ul className="mt-1.5 space-y-1 text-parchment-300">
                          {selectedCiv.geography.geographicFeatures.map((r, i) => (
                            <li key={i}>• {r}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="p-3 rounded-xl bg-charcoal-950 border border-charcoal-800">
                        <span className="text-[10px] font-bold uppercase text-[#E6EAF0]">Trade Corridors</span>
                        <ul className="mt-1.5 space-y-1 text-parchment-300">
                          {selectedCiv.geography.tradeRoutes.map((r, i) => (
                            <li key={i}>• {r}</li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="text-[11px] text-parchment-400 italic bg-charcoal-950/70 p-3 rounded-xl border border-charcoal-800">
                      Boundary Accuracy Note: {selectedCiv.geography.boundaryNote}
                    </div>
                  </div>

                  {/* Clickable Archaeological Places Linked from Pleiades / Global Index */}
                  <div className="rounded-2xl bg-charcoal-900 border border-charcoal-800 p-5 space-y-3">
                    <h4 className="font-serif font-bold text-sm text-[#E6EAF0] uppercase tracking-wider">
                      Documented Archaeological Sites &amp; Ancient Settlements ({selectedCiv.linkedPlaces.length})
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {selectedCiv.linkedPlaces.map((pl, idx) => (
                        <div
                          key={idx}
                          onClick={() =>
                            onOpenPlace(pl.coordinates[0], pl.coordinates[1], pl.title, pl.id)
                          }
                          className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-800 hover:border-gold/60 cursor-pointer transition-all space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-serif font-bold text-xs text-white truncate">
                              {pl.title}
                            </span>
                            <ArrowUpRight className="w-3.5 h-3.5 text-gold shrink-0" />
                          </div>
                          <div className="text-[10px] text-amber-300 uppercase">{pl.kind}</div>
                          {pl.note && (
                            <p className="text-[11px] text-parchment-300 line-clamp-2">{pl.note}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'society' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                  <div className="rounded-2xl bg-charcoal-900 border border-charcoal-800 p-5 space-y-3">
                    <h4 className="font-serif font-bold text-sm text-[#E6EAF0] uppercase tracking-wider flex items-center gap-2">
                      <Shield className="w-4 h-4 text-gold" />
                      <span>Government &amp; Law</span>
                    </h4>
                    {(
                      [
                        ['System Type', selectedCiv.government.systemType],
                        ['Administration', selectedCiv.government.administration],
                        ['Laws & Institutions', selectedCiv.government.lawsAndInstitutions],
                        ['Military Structure', selectedCiv.government.militaryOrganization],
                        ['Taxation & State Finance', selectedCiv.government.taxationAndEconomy],
                        ['Succession & Reforms', selectedCiv.government.successionAndReforms],
                      ] as const
                    ).map(([k, v]) => (
                      <div key={k} className="text-xs border-b border-charcoal-800/80 pb-2 last:border-none">
                        <span className="font-bold text-[#E6EAF0] block">{k}</span>
                        <p className="text-parchment-300 mt-0.5 leading-relaxed">{v}</p>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-2xl bg-charcoal-900 border border-charcoal-800 p-5 space-y-3">
                    <h4 className="font-serif font-bold text-sm text-[#E6EAF0] uppercase tracking-wider flex items-center gap-2">
                      <Users className="w-4 h-4 text-gold" />
                      <span>Society &amp; Daily Life</span>
                    </h4>
                    {(
                      [
                        ['Social Hierarchy', selectedCiv.societyAndDailyLife.socialHierarchy],
                        ['Family & Gender Roles', selectedCiv.societyAndDailyLife.familyAndGender],
                        ['Education & Writing', selectedCiv.societyAndDailyLife.educationAndWriting],
                        ['Diet, Farming & Dress', selectedCiv.societyAndDailyLife.agricultureFoodClothing],
                        ['Housing & Urban Design', selectedCiv.societyAndDailyLife.urbanPlanningAndHousing],
                        ['Social Context Note', selectedCiv.societyAndDailyLife.socialInstitutionsNote],
                      ] as const
                    ).map(([k, v]) => (
                      <div key={k} className="text-xs border-b border-charcoal-800/80 pb-2 last:border-none">
                        <span className="font-bold text-[#E6EAF0] block">{k}</span>
                        <p className="text-parchment-300 mt-0.5 leading-relaxed">{v}</p>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-2xl bg-charcoal-900 border border-charcoal-800 p-5 space-y-3">
                    <h4 className="font-serif font-bold text-sm text-[#E6EAF0] uppercase tracking-wider flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-gold" />
                      <span>Religion, Thought &amp; Language</span>
                    </h4>
                    {(
                      [
                        ['Beliefs & Pantheon', selectedCiv.religionAndCulture.beliefsAndDeities],
                        ['Sacred Places & Rituals', selectedCiv.religionAndCulture.sacredPlacesAndRituals],
                        ['Literature & Arts', selectedCiv.religionAndCulture.literaturePhilosophyArt],
                        ['Cultural Exchange', selectedCiv.religionAndCulture.culturalExchange],
                      ] as const
                    ).map(([k, v]) => (
                      <div key={k} className="text-xs border-b border-charcoal-800/80 pb-2">
                        <span className="font-bold text-[#E6EAF0] block">{k}</span>
                        <p className="text-parchment-300 mt-0.5 leading-relaxed">{v}</p>
                      </div>
                    ))}
                    <div className="text-xs pt-1">
                      <span className="font-bold text-[#E6EAF0] block mb-1">Languages &amp; Scripts</span>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedCiv.religionAndCulture.languagesAndScripts.map((lang, i) => (
                          <span
                            key={i}
                            className="px-2 py-0.5 rounded bg-charcoal-950 border border-charcoal-700 text-[11px] text-parchment-200"
                          >
                            {lang}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'architecture' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    <div className="rounded-2xl bg-charcoal-900 border border-charcoal-800 p-5 space-y-3">
                      <h4 className="font-serif font-bold text-sm text-[#E6EAF0] uppercase tracking-wider flex items-center gap-2">
                        <Landmark className="w-4 h-4 text-gold" />
                        <span>Architecture &amp; Engineering</span>
                      </h4>
                      <p className="text-xs sm:text-sm text-parchment-200 leading-relaxed">
                        {selectedCiv.architectureAndEngineering.summary}
                      </p>
                      <div>
                        <span className="text-[11px] font-bold text-[#E6EAF0] uppercase">Key Monuments</span>
                        <ul className="mt-1 space-y-1 text-xs text-parchment-300">
                          {selectedCiv.architectureAndEngineering.monuments.map((m, i) => (
                            <li key={i}>• {m}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <span className="text-[11px] font-bold text-[#E6EAF0] uppercase">
                          Technical Innovations
                        </span>
                        <ul className="mt-1 space-y-1 text-xs text-parchment-300">
                          {selectedCiv.architectureAndEngineering.innovations.map((m, i) => (
                            <li key={i}>• {m}</li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="rounded-2xl bg-charcoal-900 border border-charcoal-800 p-5 space-y-3">
                      <h4 className="font-serif font-bold text-sm text-[#E6EAF0] uppercase tracking-wider">
                        Economy, Commerce &amp; Trade
                      </h4>
                      {(
                        [
                          ['Core Staples & Commodities', selectedCiv.economyAndTrade.agricultureAndCommodities],
                          ['Land & Maritime Networks', selectedCiv.economyAndTrade.networksAndMaritime],
                          ['Markets & Exchange Mediums', selectedCiv.economyAndTrade.currencyAndMarkets],
                        ] as const
                      ).map(([k, v]) => (
                        <div key={k} className="text-xs border-b border-charcoal-800/80 pb-2 last:border-none">
                          <span className="font-bold text-[#E6EAF0] block">{k}</span>
                          <p className="text-parchment-300 mt-0.5 leading-relaxed">{v}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl bg-charcoal-900 border border-charcoal-800 p-5 space-y-3">
                    <h4 className="font-serif font-bold text-sm text-[#E6EAF0] uppercase tracking-wider">
                      Science, Mathematics, Medicine &amp; Writing Achievements
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {selectedCiv.scienceAndAchievements.achievements.map((ach, i) => (
                        <div
                          key={i}
                          className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-800 space-y-1"
                        >
                          <div className="font-serif font-bold text-xs text-white">{ach.field}</div>
                          <p className="text-xs text-parchment-200 leading-relaxed">{ach.contribution}</p>
                          {ach.attributionNote && (
                            <p className="text-[11px] text-parchment-400 italic pt-1">{ach.attributionNote}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'rulers_wars' && (
                <div className="space-y-6">
                  {/* Linked Historical Rulers & Prophets */}
                  <div className="rounded-2xl bg-charcoal-900 border border-charcoal-800 p-5 space-y-3">
                    <h4 className="font-serif font-bold text-sm text-[#E6EAF0] uppercase tracking-wider flex items-center gap-2">
                      <Crown className="w-4 h-4 text-gold" />
                      <span>Key Historical Rulers, Leaders &amp; Dynastic Figures</span>
                    </h4>
                    {selectedCiv.linkedRulers.length === 0 ? (
                      <p className="text-xs text-parchment-400">
                        Archaeological society with no individually named monarchs surviving in contemporaneous records.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {selectedCiv.linkedRulers.map((lr, i) => (
                          <div
                            key={i}
                            onClick={() => lr.id && onOpenRuler(lr.id)}
                            className={`p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-800 flex items-center gap-3 ${
                              lr.id ? 'hover:border-gold/60 cursor-pointer' : ''
                            } transition-colors`}
                          >
                            {lr.isProphet ? (
                              <div className="w-12 h-12 rounded-xl bg-amber-950/60 border border-amber-500/40 flex flex-col items-center justify-center shrink-0">
                                <span
                                  className="text-sm text-amber-200 font-bold leading-none"
                                  dir="rtl"
                                  lang="ar"
                                  style={{ fontFamily: "'Amiri', 'Noto Naskh Arabic', serif" }}
                                >
                                  {lr.arabicCalligraphy || 'عليه السلام'}
                                </span>
                              </div>
                            ) : (
                              <div className="w-10 h-10 rounded-xl bg-charcoal-800 border border-charcoal-700 flex items-center justify-center shrink-0">
                                <Crown className="w-4 h-4 text-gold" />
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="font-serif font-bold text-sm text-white truncate">
                                {lr.name}
                              </div>
                              <div className="text-[11px] text-parchment-400 truncate">{lr.role}</div>
                              {lr.reign && <div className="text-[11px] text-gold">{lr.reign}</div>}
                            </div>
                            {lr.id && <ArrowUpRight className="w-4 h-4 text-parchment-400 shrink-0" />}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Warfare, Tactics, Linked Wars & Battles */}
                  <div className="rounded-2xl bg-charcoal-900 border border-charcoal-800 p-5 space-y-4">
                    <h4 className="font-serif font-bold text-sm text-[#E6EAF0] uppercase tracking-wider flex items-center gap-2">
                      <Swords className="w-4 h-4 text-gold" />
                      <span>Warfare, Campaigns &amp; Military Organization</span>
                    </h4>
                    <p className="text-xs sm:text-sm text-parchment-200 leading-relaxed">
                      {selectedCiv.warfareAndMilitary.overview}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedCiv.warfareAndMilitary.technologiesAndTactics.map((t, i) => (
                        <span
                          key={i}
                          className="px-2.5 py-1 rounded-lg bg-charcoal-950 border border-charcoal-700 text-xs text-amber-200"
                        >
                          {t}
                        </span>
                      ))}
                    </div>

                    {selectedCiv.warfareAndMilitary.linkedWarIds.length > 0 && (
                      <div className="space-y-2 pt-2 border-t border-charcoal-800">
                        <span className="text-[11px] font-bold uppercase text-[#E6EAF0]">
                          Related Historical Wars
                        </span>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          {selectedCiv.warfareAndMilitary.linkedWarIds.map((wid) => {
                            const w = warMap.get(wid);
                            if (!w) return null;
                            return (
                              <button
                                key={wid}
                                onClick={() => onOpenWar(wid)}
                                className="p-3 rounded-xl bg-charcoal-950 border border-charcoal-800 hover:border-gold/60 text-left flex items-center justify-between gap-2 transition-colors"
                              >
                                <div className="min-w-0">
                                  <div className="font-serif font-bold text-xs text-white truncate">
                                    {w.name}
                                  </div>
                                  <div className="text-[11px] text-parchment-400">
                                    {astroToYearString(w.startYear)} – {astroToYearString(w.endYear)}
                                  </div>
                                </div>
                                <ArrowUpRight className="w-4 h-4 text-gold shrink-0" />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {selectedCiv.warfareAndMilitary.linkedBattleIds.length > 0 && (
                      <div className="space-y-2 pt-2 border-t border-charcoal-800">
                        <span className="text-[11px] font-bold uppercase text-[#E6EAF0]">
                          Documented Historical Battles
                        </span>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          {selectedCiv.warfareAndMilitary.linkedBattleIds.map((bid) => {
                            const b = battleMap.get(bid);
                            if (!b) return null;
                            return (
                              <button
                                key={bid}
                                onClick={() => onOpenBattle(bid)}
                                className="p-3 rounded-xl bg-charcoal-950 border border-charcoal-800 hover:border-gold/60 text-left flex items-center justify-between gap-2 transition-colors"
                              >
                                <div className="min-w-0">
                                  <div className="font-serif font-bold text-xs text-white truncate">
                                    {b.name}
                                  </div>
                                  <div className="text-[11px] text-parchment-400 truncate">
                                    {b.yearText} · {b.outcomeSummary || 'Historical engagement'}
                                  </div>
                                </div>
                                <ArrowUpRight className="w-4 h-4 text-gold shrink-0" />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'visuals' && (
                <div className="space-y-5">
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => setVisualSubTab('photos')}
                      className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 border transition-colors ${
                        visualSubTab === 'photos'
                          ? 'bg-emerald-950/70 border-emerald-500 text-emerald-200'
                          : 'bg-charcoal-900 border-charcoal-700 text-parchment-300'
                      }`}
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>Archaeological Site Photos ({selectedCiv.visuals.archaeologicalPhotos.length})</span>
                    </button>
                    <button
                      onClick={() => setVisualSubTab('artefacts')}
                      className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 border transition-colors ${
                        visualSubTab === 'artefacts'
                          ? 'bg-amber-950/70 border-gold text-amber-200'
                          : 'bg-charcoal-900 border-charcoal-700 text-parchment-300'
                      }`}
                    >
                      <Landmark className="w-3.5 h-3.5" />
                      <span>Museum Artefacts ({selectedCiv.visuals.artefacts.length})</span>
                    </button>
                    <button
                      onClick={() => setVisualSubTab('reconstructions')}
                      className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 border transition-colors ${
                        visualSubTab === 'reconstructions'
                          ? 'bg-indigo-950/70 border-indigo-400 text-indigo-200'
                          : 'bg-charcoal-900 border-charcoal-700 text-parchment-300'
                      }`}
                    >
                      <Palette className="w-3.5 h-3.5" />
                      <span>
                        Historical Reconstructions ({selectedCiv.visuals.reconstructions.length})
                      </span>
                    </button>
                  </div>

                  {visualSubTab === 'reconstructions' && (
                    <div className="rounded-xl bg-amber-950/40 border border-amber-700/60 p-3 flex items-start gap-2.5 text-xs text-amber-100">
                      <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                      <span>
                        <strong>Strictly Separated Category:</strong> Visuals shown below are archival lithographs, museum architectural models, or scholarly reconstructions — explicitly distinct from surviving archaeological field sites and primary excavated artefacts.
                      </span>
                    </div>
                  )}

                  {(() => {
                    const list =
                      visualSubTab === 'photos'
                        ? selectedCiv.visuals.archaeologicalPhotos
                        : visualSubTab === 'artefacts'
                        ? selectedCiv.visuals.artefacts
                        : selectedCiv.visuals.reconstructions;
                    if (list.length === 0) {
                      return (
                        <div className="rounded-2xl bg-charcoal-900 border border-charcoal-800 p-8 text-center text-xs text-parchment-400">
                          No public-domain verified items are attached to this specific visual category yet.
                        </div>
                      );
                    }
                    return (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {list.map((item) => (
                          <div
                            key={item.id}
                            className="rounded-2xl bg-charcoal-900 border border-charcoal-800 overflow-hidden flex flex-col"
                          >
                            {item.imageUrl && !brokenImgUrls[item.imageUrl] ? (
                              <div className="h-52 bg-charcoal-950 flex items-center justify-center overflow-hidden">
                                <img
                                  src={item.imageUrl}
                                  alt={item.title}
                                  referrerPolicy="no-referrer"
                                  onError={() =>
                                    setBrokenImgUrls((prev) => ({
                                      ...prev,
                                      [item.imageUrl!]: true,
                                    }))
                                  }
                                  className="w-full h-full object-cover"
                                />
                              </div>
                            ) : (
                              <div className="h-40 bg-charcoal-950 flex items-center justify-center border-b border-charcoal-800">
                                <Landmark className="w-8 h-8 text-charcoal-700" />
                              </div>
                            )}
                            <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                              <div className="space-y-1.5">
                                <div className="font-serif font-bold text-sm text-parchment-100">
                                  {item.title}
                                </div>
                                {(item.dateLabel || item.material || item.modernCountry) && (
                                  <div className="text-[11px] text-amber-300">
                                    {[item.dateLabel, item.material, item.modernCountry]
                                      .filter(Boolean)
                                      .join(' · ')}
                                  </div>
                                )}
                                <p className="text-xs text-parchment-300 leading-relaxed">{item.caption}</p>
                              </div>
                              <div className="pt-2 border-t border-charcoal-800 text-[10px] text-parchment-400 space-y-0.5">
                                <div>Source: {item.sourceName}</div>
                                <div>License: {item.license}</div>
                                {item.sourceUrl && (
                                  <a
                                    href={item.sourceUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-gold hover:underline pt-0.5"
                                  >
                                    Inspect Original Record <ExternalLink className="w-2.5 h-2.5" />
                                  </a>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                </div>
              )}

              {activeTab === 'sources' && (
                <div className="rounded-2xl bg-charcoal-900 border border-charcoal-800 p-5 space-y-4">
                  <h4 className="font-serif font-bold text-sm text-[#E6EAF0] uppercase tracking-wider flex items-center gap-2">
                    <Scroll className="w-4 h-4 text-gold" />
                    <span>Primary Reference Works, Museums &amp; Geospatial Provenance</span>
                  </h4>
                  <div className="space-y-2.5">
                    {selectedCiv.sources.map((src, i) => (
                      <div
                        key={i}
                        className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-800 flex items-center justify-between gap-3"
                      >
                        <div>
                          <div className="font-serif font-bold text-xs text-white">{src.title}</div>
                          <div className="text-[11px] text-parchment-400">
                            {src.authorOrInstitution || 'Academic Archive'} · License: {src.license} · Verified:{' '}
                            {src.verificationDate}
                          </div>
                        </div>
                        {src.url && (
                          <a
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-2 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 text-gold"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
