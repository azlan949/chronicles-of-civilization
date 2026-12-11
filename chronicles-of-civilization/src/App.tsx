import React, { useState, useEffect, useCallback } from 'react';
import { Header } from './components/Header';
import { HistoricalSidebar } from './components/Sidebar/HistoricalSidebar';
import { HistoricalMap } from './components/Map/HistoricalMap';
import { GoogleHistoricalMap } from './components/Map/GoogleHistoricalMap';
import { HistoricalTimeline } from './components/Timeline/HistoricalTimeline';
import { HoverCard } from './components/Panels/HoverCard';
import { EntityDetailModal } from './components/Panels/EntityDetailModal';
import { BattleDetailModal } from './components/Panels/BattleDetailModal';
import { WarDetailModal } from './components/Panels/WarDetailModal';
import { RulerDetailModal } from './components/Panels/RulerDetailModal';
import { EventDetailModal } from './components/Panels/EventDetailModal';
import { CapitalDetailModal } from './components/Panels/CapitalDetailModal';
import { LocationHistoryModal } from './components/Panels/LocationHistoryModal';
import { ComparisonModal } from './components/Panels/ComparisonModal';
import { LearnModeModal } from './components/Panels/LearnModeModal';
import { AboutDataModal } from './components/Panels/AboutDataModal';
import { MapArchiveModal } from './components/Panels/MapArchiveModal';
import { QAModal } from './components/Panels/QAModal';
import { GoogleApiSettingsModal } from './components/Panels/GoogleApiSettingsModal';
import { COWRecordDetailModal } from './components/Panels/COWRecordDetailModal';
import { SeshatRecordDetailModal } from './components/Panels/SeshatRecordDetailModal';
import { getGoogleMapsApiKey, saveGoogleMapsApiKey } from './config/googleMaps';
import { COW_WARS, COWWarRecord } from './data/cowWars';
import { COW_WAR_LOCATIONS, COWWarLocationRecord } from './data/cowWarLocations';

import {
  getHistoricalSnapshot,
  getHistoricalSnapshotWithSeshat,
  getLocationHistory,
  LocationHistoryEntry
} from './services/historyEngine';
import { SeshatPolityRecord, SeshatTerritoryRecord } from './services/seshatApi';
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
  HistoricalEvent, 
  CapitalCity, 
  War, 
  HistoricalRegion 
} from './types';


