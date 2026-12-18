import React, { useState, useRef, useEffect } from 'react';
import {
  Search,
  Layers,
  Maximize2,
  Minimize2,
  Swords,
  BookOpen,
  GitCompare,
  Info,
  X,
  Sparkles,
  ChevronDown,
  Globe,
  Map as MapIcon,
  Landmark,
  HelpCircle,
} from 'lucide-react';
import { astroToYearString, getEraFromAstroYear, CHECKPOINT_YEARS } from '../utils/dateUtils';
import { resolveAssetUrl } from '../utils/assetUrl';
import {
  ExtendedSearchCatalog,
  globalSearch,
  parseNaturalLanguageQuery,
  SearchResultItem,
} from '../services/searchEngine';
import {
  AncientPlace,
  CliopatriaPolityMeta,
  EnrichedWarRecord,
  MapLayerState,
  WikidataBattleRecord,
} from '../types';
import { AtlasBasemapTheme } from './Map/HistoricalMap';
import { PolityFlagEmblem } from './common/PolityFlagEmblem';

interface HeaderProps {
  currentYear: number;
  onYearSelect: (year: number) => void;
  activeLayers: MapLayerState;
  onToggleLayer: (layerKey: keyof MapLayerState) => void;
  extendedSearchCatalog?: ExtendedSearchCatalog;
  onOpenEntity: (polityId: string) => void;
  onOpenCliopatriaPolity: (polity: CliopatriaPolityMeta) => void;
  onOpenAncientPlace: (place: AncientPlace) => void;
  onOpenBattle: (battleId: string) => void;
  onOpenWikidataBattle: (battle: WikidataBattleRecord) => void;
  onOpenWar: (warId: string) => void;
  onOpenEnrichedWar?: (war: EnrichedWarRecord) => void;
  onOpenRuler: (rulerId: string) => void;
  onOpenEvent: (eventId: string) => void;
  onOpenCapital: (capitalId: string) => void;
  onOpenLearnMode: () => void;
  onOpenMapArchive: () => void;
  onOpenCompareMode: () => void;
  onOpenWarZone?: (tab?: 'replay' | 'sandbox') => void;
  onOpenAncientCivilizations?: (civId?: string | null) => void;
  onStartTour?: () => void;
  onOpenAboutData: () => void;
  onFlyTo: (coords: [number, number], zoom?: number) => void;
  mapEngine: 'globe3d' | 'atlas' | 'google';
  onSelectMapEngine?: (engine: 'globe3d' | 'atlas' | 'google') => void;
  onOpenGoogleSettings: () => void;
  atlasTheme: AtlasBasemapTheme;
  onSelectAtlasTheme: (theme: AtlasBasemapTheme) => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentYear,
  onYearSelect,
  activeLayers,
  onToggleLayer,
  extendedSearchCatalog,
  onOpenEntity,
  onOpenCliopatriaPolity,
  onOpenAncientPlace,
  onOpenBattle,
  onOpenWikidataBattle,
  onOpenWar,
  onOpenEnrichedWar,
  onOpenRuler,
  onOpenEvent,
  onOpenCapital,
  onOpenLearnMode,
  onOpenMapArchive,
  onOpenCompareMode,
  onOpenWarZone,
  onOpenAncientCivilizations,
  onStartTour,
  onOpenAboutData,
  onFlyTo,
  mapEngine,
  onSelectMapEngine,
  onOpenGoogleSettings,
  atlasTheme,
  onSelectAtlasTheme,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([]);
  const [nlpExplanation, setNlpExplanation] = useState<string | null>(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isLayersOpen, setIsLayersOpen] = useState(false);
  const [isEraMenuOpen, setIsEraMenuOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const layersRef = useRef<HTMLDivElement>(null);
  const eraRef = useRef<HTMLDivElement>(null);

  const eraInfo = getEraFromAstroYear(currentYear);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setIsSearchOpen(false);
      }
      if (layersRef.current && !layersRef.current.contains(e.target as Node)) {
        setIsLayersOpen(false);
      }
      if (eraRef.current && !eraRef.current.contains(e.target as Node)) {
        setIsEraMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setSearchQuery(val);
    if (val.trim().length > 1) {
      const results = globalSearch(val, extendedSearchCatalog);
      setSearchResults(results);

      const nlp = parseNaturalLanguageQuery(val);
      setNlpExplanation(nlp ? nlp.explanation : null);
      setIsSearchOpen(true);
    } else {
      setSearchResults([]);
      setNlpExplanation(null);
      setIsSearchOpen(false);
    }
  };

