import React, { useEffect, useRef, useState } from 'react';
import { setOptions, importLibrary } from '@googlemaps/js-api-loader';
import { 
  YearSnapshot 
} from '../../services/historyEngine';
import { Polity, PolityTerritory, Battle, HistoricalEvent, CapitalCity, War } from '../../types';
import { POLITIES } from '../../data/polities';
import { WARS } from '../../data/wars';
import { MODERN_REFERENCE_BORDERS } from '../../data/modernWorldReference';
import { COW_WAR_LOCATIONS, COWWarLocationRecord } from '../../data/cowWarLocations';
import { SeshatTerritoryRecord } from '../../services/seshatApi';
import { Key, AlertCircle, Sparkles, Globe } from 'lucide-react';

interface GoogleHistoricalMapProps {
  snapshot: YearSnapshot;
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
  isWarMode: boolean;
  activeWarId?: string;
  selectedEntityId?: string;
  flyToCoords?: { coords: [number, number]; zoom: number; timestamp: number } | null;
  googleApiKey: string;
  onOpenGoogleSettings: () => void;
  googleMapType: 'satellite' | 'terrain' | 'dark_roadmap' | 'hybrid';
  onHoverTerritory: (territory: PolityTerritory, polity: Polity, event: any) => void;
  onLeaveTerritory: () => void;
  onSelectTerritory: (polity: Polity) => void;
  onSelectBattle: (battle: Battle) => void;
  onSelectEvent: (event: HistoricalEvent) => void;
  onSelectCapital: (capital: CapitalCity) => void;
  onSelectCOWIncident: (incident: COWWarLocationRecord) => void;
  onSelectSeshatTerritory: (territory: SeshatTerritoryRecord) => void;
  onMapClickCoordinates: (lat: number, lng: number) => void;
}

// Dark retro museum theme for Google Maps roadmap mode
const DARK_MUSEUM_STYLE: google.maps.MapTypeStyle[] = [
  { elementType: 'geometry', stylers: [{ color: '#0d1117' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0d1117' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#8b949e' }] },
  {
    featureType: 'administrative.locality',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#c5a059' }]
  },
  {
    featureType: 'poi',
    stylers: [{ visibility: 'off' }]
  },
  {
    featureType: 'road',
    stylers: [{ visibility: 'off' }]
  },
  {
    featureType: 'transit',
    stylers: [{ visibility: 'off' }]
  },
  {
    featureType: 'water',
    elementType: 'geometry',
    stylers: [{ color: '#070a0f' }]
  },
  {
    featureType: 'water',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#394760' }]
  }
];

