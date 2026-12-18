import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as maplibregl from 'maplibre-gl';
import type { Map as MLMap, LngLatLike } from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { YearSnapshot } from '../../services/historyEngine';
import {
  Polity,
  PolityTerritory,
  Battle,
  HistoricalEvent,
  CapitalCity,
  MapLayerState,
  CliopatriaFeatureProps,
  WikidataBattleRecord,
  GeoFeatureDetail,
} from '../../types';
import { POLITIES } from '../../data/polities';
import { PAPER, colorForName, inkForName } from '../../utils/atlasColors';
import {
  loadAwmcAqueductsCanalsGeoJson,
  loadAwmcRoadsGeoJson,
  loadAwmcWaterwaysGeoJson,
  loadCliopatriaTerritoriesForYear,
  peekCachedCliopatriaTerritories,
  preloadCliopatriaErasOnIdle,
  loadCShapesBordersGeoJson,
  loadPleiadesGeoJson,
  loadWikidataBattles,
  getIndexedWikidataBattlesForYear,
  loadModernCountriesGeoJson,
} from '../../services/historicalDataService';
import { getGeoPolygonCentroid, getGeoPolygonSampleAnchors } from '../../utils/sphericalGeometry';
import { astroToYearString } from '../../utils/dateUtils';
import { resolveAssetUrl } from '../../utils/assetUrl';
import type { AncientCivGlobePin } from './Earth3DGlobe';
import { PolityFlagEmblem } from '../common/PolityFlagEmblem';

// Ensure MapLibre always resolves its worker bundle properly under Vite dev and build
maplibregl.setWorkerUrl(maplibreWorkerUrl);

export type AtlasBasemapTheme = 'parchment' | 'dark' | 'sepia';

interface HistoricalMapProps {
  snapshot: YearSnapshot;
  activeLayers: MapLayerState;
  selectedEntityId?: string;
  selectedBattleCoords?: [number, number] | null;
  flyToCoords?: { coords: [number, number]; zoom: number; timestamp: number } | null;
  atlasTheme?: AtlasBasemapTheme;
  initialCenter?: { lat: number; lng: number; zoom: number };
  ancientCivPins?: AncientCivGlobePin[];
  onSelectAncientCivPin?: (civId: string) => void;
  onHoverTerritory: (
    territory: PolityTerritory,
    polity: Polity,
    event: { originalEvent: { clientX: number; clientY: number } }
  ) => void;
  onLeaveTerritory: () => void;
  onSelectTerritory: (polity: Polity) => void;
  onSelectCliopatriaPolity: (props: CliopatriaFeatureProps) => void;
  onSelectAncientPlace: (placeId: string) => void;
  onSelectBattle: (battle: Battle) => void;
  onSelectWikidataBattle: (battle: WikidataBattleRecord) => void;
  onSelectEvent: (event: HistoricalEvent) => void;
  onSelectCapital: (capital: CapitalCity) => void;
  onSelectGeoFeature?: (feature: GeoFeatureDetail) => void;
  onMapClickCoordinates: (lat: number, lng: number) => void;
  onSnapshotStatus?: (status: {
    activeCount: number;
    snapshotSourceYear: number;
    isApproximate: boolean;
  }) => void;
}

const EMPTY_FC: GeoJSON.FeatureCollection = {
  type: 'FeatureCollection',
  features: [],
};

function createBadgeImageData(
  bgColor: string,
  borderColor: string,
  textColor: string,
  symbol: string
): ImageData | null {
  const size = 44;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const cx = size / 2;
  const cy = size / 2;
  const r = 17;

  ctx.beginPath();
  ctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = bgColor;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = borderColor;
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(symbol, cx, cy + 1);

  return ctx.getImageData(0, 0, size, size);
}

function registerAtlasMarkerImages(map: MLMap): void {
  const specs: [string, string, string, string, string][] = [
    ['capital-pin', '#f4ecd8', '#9b743e', '#3d3426', 'C'],
    ['event-pin', '#e9dfc8', '#8f4a38', '#8f4a38', '★'],
    ['curated-battle-pin', '#7f1d1d', '#fca5a5', '#fef2f2', '⚔'],
  ];
  for (const [id, bg, border, fg, glyph] of specs) {
    if (!map.hasImage(id)) {
      const img = createBadgeImageData(bg, border, fg, glyph);
      if (img) {
        map.addImage(id, img, { pixelRatio: 2 });
      }
    }
  }
}

function buildGraticuleGeoJson(): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = [];
  for (let lon = -180; lon < 180; lon += 30) {
    features.push({
      type: 'Feature',
      properties: { major: lon === 0 },
      geometry: {
        type: 'LineString',
        coordinates: Array.from({ length: 35 }, (_, i) => [lon, -85 + i * 5]),
      },
    });
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    features.push({
      type: 'Feature',
      properties: { major: lat === 0 },
      geometry: {
        type: 'LineString',
        coordinates: Array.from({ length: 73 }, (_, i) => [-180 + i * 5, lat]),
      },
    });
  }
  return { type: 'FeatureCollection', features };
}

const GRATICULE_FC = buildGraticuleGeoJson();

function buildBaseStyle(theme: AtlasBasemapTheme): maplibregl.StyleSpecification {
  const palette =
    theme === 'dark'
      ? {
          sea: '#0b1018',
          land: '#161e2b',
          coastline: '#33465e',
          river: '#213247',
          grid: 'rgba(148, 163, 184, 0.08)',
        }
      : theme === 'sepia'
      ? {
          sea: '#d8ceb8',
          land: '#e8dec5',
          coastline: '#8d7b60',
          river: '#a8997e',
          grid: 'rgba(100, 71, 44, 0.12)',
        }
      : {
          sea: PAPER.sea,
          land: PAPER.land,
          coastline: PAPER.coastline,
          river: PAPER.river,
          grid: 'rgba(80, 68, 48, 0.11)',
        };

  return {
    version: 8,
    name: `ChronoAtlas ${theme}`,
    glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
    sources: {
      graticule: {
        type: 'geojson',
        data: GRATICULE_FC,
      },
      'ne-land': {
        type: 'geojson',
        data: resolveAssetUrl('/data/basemap/ne_50m_land.geojson'),
        maxzoom: 12,
        tolerance: 0.4,
        buffer: 128,
        attribution: 'Natural Earth 1:50m (Public Domain) | Cliopatria (CC BY 4.0) | Pleiades (CC BY 3.0)',
      },
      'ne-lakes': {
        type: 'geojson',
        data: resolveAssetUrl('/data/basemap/ne_50m_lakes.geojson'),
        maxzoom: 12,
        tolerance: 0.4,
        buffer: 128,
      },
      'ne-rivers': {
        type: 'geojson',
        data: resolveAssetUrl('/data/basemap/ne_50m_rivers.geojson'),
        maxzoom: 12,
        tolerance: 0.4,
        buffer: 128,
      },
    },
    layers: [
      {
        id: 'bg-sea',
        type: 'background',
        paint: { 'background-color': palette.sea },
      },
      {
        id: 'graticule-lines',
        type: 'line',
        source: 'graticule',
        paint: {
          'line-color': palette.grid,
          'line-width': ['case', ['get', 'major'], 0.9, 0.5],
        },
      },
      {
        id: 'ne-land-fill',
        type: 'fill',
        source: 'ne-land',
        paint: { 'fill-color': palette.land },
      },
      {
        id: 'ne-lakes-fill',
        type: 'fill',
        source: 'ne-lakes',
        paint: {
          'fill-color': palette.sea,
          'fill-outline-color': palette.coastline,
        },
      },
      {
        id: 'ne-rivers-line',
        type: 'line',
        source: 'ne-rivers',
        filter: ['<=', ['coalesce', ['get', 'scalerank'], 5], ['step', ['zoom'], 2, 3, 4, 5, 6]],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': palette.river,
          'line-width': ['interpolate', ['linear'], ['zoom'], 2, 0.35, 6, 1.0, 9, 1.8],
          'line-opacity': 0.85,
        },
      },
      {
        id: 'ne-coastline',
        type: 'line',
        source: 'ne-land',
        paint: {
          'line-color': palette.coastline,
          'line-width': ['interpolate', ['linear'], ['zoom'], 1, 0.55, 6, 1.25],
        },
      },
    ],
  };
}

