import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { 
  YearSnapshot, 
  LocationHistoryEntry 
} from '../../services/historyEngine';
import { Polity, PolityTerritory, Battle, HistoricalEvent, CapitalCity, War } from '../../types';
import { POLITIES } from '../../data/polities';
import { WARS } from '../../data/wars';
import { MODERN_REFERENCE_BORDERS } from '../../data/modernWorldReference';
import { COW_WAR_LOCATIONS, COWWarLocationRecord } from '../../data/cowWarLocations';
import { SeshatTerritoryRecord } from '../../services/seshatApi';

const WORLD_BOUNDS: L.LatLngBoundsExpression = [
  [-85.05112878, -180],
  [85.05112878, 180]
];

interface HistoricalMapProps {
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
  googleMapType?: 'satellite' | 'terrain' | 'dark_roadmap' | 'hybrid';
  onHoverTerritory: (territory: PolityTerritory, polity: Polity, event: L.LeafletMouseEvent) => void;
  onLeaveTerritory: () => void;
  onSelectTerritory: (polity: Polity) => void;
  onSelectBattle: (battle: Battle) => void;
  onSelectEvent: (event: HistoricalEvent) => void;
  onSelectCapital: (capital: CapitalCity) => void;
  onSelectCOWIncident: (incident: COWWarLocationRecord) => void;
  onSelectSeshatTerritory: (territory: SeshatTerritoryRecord) => void;
  onMapClickCoordinates: (lat: number, lng: number) => void;
}

