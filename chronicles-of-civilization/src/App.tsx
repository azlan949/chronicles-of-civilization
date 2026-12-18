import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Header } from './components/Header';
import { HistoricalSidebar } from './components/Sidebar/HistoricalSidebar';
import { HistoricalMap, AtlasBasemapTheme } from './components/Map/HistoricalMap';
import { GoogleHistoricalMap } from './components/Map/GoogleHistoricalMap';
import { Earth3DGlobe, GlobeQuality } from './components/Map/Earth3DGlobe';
import { useSynchronizedHistoricalClock } from './services/historicalClock';
import { HistoricalTimeline } from './components/Timeline/HistoricalTimeline';
import { HoverCard } from './components/Panels/HoverCard';
import { EntityDetailModal } from './components/Panels/EntityDetailModal';
import { BattleDetailModal } from './components/Panels/BattleDetailModal';
import { WarDetailModal } from './components/Panels/WarDetailModal';
import { RulerDetailModal } from './components/Panels/RulerDetailModal';
import { EventDetailModal } from './components/Panels/EventDetailModal';
import { CapitalDetailModal } from './components/Panels/CapitalDetailModal';
import { AncientPlaceDetailModal } from './components/Panels/AncientPlaceDetailModal';
import { CliopatriaPolityModal } from './components/Panels/CliopatriaPolityModal';
import { LocationHistoryModal } from './components/Panels/LocationHistoryModal';
import { ComparisonModal } from './components/Panels/ComparisonModal';
import { LearnModeModal } from './components/Panels/LearnModeModal';
import { AboutDataModal } from './components/Panels/AboutDataModal';
import { MapArchiveModal } from './components/Panels/MapArchiveModal';
import { GeoFeatureDetailModal } from './components/Panels/GeoFeatureDetailModal';
import { AncientCivilizationsModal } from './components/Panels/AncientCivilizationsModal';
import {
  ContextualDiscoveryTour,
  TOUR_DISMISSED_KEY,
} from './components/Tour/ContextualDiscoveryTour';
import { WarZoneModal } from './components/WarZone/WarZoneModal';
import { GoogleApiSettingsModal } from './components/Panels/GoogleApiSettingsModal';
import { getGoogleMapsApiKey, saveGoogleMapsApiKey } from './config/googleMaps';
import {
  getHistoricalSnapshot,
  getLocationHistory,
  LocationHistoryEntry,
} from './services/historyEngine';
import {
  BattleCommanderLink,
  loadAncientCivilizations,
  loadBattleCommanderMap,
  loadBattleDossierByQid,
  loadCliopatriaPolities,
  loadCliopatriaSnapshotYears,
  loadDynastiesIndex,
  loadEnrichedWars,
  loadPleiadesIndex,
  loadPleiadesLookup,
  loadPolityDossiers,
  loadPolityFlagsRegistry,
  loadRulerDossierById,
  loadRulersIndex,
  loadWikidataBattles,
  loadWhoRuledByQid,
  WhoRuledEntry,
} from './services/historicalDataService';
import { colorForName, inkForName } from './utils/atlasColors';
import { astroToYearString } from './utils/dateUtils';
import { POLITIES } from './data/polities';
import { BATTLES } from './data/battles';
import { WARS } from './data/wars';
import { RULERS } from './data/rulers';
import { EVENTS } from './data/events';
import { CAPITALS } from './data/capitals';
import {
  Polity,
  PolityTerritory,
  Battle,
  BattleDossier,
  HistoricalEvent,
  CapitalCity,
  War,
  EnrichedWarRecord,
  HistoricalRegion,
  MapLayerState,
  AncientPlace,
  CliopatriaFeatureProps,
  CliopatriaPolityMeta,
  DynastyIndexEntry,
  RulerDossier,
  RulerSummary,
  WikidataBattleRecord,
  GeoFeatureDetail,
  AncientCivilization,
} from './types';

const DEFAULT_MAP_LAYERS: MapLayerState = {
  territories: true,
  borders: true,
  ancientPlaces: false,
  capitals: true,
  battles: true,
  campaigns: true,
  events: true,
  modernBorders: false,
  ancientRoads: false,
  aqueductsCanals: false,
  inlandWaterways: false,
  cshapesBorders: false,
};

const MAP_LAYERS_STORAGE_KEY = 'chronicles_map_layers_v2';