export const HistoricalMap: React.FC<HistoricalMapProps> = ({
  snapshot,
  activeLayers,
  selectedEntityId,
  selectedBattleCoords,
  flyToCoords,
  atlasTheme = 'parchment',
  initialCenter,
  ancientCivPins,
  onSelectAncientCivPin,
  onHoverTerritory,
  onLeaveTerritory,
  onSelectTerritory,
  onSelectCliopatriaPolity,
  onSelectAncientPlace,
  onSelectBattle,
  onSelectWikidataBattle,
  onSelectEvent,
  onSelectCapital,
  onSelectGeoFeature,
  onMapClickCoordinates,
  onSnapshotStatus,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [loadingBorders, setLoadingBorders] = useState(false);
  const [hoveredPolityLabel, setHoveredPolityLabel] = useState<string | null>(null);
  const [hoveredPolityMeta, setHoveredPolityMeta] = useState<{ name: string; polityId?: string; wikidataId?: string } | null>(null);
  const requestSeqRef = useRef(0);
  const lastAppliedClioSigRef = useRef<string>('');
  const lastAppliedCuratedSigRef = useRef<string>('');
  const mapMetricsRef = useRef({
    mountCount: 0,
    clioSetDataCount: 0,
    skippedClioUpdates: 0,
    curatedSetDataCount: 0,
    lastYear: snapshot.year,
  });
  const pleiadesLoadedRef = useRef(false);
  const modernLoadedRef = useRef(false);
  const awmcRoadsLoadedRef = useRef(false);
  const awmcInfraLoadedRef = useRef(false);
  const awmcWaterLoadedRef = useRef(false);
  const cshapesRawRef = useRef<GeoJSON.FeatureCollection | null>(null);

  const wikidataBattlesRef = useRef<WikidataBattleRecord[]>([]);
  const curatedBattlesRef = useRef<Battle[]>([]);
  const capitalsRef = useRef<CapitalCity[]>([]);
  const eventsRef = useRef<HistoricalEvent[]>([]);

  const onSelectAncientCivPinRef = useRef(onSelectAncientCivPin);
  onSelectAncientCivPinRef.current = onSelectAncientCivPin;
  const ancientCivPinsRef = useRef(ancientCivPins);
  ancientCivPinsRef.current = ancientCivPins;

  const callbacksRef = useRef({
    onHoverTerritory,
    onLeaveTerritory,
    onSelectTerritory,
    onSelectCliopatriaPolity,
    onSelectAncientPlace,
    onSelectBattle,
    onSelectWikidataBattle,
    onSelectEvent,
    onSelectCapital,
    onSelectGeoFeature,
    onMapClickCoordinates,
    onSnapshotStatus,
  });
  useEffect(() => {
    callbacksRef.current = {
      onHoverTerritory,
      onLeaveTerritory,
      onSelectTerritory,
      onSelectCliopatriaPolity,
      onSelectAncientPlace,
      onSelectBattle,
      onSelectWikidataBattle,
      onSelectEvent,
      onSelectCapital,
      onSelectGeoFeature,
      onMapClickCoordinates,
      onSnapshotStatus,
    };
  });

  const activeLayersRef = useRef(activeLayers);
  useEffect(() => {
    activeLayersRef.current = activeLayers;
  }, [activeLayers]);

  const addOverlaySourcesAndLayers = useCallback((map: MLMap, theme: AtlasBasemapTheme) => {
    const isDark = theme === 'dark';

    if (!map.getSource('modern-borders')) {
      map.addSource('modern-borders', { type: 'geojson', data: EMPTY_FC, maxzoom: 10, tolerance: 1.0 });
      map.addLayer({
        id: 'modern-borders-line',
        type: 'line',
        source: 'modern-borders',
        layout: { visibility: activeLayersRef.current.modernBorders ? 'visible' : 'none' },
        paint: {
          'line-color': isDark ? '#38bdf8' : '#3e5e75',
          'line-width': ['interpolate', ['linear'], ['zoom'], 2, 0.7, 6, 1.3],
          'line-dasharray': [3, 3],
          'line-opacity': 0.65,
        },
      });
    }

    if (!map.getSource('cshapes-borders')) {
      map.addSource('cshapes-borders', { type: 'geojson', data: EMPTY_FC, maxzoom: 10, tolerance: 1.0 });
      map.addLayer({
        id: 'cshapes-fill',
        type: 'fill',
        source: 'cshapes-borders',
        layout: { visibility: activeLayersRef.current.cshapesBorders ? 'visible' : 'none' },
        paint: {
          'fill-color': '#3b82f6',
          'fill-opacity': 0.16,
        },
      });
      map.addLayer({
        id: 'cshapes-line',
        type: 'line',
        source: 'cshapes-borders',
        layout: { visibility: activeLayersRef.current.cshapesBorders ? 'visible' : 'none' },
        paint: {
          'line-color': isDark ? '#60a5fa' : '#1d4ed8',
          'line-width': ['interpolate', ['linear'], ['zoom'], 2, 0.9, 6, 1.6],
          'line-opacity': 0.8,
        },
      });
    }

    if (!map.getSource('awmc-waterways')) {
      map.addSource('awmc-waterways', { type: 'geojson', data: EMPTY_FC, maxzoom: 10, tolerance: 0.8 });
      map.addLayer({
        id: 'awmc-waterways-fill',
        type: 'fill',
        source: 'awmc-waterways',
        layout: { visibility: activeLayersRef.current.inlandWaterways ? 'visible' : 'none' },
        paint: {
          'fill-color': isDark ? '#2563eb' : '#6394b0',
          'fill-opacity': 0.42,
        },
      });
    }

    if (!map.getSource('awmc-roads')) {
      map.addSource('awmc-roads', { type: 'geojson', data: EMPTY_FC, maxzoom: 10, tolerance: 0.5 });
      map.addLayer({
        id: 'awmc-roads-line',
        type: 'line',
        source: 'awmc-roads',
        layout: {
          visibility: activeLayersRef.current.ancientRoads ? 'visible' : 'none',
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': isDark ? '#f59e0b' : '#9a4315',
          'line-width': ['interpolate', ['linear'], ['zoom'], 2, 0.7, 5, 1.4, 8, 2.2],
          'line-opacity': 0.78,
        },
      });
    }

    if (!map.getSource('awmc-infra')) {
      map.addSource('awmc-infra', { type: 'geojson', data: EMPTY_FC, maxzoom: 10, tolerance: 0.5 });
      map.addLayer({
        id: 'awmc-infra-line',
        type: 'line',
        source: 'awmc-infra',
        layout: {
          visibility: activeLayersRef.current.aqueductsCanals ? 'visible' : 'none',
          'line-cap': 'round',
        },
        paint: {
          'line-color': isDark ? '#38bdf8' : '#0369a1',
          'line-width': ['interpolate', ['linear'], ['zoom'], 3, 1.0, 6, 2.0, 9, 2.8],
          'line-opacity': 0.88,
        },
      });
    }

    if (!map.getSource('cliopatria-territories')) {
      map.addSource('cliopatria-territories', {
        type: 'geojson',
        data: EMPTY_FC,
        maxzoom: 12,
        tolerance: 0.2,
        buffer: 256,
      });
      map.addLayer({
        id: 'cliopatria-fill',
        type: 'fill',
        source: 'cliopatria-territories',
        minzoom: 0,
        maxzoom: 24,
        layout: { visibility: activeLayersRef.current.territories ? 'visible' : 'none' },
        paint: {
          'fill-color': ['coalesce', ['get', 'fillColor'], PAPER.land],
          'fill-opacity': isDark ? 0.58 : 0.68,
          'fill-opacity-transition': { duration: 220 },
        },
      });
      map.addLayer({
        id: 'cliopatria-line',
        type: 'line',
        source: 'cliopatria-territories',
        minzoom: 0,
        maxzoom: 24,
        layout: { visibility: activeLayersRef.current.borders ? 'visible' : 'none' },
        paint: {
          'line-color': ['coalesce', ['get', 'inkColor'], '#4f4334'],
          'line-width': ['interpolate', ['linear'], ['zoom'], 2, 0.95, 5, 1.45, 8, 1.9, 11, 2.4],
          'line-opacity': 0.94,
          'line-opacity-transition': { duration: 220 },
        },
      });
      map.addLayer({
        id: 'cliopatria-selected-fill',
        type: 'fill',
        source: 'cliopatria-territories',
        minzoom: 0,
        maxzoom: 24,
        filter: ['==', ['get', 'curatedPolityId'], '__none__'],
        layout: { visibility: activeLayersRef.current.territories ? 'visible' : 'none' },
        paint: {
          'fill-color': ['coalesce', ['get', 'fillColor'], PAPER.land],
          'fill-opacity': isDark ? 0.78 : 0.84,
        },
      });
      map.addLayer({
        id: 'cliopatria-selected-line',
        type: 'line',
        source: 'cliopatria-territories',
        minzoom: 0,
        maxzoom: 24,
        filter: ['==', ['get', 'curatedPolityId'], '__none__'],
        layout: { visibility: activeLayersRef.current.borders || activeLayersRef.current.territories ? 'visible' : 'none' },
        paint: {
          'line-color': '#facc15',
          'line-width': ['interpolate', ['linear'], ['zoom'], 2, 1.8, 5, 2.8, 8, 3.6, 11, 4.2],
          'line-opacity': 0.96,
        },
      });
    }

    if (!map.getSource('curated-territories')) {
      map.addSource('curated-territories', {
        type: 'geojson',
        data: EMPTY_FC,
        maxzoom: 12,
        tolerance: 0.2,
        buffer: 256,
      });
      map.addLayer({
        id: 'curated-fill',
        type: 'fill',
        source: 'curated-territories',
        minzoom: 0,
        maxzoom: 24,
        layout: { visibility: activeLayersRef.current.territories ? 'visible' : 'none' },
        paint: {
          'fill-color': ['get', 'fillColor'],
          'fill-opacity': ['get', 'fillOpacity'],
        },
      });
      map.addLayer({
        id: 'curated-line',
        type: 'line',
        source: 'curated-territories',
        minzoom: 0,
        maxzoom: 24,
        layout: { visibility: activeLayersRef.current.borders ? 'visible' : 'none' },
        paint: {
          'line-color': ['get', 'strokeColor'],
          'line-width': ['get', 'strokeWidth'],
          'line-opacity': 0.9,
        },
      });
    }

    if (!map.getSource('cliopatria-labels')) {
      map.addSource('cliopatria-labels', { type: 'geojson', data: EMPTY_FC });
    }
    if (!map.getLayer('cliopatria-label')) {
      map.addLayer({
        id: 'cliopatria-label',
        type: 'symbol',
        source: 'cliopatria-labels',
        minzoom: 0,
        maxzoom: 24,
        layout: {
          visibility: activeLayersRef.current.borders ? 'visible' : 'none',
          'text-field': ['coalesce', ['get', 'name'], ''],
          'text-font': ['Noto Sans Regular'],
          'text-transform': 'uppercase',
          'text-letter-spacing': 0.12,
          'text-size': ['interpolate', ['linear'], ['zoom'], 2, 9, 4.5, 11.5, 8, 14, 11, 16],
          'text-max-width': 9,
          'text-padding': 6,
          'symbol-sort-key': ['-', 0, ['coalesce', ['get', 'areaKm2'], 1000]],
        },
        paint: {
          'text-color': isDark ? '#f4ede0' : 'rgba(54, 45, 33, 0.92)',
          'text-halo-color': isDark ? 'rgba(10, 13, 19, 0.85)' : 'rgba(235, 227, 207, 0.9)',
          'text-halo-width': 1.4,
        },
      });
    }

    if (!map.getSource('campaigns')) {
      map.addSource('campaigns', { type: 'geojson', data: EMPTY_FC });
      map.addLayer({
        id: 'campaigns-line',
        type: 'line',
        source: 'campaigns',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#d97706',
          'line-width': 2.5,
          'line-dasharray': [2.5, 2.5],
          'line-opacity': 0.88,
        },
      });
    }

    // Pleiades Ancient Cities & Historical Places (with native MapLibre clustering!)
    if (!map.getSource('ancient-places')) {
      map.addSource('ancient-places', {
        type: 'geojson',
        data: EMPTY_FC,
        cluster: true,
        clusterMaxZoom: 6,
        clusterRadius: 38,
      });

      map.addLayer({
        id: 'ancient-places-clusters',
        type: 'circle',
        source: 'ancient-places',
        filter: ['has', 'point_count'],
        layout: { visibility: activeLayersRef.current.ancientPlaces ? 'visible' : 'none' },
        paint: {
          'circle-color': '#d97706',
          'circle-opacity': 0.78,
          'circle-radius': ['step', ['get', 'point_count'], 11, 25, 14, 100, 18],
          'circle-stroke-width': 1.5,
          'circle-stroke-color': isDark ? '#0a0d13' : '#f4ecd8',
        },
      });

      map.addLayer({
        id: 'ancient-places-cluster-count',
        type: 'symbol',
        source: 'ancient-places',
        filter: ['has', 'point_count'],
        layout: {
          visibility: activeLayersRef.current.ancientPlaces ? 'visible' : 'none',
          'text-field': ['get', 'point_count_abbreviated'],
          'text-font': ['Noto Sans Regular'],
          'text-size': 10,
        },
        paint: {
          'text-color': '#ffffff',
        },
      });

      map.addLayer({
        id: 'ancient-places-circle',
        type: 'circle',
        source: 'ancient-places',
        filter: ['!', ['has', 'point_count']],
        layout: { visibility: activeLayersRef.current.ancientPlaces ? 'visible' : 'none' },
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 2, 3, 5, 4.5, 8, 6.5],
          'circle-color': [
            'case',
            ['==', ['get', 'precision'], 'precise'],
            '#d97706',
            '#a18a62',
          ],
          'circle-opacity': [
            'case',
            ['==', ['get', 'precision'], 'precise'],
            0.9,
            0.65,
          ],
          'circle-stroke-width': 1.2,
          'circle-stroke-color': isDark ? '#0a0d13' : '#f4ecd8',
        },
      });

      map.addLayer({
        id: 'ancient-places-label',
        type: 'symbol',
        source: 'ancient-places',
        minzoom: 5,
        filter: ['!', ['has', 'point_count']],
        layout: {
          visibility: activeLayersRef.current.ancientPlaces ? 'visible' : 'none',
          'text-field': ['get', 'title'],
          'text-font': ['Noto Sans Regular'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 5, 9.5, 8, 12],
          'text-offset': [0, 1.0],
          'text-anchor': 'top',
          'text-optional': true,
        },
        paint: {
          'text-color': isDark ? '#fde68a' : '#523a26',
          'text-halo-color': isDark ? 'rgba(10,13,19,0.85)' : 'rgba(244,236,216,0.9)',
          'text-halo-width': 1.1,
        },
      });
    }

    if (!map.getSource('wikidata-battles')) {
      map.addSource('wikidata-battles', { type: 'geojson', data: EMPTY_FC });
      map.addLayer({
        id: 'wikidata-battles-circle',
        type: 'circle',
        source: 'wikidata-battles',
        layout: { visibility: activeLayersRef.current.battles ? 'visible' : 'none' },
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 2, 4, 6, 6.5],
          'circle-color': '#991b1b',
          'circle-stroke-width': 1.5,
          'circle-stroke-color': '#fca5a5',
          'circle-opacity': 0.9,
        },
      });
      map.addLayer({
        id: 'wikidata-battles-label',
        type: 'symbol',
        source: 'wikidata-battles',
        minzoom: 4.5,
        layout: {
          visibility: activeLayersRef.current.battles ? 'visible' : 'none',
          'text-field': ['get', 'name'],
          'text-font': ['Noto Sans Regular'],
          'text-size': 10,
          'text-offset': [0, 1.1],
          'text-anchor': 'top',
          'text-optional': true,
        },
        paint: {
          'text-color': isDark ? '#fecaca' : '#7f1d1d',
          'text-halo-color': isDark ? '#0a0d13' : '#f4ecd8',
          'text-halo-width': 1.1,
        },
      });
    }

    if (!map.getSource('selected-battle')) {
      map.addSource('selected-battle', { type: 'geojson', data: EMPTY_FC });
      map.addLayer({
        id: 'selected-battle-halo',
        type: 'circle',
        source: 'selected-battle',
        paint: {
          'circle-radius': 15,
          'circle-color': 'rgba(212, 175, 55, 0.22)',
          'circle-stroke-width': 2.5,
          'circle-stroke-color': '#facc15',
        },
      });
    }

    registerAtlasMarkerImages(map);

    if (!map.getSource('historical-capitals')) {
      map.addSource('historical-capitals', { type: 'geojson', data: EMPTY_FC });
      map.addLayer({
        id: 'capitals-symbol',
        type: 'symbol',
        source: 'historical-capitals',
        layout: {
          visibility: activeLayersRef.current.capitals ? 'visible' : 'none',
          'icon-image': 'capital-pin',
          'icon-size': 1.0,
          'icon-allow-overlap': true,
        },
      });
    }

    if (!map.getSource('historical-events')) {
      map.addSource('historical-events', { type: 'geojson', data: EMPTY_FC });
      map.addLayer({
        id: 'events-symbol',
        type: 'symbol',
        source: 'historical-events',
        layout: {
          visibility: activeLayersRef.current.events ? 'visible' : 'none',
          'icon-image': 'event-pin',
          'icon-size': 0.95,
          'icon-allow-overlap': true,
        },
      });
    }

    if (!map.getSource('curated-battles')) {
      map.addSource('curated-battles', { type: 'geojson', data: EMPTY_FC });
      map.addLayer({
        id: 'curated-battles-symbol',
        type: 'symbol',
        source: 'curated-battles',
        layout: {
          visibility: activeLayersRef.current.battles ? 'visible' : 'none',
          'icon-image': 'curated-battle-pin',
          'icon-size': 1.05,
          'icon-allow-overlap': true,
        },
      });
    }
    if (!map.getSource('ancient-civ-pins')) {
      map.addSource('ancient-civ-pins', { type: 'geojson', data: EMPTY_FC });
      map.addLayer({
        id: 'ancient-civ-pins-circle',
        type: 'circle',
        source: 'ancient-civ-pins',
        minzoom: 0,
        maxzoom: 24,
        paint: {
          'circle-radius': ['case', ['boolean', ['get', 'selected'], false], 9, 6.5],
          'circle-color': ['coalesce', ['get', 'color'], '#d4af37'],
          'circle-stroke-width': ['case', ['boolean', ['get', 'selected'], false], 2.5, 1.5],
          'circle-stroke-color': '#fef3c7',
          'circle-opacity': 0.94,
        },
      });
      map.addLayer({
        id: 'ancient-civ-pins-label',
        type: 'symbol',
        source: 'ancient-civ-pins',
        minzoom: 0,
        maxzoom: 24,
        layout: {
          'text-field': ['get', 'name'],
          'text-font': ['Noto Sans Regular'],
          'text-size': 11,
          'text-offset': [0, 1.2],
          'text-anchor': 'top',
          'text-optional': true,
        },
        paint: {
          'text-color': '#fef3c7',
          'text-halo-color': 'rgba(10, 13, 19, 0.9)',
          'text-halo-width': 1.3,
        },
      });
    }
  }, []);

  // Initialize MapLibre GL map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: buildBaseStyle(atlasTheme),
      center: initialCenter ? [initialCenter.lng, initialCenter.lat] : [24, 28],
      zoom: initialCenter?.zoom ?? 2.1,
      minZoom: 1.45,
      maxZoom: 10.5,
      maxPitch: 0,
      renderWorldCopies: false,
      maxBounds: [[-180, -85], [180, 85]],
      attributionControl: { compact: true },
    });

    map.addControl(
      new maplibregl.NavigationControl({ showCompass: true }),
      'bottom-right'
    );

    map.on('error', (e) => {
      console.error('MapLibre error:', e?.error?.message || e);
    });

    map.on('load', () => {
      map.resize();
      addOverlaySourcesAndLayers(map, atlasTheme);
      mapMetricsRef.current.mountCount += 1;
      if (import.meta.env.DEV) {
        (window as unknown as Record<string, unknown>).__CHRONO_MAP__ = map;
        (window as unknown as Record<string, unknown>).__CHRONO_MAP_METRICS__ = mapMetricsRef.current;
      }
      setMapReady(true);
    });

    map.on('mousemove', (e: maplibregl.MapMouseEvent) => {
      const hitLayers = [
        'ancient-civ-pins-circle',
        'curated-battles-symbol',
        'capitals-symbol',
        'events-symbol',
        'ancient-places-clusters',
        'ancient-places-circle',
        'wikidata-battles-circle',
        'curated-fill',
        'cliopatria-fill',
      ].filter((id) => map.getLayer(id));

      const hits = map.queryRenderedFeatures(e.point, { layers: hitLayers });
      if (hits.length > 0) {
        map.getCanvas().style.cursor = 'pointer';
        const top = hits[0];
        if (top.layer.id === 'ancient-civ-pins-circle') {
          const props = top.properties as Record<string, unknown>;
          setHoveredPolityLabel(`${props.name} (${props.dateDisplay || ''})`);
          setHoveredPolityMeta(null);
        } else if (top.layer.id === 'curated-battles-symbol') {
          const title = (top.properties as Record<string, unknown>)?.title;
          setHoveredPolityLabel(typeof title === 'string' ? `⚔ ${title}` : null);
          setHoveredPolityMeta(null);
        } else if (top.layer.id === 'capitals-symbol') {
          const title = (top.properties as Record<string, unknown>)?.title;
          setHoveredPolityLabel(typeof title === 'string' ? title : null);
          setHoveredPolityMeta(null);
        } else if (top.layer.id === 'events-symbol') {
          const title = (top.properties as Record<string, unknown>)?.title;
          setHoveredPolityLabel(typeof title === 'string' ? `★ ${title}` : null);
          setHoveredPolityMeta(null);
        } else if (top.layer.id === 'cliopatria-fill') {
          const props = top.properties as Record<string, unknown>;
          const name = props?.name;
          setHoveredPolityLabel(typeof name === 'string' ? name : null);
          setHoveredPolityMeta(
            typeof name === 'string'
              ? {
                  name,
                  polityId: (props.polityId as string | undefined) || (props.curatedPolityId as string | undefined),
                  wikidataId: props.wikidataId as string | undefined,
                }
              : null
          );
        } else if (top.layer.id === 'ancient-places-clusters') {
          const count = (top.properties as Record<string, unknown>)?.point_count;
          setHoveredPolityLabel(`${count} ancient sites (click to zoom)`);
          setHoveredPolityMeta(null);
        } else if (top.layer.id === 'ancient-places-circle') {
          const title = (top.properties as Record<string, unknown>)?.title;
          setHoveredPolityLabel(typeof title === 'string' ? `Ancient site: ${title}` : null);
          setHoveredPolityMeta(null);
        } else if (top.layer.id === 'wikidata-battles-circle') {
          const props = top.properties as Record<string, unknown>;
          const name = props?.name;
          const yearText = props?.yearText;
          setHoveredPolityLabel(
            typeof name === 'string'
              ? `⚔ ${name}${typeof yearText === 'string' ? ` (${yearText})` : ''}`
              : null
          );
          setHoveredPolityMeta(null);
        } else if (top.layer.id === 'curated-fill') {
          const polityId = (top.properties as Record<string, unknown>)?.polityId as string | undefined;
          const polity = polityId ? POLITIES[polityId] : undefined;
          setHoveredPolityLabel(polity?.name || null);
          setHoveredPolityMeta(polity ? { name: polity.name, polityId: polity.id } : null);
        }
      } else {
        map.getCanvas().style.cursor = '';
        setHoveredPolityLabel(null);
        setHoveredPolityMeta(null);
      }
    });

    map.on('mouseout', () => {
      setHoveredPolityLabel(null);
      setHoveredPolityMeta(null);
      callbacksRef.current.onLeaveTerritory();
    });

    map.on('click', (e: maplibregl.MapMouseEvent) => {
      const point = e.point;
      const bbox: [maplibregl.PointLike, maplibregl.PointLike] = [
        [point.x - 6, point.y - 6],
        [point.x + 6, point.y + 6],
      ];

      // 0. Ancient Civilization Marker click (when overlaid)
      if (map.getLayer('ancient-civ-pins-circle')) {
        const acHits = map.queryRenderedFeatures(bbox, { layers: ['ancient-civ-pins-circle'] });
        if (acHits.length > 0) {
          const cid = (acHits[0].properties as Record<string, unknown>)?.id;
          if (typeof cid === 'string') {
            onSelectAncientCivPinRef.current?.(cid);
            return;
          }
        }
      }

      // 0a. Curated Battle pin click (works seamlessly across wrapped world copies)
      if (map.getLayer('curated-battles-symbol')) {
        const cbHits = map.queryRenderedFeatures(bbox, { layers: ['curated-battles-symbol'] });
        if (cbHits.length > 0) {
          const bid = (cbHits[0].properties as Record<string, unknown>)?.id;
          const found = curatedBattlesRef.current.find((b) => b.id === bid);
          if (found) {
            callbacksRef.current.onSelectBattle(found);
            return;
          }
        }
      }

      // 0b. Historical Capital pin click
      if (map.getLayer('capitals-symbol')) {
        const capHits = map.queryRenderedFeatures(bbox, { layers: ['capitals-symbol'] });
        if (capHits.length > 0) {
          const cid = (capHits[0].properties as Record<string, unknown>)?.id;
          const found = capitalsRef.current.find((c) => c.id === cid);
          if (found) {
            callbacksRef.current.onSelectCapital(found);
            return;
          }
        }
      }

      // 0c. Historical Event pin click
      if (map.getLayer('events-symbol')) {
        const evHits = map.queryRenderedFeatures(bbox, { layers: ['events-symbol'] });
        if (evHits.length > 0) {
          const eid = (evHits[0].properties as Record<string, unknown>)?.id;
          const found = eventsRef.current.find((ev) => ev.id === eid);
          if (found) {
            callbacksRef.current.onSelectEvent(found);
            return;
          }
        }
      }

      // 1a. Cluster click -> zoom in smoothly
      if (map.getLayer('ancient-places-clusters')) {
        const clusterHits = map.queryRenderedFeatures(point, {
          layers: ['ancient-places-clusters'],
        });
        if (clusterHits.length > 0) {
          const coords = (clusterHits[0].geometry as GeoJSON.Point).coordinates as [number, number];
          map.easeTo({ center: coords, zoom: Math.min(map.getZoom() + 2, 8), duration: 600 });
          return;
        }
      }

      // 1b. Ancient Place point click
      if (map.getLayer('ancient-places-circle')) {
        const placeHits = map.queryRenderedFeatures(point, {
          layers: ['ancient-places-circle'],
        });
        if (placeHits.length > 0) {
          const pid = (placeHits[0].properties as Record<string, unknown>)?.id;
          if (typeof pid === 'string') {
            callbacksRef.current.onSelectAncientPlace(pid);
            return;
          }
        }
      }

      // 2. Wikidata Battle click (with 6px hit tolerance around red markers)
      if (map.getLayer('wikidata-battles-circle')) {
        const bbox: [maplibregl.PointLike, maplibregl.PointLike] = [
          [point.x - 6, point.y - 6],
          [point.x + 6, point.y + 6],
        ];
        const battleHits = map.queryRenderedFeatures(bbox, {
          layers: ['wikidata-battles-circle'],
        });
        if (battleHits.length > 0) {
          const bid = (battleHits[0].properties as Record<string, unknown>)?.id;
          const found = wikidataBattlesRef.current.find((b) => b.id === bid);
          if (found) {
            callbacksRef.current.onSelectWikidataBattle(found);
            return;
          }
        }
      }

      // 3. Cliopatria Polity Polygon click
      if (map.getLayer('cliopatria-fill')) {
        const clioHits = map.queryRenderedFeatures(point, {
          layers: ['cliopatria-fill'],
        });
        if (clioHits.length > 0) {
          const props = clioHits[0].properties as unknown as CliopatriaFeatureProps;
          if (props && props.name) {
            callbacksRef.current.onSelectCliopatriaPolity(props);
            return;
          }
        }
      }

      // 4. Curated Territory click
      if (map.getLayer('curated-fill')) {
        const curHits = map.queryRenderedFeatures(point, {
          layers: ['curated-fill'],
        });
        if (curHits.length > 0) {
          const pid = (curHits[0].properties as Record<string, unknown>)?.polityId;
          if (typeof pid === 'string' && POLITIES[pid]) {
            callbacksRef.current.onSelectTerritory(POLITIES[pid]);
            return;
          }
        }
      }

      // 4b. Ancient Roads / Aqueducts / Canals / Waterways / CShapes Borders click
      const geoClickLayers = [
        'awmc-infra-line',
        'awmc-roads-line',
        'awmc-waterways-fill',
        'cshapes-fill',
      ].filter((id) => map.getLayer(id));
      if (geoClickLayers.length > 0 && callbacksRef.current.onSelectGeoFeature) {
        const geoBox: [maplibregl.PointLike, maplibregl.PointLike] = [
          [point.x - 5, point.y - 5],
          [point.x + 5, point.y + 5],
        ];
        const geoHits = map.queryRenderedFeatures(geoBox, { layers: geoClickLayers });
        if (geoHits.length > 0) {
          const p = (geoHits[0].properties || {}) as Record<string, unknown>;
          const lid = geoHits[0].layer.id;
          callbacksRef.current.onSelectGeoFeature({
            id: String(p.id || lid),
            name: String(p.name || 'Historical Geographic Feature'),
            kind:
              lid === 'cshapes-fill'
                ? 'cshapes_border'
                : String(p.kind || (lid === 'awmc-roads-line' ? 'ancient_road' : 'geographic_feature')),
            classification: p.classification ? String(p.classification) : undefined,
            timeperiod: p.timeperiod ? String(p.timeperiod) : undefined,
            fromYear: typeof p.fromYear === 'number' ? p.fromYear : undefined,
            toYear: typeof p.toYear === 'number' ? p.toYear : undefined,
            capitalName: p.capitalName ? String(p.capitalName) : undefined,
            areaKm2: typeof p.areaKm2 === 'number' ? p.areaKm2 : undefined,
            source: String(p.source || p.origin || 'Historical GIS Dataset'),
            license: String(p.license || 'See Source Registry'),
            notes: p.notes ? String(p.notes) : undefined,
          });
          return;
        }
      }

      // 5. Empty location click -> "Who controlled this location?"
      callbacksRef.current.onMapClickCoordinates(e.lngLat.lat, e.lngLat.lng);
    });

    const onResize = () => map.resize();
    window.addEventListener('resize', onResize);
    mapRef.current = map;

    return () => {
      window.removeEventListener('resize', onResize);
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch basemap theme cleanly in-place via paint properties (instantaneous, preserves loaded GeoJSON tiles)
  const prevThemeRef = useRef<AtlasBasemapTheme>(atlasTheme);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || prevThemeRef.current === atlasTheme) return;
    prevThemeRef.current = atlasTheme;

    const isDark = atlasTheme === 'dark';
    const palette =
      atlasTheme === 'dark'
        ? {
            sea: '#0b1018',
            land: '#161e2b',
            coastline: '#33465e',
            river: '#213247',
            grid: 'rgba(148, 163, 184, 0.08)',
          }
        : atlasTheme === 'sepia'
        ? {
            sea: '#d8ceb8',
            land: '#e8dec5',
            coastline: '#8d7b60',
            river: '#a8997e',
            grid: 'rgba(100, 71, 44, 0.12)',
          }
        : {
            sea: PAPER.sea,
            land: PAPER.land,
            coastline: PAPER.coastline,
            river: PAPER.river,
            grid: 'rgba(80, 68, 48, 0.11)',
          };

    if (map.getLayer('bg-sea')) map.setPaintProperty('bg-sea', 'background-color', palette.sea);
    if (map.getLayer('graticule-lines')) map.setPaintProperty('graticule-lines', 'line-color', palette.grid);
    if (map.getLayer('ne-land-fill')) map.setPaintProperty('ne-land-fill', 'fill-color', palette.land);
    if (map.getLayer('ne-lakes-fill')) {
      map.setPaintProperty('ne-lakes-fill', 'fill-color', palette.sea);
      map.setPaintProperty('ne-lakes-fill', 'fill-outline-color', palette.coastline);
    }
    if (map.getLayer('ne-rivers-line')) map.setPaintProperty('ne-rivers-line', 'line-color', palette.river);
    if (map.getLayer('ne-coastline')) map.setPaintProperty('ne-coastline', 'line-color', palette.coastline);
    if (map.getLayer('modern-borders-line')) {
      map.setPaintProperty('modern-borders-line', 'line-color', isDark ? '#38bdf8' : '#3e5e75');
    }
    if (map.getLayer('cliopatria-fill')) {
      map.setPaintProperty('cliopatria-fill', 'fill-opacity', isDark ? 0.52 : 0.68);
    }
    if (map.getLayer('cliopatria-label')) {
      map.setPaintProperty('cliopatria-label', 'text-color', isDark ? '#f4ede0' : 'rgba(54, 45, 33, 0.9)');
      map.setPaintProperty(
        'cliopatria-label',
        'text-halo-color',
        isDark ? 'rgba(10, 13, 19, 0.85)' : 'rgba(235, 227, 207, 0.88)'
      );
    }
    if (map.getLayer('ancient-places-clusters')) {
      map.setPaintProperty('ancient-places-clusters', 'circle-stroke-color', isDark ? '#0a0d13' : '#f4ecd8');
    }
    if (map.getLayer('ancient-places-circle')) {
      map.setPaintProperty('ancient-places-circle', 'circle-stroke-color', isDark ? '#0a0d13' : '#f4ecd8');
    }
    if (map.getLayer('ancient-places-label')) {
      map.setPaintProperty('ancient-places-label', 'text-color', isDark ? '#fde68a' : '#523a26');
      map.setPaintProperty(
        'ancient-places-label',
        'text-halo-color',
        isDark ? 'rgba(10,13,19,0.85)' : 'rgba(244,236,216,0.9)'
      );
    }
    if (map.getLayer('wikidata-battles-label')) {
      map.setPaintProperty('wikidata-battles-label', 'text-color', isDark ? '#fecaca' : '#7f1d1d');
      map.setPaintProperty('wikidata-battles-label', 'text-halo-color', isDark ? '#0a0d13' : '#f4ecd8');
    }
  }, [atlasTheme, mapReady]);

  // FlyTo animation
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !flyToCoords) return;
    map.flyTo({
      center: [flyToCoords.coords[1], flyToCoords.coords[0]] as LngLatLike,
      zoom: Math.max(1.8, Math.min(9.5, flyToCoords.zoom)),
      duration: 1400,
      curve: 1.35,
      essential: true,
    });
  }, [flyToCoords, mapReady]);

  // Highlight selected battle marker on map
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const src = map.getSource('selected-battle') as maplibregl.GeoJSONSource | undefined;
    if (!src) return;
    if (!selectedBattleCoords) {
      src.setData(EMPTY_FC);
      return;
    }
    src.setData({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'Point',
            coordinates: [selectedBattleCoords[1], selectedBattleCoords[0]],
          },
        },
      ],
    });
  }, [selectedBattleCoords, mapReady]);

  // Layer visibility toggles
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const setVis = (layerId: string, visible: boolean) => {
      if (map.getLayer(layerId)) {
        map.setLayoutProperty(layerId, 'visibility', visible ? 'visible' : 'none');
      }
    };
    setVis('cliopatria-fill', activeLayers.territories);
    setVis('cliopatria-selected-fill', activeLayers.territories);
    setVis('curated-fill', activeLayers.territories);
    setVis('cliopatria-line', activeLayers.borders || activeLayers.territories);
    setVis('cliopatria-selected-line', activeLayers.borders || activeLayers.territories);
    setVis('cliopatria-label', activeLayers.borders || activeLayers.territories);
    setVis('curated-line', activeLayers.borders || activeLayers.territories);
    setVis('capitals-symbol', activeLayers.capitals);
    setVis('events-symbol', activeLayers.events);
    setVis('curated-battles-symbol', activeLayers.battles);
    setVis('ancient-places-clusters', activeLayers.ancientPlaces);
    setVis('ancient-places-cluster-count', activeLayers.ancientPlaces);
    setVis('ancient-places-circle', activeLayers.ancientPlaces);
    setVis('ancient-places-label', activeLayers.ancientPlaces);
    setVis('wikidata-battles-circle', activeLayers.battles);
    setVis('wikidata-battles-label', activeLayers.battles);
    setVis('campaigns-line', activeLayers.campaigns);
    setVis('modern-borders-line', activeLayers.modernBorders);
    setVis('awmc-roads-line', Boolean(activeLayers.ancientRoads));
    setVis('awmc-infra-line', Boolean(activeLayers.aqueductsCanals));
    setVis('awmc-waterways-fill', Boolean(activeLayers.inlandWaterways));
    setVis('cshapes-fill', Boolean(activeLayers.cshapesBorders));
    setVis('cshapes-line', Boolean(activeLayers.cshapesBorders));
  }, [activeLayers, mapReady]);

  // Lazy-load AWMC Roads once when enabled
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !activeLayers.ancientRoads || awmcRoadsLoadedRef.current) return;
    awmcRoadsLoadedRef.current = true;
    loadAwmcRoadsGeoJson()
      .then((fc) => {
        const src = map.getSource('awmc-roads') as maplibregl.GeoJSONSource | undefined;
        src?.setData(fc);
      })
      .catch(() => {
        awmcRoadsLoadedRef.current = false;
      });
  }, [activeLayers.ancientRoads, mapReady]);

  // Lazy-load AWMC Aqueducts & Canals once when enabled
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !activeLayers.aqueductsCanals || awmcInfraLoadedRef.current) return;
    awmcInfraLoadedRef.current = true;
    loadAwmcAqueductsCanalsGeoJson()
      .then((fc) => {
        const src = map.getSource('awmc-infra') as maplibregl.GeoJSONSource | undefined;
        src?.setData(fc);
      })
      .catch(() => {
        awmcInfraLoadedRef.current = false;
      });
  }, [activeLayers.aqueductsCanals, mapReady]);

  // Lazy-load AWMC Inland Water & Marshes once when enabled
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !activeLayers.inlandWaterways || awmcWaterLoadedRef.current) return;
    awmcWaterLoadedRef.current = true;
    loadAwmcWaterwaysGeoJson()
      .then((fc) => {
        const src = map.getSource('awmc-waterways') as maplibregl.GeoJSONSource | undefined;
        src?.setData(fc);
      })
      .catch(() => {
        awmcWaterLoadedRef.current = false;
      });
  }, [activeLayers.inlandWaterways, mapReady]);

  // Lazy-load & year-filter CShapes 2.0 Borders (1886–2019 CE, CC BY-NC-SA 4.0)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !activeLayers.cshapesBorders) return;

    const applyFilter = (fc: GeoJSON.FeatureCollection) => {
      const targetY = snapshot.year;
      const filtered = fc.features.filter((f) => {
        const p = f.properties as { fromYear?: number; toYear?: number } | null;
        if (!p) return false;
        return targetY >= (p.fromYear ?? 1886) && targetY <= (p.toYear ?? 2019);
      });
      const src = map.getSource('cshapes-borders') as maplibregl.GeoJSONSource | undefined;
      src?.setData({ type: 'FeatureCollection', features: filtered });
    };

    if (cshapesRawRef.current) {
      applyFilter(cshapesRawRef.current);
      return;
    }

    loadCShapesBordersGeoJson().then((fc) => {
      cshapesRawRef.current = fc;
      applyFilter(fc);
    });
  }, [activeLayers.cshapesBorders, snapshot.year, mapReady]);

  // Lazy-load Modern Reference Borders once when enabled
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !activeLayers.modernBorders || modernLoadedRef.current) return;
    modernLoadedRef.current = true;
    loadModernCountriesGeoJson()
      .then((fc) => {
        const src = map.getSource('modern-borders') as maplibregl.GeoJSONSource | undefined;
        src?.setData(fc);
      })
      .catch((err) => {
        modernLoadedRef.current = false;
        console.error('Failed to load modern borders:', err);
      });
  }, [activeLayers.modernBorders, mapReady]);

  // Lazy-load Pleiades Ancient Cities & Places once when enabled
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !activeLayers.ancientPlaces || pleiadesLoadedRef.current) return;
    pleiadesLoadedRef.current = true;
    loadPleiadesGeoJson()
      .then((fc) => {
        const src = map.getSource('ancient-places') as maplibregl.GeoJSONSource | undefined;
        src?.setData(fc);
      })
      .catch((err) => {
        pleiadesLoadedRef.current = false;
        console.error('Failed to load Pleiades ancient places:', err);
      });
  }, [activeLayers.ancientPlaces, mapReady]);

  // Store latest Cliopatria raw features for the current year so selection & deduplication update synchronously
  const clioResultRef = useRef<{
    year: number;
    features: GeoJSON.Feature<GeoJSON.Polygon | GeoJSON.MultiPolygon, CliopatriaFeatureProps>[];
  } | null>(null);

  const computeClioSig = (
    features: GeoJSON.Feature<GeoJSON.Polygon | GeoJSON.MultiPolygon, CliopatriaFeatureProps>[]
  ) => features.map((f) => `${f.properties.id}:${f.properties.fromYear}:${f.properties.toYear}`).join('|');

  const syncCuratedTerritoriesToMap = useCallback(
    (
      map: MLMap,
      clioFeatures: GeoJSON.Feature<GeoJSON.Polygon | GeoJSON.MultiPolygon, CliopatriaFeatureProps>[]
    ) => {
      const curatedSrc = map.getSource('curated-territories') as
        | maplibregl.GeoJSONSource
        | undefined;
      if (!curatedSrc) return;

      if (!activeLayers.territories && !activeLayers.borders) {
        if (lastAppliedCuratedSigRef.current !== 'off') {
          curatedSrc.setData(EMPTY_FC);
          lastAppliedCuratedSigRef.current = 'off';
        }
        return;
      }

      const clioPolityIds = new Set<string>();
      const clioLowerNames: string[] = [];
      for (const cf of clioFeatures) {
        if (cf.properties.curatedPolityId) clioPolityIds.add(cf.properties.curatedPolityId);
        if (cf.properties.name) clioLowerNames.push(cf.properties.name.toLowerCase());
      }

      const curatedFeatures: GeoJSON.Feature[] = [];
      for (const terr of snapshot.territories) {
        const polity = POLITIES[terr.polityId];
        if (!polity) continue;
        const isSelected = selectedEntityId === polity.id;
        const lowerPolityName = polity.name.toLowerCase().replace(/\s+empire$|\s+dynasty$/i, '');
        const hasNameOverlap = clioLowerNames.some((n) => n.includes(lowerPolityName));

        // Never paint a conflicting curated polygon on top of a Cliopatria polity (even when selected)
        if (clioPolityIds.has(terr.polityId) || hasNameOverlap) {
          continue;
        }
        if (clioLowerNames.length > 0 && !isSelected) {
          continue;
        }
        if (!isSelected && terr.controlType === 'core') {
          continue;
        }

        curatedFeatures.push({
          type: 'Feature',
          properties: {
            id: terr.id,
            polityId: terr.polityId,
            fillColor: polity.color,
            strokeColor: isSelected ? '#d4af37' : polity.color,
            fillOpacity: terr.controlType === 'core' ? 0.14 : 0.22,
            strokeWidth: isSelected ? 2.8 : 1.2,
          },
          geometry: terr.geometry as GeoJSON.Geometry,
        });
      }

      const curSig = `${selectedEntityId || ''}:${curatedFeatures.map((f) => f.properties?.id).join(',')}`;
      if (curSig === lastAppliedCuratedSigRef.current) return;
      lastAppliedCuratedSigRef.current = curSig;
      mapMetricsRef.current.curatedSetDataCount += 1;
      curatedSrc.setData({ type: 'FeatureCollection', features: curatedFeatures });
    },
    [activeLayers.territories, activeLayers.borders, snapshot.territories, selectedEntityId]
  );

  const applyCliopatriaFeaturesToMap = useCallback(
    (
      map: MLMap,
      features: GeoJSON.Feature<GeoJSON.Polygon | GeoJSON.MultiPolygon, CliopatriaFeatureProps>[],
      sig: string
    ) => {
      const src = map.getSource('cliopatria-territories') as
        | maplibregl.GeoJSONSource
        | undefined;
      if (!src) return;

      if (sig === lastAppliedClioSigRef.current) {
        mapMetricsRef.current.skippedClioUpdates += 1;
        return;
      }
      lastAppliedClioSigRef.current = sig;
      mapMetricsRef.current.clioSetDataCount += 1;

      const styledFeatures = features.map((f) => ({
        ...f,
        properties: {
          ...f.properties,
          fillColor: f.properties.fillColor || colorForName(f.properties.name),
          inkColor: f.properties.inkColor || inkForName(f.properties.name),
        },
      }));
      src.setData({ type: 'FeatureCollection', features: styledFeatures });

      // Build clean label anchors per polity + regional anchors for vast empires so zoom-in stays labeled
      const labelSrc = map.getSource('cliopatria-labels') as
        | maplibregl.GeoJSONSource
        | undefined;
      if (labelSrc) {
        const labelFeatures: GeoJSON.Feature[] = [];
        const seenNames = new Set<string>();
        for (const f of styledFeatures) {
          const area = f.properties.areaKm2 ?? 0;
          if (area <= 4000 && styledFeatures.length > 40) continue;
          const nmKey = (f.properties.name || '').toLowerCase();
          if (seenNames.has(nmKey)) continue;
          seenNames.add(nmKey);
          const anchors =
            area > 600000
              ? getGeoPolygonSampleAnchors(f.geometry, 3)
              : (() => {
                  const c = getGeoPolygonCentroid(f.geometry);
                  return c ? [c] : [];
                })();
          anchors.forEach((pt, idx) => {
            labelFeatures.push({
              type: 'Feature',
              properties: {
                id: idx === 0 ? f.properties.id : `${f.properties.id}_p${idx}`,
                name: f.properties.name,
                areaKm2: idx === 0 ? area : Math.round(area * 0.4),
              },
              geometry: { type: 'Point', coordinates: [pt[1], pt[0]] },
            });
          });
        }
        labelSrc.setData({ type: 'FeatureCollection', features: labelFeatures });
      }
    },
    []
  );

  // Sync optional Ancient Civilization Markers on 2D Atlas
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const src = map.getSource('ancient-civ-pins') as maplibregl.GeoJSONSource | undefined;
    if (!src) return;
    if (!ancientCivPins || ancientCivPins.length === 0) {
      src.setData(EMPTY_FC);
      return;
    }
    src.setData({
      type: 'FeatureCollection',
      features: ancientCivPins.map((civ) => ({
        type: 'Feature',
        properties: {
          id: civ.id,
          name: civ.name,
          color: civ.color,
          dateDisplay: civ.dateDisplay,
          selected: Boolean(civ.selected),
        },
        geometry: {
          type: 'Point',
          coordinates: [civ.coords[1], civ.coords[0]],
        },
      })),
    });
  }, [ancientCivPins, mapReady]);

  // Load Cliopatria territories cleanly with synchronous cache hits (zero flash / zero reload on same-interval 1-year steps)
  const territoryOverlayActive = activeLayers.territories || activeLayers.borders;

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    mapMetricsRef.current.lastYear = snapshot.year;

    if (!territoryOverlayActive) {
      if (lastAppliedClioSigRef.current !== '') {
        const clioSrc = map.getSource('cliopatria-territories') as maplibregl.GeoJSONSource | undefined;
        const lblSrc = map.getSource('cliopatria-labels') as maplibregl.GeoJSONSource | undefined;
        clioSrc?.setData(EMPTY_FC);
        lblSrc?.setData(EMPTY_FC);
        lastAppliedClioSigRef.current = '';
      }
      clioResultRef.current = null;
      syncCuratedTerritoriesToMap(map, []);
      setLoadingBorders(false);
      return;
    }

    preloadCliopatriaErasOnIdle(snapshot.year);

    const applyResult = (result: {
      features: GeoJSON.Feature<GeoJSON.Polygon | GeoJSON.MultiPolygon, CliopatriaFeatureProps>[];
      snapshotSourceYear: number;
      isApproximate: boolean;
    }) => {
      const sig = computeClioSig(result.features);
      clioResultRef.current = { year: snapshot.year, features: result.features };
      applyCliopatriaFeaturesToMap(map, result.features, sig);
      syncCuratedTerritoriesToMap(map, result.features);
      callbacksRef.current.onSnapshotStatus?.({
        activeCount: result.features.length,
        snapshotSourceYear: result.snapshotSourceYear,
        isApproximate: result.isApproximate,
      });
    };

    const cached = peekCachedCliopatriaTerritories(snapshot.year);
    if (cached) {
      requestSeqRef.current += 1;
      applyResult(cached);
      setLoadingBorders(false);
      return;
    }

    const seq = ++requestSeqRef.current;
    let settled = false;
    const loadTimer = window.setTimeout(() => {
      if (!settled && seq === requestSeqRef.current) setLoadingBorders(true);
    }, 650);

    loadCliopatriaTerritoriesForYear(snapshot.year)
      .then((result) => {
        if (seq !== requestSeqRef.current) return;
        settled = true;
        applyResult(result);
      })
      .catch((err) => console.error('Failed to load Cliopatria territories:', err))
      .finally(() => {
        settled = true;
        window.clearTimeout(loadTimer);
        if (seq === requestSeqRef.current) setLoadingBorders(false);
      });

    return () => {
      settled = true;
      window.clearTimeout(loadTimer);
    };
  }, [
    snapshot.year,
    mapReady,
    territoryOverlayActive,
    applyCliopatriaFeaturesToMap,
    syncCuratedTerritoriesToMap,
  ]);

  // Synchronously restyle selected entity filter & fallback curated polygons (zero GeoJSON wipe)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const applyFilter = (layerId: string) => {
      if (!map.getLayer(layerId)) return;
      if (selectedEntityId) {
        const curated = POLITIES[selectedEntityId];
        if (curated) {
          const coreName = curated.name
            .toLowerCase()
            .replace(/\s+empire$|\s+dynasty$/i, '');
          map.setFilter(layerId, [
            'any',
            ['==', ['get', 'curatedPolityId'], selectedEntityId],
            ['==', ['get', 'id'], selectedEntityId],
            ['in', coreName, ['downcase', ['coalesce', ['get', 'name'], '']]],
          ]);
        } else {
          map.setFilter(layerId, [
            'any',
            ['==', ['get', 'id'], selectedEntityId],
            ['==', ['get', 'polityId'], selectedEntityId],
          ]);
        }
      } else {
        map.setFilter(layerId, ['==', ['get', 'curatedPolityId'], '__none__']);
      }
    };
    applyFilter('cliopatria-selected-fill');
    applyFilter('cliopatria-selected-line');
    syncCuratedTerritoriesToMap(map, clioResultRef.current?.features || []);
  }, [mapReady, selectedEntityId, syncCuratedTerritoriesToMap]);

  // Update Campaigns & Wikidata Battles for current year
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const campaignSrc = map.getSource('campaigns') as maplibregl.GeoJSONSource | undefined;
    if (campaignSrc) {
      const campaignFeatures: GeoJSON.Feature[] = [];
      if (activeLayers.campaigns) {
        for (const war of snapshot.activeWars) {
          for (const vec of war.campaignMapVectors || []) {
            campaignFeatures.push({
              type: 'Feature',
              properties: { label: vec.label, warId: war.id },
              geometry: {
                type: 'LineString',
                coordinates: vec.points.map(([lat, lng]) => [lng, lat]),
              },
            });
          }
        }
      }
      campaignSrc.setData({ type: 'FeatureCollection', features: campaignFeatures });
    }

    if (activeLayers.battles) {
      loadWikidataBattles()
        .then((allBattles) => {
          wikidataBattlesRef.current = allBattles;
          const curatedNames = new Set(
            snapshot.activeBattles.map((b) => b.name.toLowerCase())
          );
          const matching = getIndexedWikidataBattlesForYear(allBattles, snapshot.year, 2)
            .filter((b) => !curatedNames.has(b.name.toLowerCase()))
            .sort((a, b) => (b.sitelinks ?? 0) - (a.sitelinks ?? 0))
            .slice(0, 120);

          // Deterministic micro-offset when multiple active-window battles share identical coordinates
          // (keeps simultaneous neighboring battles individually clickable without mutating true archive coords)
          const coordUsage = new Map<string, number>();
          for (const cb of snapshot.activeBattles) {
            const k = `${cb.coordinates[0].toFixed(3)},${cb.coordinates[1].toFixed(3)}`;
            coordUsage.set(k, (coordUsage.get(k) ?? 0) + 1);
          }

          const src = map.getSource('wikidata-battles') as
            | maplibregl.GeoJSONSource
            | undefined;
          src?.setData({
            type: 'FeatureCollection',
            features: matching.map((b) => {
              const rawLat = b.coordinates[0];
              const rawLng = b.coordinates[1];
              const k = `${rawLat.toFixed(3)},${rawLng.toFixed(3)}`;
              const slot = coordUsage.get(k) ?? 0;
              coordUsage.set(k, slot + 1);
              let dispLat = rawLat;
              let dispLng = rawLng;
              if (slot > 0) {
                const angle = slot * 2.39996; // Golden angle spread around shared coord
                const radius = 0.055 * (1 + Math.floor((slot - 1) / 6) * 0.65);
                dispLat = rawLat + Math.sin(angle) * radius;
                dispLng = rawLng + Math.cos(angle) * radius;
              }
              return {
                type: 'Feature',
                properties: {
                  id: b.id,
                  name: b.name,
                  yearText: b.yearText,
                  outcome: b.winningSide
                    ? `${b.winningSide} (${b.outcomeValue || 'Victory'})`
                    : b.outcomeSummary || '',
                },
                geometry: {
                  type: 'Point',
                  coordinates: [dispLng, dispLat],
                },
              };
            }),
          });
        })
        .catch((err) => console.error('Failed to load Wikidata battles:', err));
    }
  }, [
    snapshot.year,
    snapshot.activeWars,
    snapshot.activeBattles,
    activeLayers.campaigns,
    activeLayers.battles,
    mapReady,
  ]);

  // Update Native WebGL Marker Sources for Curated Battles, Events, and Verified Capitals (wraps infinitely across world copies)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    capitalsRef.current = snapshot.activeCapitals.map((c) => c.capital);
    eventsRef.current = snapshot.activeEvents;
    curatedBattlesRef.current = snapshot.activeBattles;

    const capSrc = map.getSource('historical-capitals') as maplibregl.GeoJSONSource | undefined;
    capSrc?.setData({
      type: 'FeatureCollection',
      features: activeLayers.capitals
        ? snapshot.activeCapitals.map((capItem) => ({
            type: 'Feature',
            properties: {
              id: capItem.capital.id,
              title: `${capItem.ancientName} — Capital of ${POLITIES[capItem.polityId]?.name || 'Realm'}`,
            },
            geometry: {
              type: 'Point',
              coordinates: [capItem.capital.coordinates[1], capItem.capital.coordinates[0]],
            },
          }))
        : [],
    });

    const evSrc = map.getSource('historical-events') as maplibregl.GeoJSONSource | undefined;
    evSrc?.setData({
      type: 'FeatureCollection',
      features: activeLayers.events
        ? snapshot.activeEvents
            .filter((ev) => Boolean(ev.coordinates))
            .map((ev) => ({
              type: 'Feature',
              properties: {
                id: ev.id,
                title: `${ev.name} (${ev.dateString})`,
              },
              geometry: {
                type: 'Point',
                coordinates: [ev.coordinates![1], ev.coordinates![0]],
              },
            }))
        : [],
    });

    const cbSrc = map.getSource('curated-battles') as maplibregl.GeoJSONSource | undefined;
    cbSrc?.setData({
      type: 'FeatureCollection',
      features: activeLayers.battles
        ? snapshot.activeBattles.map((b) => ({
            type: 'Feature',
            properties: {
              id: b.id,
              title: `${b.name} (${b.dateString})`,
            },
            geometry: {
              type: 'Point',
              coordinates: [b.coordinates[1], b.coordinates[0]],
            },
          }))
        : [],
    });
  }, [
    snapshot.activeCapitals,
    snapshot.activeEvents,
    snapshot.activeBattles,
    activeLayers.capitals,
    activeLayers.events,
    activeLayers.battles,
    mapReady,
  ]);

  return (
    <div
      className="relative w-full h-full overflow-hidden"
      style={{ overscrollBehavior: 'contain', touchAction: 'none' }}
      onMouseLeave={onLeaveTerritory}
    >
      <div ref={containerRef} className="absolute inset-0 w-full h-full" />

      {hoveredPolityLabel && (
        <div className="pointer-events-none absolute top-3 left-3 z-20 px-3 py-1.5 rounded-lg bg-charcoal-950/90 border border-gold/40 text-xs font-serif text-parchment-100 shadow-lg flex items-center gap-2">
          {hoveredPolityMeta && (
            <PolityFlagEmblem
              polityName={hoveredPolityMeta.name}
              polityId={hoveredPolityMeta.polityId}
              wikidataId={hoveredPolityMeta.wikidataId}
              year={snapshot.year}
              size="sm"
            />
          )}
          <span>{hoveredPolityLabel}</span>
        </div>
      )}

      {loadingBorders && (
        <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-charcoal-950/90 border border-gold/40 text-[11px] font-serif text-gold shadow-lg">
          Drawing Cliopatria borders for {astroToYearString(snapshot.year)}…
        </div>
      )}
    </div>
  );
};
