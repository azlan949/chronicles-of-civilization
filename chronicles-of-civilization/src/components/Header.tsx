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
  ShieldCheck, 
  X, 
  Sparkles,
  ChevronDown,
  Globe,
  Map as MapIcon
} from 'lucide-react';
import { astroToYearString, getEraFromAstroYear, CHECKPOINT_YEARS } from '../utils/dateUtils';
import { globalSearch, parseNaturalLanguageQuery, SearchResultItem } from '../services/searchEngine';

interface HeaderProps {
  currentYear: number;
  onYearSelect: (year: number) => void;
  activeLayers: {
    territories: boolean;
    borders: boolean;
    capitals: boolean;
    battles: boolean;
    events: boolean;
    campaigns: boolean;
    modernBorders: boolean;
    cowIncidents: boolean;
    seshatTerritories: boolean;
  };
  onToggleLayer: (layerKey: keyof HeaderProps['activeLayers']) => void;
  onOpenEntity: (polityId: string) => void;
  onOpenBattle: (battleId: string) => void;
  onOpenWar: (warId: string) => void;
  onOpenCOWWar: (warId: number) => void;
  onOpenCOWIncident: (incidentId: number) => void;
  onOpenRuler: (rulerId: string) => void;
  onOpenLearnMode: () => void;
  onOpenMapArchive: () => void;
  onOpenCompareMode: () => void;
  onOpenAboutData: () => void;
  onOpenQA: () => void;
  isWarMode: boolean;
  onToggleWarMode: () => void;
  onFlyTo: (coords: [number, number], zoom?: number) => void;
  mapEngine: 'leaflet' | 'google';
  onToggleMapEngine: () => void;
  onOpenGoogleSettings: () => void;
  googleMapType: 'satellite' | 'terrain' | 'dark_roadmap' | 'hybrid';
  onSelectGoogleMapType: (type: 'satellite' | 'terrain' | 'dark_roadmap' | 'hybrid') => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentYear,
  onYearSelect,
  activeLayers,
  onToggleLayer,
  onOpenEntity,
  onOpenBattle,
  onOpenWar,
  onOpenCOWWar,
  onOpenCOWIncident,
  onOpenRuler,
  onOpenLearnMode,
  onOpenMapArchive,
  onOpenCompareMode,
  onOpenAboutData,
  onOpenQA,
  isWarMode,
  onToggleWarMode,
  onFlyTo,
  mapEngine,
  onToggleMapEngine,
  onOpenGoogleSettings,
  googleMapType,
  onSelectGoogleMapType,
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
      const results = globalSearch(val);
      setSearchResults(results);