  const handleSelectResult = (item: SearchResultItem) => {
    setIsSearchOpen(false);
    setSearchQuery('');
    setNlpExplanation(null);

    if (item.year !== undefined) {
      onYearSelect(item.year);
    }
    if (item.centerCoords) {
      onFlyTo(item.centerCoords, item.zoom || 5);
    }

    if (item.type === 'polity') {
      onOpenEntity(item.id);
    } else if (item.type === 'ancient-civ' && onOpenAncientCivilizations) {
      onOpenAncientCivilizations(item.id);
    } else if (item.type === 'cliopatria-polity' && item.dataRef) {
      onOpenCliopatriaPolity(item.dataRef as CliopatriaPolityMeta);
    } else if (item.type === 'ancient-place' && item.dataRef) {
      onOpenAncientPlace(item.dataRef as AncientPlace);
    } else if (item.type === 'battle') {
      onOpenBattle(item.id);
    } else if (item.type === 'wikidata-battle' && item.dataRef) {
      onOpenWikidataBattle(item.dataRef as WikidataBattleRecord);
    } else if (item.type === 'war') {
      onOpenWar(item.id);
    } else if (item.type === 'enriched-war' && item.dataRef && onOpenEnrichedWar) {
      onOpenEnrichedWar(item.dataRef as EnrichedWarRecord);
    } else if (item.type === 'ruler') {
      onOpenRuler(item.id);
    } else if (item.type === 'event') {
      onOpenEvent(item.id);
    } else if (item.type === 'city') {
      onOpenCapital(item.id);
    }
  };