export const GoogleHistoricalMap: React.FC<GoogleHistoricalMapProps> = ({
  snapshot,
  activeLayers,
  isWarMode,
  activeWarId,
  selectedEntityId,
  flyToCoords,
  googleApiKey,
  onOpenGoogleSettings,
  googleMapType,
  onHoverTerritory,
  onLeaveTerritory,
  onSelectTerritory,
  onSelectBattle,
  onSelectEvent,
  onSelectCapital,
  onSelectCOWIncident,
  onSelectSeshatTerritory,
  onMapClickCoordinates
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  // References to rendered overlays for cleanup
  const polygonsRef = useRef<google.maps.Polygon[]>([]);
  const markersRef = useRef<google.maps.Marker[]>([]);
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const modernPolygonsRef = useRef<google.maps.Polygon[]>([]);
  const seshatPolygonsRef = useRef<google.maps.Polygon[]>([]);

  // Initialize Google Maps using the v2 functional API
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!googleApiKey || googleApiKey.trim() === '') {
      setIsLoaded(false);
      return;
    }

    // Reset state when API key changes
    setIsLoaded(false);
    setLoadError(null);

    // Configure the loader with API key and desired libraries
    let cancelled = false;

    if (mapRef.current) {
      google.maps.event.clearInstanceListeners(mapRef.current);
      mapRef.current = null;
    }

    setOptions({
      key: googleApiKey,
      v: 'weekly',
      libraries: ['places', 'geometry']
    });

    importLibrary('maps').then(({ Map }) => {
      if (!mapContainerRef.current || cancelled) return;

      const mapType = 
        googleMapType === 'satellite' ? google.maps.MapTypeId.SATELLITE :
        googleMapType === 'hybrid' ? google.maps.MapTypeId.HYBRID :
        googleMapType === 'terrain' ? google.maps.MapTypeId.TERRAIN :
        google.maps.MapTypeId.ROADMAP;

      const map = new Map(mapContainerRef.current, {
        // Keep the Google basemap to a single visible world instead of allowing
        // the map to zoom out far enough for Google to repeat the world horizontally.
        center: { lat: 20.0, lng: 0.0 },
        zoom: 3,
        minZoom: 3,
        maxZoom: 8,
        mapTypeId: mapType,
        restriction: {
          latLngBounds: {
            north: 85,
            south: -85,
            west: -179.999,
            east: 179.999
          },
          strictBounds: true
        },
        styles: googleMapType === 'dark_roadmap' ? DARK_MUSEUM_STYLE : undefined,
        disableDefaultUI: false,
        zoomControl: true,
        streetViewControl: false,
        fullscreenControl: false,
        mapTypeControl: true,
        mapTypeControlOptions: {
          style: google.maps.MapTypeControlStyle.HORIZONTAL_BAR,
          position: google.maps.ControlPosition.TOP_RIGHT
        }
      });

      map.setOptions({
        gestureHandling: 'auto',
        backgroundColor: '#0d1117'
      });

      // Map click handler
      map.addListener('click', (e: google.maps.MapMouseEvent) => {
        if (e.latLng) {
          onMapClickCoordinates(e.latLng.lat(), e.latLng.lng());
        }
      });

      // Map mouseout & movement handlers: ensures explanation box disappears
      map.addListener('mouseout', () => {
        onLeaveTerritory();
      });
      map.addListener('dragstart', () => {
        onLeaveTerritory();
      });
      map.addListener('zoom_changed', () => {
        onLeaveTerritory();
      });

      mapRef.current = map;
      setIsLoaded(true);
      setLoadError(null);
    }).catch((err: unknown) => {
      const msg = err instanceof Error ? err.message : 'Could not load Google Maps. Check your API key.';
      console.error('Failed to load Google Maps API:', err);
      setLoadError(msg);
      setIsLoaded(false);
    });

    return () => {
      // Clean up overlays on key change / unmount
      polygonsRef.current.forEach(p => p.setMap(null));
      markersRef.current.forEach(m => m.setMap(null));
      polylinesRef.current.forEach(pl => pl.setMap(null));
      modernPolygonsRef.current.forEach(mp => mp.setMap(null));
    };
  }, [googleApiKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Update map type when user switches
  useEffect(() => {
    if (!mapRef.current || !isLoaded) return;
    const map = mapRef.current;

    if (googleMapType === 'satellite') {
      map.setMapTypeId(google.maps.MapTypeId.SATELLITE);
      map.setOptions({ styles: undefined });
    } else if (googleMapType === 'hybrid') {
      map.setMapTypeId(google.maps.MapTypeId.HYBRID);
      map.setOptions({ styles: undefined });
    } else if (googleMapType === 'terrain') {
      map.setMapTypeId(google.maps.MapTypeId.TERRAIN);
      map.setOptions({ styles: undefined });
    } else if (googleMapType === 'dark_roadmap') {
      map.setMapTypeId(google.maps.MapTypeId.ROADMAP);
      map.setOptions({ styles: DARK_MUSEUM_STYLE });
    }
  }, [googleMapType, isLoaded]);

  // FlyTo animation
  useEffect(() => {
    if (mapRef.current && isLoaded && flyToCoords) {
      mapRef.current.panTo({ lat: flyToCoords.coords[0], lng: flyToCoords.coords[1] });
      // Never programmatically zoom below the single-world minimum.
      mapRef.current.setZoom(Math.max(3, Math.min(8, flyToCoords.zoom)));
    }
  }, [flyToCoords, isLoaded]);

  // Render Historical Polygons on Google Maps
  useEffect(() => {
    if (!mapRef.current || !isLoaded) return;
    const map = mapRef.current;

    // Clear previous polygons
    polygonsRef.current.forEach(p => p.setMap(null));
    polygonsRef.current = [];

    if (!activeLayers.territories) return;

    for (const terr of snapshot.territories) {
      const polity = POLITIES[terr.polityId];
      if (!polity) continue;

      const coords = terr.geometry.coordinates[0] as number[][];
      const paths = coords.map(([lng, lat]) => ({ lat, lng }));

      const isSelected = selectedEntityId === polity.id;
      const isCore = terr.controlType === 'core';
      
      let fillColor = polity.color;
      let fillOpacity = isCore ? 0.45 : terr.controlType === 'tributary' ? 0.25 : 0.15;
      let strokeColor = isSelected ? '#d4af37' : polity.color;
      let strokeWeight = isSelected ? 3.5 : 1.5;

      // War Mode combatant highlight
      if (isWarMode && activeWarId) {
        const war = WARS[activeWarId];
        if (war) {
          const combatant = war.combatants.find(c => c.polityId === polity.id);
          if (combatant) {
            fillColor = combatant.side === 'side_a' ? '#3b82f6' : '#ef4444';
            fillOpacity = 0.6;
            strokeColor = combatant.side === 'side_a' ? '#60a5fa' : '#f87171';
            strokeWeight = 2.5;
          } else {
            fillOpacity = 0.1;
          }
        }
      }

      const polygon = new google.maps.Polygon({
        paths,
        strokeColor,
        strokeOpacity: 0.9,
        strokeWeight,
        fillColor,
        fillOpacity,
        clickable: true,
        zIndex: isSelected ? 10 : 2
      });

      polygon.addListener('mouseover', (e: google.maps.PolyMouseEvent) => {
        polygon.setOptions({
          strokeColor: '#f3e5ab',
          strokeWeight: 3.5,
          fillOpacity: Math.min(fillOpacity + 0.25, 0.8)
        });
        const domEvent = e.domEvent as MouseEvent;
        onHoverTerritory(terr, polity, { originalEvent: domEvent });
      });

      polygon.addListener('mouseout', () => {
        polygon.setOptions({
          strokeColor,
          strokeWeight,
          fillOpacity
        });
        onLeaveTerritory();
      });

      polygon.addListener('click', () => {
        onSelectTerritory(polity);
      });

      polygon.setMap(map);
      polygonsRef.current.push(polygon);
    }
  }, [snapshot.territories, activeLayers.territories, selectedEntityId, isWarMode, activeWarId, isLoaded]); // eslint-disable-line react-hooks/exhaustive-deps

  // Render Modern Reference Borders
  useEffect(() => {
    if (!mapRef.current || !isLoaded) return;
    const map = mapRef.current;

    modernPolygonsRef.current.forEach(mp => mp.setMap(null));
    modernPolygonsRef.current = [];

    if (!activeLayers.modernBorders) return;

    for (const country of MODERN_REFERENCE_BORDERS) {
      const paths = country.coordinates[0].map(([lng, lat]) => ({ lat, lng }));
      const poly = new google.maps.Polygon({
        paths,
        strokeColor: '#38bdf8',
        strokeOpacity: 0.7,
        strokeWeight: 1,
        fillOpacity: 0,
        clickable: false
      });
      poly.setMap(map);
      modernPolygonsRef.current.push(poly);
    }
  }, [activeLayers.modernBorders, isLoaded]);

  useEffect(() => {
    if (!mapRef.current || !isLoaded) return;

    seshatPolygonsRef.current.forEach(polygon => polygon.setMap(null));
    seshatPolygonsRef.current = [];
    if (!activeLayers.seshatTerritories) return;

    for (const territory of snapshot.seshatTerritories || []) {
      const polygons = territory.geom.type === 'Polygon'
        ? [territory.geom.coordinates]
        : territory.geom.coordinates;
      const color = territory.colour && /^#[0-9a-f]{6}$/i.test(territory.colour)
        ? territory.colour
        : '#38bdf8';

      for (const polygonCoordinates of polygons) {
        const paths = polygonCoordinates.map(ring =>
          ring.map(([lng, lat]) => ({ lat, lng }))
        );
        const polygon = new google.maps.Polygon({
          paths,
          strokeColor: color,
          strokeOpacity: 0.85,
          strokeWeight: 1.5,
          fillColor: color,
          fillOpacity: 0.12,
          clickable: true,
          zIndex: 1
        });
        polygon.addListener('click', () => onSelectSeshatTerritory(territory));
        polygon.setMap(mapRef.current);
        seshatPolygonsRef.current.push(polygon);
      }
    }
  }, [snapshot.seshatTerritories, activeLayers.seshatTerritories, isLoaded, onSelectSeshatTerritory]);

  // Render Campaigns, Battles, Events, and Capitals
  useEffect(() => {
    if (!mapRef.current || !isLoaded) return;
    const map = mapRef.current;

    markersRef.current.forEach(m => m.setMap(null));
    markersRef.current = [];
    polylinesRef.current.forEach(pl => pl.setMap(null));
    polylinesRef.current = [];

    // 1. Campaign Polylines
    if (activeLayers.campaigns || isWarMode) {
      const warsToRender = isWarMode && activeWarId ? [WARS[activeWarId]].filter(Boolean) : snapshot.activeWars;
      for (const war of warsToRender) {
        if (war.campaignMapVectors) {
          for (const vector of war.campaignMapVectors) {
            const path = vector.points.map(([lat, lng]) => ({ lat, lng }));
            const polyline = new google.maps.Polyline({
              path,
              strokeColor: '#f59e0b',
              strokeOpacity: 0.85,
              strokeWeight: 3,
              map
            });
            polylinesRef.current.push(polyline);
          }
        }
      }
    }

    // 2. Battle Markers (⚔)
    if (activeLayers.battles) {
      for (const battle of snapshot.activeBattles) {
        const marker = new google.maps.Marker({
          position: { lat: battle.coordinates[0], lng: battle.coordinates[1] },
          map,
          title: `⚔ ${battle.name} (${battle.dateString})`,
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 9,
            fillColor: '#ef4444',
            fillOpacity: 1,
            strokeColor: '#7f1d1d',
            strokeWeight: 2
          }
        });

        marker.addListener('click', () => {
          onSelectBattle(battle);
        });

        markersRef.current.push(marker);
      }
    }

    // 3. Event Markers (★)
    if (activeLayers.events) {
      for (const event of snapshot.activeEvents) {
        if (!event.coordinates) continue;
        const marker = new google.maps.Marker({
          position: { lat: event.coordinates[0], lng: event.coordinates[1] },
          map,
          title: `★ ${event.name} (${event.dateString})`,
          icon: {
            path: google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
            scale: 6,
            fillColor: '#d4af37',
            fillOpacity: 1,
            strokeColor: '#aa820a',
            strokeWeight: 1.5
          }
        });

        marker.addListener('click', () => {
          onSelectEvent(event);
        });

        markersRef.current.push(marker);
      }
    }

    // 4. Correlates of War dispute location markers (⚑)
    if (activeLayers.cowIncidents) {
      for (const incident of COW_WAR_LOCATIONS) {
        if (Math.abs(incident.year - snapshot.year) > 2) continue;
        if (!Number.isFinite(incident.latitude) || !Number.isFinite(incident.longitude)) continue;

        const marker = new google.maps.Marker({
          position: { lat: incident.latitude, lng: incident.longitude },
          map,
          title: `⚑ ${incident.location || incident.measuringPoint} (${incident.year})`,
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 7,
            fillColor: '#38bdf8',
            fillOpacity: 1,
            strokeColor: '#075985',
            strokeWeight: 2
          }
        });
        marker.addListener('click', () => onSelectCOWIncident(incident));
        markersRef.current.push(marker);
      }
    }

    // 4. Capital Markers (🏛)
    if (activeLayers.capitals) {
      for (const capItem of snapshot.activeCapitals) {
        const capital = capItem.capital;
        const marker = new google.maps.Marker({
          position: { lat: capital.coordinates[0], lng: capital.coordinates[1] },
          map,
          title: `🏛 ${capItem.ancientName} (Capital of ${POLITIES[capItem.polityId]?.name || 'Realm'})`,
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 5,
            fillColor: '#caaa74',
            fillOpacity: 1,
            strokeColor: '#523a26',
            strokeWeight: 1.5
          }
        });

        marker.addListener('click', () => {
          onSelectCapital(capital);
        });

        markersRef.current.push(marker);
      }
    }
  }, [snapshot, activeLayers, isWarMode, activeWarId, isLoaded]); // eslint-disable-line react-hooks/exhaustive-deps

  // If no Google Maps API key provided yet, render prompt overlay
  if (!googleApiKey || googleApiKey.trim() === '') {
    return (
      <div className="relative w-full h-full bg-charcoal-950 flex flex-col items-center justify-center p-6 text-center select-none">
        <div className="max-w-md p-6 rounded-2xl bg-charcoal-900 border border-gold/40 shadow-2xl space-y-4">
          <div className="w-14 h-14 rounded-full bg-gold/15 border border-gold mx-auto flex items-center justify-center">
            <Globe className="w-7 h-7 text-gold" />
          </div>

          <div>
            <h3 className="font-serif font-bold text-lg text-parchment-50">
              Google Maps Platform Integration
            </h3>
            <p className="text-xs text-parchment-300/80 mt-1 leading-relaxed">
              Experience historical borders superimposed on Google Maps photorealistic satellite imagery, terrain elevation, and 3D landscapes.
            </p>
          </div>

          <div className="p-3 rounded-lg bg-charcoal-950 border border-charcoal-800 text-xs text-parchment-300 text-left space-y-1.5">
            <div className="flex items-center gap-1.5 text-gold font-serif font-bold text-[11px]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Available Google Maps Features:</span>
            </div>
            <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-parchment-400">
              <li>High-resolution satellite &amp; aerial hybrid photography</li>
              <li>Google Physical Terrain contour &amp; mountain hillshading</li>
              <li>Historical polity polygons rendered via Google Maps Vector Engine</li>
              <li>Places &amp; coordinates integration</li>
            </ul>
          </div>

          <button
            onClick={onOpenGoogleSettings}
            className="w-full py-2.5 rounded-lg bg-gold hover:bg-amber-400 text-charcoal-950 font-serif font-bold text-xs flex items-center justify-center gap-2 transition-all shadow"
          >
            <Key className="w-4 h-4" />
            <span>Enter Google Maps API Key to Activate</span>
          </button>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="relative w-full h-full bg-charcoal-950 flex flex-col items-center justify-center p-6 text-center select-none">
        <div className="max-w-md p-6 rounded-2xl bg-charcoal-900 border border-red-500/50 shadow-2xl space-y-3">
          <AlertCircle className="w-10 h-10 text-red-400 mx-auto" />
          <h3 className="font-serif font-bold text-base text-parchment-50">
            Google Maps API Error
          </h3>
          <p className="text-xs text-red-300 leading-relaxed">
            {loadError}
          </p>
          <button
            onClick={onOpenGoogleSettings}
            className="mt-2 px-4 py-2 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 text-gold text-xs font-serif border border-gold/40"
          >
            Update Google API Key
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="google-map-host relative isolate w-full h-full min-w-0 min-h-0 bg-charcoal-950 overflow-hidden z-0"
      onMouseLeave={onLeaveTerritory}
    >
      <div
        ref={mapContainerRef}
        className="absolute inset-0 z-0 w-full h-full min-w-0 min-h-0"
        onMouseLeave={onLeaveTerritory}
      />

      {/* Mode Indicator & Coverage */}
      <div className="absolute top-3 left-3 z-30 pointer-events-none flex items-center gap-2">
        <div className="px-2.5 py-1 rounded bg-charcoal-900/90 backdrop-blur-md border border-gold/30 text-[10px] font-serif uppercase tracking-wider text-parchment-200 shadow-lg flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
          <span>Google Maps Active: {googleMapType.toUpperCase()}</span>
        </div>
      </div>
    </div>
  );
};