export function App() {
  const getInitialYear = (): number => {
    const params = new URLSearchParams(window.location.search);
    const yr = params.get('year');
    if (yr) {
      const parsed = parseInt(yr, 10);
      if (!isNaN(parsed)) return Math.max(-3400, Math.min(2024, parsed));
    }
    return 1200; // Default: 1200 CE
  };

  const [currentYear, setCurrentYear] = useState<number>(getInitialYear);
  const [selectedRegion, setSelectedRegion] = useState<HistoricalRegion | 'all'>('all');

  const [activeLayers, setActiveLayers] = useState<MapLayerState>(() => {
    try {
      const raw = localStorage.getItem(MAP_LAYERS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return { ...DEFAULT_MAP_LAYERS, ...parsed };
        }
      }
    } catch {
      // Ignore storage access errors
    }
    return DEFAULT_MAP_LAYERS;
  });

  useEffect(() => {
    try {
      localStorage.setItem(MAP_LAYERS_STORAGE_KEY, JSON.stringify(activeLayers));
    } catch {
      // Ignore storage errors
    }
  }, [activeLayers]);

  const [atlasTheme, setAtlasTheme] = useState<AtlasBasemapTheme>('parchment');
  const [flyToCoords, setFlyToCoords] = useState<{
    coords: [number, number];
    zoom: number;
    timestamp: number;
  } | null>(null);

  const [hoverData, setHoverData] = useState<{
    territory: PolityTerritory;
    polity: Polity;
    position: { x: number; y: number };
  } | null>(null);

  // Modals & Detail Panels
  const [selectedEntity, setSelectedEntity] = useState<Polity | null>(null);
  const [selectedCliopatria, setSelectedCliopatria] = useState<CliopatriaFeatureProps | null>(null);
  const [selectedAncientPlace, setSelectedAncientPlace] = useState<AncientPlace | null>(null);
  const [selectedBattle, setSelectedBattle] = useState<Battle | null>(null);
  const [selectedWikidataBattle, setSelectedWikidataBattle] = useState<WikidataBattleRecord | null>(
    null
  );
  const [selectedBattleDossier, setSelectedBattleDossier] = useState<BattleDossier | null>(null);
  const [isLoadingBattleDossier, setIsLoadingBattleDossier] = useState<boolean>(false);
  const [selectedWar, setSelectedWar] = useState<War | null>(null);
  const [selectedEnrichedWar, setSelectedEnrichedWar] = useState<EnrichedWarRecord | null>(null);
  const [selectedRulerId, setSelectedRulerId] = useState<string | null>(null);
  const [selectedRulerDossier, setSelectedRulerDossier] = useState<RulerDossier | null>(null);
  const [isLoadingRulerDossier, setIsLoadingRulerDossier] = useState<boolean>(false);
  const [rulersIndex, setRulersIndex] = useState<RulerSummary[]>([]);
  const [dynastiesIndex, setDynastiesIndex] = useState<DynastyIndexEntry[]>([]);
  const [battleCommanderMap, setBattleCommanderMap] = useState<
    Record<string, BattleCommanderLink[]>
  >({});
  const [selectedEvent, setSelectedEvent] = useState<HistoricalEvent | null>(null);
  const [selectedCapital, setSelectedCapital] = useState<CapitalCity | null>(null);
  const [locationHistoryData, setLocationHistoryData] = useState<{
    coords: { lat: number; lng: number };
    history: LocationHistoryEntry[];
  } | null>(null);

  // Feature Modals
  const [selectedGeoFeature, setSelectedGeoFeature] = useState<GeoFeatureDetail | null>(null);
  const [warZoneState, setWarZoneState] = useState<{
    isOpen: boolean;
    initialWarId?: string;
    initialTab?: 'replay' | 'sandbox';
  }>({ isOpen: false });
  const [isLearnModeOpen, setIsLearnModeOpen] = useState(false);
  const [isMapArchiveOpen, setIsMapArchiveOpen] = useState(false);
  const [isCompareModeOpen, setIsCompareModeOpen] = useState(false);
  const [isAboutDataOpen, setIsAboutDataOpen] = useState(false);
  const [ancientCivState, setAncientCivState] = useState<{
    isOpen: boolean;
    selectedCivId: string | null;
  }>({ isOpen: false, selectedCivId: null });
  const [ancientCivilizations, setAncientCivilizations] = useState<AncientCivilization[]>([]);
  const [isTourOpen, setIsTourOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem(TOUR_DISMISSED_KEY) !== 'true';
    } catch {
      return false;
    }
  });

  // Map Engine ('globe3d' Primary Three.js Earth | 'atlas' 2D MapLibre | 'google' Secondary)
  const [mapEngine, setMapEngine] = useState<'globe3d' | 'atlas' | 'google'>('globe3d');
  const [globeQuality, setGlobeQuality] = useState<GlobeQuality>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'low' : 'medium'
  );
  const [googleApiKey, setGoogleApiKey] = useState<string>(getGoogleMapsApiKey);
  const [googleMapType, setGoogleMapType] = useState<
    'satellite' | 'terrain' | 'dark_roadmap' | 'hybrid'
  >('satellite');
  const [isGoogleSettingsOpen, setIsGoogleSettingsOpen] = useState(false);

  const [isWatchingLifespan, setIsWatchingLifespan] = useState(false);
  const clock = useSynchronizedHistoricalClock(currentYear, setCurrentYear, -3400, 2024);

  // Local Static Datasets (Cliopatria, Pleiades, Every Battle, WhoRuled)
  const [cliopatriaPolities, setCliopatriaPolities] = useState<CliopatriaPolityMeta[]>([]);
  const [snapshotYears, setSnapshotYears] = useState<number[]>([]);
  const [ancientPlacesList, setAncientPlacesList] = useState<AncientPlace[]>([]);
  const [wikidataBattles, setWikidataBattles] = useState<WikidataBattleRecord[]>([]);
  const [enrichedWars, setEnrichedWars] = useState<EnrichedWarRecord[]>([]);
  const [whoRuledByQid, setWhoRuledByQid] = useState<Record<string, WhoRuledEntry>>({});
  const [snapshotStatus, setSnapshotStatus] = useState<{
    activeCount: number;
    snapshotSourceYear: number;
    isApproximate: boolean;
  } | null>(null);

  useEffect(() => {
    loadCliopatriaPolities()
      .then(setCliopatriaPolities)
      .catch((err) => console.error('Unable to load Cliopatria polities:', err));
    loadCliopatriaSnapshotYears()
      .then(setSnapshotYears)
      .catch((err) => console.error('Unable to load snapshot years:', err));
    loadWhoRuledByQid()
      .then(setWhoRuledByQid)
      .catch((err) => console.error('Unable to load WhoRuled facts:', err));
    loadPleiadesIndex()
      .then(setAncientPlacesList)
      .catch((err) => console.error('Unable to load Pleiades index:', err));
    loadWikidataBattles()
      .then(setWikidataBattles)
      .catch((err) => console.error('Unable to load Wikidata battles:', err));
    loadEnrichedWars()
      .then(setEnrichedWars)
      .catch((err) => console.error('Unable to load enriched wars:', err));
    loadAncientCivilizations()
      .then(setAncientCivilizations)
      .catch((err) => console.error('Unable to load ancient civilizations:', err));
  }, []);

  useEffect(() => {
    if (!selectedWikidataBattle) {
      setSelectedBattleDossier(null);
      setIsLoadingBattleDossier(false);
      return;
    }
    let cancelled = false;
    setIsLoadingBattleDossier(true);
    loadBattleDossierByQid(selectedWikidataBattle.qid)
      .then((dossier) => {
        if (!cancelled) setSelectedBattleDossier(dossier);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingBattleDossier(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedWikidataBattle]);

  const extendedSearchCatalog = useMemo(
    () => ({
      cliopatriaPolities,
      ancientPlaces: ancientPlacesList,
      wikidataBattles,
      enrichedWars,
      rulersIndex,
      ancientCivilizations,
    }),
    [
      cliopatriaPolities,
      ancientPlacesList,
      wikidataBattles,
      enrichedWars,
      rulersIndex,
      ancientCivilizations,
    ]
  );

  // Lazy load Global Rulers Index, Dynasties Index, and Battle Commander Mapping
  useEffect(() => {
    let active = true;
    loadPolityFlagsRegistry();
    loadPolityDossiers();
    Promise.all([loadRulersIndex(), loadDynastiesIndex(), loadBattleCommanderMap()]).then(
      ([rIdx, dIdx, bcMap]) => {
        if (!active) return;
        setRulersIndex(rIdx);
        setDynastiesIndex(dIdx);
        setBattleCommanderMap(bcMap);
      }
    );
    return () => {
      active = false;
    };
  }, []);

  const rulersByIdMap = useMemo(() => {
    const map = new Map<string, RulerSummary>();
    for (const r of rulersIndex) map.set(r.id, r);
    return map;
  }, [rulersIndex]);

  const selectedRulerSummary = useMemo(
    () => (selectedRulerId ? rulersByIdMap.get(selectedRulerId) || null : null),
    [selectedRulerId, rulersByIdMap]
  );

  useEffect(() => {
    if (!selectedRulerId) {
      setSelectedRulerDossier(null);
      setIsLoadingRulerDossier(false);
      return;
    }
    let active = true;
    setIsLoadingRulerDossier(true);
    setSelectedRulerDossier(null);
    loadRulerDossierById(selectedRulerId, selectedRulerSummary?.shard)
      .then((dossier) => {
        if (active) setSelectedRulerDossier(dossier);
      })
      .catch(() => {
        if (active) setSelectedRulerDossier(null);
      })
      .finally(() => {
        if (active) setIsLoadingRulerDossier(false);
      });
    return () => {
      active = false;
    };
  }, [selectedRulerId, selectedRulerSummary?.shard]);

  const handleOpenRulerById = useCallback(
    (rulerOrQid: string) => {
      if (!rulerOrQid) return;
      const aliasRedirects: Record<string, string> = {
        Q9458: 'prophet_muhammad',
        prophet_muhammad_pbuh: 'prophet_muhammad',
        Q334923: 'ruler_Q334923',
        abu_bakr: 'ruler_Q334923',
        ruler_Q34503: 'mehmed_ii',
        Q34503: 'mehmed_ii',
        ruler_Q9701: 'emperor_taizong_tang',
        Q9701: 'emperor_taizong_tang',
        suleiman_the_magnificent: 'ruler_Q8474',
        abdul_hamid_ii: 'ruler_Q174798',
        osman_i: 'ruler_Q83100',
        selim_i: 'ruler_Q161872',
        emperor_gaozu_tang: 'ruler_Q9700',
        wu_zetian: 'ruler_Q168635',
        emperor_xuanzong_tang: 'ruler_Q9738',
      };
      const canonical = aliasRedirects[rulerOrQid] || rulerOrQid;
      if (RULERS[canonical] || rulersByIdMap.has(canonical)) {
        setSelectedRulerId(canonical);
        return;
      }
      if (/^Q\d+$/.test(canonical)) {
        const byQ = rulersIndex.find((r) => r.wikidataId === canonical);
        if (byQ) {
          setSelectedRulerId(byQ.id);
          return;
        }
      }
      const norm = canonical.replace(/_/g, ' ').trim().toLowerCase();
      const matched = rulersIndex.find(
        (r) =>
          r.name.toLowerCase() === norm ||
          r.name.toLowerCase().startsWith(`${norm} (`) ||
          r.alternativeNames?.some((a) => a.toLowerCase() === norm)
      );
      setSelectedRulerId(matched ? matched.id : canonical);
    },
    [rulersByIdMap, rulersIndex]
  );

  // Synchronize URL with active year and clear stale polity selection outside active period (Part 8.1)
  useEffect(() => {
    if (
      selectedEntity &&
      (currentYear < selectedEntity.startDate || currentYear > selectedEntity.endDate)
    ) {
      setSelectedEntity(null);
    }
  }, [currentYear, selectedEntity]);

  useEffect(() => {
    const params = new URLSearchParams();
    params.set('year', currentYear.toString());
    if (selectedEntity) params.set('entity', selectedEntity.id);
    const newUrl = `${window.location.pathname}?${params.toString()}`;
    window.history.replaceState({}, '', newUrl);
  }, [currentYear, selectedEntity]);

  const snapshot = useMemo(() => getHistoricalSnapshot(currentYear), [currentYear]);

  // Check URL on mount for initial entity
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const entityId = params.get('entity');
    if (entityId && POLITIES[entityId]) {
      setSelectedEntity(POLITIES[entityId]);
    }
  }, []);

  const handleToggleLayer = (key: keyof MapLayerState) => {
    setActiveLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleFlyTo = useCallback((coords: [number, number], zoom = 5) => {
    setFlyToCoords({ coords, zoom, timestamp: Date.now() });
  }, []);

  const handleHoverTerritory = useCallback(
    (
      territory: PolityTerritory,
      polity: Polity,
      event: { originalEvent: { clientX: number; clientY: number } }
    ) => {
      setHoverData({
        territory,
        polity,
        position: { x: event.originalEvent.clientX, y: event.originalEvent.clientY },
      });
    },
    []
  );

  const handleLeaveTerritory = useCallback(() => {
    setHoverData(null);
  }, []);

  const handleMapLocationClick = useCallback((lat: number, lng: number) => {
    const hist = getLocationHistory(lat, lng);
    setLocationHistoryData({
      coords: { lat, lng },
      history: hist,
    });
  }, []);

  const handleOpenAncientPlaceById = useCallback(
    async (placeId: string) => {
      const quick = ancientPlacesList.find((p) => p.id === placeId);
      if (quick) {
        setSelectedAncientPlace(quick);
        return;
      }
      try {
        const lookup = await loadPleiadesLookup();
        if (lookup[placeId]) {
          setSelectedAncientPlace(lookup[placeId]);
        }
      } catch (err) {
        console.error('Failed to load full Pleiades lookup:', err);
      }
    },
    [ancientPlacesList]
  );

  const handleOpenCliopatriaMeta = useCallback((cp: CliopatriaPolityMeta) => {
    setSelectedCliopatria({
      id: cp.id,
      polityId: cp.id,
      name: cp.name,
      fromYear: cp.startYear,
      toYear: cp.endYear,
      areaKm2: cp.maxAreaKm2,
      wikidataId: cp.wikidataId,
      seshatId: cp.seshatId,
      wikipedia: cp.wikipedia,
      fillColor: colorForName(cp.name),
      inkColor: inkForName(cp.name),
      source: cp.source,
    });
  }, []);

  const handleOpenCliopatriaById = useCallback(
    (clioId: string) => {
      const cp = cliopatriaPolities.find((c) => c.id === clioId);
      if (cp) handleOpenCliopatriaMeta(cp);
    },
    [cliopatriaPolities, handleOpenCliopatriaMeta]
  );

  const handleOpenWikidataBattleById = useCallback(
    (battleIdOrQid: string) => {
      const found = wikidataBattles.find(
        (wb) => wb.id === battleIdOrQid || wb.qid === battleIdOrQid
      );
      if (found) {
        setSelectedBattle(null);
        setSelectedWikidataBattle(found);
      }
    },
    [wikidataBattles]
  );

  const handleWatchEmpireHistory = (polity: Polity) => {
    setSelectedEntity(null);
    setActiveLayers((prev) => ({ ...prev, territories: true, borders: true }));
    if (polity.capitalCoords) {
      handleFlyTo(polity.capitalCoords, 4.5);
    }
    setIsWatchingLifespan(true);
    clock.startRangePlayback(polity.startDate, polity.endDate, () => {
      setIsWatchingLifespan(false);
    });
  };

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-charcoal-950 text-parchment-100 select-none">
      {/* Top Header */}
      <Header
        currentYear={currentYear}
        onYearSelect={(y) => setCurrentYear(y)}
        activeLayers={activeLayers}
        onToggleLayer={handleToggleLayer}
        extendedSearchCatalog={extendedSearchCatalog}
        onOpenEntity={(id) => POLITIES[id] && setSelectedEntity(POLITIES[id])}
        onOpenCliopatriaPolity={handleOpenCliopatriaMeta}
        onOpenAncientPlace={(ap) => setSelectedAncientPlace(ap)}
        onOpenBattle={(id) => BATTLES[id] && setSelectedBattle(BATTLES[id])}
        onOpenWikidataBattle={(wb) => setSelectedWikidataBattle(wb)}
        onOpenWar={(id) => {
          setSelectedEnrichedWar(null);
          if (WARS[id]) setSelectedWar(WARS[id]);
        }}
        onOpenEnrichedWar={(ew) => {
          setSelectedWar(null);
          setSelectedEnrichedWar(ew);
        }}
        onOpenRuler={handleOpenRulerById}
        onOpenEvent={(id) => EVENTS[id] && setSelectedEvent(EVENTS[id])}
        onOpenCapital={(id) => CAPITALS[id] && setSelectedCapital(CAPITALS[id])}
        onOpenLearnMode={() => setIsLearnModeOpen(true)}
        onOpenMapArchive={() => setIsMapArchiveOpen(true)}
        onOpenCompareMode={() => setIsCompareModeOpen(true)}
        onOpenWarZone={(tab = 'sandbox') => setWarZoneState({ isOpen: true, initialTab: tab })}
        onOpenAncientCivilizations={(civId = null) =>
          setAncientCivState({ isOpen: true, selectedCivId: civId })
        }
        onStartTour={() => setIsTourOpen(true)}
        onOpenAboutData={() => setIsAboutDataOpen(true)}
        onFlyTo={handleFlyTo}
        mapEngine={mapEngine}
        onSelectMapEngine={setMapEngine}
        onOpenGoogleSettings={() => setIsGoogleSettingsOpen(true)}
        atlasTheme={atlasTheme}
        onSelectAtlasTheme={setAtlasTheme}
      />

      {/* Main Workspace: Sidebar + Map */}
      <div className="flex-1 flex overflow-hidden relative z-0 isolate">
        <HistoricalSidebar
          currentYear={currentYear}
          onYearSelect={(y) => setCurrentYear(y)}
          onSelectEntity={(id) => POLITIES[id] && setSelectedEntity(POLITIES[id])}
          onSelectCliopatriaPolity={handleOpenCliopatriaMeta}
          onSelectAncientPlace={(ap) => setSelectedAncientPlace(ap)}
          onSelectRuler={handleOpenRulerById}
          onSelectWar={(id) => {
            setSelectedEnrichedWar(null);
            if (WARS[id]) setSelectedWar(WARS[id]);
          }}
          onSelectEnrichedWar={(ew) => {
            setSelectedWar(null);
            setSelectedEnrichedWar(ew);
          }}
          onSelectEvent={(id) => EVENTS[id] && setSelectedEvent(EVENTS[id])}
          onSelectSupplementalEvent={(se) =>
            setSelectedEvent({
              id: se.id,
              name: se.name,
              year: se.year,
              dateString: se.dateString,
              locationName: se.locationName,
              coordinates: se.coordinates,
              category:
                se.category.toLowerCase().includes('relig')
                  ? 'religious'
                  : se.category.toLowerCase().includes('law') ||
                    se.category.toLowerCase().includes('pol')
                  ? 'political'
                  : se.category.toLowerCase().includes('scien')
                  ? 'scientific'
                  : se.category.toLowerCase().includes('treat') ||
                    se.category.toLowerCase().includes('diplom')
                  ? 'treaty'
                  : 'cultural',
              description: se.description,
              historicalSignificance: se.description,
              participants: [],
              polityIds: [],
              sourceIds: [],
            })
          }
          onFlyTo={handleFlyTo}
          selectedRegion={selectedRegion}
          onSelectRegion={setSelectedRegion}
          cliopatriaPolities={cliopatriaPolities}
          ancientPlaces={ancientPlacesList}
          enrichedWars={enrichedWars}
          rulersIndex={rulersIndex}
          dynastiesIndex={dynastiesIndex}
        />

        {/* Center: Interactive Historical Map (3D Three.js Earth | 2D ChronoAtlas | Google) */}
        <main
          className="flex-1 h-full relative overflow-hidden z-0 isolate min-w-0"
          onMouseLeave={handleLeaveTerritory}
        >
          {mapEngine === 'globe3d' ? (
            <Earth3DGlobe
              snapshot={snapshot}
              activeLayers={activeLayers}
              selectedEntityId={selectedEntity?.id}
              selectedBattleCoords={
                selectedBattle?.coordinates ?? selectedWikidataBattle?.coordinates ?? null
              }
              flyToCoords={flyToCoords}
              atlasTheme={atlasTheme}
              quality={globeQuality}
              paused={ancientCivState.isOpen || warZoneState.isOpen}
              onQualityChange={setGlobeQuality}
              onHoverTerritory={handleHoverTerritory}
              onLeaveTerritory={handleLeaveTerritory}
              onSelectTerritory={(polity: Polity) => setSelectedEntity(polity)}
              onSelectCliopatriaPolity={(props) => setSelectedCliopatria(props)}
              onSelectAncientPlace={handleOpenAncientPlaceById}
              onSelectBattle={(battle: Battle) => setSelectedBattle(battle)}
              onSelectWikidataBattle={(wb) => setSelectedWikidataBattle(wb)}
              onSelectEvent={(event: HistoricalEvent) => setSelectedEvent(event)}
              onSelectCapital={(cap: CapitalCity) => setSelectedCapital(cap)}
              onMapClickCoordinates={handleMapLocationClick}
              onSnapshotStatus={setSnapshotStatus}
              onSwitchTo2DAtlas={() => setMapEngine('atlas')}
            />
          ) : mapEngine === 'google' ? (
            <GoogleHistoricalMap
              snapshot={snapshot}
              activeLayers={activeLayers}
              selectedEntityId={selectedEntity?.id}
              flyToCoords={flyToCoords}
              googleApiKey={googleApiKey}
              googleMapType={googleMapType}
              onOpenGoogleSettings={() => setIsGoogleSettingsOpen(true)}
              onHoverTerritory={handleHoverTerritory}
              onLeaveTerritory={handleLeaveTerritory}
              onSelectTerritory={(polity: Polity) => setSelectedEntity(polity)}
              onSelectBattle={(battle: Battle) => setSelectedBattle(battle)}
              onSelectEvent={(event: HistoricalEvent) => setSelectedEvent(event)}
              onSelectCapital={(cap: CapitalCity) => setSelectedCapital(cap)}
              onMapClickCoordinates={handleMapLocationClick}
            />
          ) : (
            <HistoricalMap
              snapshot={snapshot}
              activeLayers={activeLayers}
              selectedEntityId={selectedEntity?.id}
              selectedBattleCoords={
                selectedBattle?.coordinates ?? selectedWikidataBattle?.coordinates ?? null
              }
              flyToCoords={flyToCoords}
              atlasTheme={atlasTheme}
              onHoverTerritory={handleHoverTerritory}
              onLeaveTerritory={handleLeaveTerritory}
              onSelectTerritory={(polity: Polity) => setSelectedEntity(polity)}
              onSelectCliopatriaPolity={(props) => setSelectedCliopatria(props)}
              onSelectAncientPlace={handleOpenAncientPlaceById}
              onSelectBattle={(battle: Battle) => setSelectedBattle(battle)}
              onSelectWikidataBattle={(wb) => setSelectedWikidataBattle(wb)}
              onSelectEvent={(event: HistoricalEvent) => setSelectedEvent(event)}
              onSelectCapital={(cap: CapitalCity) => setSelectedCapital(cap)}
              onSelectGeoFeature={(gf) => setSelectedGeoFeature(gf)}
              onMapClickCoordinates={handleMapLocationClick}
              onSnapshotStatus={setSnapshotStatus}
            />
          )}

          {hoverData && (
            <HoverCard
              territory={hoverData.territory}
              polity={hoverData.polity}
              currentYear={currentYear}
              position={hoverData.position}
              onClose={handleLeaveTerritory}
              onExplore={(polity) => {
                setSelectedEntity(polity);
                setHoverData(null);
              }}
            />
          )}

          {/* Historical Territories Status & Independent Toggle Pill */}
          <div
            role="status"
            className="absolute bottom-3 left-3 z-20 rounded-lg border border-gold/30 bg-charcoal-950/90 px-3 py-1.5 text-[10px] text-parchment-200 shadow-lg backdrop-blur-sm flex items-center gap-2"
          >
            {activeLayers.territories || activeLayers.borders ? (
              snapshotStatus ? (
                <>
                  <span>
                    {snapshotStatus.isApproximate ? (
                      <>
                        Cliopatria nearest snapshot:{' '}
                        <strong>{astroToYearString(snapshotStatus.snapshotSourceYear)}</strong> ·{' '}
                        {snapshotStatus.activeCount} territory shapes
                      </>
                    ) : (
                      <>
                        Cliopatria ({astroToYearString(snapshotStatus.snapshotSourceYear)}):{' '}
                        <strong>{snapshotStatus.activeCount}</strong> territory shapes
                      </>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveLayers((prev) => ({ ...prev, territories: false, borders: false }))
                    }
                    className="text-amber-300 hover:underline font-semibold ml-1"
                  >
                    Hide Overlay
                  </button>
                </>
              ) : (
                <span>Loading Cliopatria territories for {astroToYearString(currentYear)}…</span>
              )
            ) : (
              <button
                type="button"
                onClick={() =>
                  setActiveLayers((prev) => ({ ...prev, territories: true, borders: true }))
                }
                className="flex items-center gap-1.5 text-parchment-200 hover:text-gold transition-colors"
                title="Turn on Cliopatria historical polity borders and territories for the selected year"
              >
                <span>Base Map Clean ({astroToYearString(currentYear)}) ·</span>
                <span className="text-gold font-semibold underline underline-offset-2">
                  Show Historical Territories
                </span>
              </button>
            )}
          </div>

          {isWatchingLifespan && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-full bg-gold text-charcoal-950 font-serif font-bold text-xs shadow-2xl flex items-center gap-2 animate-bounce">
              <span>Watching Empire Lifespan in Progress...</span>
            </div>
          )}
        </main>
      </div>

      {/* Bottom Horizontal Timeline */}
      <HistoricalTimeline
        currentYear={currentYear}
        onYearChange={(y) => setCurrentYear(y)}
        snapshotYears={snapshotYears}
        clock={clock}
        onFlyToCheckpoint={handleFlyTo}
      />

      {/* MODALS */}
      {selectedEntity && (
        <EntityDetailModal
          polity={selectedEntity}
          rulersIndex={rulersIndex}
          onClose={() => setSelectedEntity(null)}
          onWatchHistory={handleWatchEmpireHistory}
          onOpenRuler={handleOpenRulerById}
          onOpenWar={(wId) => WARS[wId] && setSelectedWar(WARS[wId])}
          onOpenBattle={(bId) => BATTLES[bId] && setSelectedBattle(BATTLES[bId])}
          onOpenEvent={(eId) => EVENTS[eId] && setSelectedEvent(EVENTS[eId])}
          onOpenCapital={(cId) => CAPITALS[cId] && setSelectedCapital(CAPITALS[cId])}
          onExploreTerritoryOnMap={(yr, coords) => {
            setCurrentYear(yr);
            setActiveLayers((prev) => ({ ...prev, territories: true, borders: true }));
            if (coords) handleFlyTo(coords, 4.5);
          }}
          onOpenWarZone={(wId) => {
            setSelectedEntity(null);
            setWarZoneState({ isOpen: true, initialWarId: wId, initialTab: 'replay' });
          }}
        />
      )}

      {selectedCliopatria && (
        <CliopatriaPolityModal
          polity={selectedCliopatria}
          currentYear={currentYear}
          whoRuled={
            selectedCliopatria.wikidataId ? whoRuledByQid[selectedCliopatria.wikidataId] : null
          }
          rulersIndex={rulersIndex}
          onClose={() => setSelectedCliopatria(null)}
          onOpenCuratedPolity={(curatedId) =>
            POLITIES[curatedId] && setSelectedEntity(POLITIES[curatedId])
          }
          onOpenRuler={handleOpenRulerById}
          onOpenWar={(wId) => {
            setSelectedEnrichedWar(null);
            if (WARS[wId]) setSelectedWar(WARS[wId]);
          }}
          onOpenBattle={(bId) => {
            setSelectedWikidataBattle(null);
            if (BATTLES[bId]) setSelectedBattle(BATTLES[bId]);
          }}
          onOpenEvent={(eId) => EVENTS[eId] && setSelectedEvent(EVENTS[eId])}
          onOpenWikidataBattleById={handleOpenWikidataBattleById}
          onOpenEnrichedWarById={(warId) => {
            const found = enrichedWars.find((w) => w.id === warId);
            if (found) {
              setSelectedWar(null);
              setSelectedEnrichedWar(found);
            }
          }}
        />
      )}

      {selectedAncientPlace && (
        <AncientPlaceDetailModal
          place={selectedAncientPlace}
          onClose={() => setSelectedAncientPlace(null)}
          onSelectConnectedPlace={handleOpenAncientPlaceById}
          onFlyTo={handleFlyTo}
        />
      )}

      {(selectedBattle || selectedWikidataBattle) && (
        <BattleDetailModal
          battle={selectedBattle}
          wikidataBattle={selectedWikidataBattle}
          loadedDossier={selectedBattleDossier}
          isLoadingDossier={isLoadingBattleDossier}
          cliopatriaPolities={cliopatriaPolities}
          enrichedWars={enrichedWars}
          battleCommanderMap={battleCommanderMap}
          onClose={() => {
            setSelectedBattle(null);
            setSelectedWikidataBattle(null);
          }}
          onOpenEntity={(pId) => POLITIES[pId] && setSelectedEntity(POLITIES[pId])}
          onOpenCliopatriaPolity={handleOpenCliopatriaMeta}
          onOpenWar={(wId) => {
            const war = WARS[wId];
            if (war) {
              setSelectedBattle(null);
              setSelectedWikidataBattle(null);
              setSelectedEnrichedWar(null);
              setSelectedWar(war);
            }
          }}
          onOpenEnrichedWar={(ew) => {
            setSelectedBattle(null);
            setSelectedWikidataBattle(null);
            setSelectedWar(null);
            setSelectedEnrichedWar(ew);
          }}
          onOpenRuler={handleOpenRulerById}
          onFlyTo={handleFlyTo}
          onLaunchWarZoneBattle={(wId) => {
            setSelectedBattle(null);
            setSelectedWikidataBattle(null);
            setWarZoneState({ isOpen: true, initialWarId: wId, initialTab: 'replay' });
          }}
        />
      )}

      {(selectedWar || selectedEnrichedWar) && (
        <WarDetailModal
          war={selectedWar}
          enrichedWar={selectedEnrichedWar}
          wikidataBattles={wikidataBattles}
          onClose={() => {
            setSelectedWar(null);
            setSelectedEnrichedWar(null);
          }}
          onOpenInWarZone={(wId) =>
            setWarZoneState({ isOpen: true, initialWarId: wId, initialTab: 'replay' })
          }
          onFocusEnrichedWar={(ew, coords) => {
            setSelectedEnrichedWar(null);
            if (ew.startYear !== null) setCurrentYear(ew.startYear);
            if (coords) handleFlyTo(coords, 5);
            setActiveLayers((prev) => ({ ...prev, battles: true }));
          }}
          onOpenBattle={(bId) => {
            const battle = BATTLES[bId];
            if (battle) {
              setSelectedWar(null);
              setSelectedEnrichedWar(null);
              setSelectedBattle(battle);
            }
          }}
          onOpenWikidataBattle={(wb) => {
            setSelectedWar(null);
            setSelectedEnrichedWar(null);
            setSelectedBattle(null);
            setSelectedWikidataBattle(wb);
          }}
          onOpenEntity={(pId) => POLITIES[pId] && setSelectedEntity(POLITIES[pId])}
          onOpenRuler={handleOpenRulerById}
          onFlyTo={handleFlyTo}
        />
      )}

      {selectedRulerId &&
        (RULERS[selectedRulerId] || selectedRulerSummary || selectedRulerDossier) && (
          <RulerDetailModal
            ruler={RULERS[selectedRulerId] || null}
            rulerSummary={selectedRulerSummary}
            loadedDossier={selectedRulerDossier}
            isLoadingDossier={isLoadingRulerDossier}
            rulersIndex={rulersIndex}
            onClose={() => setSelectedRulerId(null)}
            onOpenEntity={(pId) => POLITIES[pId] && setSelectedEntity(POLITIES[pId])}
            onOpenCliopatriaById={handleOpenCliopatriaById}
            onOpenWar={(wId) => WARS[wId] && setSelectedWar(WARS[wId])}
            onOpenBattle={(bId) => BATTLES[bId] && setSelectedBattle(BATTLES[bId])}
            onOpenWikidataBattleById={handleOpenWikidataBattleById}
            onOpenEvent={(eId) => EVENTS[eId] && setSelectedEvent(EVENTS[eId])}
            onOpenRuler={handleOpenRulerById}
            onSelectYear={(y) => setCurrentYear(y)}
            onExploreIn3D={(yr, coords, zoom, polId) => {
              setCurrentYear(yr);
              setActiveLayers((prev) => ({ ...prev, territories: true, borders: true }));
              if (coords) handleFlyTo(coords, zoom || 4.2);
              if (polId && POLITIES[polId]) setSelectedEntity(POLITIES[polId]);
            }}
          />
        )}

      {selectedEvent && (
        <EventDetailModal
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onOpenEntity={(pId) => POLITIES[pId] && setSelectedEntity(POLITIES[pId])}
          onOpenRuler={handleOpenRulerById}
          onOpenWar={(wId) => WARS[wId] && setSelectedWar(WARS[wId])}
          onFocusLocation={(yr, coords) => {
            setCurrentYear(yr);
            handleFlyTo(coords, 5.5);
          }}
        />
      )}

      {selectedGeoFeature && (
        <GeoFeatureDetailModal
          feature={selectedGeoFeature}
          onClose={() => setSelectedGeoFeature(null)}
        />
      )}

      {warZoneState.isOpen && (
        <WarZoneModal
          onClose={() => setWarZoneState({ isOpen: false })}
          initialWarId={warZoneState.initialWarId}
          initialTab={warZoneState.initialTab}
          enrichedWars={enrichedWars}
          onSelectYear={(yr) => setCurrentYear(yr)}
          onFlyTo={handleFlyTo}
          onOpenBattle={(bId) => {
            setWarZoneState({ isOpen: false });
            if (BATTLES[bId]) setSelectedBattle(BATTLES[bId]);
          }}
        />
      )}

      {selectedCapital && (
        <CapitalDetailModal
          capital={selectedCapital}
          onClose={() => setSelectedCapital(null)}
          onOpenEntity={(pId) => POLITIES[pId] && setSelectedEntity(POLITIES[pId])}
          onOpenRuler={handleOpenRulerById}
          onFlyTo={handleFlyTo}
        />
      )}

      {locationHistoryData && (
        <LocationHistoryModal
          coordinates={locationHistoryData.coords}
          history={locationHistoryData.history}
          currentYear={currentYear}
          onClose={() => setLocationHistoryData(null)}
          onSelectEntity={(pId) => POLITIES[pId] && setSelectedEntity(POLITIES[pId])}
          onJumpToYear={(yr) => setCurrentYear(yr)}
        />
      )}

      {isCompareModeOpen && (
        <ComparisonModal
          onClose={() => setIsCompareModeOpen(false)}
          onSelectYear={(yr) => setCurrentYear(yr)}
          onOpenEntity={(pId) => POLITIES[pId] && setSelectedEntity(POLITIES[pId])}
          onOpenWar={(wId) => {
            setSelectedEnrichedWar(null);
            if (WARS[wId]) setSelectedWar(WARS[wId]);
          }}
          onOpenEnrichedWar={(ew) => {
            setSelectedWar(null);
            setSelectedEnrichedWar(ew);
          }}
          onOpenBattle={(bId) => {
            setSelectedWikidataBattle(null);
            if (BATTLES[bId]) setSelectedBattle(BATTLES[bId]);
          }}
          onOpenWikidataBattle={(wb) => {
            setSelectedBattle(null);
            setSelectedWikidataBattle(wb);
          }}
          onFlyTo={handleFlyTo}
          cliopatriaPolities={cliopatriaPolities}
          enrichedWars={enrichedWars}
          wikidataBattles={wikidataBattles}
        />
      )}

      {isLearnModeOpen && (
        <LearnModeModal
          onClose={() => setIsLearnModeOpen(false)}
          onApplyStep={(yr, coords, zoom, polities) => {
            setCurrentYear(yr);
            if (coords) handleFlyTo(coords, zoom || 4.5);
            if (polities && polities[0] && POLITIES[polities[0]]) {
              setSelectedEntity(POLITIES[polities[0]]);
            }
          }}
          onOpenEntity={(pId) => POLITIES[pId] && setSelectedEntity(POLITIES[pId])}
          onOpenBattle={(bId) => {
            setSelectedWikidataBattle(null);
            if (BATTLES[bId]) setSelectedBattle(BATTLES[bId]);
          }}
          onOpenWar={(wId) => {
            setSelectedEnrichedWar(null);
            if (WARS[wId]) setSelectedWar(WARS[wId]);
          }}
          onOpenEnrichedWar={(ew) => {
            setSelectedWar(null);
            setSelectedEnrichedWar(ew);
          }}
          onOpenRuler={handleOpenRulerById}
          onOpenEvent={(eId) => EVENTS[eId] && setSelectedEvent(EVENTS[eId])}
          onOpenCapital={(cId) => CAPITALS[cId] && setSelectedCapital(CAPITALS[cId])}
          cliopatriaPolities={cliopatriaPolities}
          ancientPlaces={ancientPlacesList}
          enrichedWars={enrichedWars}
        />
      )}

      {isMapArchiveOpen && (
        <MapArchiveModal
          currentYear={currentYear}
          onClose={() => setIsMapArchiveOpen(false)}
          cliopatriaPolities={cliopatriaPolities}
          ancientPlaces={ancientPlacesList}
          wikidataBattles={wikidataBattles}
          enrichedWars={enrichedWars}
          whoRuledByQid={whoRuledByQid}
          onSelectYear={(yr) => setCurrentYear(yr)}
          onFlyTo={handleFlyTo}
          onOpenEntity={(pId) => POLITIES[pId] && setSelectedEntity(POLITIES[pId])}
          onOpenCliopatriaPolity={handleOpenCliopatriaMeta}
          onOpenAncientPlace={(ap) => setSelectedAncientPlace(ap)}
          onOpenBattle={(bId) => {
            setSelectedWikidataBattle(null);
            if (BATTLES[bId]) setSelectedBattle(BATTLES[bId]);
          }}
          onOpenWikidataBattle={(wb) => {
            setSelectedBattle(null);
            setSelectedWikidataBattle(wb);
          }}
          onOpenWar={(wId) => {
            setSelectedEnrichedWar(null);
            if (WARS[wId]) setSelectedWar(WARS[wId]);
          }}
          onOpenEnrichedWar={(ew) => {
            setSelectedWar(null);
            setSelectedEnrichedWar(ew);
          }}
          onOpenRuler={handleOpenRulerById}
          onOpenEvent={(eId) => EVENTS[eId] && setSelectedEvent(EVENTS[eId])}
          onOpenCapital={(cId) => CAPITALS[cId] && setSelectedCapital(CAPITALS[cId])}
        />
      )}

      {isAboutDataOpen && (
        <AboutDataModal onClose={() => setIsAboutDataOpen(false)} />
      )}

      {ancientCivState.isOpen && (
        <AncientCivilizationsModal
          civilizations={ancientCivilizations}
          initialSelectedCivId={ancientCivState.selectedCivId}
          warsCatalog={enrichedWars}
          battlesCatalog={wikidataBattles}
          atlasTheme={atlasTheme}
          initialMapMode={mapEngine === 'atlas' ? 'atlas' : 'globe3d'}
          onClose={() => setAncientCivState({ isOpen: false, selectedCivId: null })}
          onOpenCliopatriaPolity={(props) => {
            setAncientCivState({ isOpen: false, selectedCivId: null });
            setSelectedCliopatria(props);
          }}
          onJumpToWorldAtlas={(lat, lng, yr, polityId) => {
            setAncientCivState({ isOpen: false, selectedCivId: null });
            setCurrentYear(yr);
            setActiveLayers((prev) => ({ ...prev, territories: true, borders: true }));
            handleFlyTo([lat, lng], 4.5);
            if (polityId) {
              if (POLITIES[polityId]) {
                setSelectedEntity(POLITIES[polityId]);
              } else {
                const clio = cliopatriaPolities.find((p) => p.id === polityId);
                if (clio) handleOpenCliopatriaMeta(clio);
              }
            }
          }}
          onOpenRuler={(rId) => {
            setAncientCivState({ isOpen: false, selectedCivId: null });
            handleOpenRulerById(rId);
          }}
          onOpenWar={(wId) => {
            setAncientCivState({ isOpen: false, selectedCivId: null });
            const found = enrichedWars.find((w) => w.id === wId);
            if (found) {
              setSelectedWar(null);
              setSelectedEnrichedWar(found);
            } else if (WARS[wId]) {
              setSelectedEnrichedWar(null);
              setSelectedWar(WARS[wId]);
            }
          }}
          onOpenBattle={(bId) => {
            setAncientCivState({ isOpen: false, selectedCivId: null });
            handleOpenWikidataBattleById(bId);
          }}
          onOpenPlace={(lat, lng, _title, placeId) => {
            setAncientCivState({ isOpen: false, selectedCivId: null });
            setActiveLayers((prev) => ({ ...prev, ancientPlaces: true }));
            handleFlyTo([lat, lng], 6.5);
            if (placeId) {
              handleOpenAncientPlaceById(placeId);
            }
          }}
        />
      )}

      <ContextualDiscoveryTour
        isOpen={isTourOpen}
        onClose={() => setIsTourOpen(false)}
      />

      {isGoogleSettingsOpen && (
        <GoogleApiSettingsModal
          currentKey={googleApiKey}
          mapEngine={mapEngine}
          googleMapType={googleMapType}
          onSaveKey={(key) => {
            const trimmedKey = key.trim();
            setGoogleApiKey(trimmedKey);
            saveGoogleMapsApiKey(trimmedKey);
            if (trimmedKey) setMapEngine('google');
          }}
          onSelectMapEngine={(engine) => {
            if (engine === 'google' && (!googleApiKey || googleApiKey.trim() === '')) {
              setIsGoogleSettingsOpen(true);
              return;
            }
            setMapEngine(engine);
          }}
          onSelectGoogleMapType={setGoogleMapType}
          onClose={() => setIsGoogleSettingsOpen(false)}
        />
      )}
    </div>
  );
}

export default App;