  const handleNlpExecute = () => {
    const nlp = parseNaturalLanguageQuery(searchQuery);
    if (nlp) {
      if (nlp.targetYear !== undefined) onYearSelect(nlp.targetYear);
      if (nlp.targetCoords) onFlyTo(nlp.targetCoords, nlp.zoom || 5);
      if (nlp.targetPolityId) onOpenEntity(nlp.targetPolityId);
      if (nlp.targetWarId) onOpenWar(nlp.targetWarId);
      if (nlp.targetBattleId) onOpenBattle(nlp.targetBattleId);
      if (nlp.targetRulerId) onOpenRuler(nlp.targetRulerId);
      setIsSearchOpen(false);
      setSearchQuery('');
      setNlpExplanation(null);
    }
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  return (
    <header className="h-14 bg-charcoal-900 border-b border-gold/25 px-3 flex items-center justify-between gap-2 z-30 select-none shadow-museum relative shrink-0">
      {/* Brand & Ancient Engraved Emblem */}
      <div className="flex items-center space-x-2.5 shrink-0">
        <div className="w-9 h-9 rounded-full border border-[#8f7141]/80 bg-[#14110e] overflow-hidden shadow-md shrink-0">
          <img
            src={resolveAssetUrl('/images/chronicles-emblem-128.jpg')}
            alt="Chronicles of Civilization Carved Globe and Compass Emblem"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="hidden sm:block">
          <h1 className="text-xs xl:text-sm 2xl:text-base font-bold tracking-[0.09em] 2xl:tracking-[0.14em] text-white font-serif leading-none whitespace-nowrap">
            CHRONICLES <span className="text-white font-serif">OF</span> CIVILIZATION
          </h1>
          <p className="text-[9px] text-[#E6EAF0]/80 tracking-wider uppercase font-serif mt-0.5 whitespace-nowrap max-w-[205px] 2xl:max-w-none truncate">
            Historical World Atlas · Cliopatria &amp; Pleiades
          </p>
        </div>
      </div>

      {/* Center: Current Year & Era (single-line, never wraps) */}
      <div className="hidden lg:flex items-center space-x-2 bg-charcoal-950/80 px-2.5 py-1 rounded-lg border border-gold/30 shrink-0">
        <div className="text-right whitespace-nowrap" title={eraInfo.periodLabel}>
          <div className="text-base xl:text-lg font-black font-serif text-white tracking-tight leading-none">
            {astroToYearString(currentYear)}
          </div>
          <div className="text-[9px] tracking-wider uppercase text-[#E6EAF0]/85 font-medium max-w-[100px] 2xl:max-w-[140px] truncate">
            {eraInfo.periodLabel}
          </div>
        </div>

        <div className="h-6 w-[1px] bg-gold/25 shrink-0" />

        {/* Era Jump Button */}
        <div className="relative" ref={eraRef}>
          <button
            onClick={() => setIsEraMenuOpen(!isEraMenuOpen)}
            className="flex items-center gap-1 text-[11px] text-parchment-100 hover:text-gold px-1.5 py-1 rounded bg-charcoal-800 border border-charcoal-600 hover:border-gold/40 transition-colors whitespace-nowrap"
          >
            <span className="max-w-[85px] 2xl:max-w-[115px] truncate">{eraInfo.label}</span>
            <ChevronDown className="w-3 h-3 text-gold/80 shrink-0" />
          </button>

          {isEraMenuOpen && (
            <div className="absolute top-full mt-2 left-0 w-72 bg-charcoal-900 border border-gold/40 rounded-lg shadow-2xl z-50 p-2 text-xs">
              <div className="text-[10px] uppercase tracking-wider text-[#E6EAF0] font-bold px-2 py-1 font-serif border-b border-charcoal-700">
                Key Historical Checkpoints
              </div>
              <div className="max-h-64 overflow-y-auto mt-1 space-y-1">
                {CHECKPOINT_YEARS.map((chk) => (
                  <button
                    key={chk.astroYear}
                    onClick={() => {
                      onYearSelect(chk.astroYear);
                      setIsEraMenuOpen(false);
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded flex items-center justify-between transition-colors ${
                      currentYear === chk.astroYear
                        ? 'bg-gold/20 text-gold font-bold border border-gold/30'
                        : 'text-parchment-200 hover:bg-charcoal-800 hover:text-parchment-50'
                    }`}
                  >
                    <span>{chk.display}</span>
                    <span className="text-[10px] text-parchment-400/60">{chk.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right Controls: Search, Modes, Layers, Fullscreen */}
      <div className="flex items-center gap-1 min-w-0 max-sm:overflow-x-auto max-sm:no-scrollbar max-sm:max-w-[55vw]">
        {/* Global Search Bar */}
        <div className="relative" ref={searchRef}>
          <div className="flex items-center bg-charcoal-950 border border-gold/30 rounded-lg px-2 py-1 focus-within:border-gold transition-colors w-28 md:w-32 xl:w-36 2xl:w-48">
            <Search className="w-3.5 h-3.5 text-parchment-400 mr-1.5 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={handleSearchChange}
              onFocus={() => searchQuery.length > 1 && setIsSearchOpen(true)}
              placeholder="Search empires, places, '1200 CE'..."
              className="bg-transparent border-none text-xs text-parchment-100 placeholder-parchment-400/50 focus:outline-none w-full min-w-0"
            />
            {searchQuery && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setIsSearchOpen(false);
                }}
                aria-label="Clear search"
                className="text-parchment-400 hover:text-parchment-100"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {isSearchOpen && (
            <div className="absolute top-full mt-2 right-0 w-80 sm:w-96 bg-charcoal-900 border border-gold/40 rounded-lg shadow-2xl z-50 p-2 text-xs max-h-96 overflow-y-auto">
              {nlpExplanation && (
                <div
                  onClick={handleNlpExecute}
                  className="mb-2 p-2 rounded bg-gold/15 border border-gold/40 cursor-pointer hover:bg-gold/25 transition-colors"
                >
                  <div className="flex items-center gap-1.5 text-[#E6EAF0] font-serif font-bold text-[11px]">
                    <Sparkles className="w-3.5 h-3.5 text-gold" />
                    <span>NATURAL LANGUAGE QUERY</span>
                  </div>
                  <p className="text-[11px] text-parchment-100 mt-1 leading-relaxed">
                    {nlpExplanation}
                  </p>
                  <div className="mt-1.5 text-[10px] text-gold/80 flex items-center justify-end font-semibold">
                    Execute Query →
                  </div>
                </div>
              )}

              {searchResults.length === 0 && !nlpExplanation ? (
                <div className="p-3 text-center text-parchment-400/70 text-xs">
                  No historical records found for &quot;{searchQuery}&quot;.
                </div>
              ) : (
                <div className="space-y-1">
                  {searchResults.map((item) => (
                    <div
                      key={`${item.type}-${item.id}`}
                      onClick={() => handleSelectResult(item)}
                      className="p-2 rounded hover:bg-charcoal-800 cursor-pointer transition-colors flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {(item.type === 'polity' || item.type === 'cliopatria-polity') && (
                          <PolityFlagEmblem
                            polityName={item.title}
                            polityId={item.id}
                            year={item.year}
                            size="sm"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="text-parchment-100 font-medium truncate">{item.title}</div>
                          <div className="text-[10px] text-parchment-400/80 truncate">{item.subtitle}</div>
                        </div>
                      </div>
                      <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-charcoal-700 text-gold/80 font-serif border border-gold/20 shrink-0">
                        {item.type}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Quick 3D Earth <-> 2D Atlas Engine Toggle */}
        {onSelectMapEngine && (
          <div
            data-tour="view-toggle"
            className="hidden md:flex items-center rounded-lg bg-charcoal-950 border border-gold/30 p-0.5 text-[10px] font-serif"
          >
            <button
              type="button"
              onClick={() => onSelectMapEngine('globe3d')}
              title="Three.js Interactive 3D Earth Globe"
              className={`px-2 py-1 rounded-md flex items-center gap-1 transition-all ${
                mapEngine === 'globe3d'
                  ? 'bg-gold text-charcoal-950 font-bold shadow'
                  : 'text-parchment-300 hover:text-gold'
              }`}
            >
              <Globe className="w-3 h-3" />
              <span>3D</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectMapEngine('atlas')}
              title="2D ChronoAtlas Vector Map"
              className={`px-2 py-1 rounded-md flex items-center gap-1 transition-all ${
                mapEngine === 'atlas'
                  ? 'bg-gold text-charcoal-950 font-bold shadow'
                  : 'text-parchment-300 hover:text-gold'
              }`}
            >
              <MapIcon className="w-3 h-3" />
              <span>2D</span>
            </button>
          </div>
        )}

        {/* Ancient Civilizations Global Encyclopedia */}
        {onOpenAncientCivilizations && (
          <button
            onClick={() => onOpenAncientCivilizations(null)}
            data-tour="ancient-civilizations"
            title="Ancient Civilizations — Global Historical Encyclopedia"
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-serif whitespace-nowrap bg-amber-950/60 text-amber-200 hover:text-gold border border-amber-600/50 hover:border-gold transition-colors"
          >
            <Landmark className="w-3.5 h-3.5 text-gold shrink-0" />
            <span className="hidden xl:inline 2xl:hidden font-bold">Ancient Civs</span>
            <span className="hidden 2xl:inline font-bold">Ancient Civilizations</span>
          </button>
        )}

        {/* War Zone Strategy Sandbox & Replay */}
        {onOpenWarZone && (
          <button
            onClick={() => onOpenWarZone('sandbox')}
            data-tour="war-zone"
            title="War Zone — Historical War Replay & Tactical Strategy Sandbox"
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-serif whitespace-nowrap bg-amber-950/70 text-amber-200 hover:text-amber-100 border border-amber-500/50 hover:border-amber-400 transition-colors"
          >
            <Swords className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="hidden xl:inline font-bold">War Zone</span>
          </button>
        )}

        <div data-tour="study-tools" className="flex items-center gap-1">
          {/* Learn Experience */}
          <button
            onClick={onOpenLearnMode}
            title="Learn — Structured Historical Topics, Civilizations & Guided Explorations"
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-serif whitespace-nowrap bg-charcoal-800 text-parchment-200 hover:text-white border border-charcoal-600 hover:border-gold/30 transition-colors"
          >
            <BookOpen className="w-3.5 h-3.5 text-gold shrink-0" />
            <span className="hidden 2xl:inline font-semibold">Learn</span>
          </button>

          {/* Archive Experience */}
          <button
            onClick={onOpenMapArchive}
            title="Archive — Searchable Historical Repository & Maps"
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-serif whitespace-nowrap bg-charcoal-800 text-parchment-200 hover:text-white border border-charcoal-600 hover:border-gold/30 transition-colors"
          >
            <MapIcon className="w-3.5 h-3.5 text-sky-300 shrink-0" />
            <span className="hidden 2xl:inline font-semibold">Archive</span>
          </button>

          {/* Compare Experience */}
          <button
            onClick={onOpenCompareMode}
            title="Compare — Side-by-Side Polities, Wars, Battles & Eras"
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-serif whitespace-nowrap bg-charcoal-800 text-parchment-200 hover:text-white border border-charcoal-600 hover:border-gold/30 transition-colors"
          >
            <GitCompare className="w-3.5 h-3.5 text-parchment-300 shrink-0" />
            <span className="hidden 2xl:inline font-semibold">Compare</span>
          </button>
        </div>

        {/* Map Layers & Theme Dropdown */}
        <div className="relative" ref={layersRef}>
          <button
            onClick={() => setIsLayersOpen(!isLayersOpen)}
            title="Toggle Map Layers & Basemap Style"
            aria-label="Toggle Map Layers"
            className="p-2 rounded-lg bg-charcoal-800 text-parchment-200 hover:text-gold border border-charcoal-600 hover:border-gold/30 transition-colors"
          >
            <Layers className="w-4 h-4" />
          </button>

          {isLayersOpen && (
            <div className="absolute top-full mt-2 right-0 w-72 bg-charcoal-900 border border-gold/40 rounded-lg shadow-2xl z-50 p-3 text-xs">
              <div className="text-[10px] uppercase tracking-wider text-[#E6EAF0] font-serif border-b border-charcoal-700 pb-1 mb-2 font-bold">
                Map Geographic Layers
              </div>
              <div className="space-y-2">
                {(
                  [
                    { key: 'territories', label: 'Historical Territories (Cliopatria)' },
                    { key: 'borders', label: 'Political Borders & Labels' },
                    { key: 'ancientPlaces', label: 'Ancient Cities & Places (Pleiades)' },
                    { key: 'capitals', label: 'Historical Capitals (🏛)' },
                    { key: 'battles', label: 'Historic Battles (⚔)' },
                    { key: 'campaigns', label: 'Wars & Military Campaigns' },
                    { key: 'events', label: 'Historical Events (★)' },
                    { key: 'ancientRoads', label: 'Ancient Roads (AWMC · ODbL)' },
                    { key: 'aqueductsCanals', label: 'Aqueducts & Canals (AWMC)' },
                    { key: 'inlandWaterways', label: 'Ancient Lakes & Marshes (AWMC)' },
                    { key: 'cshapesBorders', label: 'State Borders 1886–2019 (CShapes 2.0)' },
                    { key: 'modernBorders', label: 'Modern Borders (Natural Earth)' },
                  ] as { key: keyof MapLayerState; label: string }[]
                ).map(({ key, label }) => (
                  <label
                    key={key}
                    className="flex items-center justify-between text-parchment-200 hover:text-parchment-50 cursor-pointer select-none gap-2"
                  >
                    <span>{label}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(activeLayers[key])}
                      onChange={() => onToggleLayer(key)}
                      className="accent-gold rounded cursor-pointer"
                    />
                  </label>
                ))}
              </div>

              <div className="text-[10px] uppercase tracking-wider text-[#E6EAF0] font-serif border-b border-charcoal-700 pb-1 mt-3 mb-2 font-bold">
                Basemap Style
              </div>
              <div className="grid grid-cols-3 gap-1.5 pt-0.5">
                {(
                  [
                    { id: 'parchment', label: 'Parchment' },
                    { id: 'dark', label: 'Museum Dark' },
                    { id: 'sepia', label: 'Sepia Plate' },
                  ] as { id: AtlasBasemapTheme; label: string }[]
                ).map((style) => (
                  <button
                    key={style.id}
                    onClick={() => onSelectAtlasTheme(style.id)}
                    className={`py-1 px-1.5 rounded text-[10px] font-serif border text-center transition-all ${
                      atlasTheme === style.id
                        ? 'bg-gold text-charcoal-950 font-bold border-gold shadow'
                        : 'bg-charcoal-800 text-parchment-300 border-charcoal-700 hover:border-gold/40'
                    }`}
                  >
                    {style.label}
                  </button>
                ))}
              </div>

              <div className="mt-3 pt-2 border-t border-charcoal-700 flex items-center justify-between">
                <span className="text-[10px] text-parchment-400">
                  Engine: {mapEngine === 'globe3d' ? '3D Earth (Three.js)' : mapEngine === 'google' ? 'Google Maps' : '2D Atlas'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setIsLayersOpen(false);
                    onOpenGoogleSettings();
                  }}
                  className="text-[10px] text-gold hover:underline font-serif"
                >
                  Configure Engine
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Guided Tour Help */}
        {onStartTour && (
          <button
            onClick={onStartTour}
            title="Take a Tour — Guided Discovery of Platform Features"
            aria-label="Take a Tour"
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-serif bg-charcoal-800 text-amber-200 hover:text-gold border border-charcoal-600 hover:border-gold/40 transition-colors"
          >
            <HelpCircle className="w-3.5 h-3.5 text-gold shrink-0" />
            <span className="hidden 2xl:inline">Tour</span>
          </button>
        )}

        {/* About the Data */}
        <button
          onClick={onOpenAboutData}
          title="About the Data & Sources (CC BY 4.0, Cliopatria, Pleiades, Natural Earth)"
          className="p-2 rounded-lg bg-charcoal-800 text-parchment-200 hover:text-gold border border-charcoal-600 hover:border-gold/30 transition-colors"
        >
          <Info className="w-4 h-4" />
        </button>

        {/* Fullscreen */}
        <button
          onClick={toggleFullscreen}
          title="Toggle Fullscreen Exploration"
          className="p-2 rounded-lg bg-charcoal-800 text-parchment-200 hover:text-gold border border-charcoal-600 hover:border-gold/30 transition-colors"
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
};