export function App() {
  // Read initial query params from URL (Section 53: URL Sharing)
  const getInitialYear = (): number => {
    const params = new URLSearchParams(window.location.search);
    const yr = params.get('year');
    if (yr) {
      const parsed = parseInt(yr, 10);
      if (!isNaN(parsed)) return parsed;
    }
    return 1200; // Default: 1200 CE (High Middle Ages / Mongol Rise)
  };

  const [currentYear, setCurrentYear] = useState<number>(getInitialYear);
  const [selectedRegion, setSelectedRegion] = useState<HistoricalRegion | 'all'>('all');

  // Layer toggles
  const [activeLayers, setActiveLayers] = useState({
    territories: true,
    borders: true,
    capitals: true,
    battles: true,
    events: true,
    campaigns: true,
    modernBorders: false,
    cowIncidents: true,
    seshatTerritories: false,
  });

  // War Mode State
  const [isWarMode, setIsWarMode] = useState<boolean>(false);
  const [activeWarId, setActiveWarId] = useState<string | undefined>(undefined);

  // Map FlyTo Trigger
  const [flyToCoords, setFlyToCoords] = useState<{ coords: [number, number]; zoom: number; timestamp: number } | null>(null);

  // Hover Card State
  const [hoverData, setHoverData] = useState<{
    territory: PolityTerritory;
    polity: Polity;
    position: { x: number; y: number };
  } | null>(null);

  // Modals & Panels State
  const [selectedEntity, setSelectedEntity] = useState<Polity | null>(null);
  const [selectedBattle, setSelectedBattle] = useState<Battle | null>(null);
  const [selectedWar, setSelectedWar] = useState<War | null>(null);
  const [selectedRulerId, setSelectedRulerId] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<HistoricalEvent | null>(null);
  const [selectedCapital, setSelectedCapital] = useState<CapitalCity | null>(null);
  const [selectedCOWRecord, setSelectedCOWRecord] = useState<
    | { kind: 'war'; record: COWWarRecord }
    | { kind: 'incident'; record: COWWarLocationRecord }
    | null
  >(null);
  const [selectedSeshatRecord, setSelectedSeshatRecord] = useState<
    SeshatPolityRecord | SeshatTerritoryRecord | null
  >(null);
  const [locationHistoryData, setLocationHistoryData] = useState<{
    coords: { lat: number; lng: number };
    history: LocationHistoryEntry[];
  } | null>(null);

  // Feature Modals
  const [isLearnModeOpen, setIsLearnModeOpen] = useState(false);
  const [isMapArchiveOpen, setIsMapArchiveOpen] = useState(false);
  const [isCompareModeOpen, setIsCompareModeOpen] = useState(false);
  const [isAboutDataOpen, setIsAboutDataOpen] = useState(false);
  const [isQAOpen, setIsQAOpen] = useState(false);

  // Google Maps Integration
  const [mapEngine, setMapEngine] = useState<'leaflet' | 'google'>('leaflet');
  const [googleApiKey, setGoogleApiKey] = useState<string>(getGoogleMapsApiKey);
  const [googleMapType, setGoogleMapType] = useState<'satellite' | 'terrain' | 'dark_roadmap' | 'hybrid'>('satellite');
  const [isGoogleSettingsOpen, setIsGoogleSettingsOpen] = useState(false);

  // Entity Lifespan Animation State ("Watch Empire History", Section 58)
  const [isWatchingLifespan, setIsWatchingLifespan] = useState(false);
  const [seshatSnapshot, setSeshatSnapshot] = useState<{
    year: number;
    polities: SeshatPolityRecord[];
    territories: SeshatTerritoryRecord[];
  } | null>(null);
  const [seshatLoadError, setSeshatLoadError] = useState<string | null>(null);

  useEffect(() => {
    let isCurrentRequest = true;
    setSeshatLoadError(null);

    getHistoricalSnapshotWithSeshat(currentYear)
      .then(snapshot => {
        if (isCurrentRequest) {
          setSeshatSnapshot({
            year: currentYear,
            polities: snapshot.seshatPolities,
            territories: snapshot.seshatTerritories
          });
        }
      })
      .catch((error: unknown) => {
        if (!isCurrentRequest) return;
        const message = error instanceof Error ? error.message : String(error);
        console.error('Unable to load Seshat polity data:', error);
        setSeshatLoadError(message);
      });

    return () => {
      isCurrentRequest = false;
    };
  }, [currentYear]);

  // Synchronize URL with active year and entity (Section 53)
  useEffect(() => {
    const params = new URLSearchParams();
    params.set('year', currentYear.toString());
    if (selectedEntity) params.set('entity', selectedEntity.id);
    if (isWarMode && activeWarId) params.set('war', activeWarId);
    const newUrl = `${window.location.pathname}?${params.toString()}`;
    window.history.replaceState({}, '', newUrl);
  }, [currentYear, selectedEntity, isWarMode, activeWarId]);

  // Compute snapshot for current year
  const localSnapshot = getHistoricalSnapshot(currentYear);
  const snapshot = {
    ...localSnapshot,
    seshatPolities: seshatSnapshot?.year === currentYear ? seshatSnapshot.polities : [],
    seshatTerritories: seshatSnapshot?.year === currentYear ? seshatSnapshot.territories : []
  };

  // Check URL on mount for initial entity
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const entityId = params.get('entity');
    if (entityId && POLITIES[entityId]) {
      setSelectedEntity(POLITIES[entityId]);
    }
  }, []);

  const handleToggleLayer = (key: keyof typeof activeLayers) => {
    setActiveLayers(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const handleFlyTo = (coords: [number, number], zoom = 5) => {
    setFlyToCoords({ coords, zoom, timestamp: Date.now() });
  };

  const handleSelectSeshatPolity = useCallback((polity: SeshatPolityRecord) => {
    setSelectedSeshatRecord(polity);
    const latitude = polity.home_nga?.latitude;
    const longitude = polity.home_nga?.longitude;
    if (typeof latitude === 'number' && typeof longitude === 'number') {
      setFlyToCoords({ coords: [latitude, longitude], zoom: 4.5, timestamp: Date.now() });
    }
  }, []);

  const handleSelectSeshatTerritory = useCallback((territory: SeshatTerritoryRecord) => {
    setSelectedSeshatRecord(territory);
  }, []);

  // Hover over territory
  const handleHoverTerritory = (territory: PolityTerritory, polity: Polity, event: any) => {
    setHoverData({
      territory,
      polity,
      position: { x: event.originalEvent.clientX, y: event.originalEvent.clientY }
    });
  };

  const handleLeaveTerritory = () => {
    setHoverData(null);
  };

  // Click on map empty location (Section 59: "Who controlled this location?")
  const handleMapLocationClick = (lat: number, lng: number) => {
    const hist = getLocationHistory(lat, lng);
    setLocationHistoryData({
      coords: { lat, lng },
      history: hist
    });
  };

  // Watch Empire History (Section 58)
  const handleWatchEmpireHistory = (polity: Polity) => {
    setSelectedEntity(null);
    setCurrentYear(polity.startDate);
    if (polity.capitalCoords) {
      handleFlyTo(polity.capitalCoords, 4.5);
    }
    setIsWatchingLifespan(true);

    const stepYears = Math.max(5, Math.round((polity.endDate - polity.startDate) / 20));
    let yr = polity.startDate;

    const timer = setInterval(() => {
      yr += stepYears;
      if (yr >= polity.endDate) {
        setCurrentYear(polity.endDate);
        clearInterval(timer);
        setIsWatchingLifespan(false);
      } else {
        setCurrentYear(yr);
      }
    }, 1200);
  };

  // War Mode launcher
  const handleActivateWarMode = (war: War) => {
    setSelectedWar(null);
    setIsWarMode(true);
    setActiveWarId(war.id);
    setCurrentYear(war.startDate);
    if (war.campaignMapVectors && war.campaignMapVectors[0]) {
      handleFlyTo(war.campaignMapVectors[0].points[0], 4.5);
    }
  };

  const handleOpenCOWWar = (warId: number) => {
    const record = COW_WARS.find(war => war.id === warId);
    if (record) setSelectedCOWRecord({ kind: 'war', record });
  };

  const handleOpenCOWIncident = (incidentId: number) => {
    const record = COW_WAR_LOCATIONS.find(incident => incident.incidentId === incidentId);
    if (record) setSelectedCOWRecord({ kind: 'incident', record });
  };

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-charcoal-950 text-parchment-100 select-none">
      {/* Top Header */}
      <Header
        currentYear={currentYear}
        onYearSelect={(y) => setCurrentYear(y)}
        activeLayers={activeLayers}
        onToggleLayer={handleToggleLayer}
        onOpenEntity={(id) => POLITIES[id] && setSelectedEntity(POLITIES[id])}
        onOpenBattle={(id) => BATTLES[id] && setSelectedBattle(BATTLES[id])}
        onOpenWar={(id) => WARS[id] && setSelectedWar(WARS[id])}
        onOpenCOWWar={handleOpenCOWWar}
        onOpenCOWIncident={handleOpenCOWIncident}
        onOpenRuler={(id) => setSelectedRulerId(id)}
        onOpenLearnMode={() => setIsLearnModeOpen(true)}
        onOpenMapArchive={() => setIsMapArchiveOpen(true)}
        onOpenCompareMode={() => setIsCompareModeOpen(true)}
        onOpenAboutData={() => setIsAboutDataOpen(true)}
        onOpenQA={() => setIsQAOpen(true)}
        isWarMode={isWarMode}
        onToggleWarMode={() => {
          setIsWarMode(prev => !prev);
          if (!isWarMode && snapshot.activeWars.length > 0) {
            setActiveWarId(snapshot.activeWars[0].id);
          }
        }}
        onFlyTo={handleFlyTo}
        mapEngine={mapEngine}
        onToggleMapEngine={() => setMapEngine(prev => prev === 'leaflet' ? 'google' : 'leaflet')}
        onOpenGoogleSettings={() => setIsGoogleSettingsOpen(true)}
        googleMapType={googleMapType}
        onSelectGoogleMapType={setGoogleMapType}
      />


      {/* Main Workspace: Sidebar + Map */}
      <div className="flex-1 flex overflow-hidden relative z-0 isolate">
        {/* Navigation Sidebar */}
        <HistoricalSidebar
          currentYear={currentYear}
          onYearSelect={(y) => setCurrentYear(y)}
          onSelectEntity={(id) => POLITIES[id] && setSelectedEntity(POLITIES[id])}
          onSelectRuler={(id) => setSelectedRulerId(id)}
          onSelectWar={(id) => WARS[id] && setSelectedWar(WARS[id])}
          onSelectCOWWar={handleOpenCOWWar}
          seshatPolities={snapshot.seshatPolities || []}
          onSelectSeshatPolity={handleSelectSeshatPolity}
          onSelectEvent={(id) => EVENTS[id] && setSelectedEvent(EVENTS[id])}
          onFlyTo={handleFlyTo}
          selectedRegion={selectedRegion}
          onSelectRegion={setSelectedRegion}
        />

        {/* Center: Interactive Historical Map */}
        <main 
          className="flex-1 h-full relative overflow-hidden z-0 isolate min-w-0"
          onMouseLeave={handleLeaveTerritory}
        >
          {mapEngine === 'google' ? (
            <GoogleHistoricalMap
              snapshot={snapshot}
              activeLayers={activeLayers}
              isWarMode={isWarMode}
              activeWarId={activeWarId}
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
              onSelectCOWIncident={(incident: COWWarLocationRecord) => setSelectedCOWRecord({ kind: 'incident', record: incident })}
              onSelectSeshatTerritory={handleSelectSeshatTerritory}
              onMapClickCoordinates={handleMapLocationClick}
            />
          ) : (
            <HistoricalMap
              snapshot={snapshot}
              activeLayers={activeLayers}
              isWarMode={isWarMode}
              activeWarId={activeWarId}
              selectedEntityId={selectedEntity?.id}
              flyToCoords={flyToCoords}
              googleMapType={googleMapType}
              onHoverTerritory={handleHoverTerritory}
              onLeaveTerritory={handleLeaveTerritory}
              onSelectTerritory={(polity: Polity) => setSelectedEntity(polity)}
              onSelectBattle={(battle: Battle) => setSelectedBattle(battle)}
              onSelectEvent={(event: HistoricalEvent) => setSelectedEvent(event)}
              onSelectCapital={(cap: CapitalCity) => setSelectedCapital(cap)}
              onSelectCOWIncident={(incident: COWWarLocationRecord) => setSelectedCOWRecord({ kind: 'incident', record: incident })}
              onSelectSeshatTerritory={handleSelectSeshatTerritory}
              onMapClickCoordinates={handleMapLocationClick}
            />
          )}

          {/* Floating Hover Card / Explanation Box */}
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

          {/* Watching Empire Lifespan Banner */}
          <div
            role={seshatLoadError ? 'alert' : 'status'}
            className={`absolute bottom-3 right-3 z-20 rounded-lg border px-3 py-1.5 text-[10px] shadow-lg ${
              seshatLoadError
                ? 'bg-red-950/90 border-red-500/50 text-red-200'
                : 'bg-charcoal-950/90 border-sky-500/40 text-sky-200'
            }`}
          >
            {seshatLoadError
              ? `Seshat data unavailable: ${seshatLoadError}`
              : seshatSnapshot?.year === currentYear
                ? `Seshat polities active in ${currentYear}: ${seshatSnapshot.polities.length}`
                : `Loading Seshat polities for ${currentYear}…`}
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
      />

      {/* MODALS */}
      {selectedEntity && (
        <EntityDetailModal
          polity={selectedEntity}
          onClose={() => setSelectedEntity(null)}
          onWatchHistory={handleWatchEmpireHistory}
          onOpenRuler={(rId) => setSelectedRulerId(rId)}
          onOpenWar={(wId) => WARS[wId] && setSelectedWar(WARS[wId])}
          onOpenBattle={(bId) => BATTLES[bId] && setSelectedBattle(BATTLES[bId])}
        />
      )}

      {selectedBattle && (
        <BattleDetailModal
          battle={selectedBattle}
          onClose={() => setSelectedBattle(null)}
          onOpenEntity={(pId) => POLITIES[pId] && setSelectedEntity(POLITIES[pId])}
          onOpenWar={(wId) => {
            const war = WARS[wId];
            if (war) {
              setSelectedBattle(null);
              setSelectedWar(war);
            }
          }}
        />
      )}

      {selectedWar && (
        <WarDetailModal
          war={selectedWar}
          onClose={() => setSelectedWar(null)}
          onActivateWarMode={handleActivateWarMode}
          onOpenBattle={(bId) => {
            const battle = BATTLES[bId];
            if (battle) {
              setSelectedWar(null);
              setSelectedBattle(battle);
            }
          }}
          onOpenEntity={(pId) => POLITIES[pId] && setSelectedEntity(POLITIES[pId])}
        />
      )}

      {selectedRulerId && RULERS[selectedRulerId] && (
        <RulerDetailModal
          ruler={RULERS[selectedRulerId]}
          onClose={() => setSelectedRulerId(null)}
          onOpenEntity={(pId) => POLITIES[pId] && setSelectedEntity(POLITIES[pId])}
          onOpenWar={(wId) => WARS[wId] && setSelectedWar(WARS[wId])}
          onOpenBattle={(bId) => BATTLES[bId] && setSelectedBattle(BATTLES[bId])}
        />
      )}

      {selectedEvent && (
        <EventDetailModal
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onOpenEntity={(pId) => POLITIES[pId] && setSelectedEntity(POLITIES[pId])}
        />
      )}

      {selectedCOWRecord && (
        <COWRecordDetailModal
          {...selectedCOWRecord}
          onClose={() => setSelectedCOWRecord(null)}
        />
      )}

      {selectedSeshatRecord && (
        <SeshatRecordDetailModal
          record={selectedSeshatRecord}
          onClose={() => setSelectedSeshatRecord(null)}
        />
      )}

      {selectedCapital && (
        <CapitalDetailModal
          capital={selectedCapital}
          onClose={() => setSelectedCapital(null)}
          onOpenEntity={(pId) => POLITIES[pId] && setSelectedEntity(POLITIES[pId])}
          onOpenRuler={(rId) => setSelectedRulerId(rId)}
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
        />
      )}

      {isMapArchiveOpen && (
        <MapArchiveModal
          currentYear={currentYear}
          onClose={() => setIsMapArchiveOpen(false)}
        />
      )}

      {isAboutDataOpen && (
        <AboutDataModal onClose={() => setIsAboutDataOpen(false)} />
      )}

      {isQAOpen && (
        <QAModal onClose={() => setIsQAOpen(false)} />
      )}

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