export const HistoricalMap: React.FC<HistoricalMapProps> = ({
  snapshot,
  activeLayers,
  isWarMode,
  activeWarId,
  selectedEntityId,
  flyToCoords,
  googleMapType = 'dark_roadmap',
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
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);

  // Layer groups to cleanly clear and re-render without tearing down the entire map
  const territoryLayerGroupRef = useRef<L.LayerGroup>(L.layerGroup());
  const markerLayerGroupRef = useRef<L.LayerGroup>(L.layerGroup());
  const campaignLayerGroupRef = useRef<L.LayerGroup>(L.layerGroup());
  const modernLayerGroupRef = useRef<L.LayerGroup>(L.layerGroup());
  const seshatLayerGroupRef = useRef<L.LayerGroup>(L.layerGroup());

  // Initialize Leaflet Map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [20.0, 0.0],
      zoom: 2,
      minZoom: 2,
      maxZoom: 10,
      maxBounds: WORLD_BOUNDS,
      maxBoundsViscosity: 1,
      zoomControl: true,
      attributionControl: true,
      worldCopyJump: false
    });

    // Basemap initial layer
    const initialTileLayer = L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; <a href="https://carto.com/">CARTO</a> | Data &copy; <a href="https://seshatdatabank.info">Seshat/Cliopatria</a> (CC BY 4.0)',
      subdomains: 'abcd',
      maxZoom: 19,
      noWrap: true
    }).addTo(map);
    tileLayerRef.current = initialTileLayer;

    territoryLayerGroupRef.current.addTo(map);
    modernLayerGroupRef.current.addTo(map);
    seshatLayerGroupRef.current.addTo(map);
    campaignLayerGroupRef.current.addTo(map);
    markerLayerGroupRef.current.addTo(map);

    // Click handler for location history
    map.on('click', (e: L.LeafletMouseEvent) => {
      onMapClickCoordinates(e.latlng.lat, e.latlng.lng);
    });

    // Map mouseout & movement handlers: ensures explanation box disappears immediately when taking cursor away from maps
    map.on('mouseout', () => {
      onLeaveTerritory();
    });

    map.on('movestart zoomstart dragstart', () => {
      onLeaveTerritory();
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Dynamic Basemap Switcher (Google Satellite, Google Terrain, Google Hybrid, or Museum Dark)
  useEffect(() => {
    if (!mapRef.current) return;
    if (tileLayerRef.current) {
      mapRef.current.removeLayer(tileLayerRef.current);
    }

    let url = 'https://{s}.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}{r}.png';
    let subdomains: string | string[] = 'abcd';
    let attribution = '&copy; CARTO | Seshat/Cliopatria (CC BY 4.0)';
    let maxZoom = 19;

    if (googleMapType === 'satellite') {
      url = 'https://mt{s}.google.com/vt/lyrs=s&x={x}&y={y}&z={z}';
      subdomains = ['0', '1', '2', '3'];
      attribution = '&copy; Google Maps Platform Satellite Imagery';
      maxZoom = 20;
    } else if (googleMapType === 'terrain') {
      url = 'https://mt{s}.google.com/vt/lyrs=p&x={x}&y={y}&z={z}';
      subdomains = ['0', '1', '2', '3'];
      attribution = '&copy; Google Maps Platform Physical Terrain';
      maxZoom = 20;
    } else if (googleMapType === 'hybrid') {
      url = 'https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}';
      subdomains = ['0', '1', '2', '3'];
      attribution = '&copy; Google Maps Platform Satellite & Hybrid';
      maxZoom = 20;
    }

    const newLayer = L.tileLayer(url, {
      attribution,
      subdomains,
      maxZoom,
      noWrap: true
    }).addTo(mapRef.current);

    // Keep base tiles underneath vector overlays
    newLayer.bringToBack();
    tileLayerRef.current = newLayer;
  }, [googleMapType]);

  // Handle external flyTo triggers
  useEffect(() => {
    if (mapRef.current && flyToCoords) {
      mapRef.current.flyTo(flyToCoords.coords, flyToCoords.zoom, {
        duration: 1.5,
        easeLinearity: 0.25
      });
    }
  }, [flyToCoords]);

  // Render Modern Reference Borders
  useEffect(() => {
    const layer = modernLayerGroupRef.current;
    layer.clearLayers();

    if (!activeLayers.modernBorders) return;

    for (const country of MODERN_REFERENCE_BORDERS) {
      const latLngs = country.coordinates[0].map(([lng, lat]) => [lat, lng] as [number, number]);
      const poly = L.polygon(latLngs, {
        color: '#38bdf8',
        weight: 1,
        dashArray: '3, 4',
        fill: false,
        opacity: 0.6
      });

      poly.bindTooltip(`Modern Reference: ${country.name}`, {
        sticky: true,
        className: 'bg-charcoal-900 border border-sky-500/40 text-sky-300 text-xs px-2 py-1 rounded shadow'
      });

      poly.addTo(layer);
    }
  }, [activeLayers.modernBorders]);

  // Render Historical Territory Polygons
  useEffect(() => {
    const layer = territoryLayerGroupRef.current;
    layer.clearLayers();

    if (!activeLayers.territories) return;

    for (const terr of snapshot.territories) {
      const polity = POLITIES[terr.polityId];
      if (!polity) continue;

      const coords = terr.geometry.coordinates[0] as number[][];
      const latLngs = coords.map(([lng, lat]) => [lat, lng] as [number, number]);

      const isSelected = selectedEntityId === polity.id;
      const isCore = terr.controlType === 'core';
      const isApproximate = terr.certainty === 'approximate' || terr.certainty === 'reconstructed';
      
      let fillColor = polity.color;
      let fillOpacity = isCore ? 0.45 : terr.controlType === 'tributary' ? 0.25 : 0.15;
      let borderColor = isSelected ? '#d4af37' : polity.color;
      let borderWidth = isSelected ? 3 : 1.5;
      let dashArray = isApproximate ? '6, 6' : undefined;

      if (isWarMode && activeWarId) {
        const war = WARS[activeWarId];
        if (war) {
          const combatant = war.combatants.find(c => c.polityId === polity.id);
          if (combatant) {
            fillColor = combatant.side === 'side_a' ? '#3b82f6' : '#ef4444';
            fillOpacity = 0.6;
            borderColor = combatant.side === 'side_a' ? '#60a5fa' : '#f87171';
            borderWidth = 2.5;
          } else {
            fillOpacity = 0.1;
          }
        }
      }

      const polygon = L.polygon(latLngs, {
        color: borderColor,
        weight: borderWidth,
        opacity: 0.9,
        fillColor: fillColor,
        fillOpacity: fillOpacity,
        dashArray: dashArray
      });

      polygon.on({
        mouseover: (e: L.LeafletMouseEvent) => {
          const target = e.target;
          target.setStyle({
            weight: 3.5,
            color: '#f3e5ab',
            fillOpacity: Math.min(fillOpacity + 0.25, 0.8)
          });
          target.bringToFront();
          onHoverTerritory(terr, polity, e);
        },
        mouseout: (e: L.LeafletMouseEvent) => {
          const target = e.target;
          target.setStyle({
            color: borderColor,
            weight: borderWidth,
            fillOpacity: fillOpacity
          });
          onLeaveTerritory();
        },
        click: (e: L.LeafletMouseEvent) => {
          L.DomEvent.stopPropagation(e);
          onSelectTerritory(polity);
        }
      });

      polygon.addTo(layer);

      if (terr.labelPosition && activeLayers.borders) {
        const labelMarker = L.marker(terr.labelPosition, {
          icon: L.divIcon({
            className: 'history-map-label',
            html: `<div style="color: ${isSelected ? '#d4af37' : '#f4ede0'}; text-align: center; white-space: nowrap;">${polity.name}</div>`,
            iconSize: [120, 20],
            iconAnchor: [60, 10]
          }),
          interactive: false
        });
        labelMarker.addTo(layer);
      }
    }
  }, [snapshot.territories, activeLayers.territories, activeLayers.borders, selectedEntityId, isWarMode, activeWarId]);

  useEffect(() => {
    const layer = seshatLayerGroupRef.current;
    layer.clearLayers();

    if (!activeLayers.seshatTerritories) return;

    for (const territory of snapshot.seshatTerritories || []) {
      const polygons = territory.geom.type === 'Polygon'
        ? [territory.geom.coordinates]
        : territory.geom.coordinates;
      const color = territory.colour && /^#[0-9a-f]{6}$/i.test(territory.colour)
        ? territory.colour
        : '#38bdf8';

      for (const polygonCoordinates of polygons) {
        const rings = polygonCoordinates.map(ring =>
          ring.map(([lng, lat]) => [lat, lng] as [number, number])
        );
        const polygon = L.polygon(rings, {
          color,
          weight: 1.5,
          opacity: 0.85,
          fillColor: color,
          fillOpacity: 0.12
        });
        polygon.bindTooltip(`${territory.name} · Seshat`, { sticky: true });
        polygon.on('click', () => onSelectSeshatTerritory(territory));
        polygon.addTo(layer);
      }
    }
  }, [snapshot.seshatTerritories, activeLayers.seshatTerritories, onSelectSeshatTerritory]);

  useEffect(() => {
    const markerLayer = markerLayerGroupRef.current;
    const campaignLayer = campaignLayerGroupRef.current;
    markerLayer.clearLayers();
    campaignLayer.clearLayers();

    if (activeLayers.campaigns || isWarMode) {
      const warsToRender = isWarMode && activeWarId ? [WARS[activeWarId]].filter(Boolean) : snapshot.activeWars;
      for (const war of warsToRender) {
        if (war.campaignMapVectors) {
          for (const vector of war.campaignMapVectors) {
            const polyline = L.polyline(vector.points, {
              color: '#f59e0b',
              weight: 2.5,
              dashArray: '4, 6',
              opacity: 0.85
            });
            polyline.addTo(campaignLayer);
          }
        }
      }
    }

    if (activeLayers.battles) {
      for (const battle of snapshot.activeBattles) {
        const marker = L.marker([battle.coordinates[0], battle.coordinates[1]], {
          icon: L.divIcon({
            className: 'battle-marker',
            html: '⚔',
            iconSize: [20, 20],
            iconAnchor: [10, 10]
          })
        });
        marker.bindPopup(`<strong>${battle.name}</strong><br/>${battle.dateString}`);
        marker.addTo(markerLayer);
      }
    }

    if (activeLayers.events) {
      for (const event of snapshot.activeEvents) {
        if (!event.coordinates) continue;
        const marker = L.marker([event.coordinates[0], event.coordinates[1]], {
          icon: L.divIcon({
            className: 'event-marker',
            html: '★',
            iconSize: [18, 18],
            iconAnchor: [9, 9]
          })
        });
        marker.bindPopup(`<strong>${event.name}</strong><br/>${event.dateString}`);
        marker.addTo(markerLayer);
      }
    }

    if (activeLayers.cowIncidents) {
      for (const incident of COW_WAR_LOCATIONS) {
        if (Math.abs(incident.year - snapshot.year) > 2) continue;
        if (!Number.isFinite(incident.latitude) || !Number.isFinite(incident.longitude)) continue;

        const marker = L.marker([incident.latitude, incident.longitude], {
          icon: L.divIcon({
            className: 'cow-incident-marker',
            html: '⚑',
            iconSize: [20, 20],
            iconAnchor: [10, 10]
          })
        });
        marker.bindTooltip(`${incident.location || incident.measuringPoint} · ${incident.year}`);
        marker.on('click', () => onSelectCOWIncident(incident));
        marker.addTo(markerLayer);
      }
    }

    if (activeLayers.capitals) {
      for (const capItem of snapshot.activeCapitals) {
        const marker = L.marker([capItem.capital.coordinates[0], capItem.capital.coordinates[1]], {
          icon: L.divIcon({
            className: 'capital-marker',
            html: '🏛',
            iconSize: [18, 18],
            iconAnchor: [9, 9]
          })
        });
        marker.bindPopup(`<strong>${capItem.ancientName}</strong><br/>Capital of ${POLITIES[capItem.polityId]?.name || 'Realm'}`);
        marker.addTo(markerLayer);
      }
    }
  }, [snapshot, activeLayers, isWarMode, activeWarId, onSelectCOWIncident]);

  return (
    <div 
      ref={mapContainerRef} 
      className="w-full h-full relative" 
      onMouseLeave={onLeaveTerritory}
    />
  );
};