      // Check NLP query
      const nlp = parseNaturalLanguageQuery(val);
      if (nlp) {
        setNlpExplanation(nlp.explanation);
      } else {
        setNlpExplanation(null);
      }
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
    } else if (item.type === 'battle') {
      onOpenBattle(item.id);
    } else if (item.type === 'war') {
      onOpenWar(item.id);
    } else if (item.type === 'cow-war') {
      onOpenCOWWar(Number(item.id.slice('cow-war-'.length)));
    } else if (item.type === 'cow-incident') {
      onOpenCOWIncident(Number(item.id.slice('cow-incident-'.length)));
    } else if (item.type === 'ruler') {
      onOpenRuler(item.id);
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
    <header className="h-16 bg-charcoal-900 border-b border-gold/25 px-4 flex items-center justify-between z-[200] select-none shadow-museum relative shrink-0">
      {/* Brand & Subtitle */}
      <div className="flex items-center space-x-3">
        <div className="w-10 h-10 rounded-full border border-gold/60 bg-charcoal-950 flex items-center justify-center shadow-glow-gold">
          <Globe className="w-6 h-6 text-gold animate-spin-slow" />
        </div>
        <div>
          <h1 className="text-lg md:text-xl font-bold tracking-wider text-parchment-50 font-serif leading-none flex items-center gap-2">
            CHRONICLES <span className="text-gold font-serif">OF</span> CIVILIZATION
          </h1>
          <p className="text-[11px] text-parchment-300/70 tracking-widest uppercase font-serif mt-0.5">
            Explore the World Through Time
          </p>
        </div>
      </div>

      {/* Center: Current Year & Era */}
      <div className="hidden lg:flex items-center space-x-4 bg-charcoal-950/80 px-4 py-1.5 rounded-lg border border-gold/30">
        <div className="text-right">
          <div className="text-2xl font-black font-serif text-gold tracking-tight leading-none">
            {astroToYearString(currentYear)}
          </div>
          <div className="text-[10px] tracking-wider uppercase text-parchment-300/80 font-medium">
            {eraInfo.periodLabel}
          </div>
        </div>

        <div className="h-7 w-[1px] bg-gold/25" />

        {/* Era Jump Button */}
        <div className="relative" ref={eraRef}>
          <button
            onClick={() => setIsEraMenuOpen(!isEraMenuOpen)}
            className="flex items-center gap-1.5 text-xs text-parchment-100 hover:text-gold px-2.5 py-1 rounded bg-charcoal-800 border border-charcoal-600 hover:border-gold/40 transition-colors"
          >
            <span>{eraInfo.label}</span>
            <ChevronDown className="w-3.5 h-3.5 text-gold/80" />
          </button>

          {isEraMenuOpen && (
            <div className="absolute top-full mt-2 left-0 w-64 bg-charcoal-900 border border-gold/40 rounded-lg shadow-2xl z-50 p-2 text-xs">
              <div className="text-[10px] uppercase tracking-wider text-gold/70 px-2 py-1 font-serif border-b border-charcoal-700">
                Key Historical Checkpoints
              </div>
              <div className="max-h-60 overflow-y-auto mt-1 space-y-1">
                {CHECKPOINT_YEARS.map(chk => (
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
      <div className="flex items-center space-x-2 md:space-x-3">
        {/* Global Search Bar */}
        <div className="relative" ref={searchRef}>
          <div className="flex items-center bg-charcoal-950 border border-gold/30 rounded-lg px-2.5 py-1.5 focus-within:border-gold transition-colors w-40 sm:w-60 md:w-72">
            <Search className="w-4 h-4 text-parchment-400 mr-2 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={handleSearchChange}
              onFocus={() => searchQuery.length > 1 && setIsSearchOpen(true)}
              placeholder="Search empires, rulers, battles, or 'Show 1200 CE'..."
              className="bg-transparent border-none text-xs text-parchment-100 placeholder-parchment-400/50 focus:outline-none w-full"
            />
            {searchQuery && (
              <button 
                onClick={() => { setSearchQuery(''); setIsSearchOpen(false); }}
                className="text-parchment-400 hover:text-parchment-100"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Autocomplete & Natural Language Dropdown */}
          {isSearchOpen && (
            <div className="absolute top-full mt-2 right-0 w-80 sm:w-96 bg-charcoal-900 border border-gold/40 rounded-lg shadow-2xl z-50 p-2 text-xs max-h-96 overflow-y-auto">
              {nlpExplanation && (
                <div 
                  onClick={handleNlpExecute}
                  className="mb-2 p-2 rounded bg-gold/15 border border-gold/40 cursor-pointer hover:bg-gold/25 transition-colors"
                >
                  <div className="flex items-center gap-1.5 text-gold font-serif font-bold text-[11px]">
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
                  No historical records found for "{searchQuery}".
                </div>
              ) : (
                <div className="space-y-1">
                  {searchResults.map(item => (
                    <div
                      key={item.id}
                      onClick={() => handleSelectResult(item)}
                      className="p-2 rounded hover:bg-charcoal-800 cursor-pointer transition-colors flex items-center justify-between"
                    >
                      <div>
                        <div className="text-parchment-100 font-medium">{item.title}</div>
                        <div className="text-[10px] text-parchment-400/80">{item.subtitle}</div>
                      </div>
                      <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-charcoal-700 text-gold/80 font-serif border border-gold/20">
                        {item.type}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* War Mode Toggle */}
        <button
          onClick={onToggleWarMode}
          title="Toggle War Mode (Military Campaigns & Battles)"
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-serif transition-all ${
            isWarMode 
              ? 'bg-red-950/80 text-red-200 border border-red-500 shadow-glow-gold' 
              : 'bg-charcoal-800 text-parchment-200 hover:text-gold border border-charcoal-600 hover:border-gold/30'
          }`}
        >
          <Swords className="w-4 h-4 text-red-400" />
          <span className="hidden md:inline font-bold">War Mode</span>
        </button>

        {/* Learn Mode */}
        <button
          onClick={onOpenLearnMode}
          title="Interactive Educational Guided Stories"
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-serif bg-charcoal-800 text-parchment-200 hover:text-gold border border-charcoal-600 hover:border-gold/30 transition-colors"
        >
          <BookOpen className="w-4 h-4 text-gold" />
          <span className="hidden md:inline">Learn</span>
        </button>

        <button
          onClick={onOpenMapArchive}
          title="Browse historical maps with Wikimedia Commons attribution"
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-serif bg-charcoal-800 text-parchment-200 hover:text-gold border border-charcoal-600 hover:border-gold/30 transition-colors"
        >
          <MapIcon className="w-4 h-4 text-sky-300" />
          <span className="hidden md:inline">Map Archive</span>
        </button>

        {/* Compare Mode */}
        <button
          onClick={onOpenCompareMode}
          title="Compare Two Historical Eras Side-by-Side"
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-serif bg-charcoal-800 text-parchment-200 hover:text-gold border border-charcoal-600 hover:border-gold/30 transition-colors"
        >
          <GitCompare className="w-4 h-4 text-parchment-300" />
          <span className="hidden md:inline">Compare</span>
        </button>

        {/* Map Engine Toggle */}
        <button
          onClick={onOpenGoogleSettings}
          title={`Map Engine: ${mapEngine === 'google' ? 'Google Maps' : 'Historical (Leaflet)'} — Click to switch`}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-serif transition-all border ${
            mapEngine === 'google'
              ? 'bg-blue-950/80 text-blue-200 border-blue-500/60 hover:border-blue-400'
              : 'bg-charcoal-800 text-parchment-200 hover:text-gold border-charcoal-600 hover:border-gold/30'
          }`}
        >
          <Globe className="w-4 h-4" />
          <span className="hidden md:inline">{mapEngine === 'google' ? 'Google Maps' : 'Maps'}</span>
        </button>

        {/* Map Layers Dropdown */}
        <div className="relative" ref={layersRef}>
          <button
            onClick={() => setIsLayersOpen(!isLayersOpen)}
            title="Toggle Map Layers"
            className="p-2 rounded-lg bg-charcoal-800 text-parchment-200 hover:text-gold border border-charcoal-600 hover:border-gold/30 transition-colors"
          >
            <Layers className="w-4 h-4" />
          </button>


          {isLayersOpen && (
            <div className="absolute top-full mt-2 right-0 w-56 bg-charcoal-900 border border-gold/40 rounded-lg shadow-2xl z-50 p-3 text-xs">
              <div className="text-[10px] uppercase tracking-wider text-gold/80 font-serif border-b border-charcoal-700 pb-1 mb-2 font-bold">
                Map Geographic Layers
              </div>
              <div className="space-y-2">
                {[
                  { key: 'territories', label: 'Political Territories' },
                  { key: 'borders', label: 'Historical Boundaries' },
                  { key: 'capitals', label: 'Capital Cities (🏛)' },
                  { key: 'battles', label: 'Historic Battles (⚔)' },
                  { key: 'events', label: 'Major Events (★)' },
                  { key: 'campaigns', label: 'Military Campaigns' },
                  { key: 'modernBorders', label: 'Modern Reference Borders' },
                  { key: 'cowIncidents', label: 'COW Dispute Locations (⚑)' },
                  { key: 'seshatTerritories', label: 'Seshat GIS Territories' },
                ].map(({ key, label }) => (
                  <label 
                    key={key} 
                    className="flex items-center justify-between text-parchment-200 hover:text-parchment-50 cursor-pointer select-none"
                  >
                    <span>{label}</span>
                    <input
                      type="checkbox"
                      checked={activeLayers[key as keyof HeaderProps['activeLayers']]}
                      onChange={() => onToggleLayer(key as keyof HeaderProps['activeLayers'])}
                      className="accent-gold rounded cursor-pointer"
                    />
                  </label>
                ))}
              </div>

              <div className="text-[10px] uppercase tracking-wider text-gold/80 font-serif border-b border-charcoal-700 pb-1 mt-3 mb-2 font-bold flex items-center justify-between">
                <span>Google Maps Basemap</span>
                <span className="text-[9px] text-emerald-400 font-sans">Active</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                {[
                  { id: 'satellite', label: '🛰️ Satellite' },
                  { id: 'terrain', label: '⛰️ Terrain' },
                  { id: 'hybrid', label: '🗺️ Hybrid' },
                  { id: 'dark_roadmap', label: '🏛️ Dark' },
                ].map((style) => (
                  <button
                    key={style.id}
                    onClick={() => onSelectGoogleMapType(style.id as any)}
                    className={`py-1 px-1.5 rounded text-[11px] font-serif border text-center transition-all ${
                      googleMapType === style.id
                        ? 'bg-gold text-charcoal-950 font-bold border-gold shadow'
                        : 'bg-charcoal-800 text-parchment-300 border-charcoal-700 hover:border-gold/40'
                    }`}
                  >
                    {style.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* QA Integrity / Admin */}
        <button
          onClick={onOpenQA}
          title="Historical Data Integrity & QA Validator"
          className="p-2 rounded-lg bg-charcoal-800 text-parchment-200 hover:text-emerald-400 border border-charcoal-600 hover:border-emerald-500/40 transition-colors"
        >
          <ShieldCheck className="w-4 h-4" />
        </button>

        {/* About the Data */}
        <button
          onClick={onOpenAboutData}
          title="About the Data & Sources (CC BY 4.0, Seshat, Natural Earth)"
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
