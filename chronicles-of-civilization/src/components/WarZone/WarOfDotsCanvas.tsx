import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BattleObjective,
  CombatVector,
  PlacedDivision,
  Point2D,
  SideId,
  SimulationSnapshot,
  TerrainFeature,
  TerrainType,
} from '../../types/warzone';
import { getUnitById } from '../../data/warzoneUnits';
import { MAP_HEIGHT, MAP_WIDTH } from '../../data/warzoneScenarios';
import {
  FIELD_COLS,
  FIELD_ROWS,
  isPointInNavigableWater,
  validateDivisionPlacement,
} from '../../services/warSimulationEngine';
import { drawUnitTokenGlyph } from './UnitSprite';
import type { DragUnitPayload } from './UnitInventoryPanel';
import type { PathInteractionState } from './three/WarZone3DViewport';
import { Clock, LocateFixed, ZoomIn, ZoomOut } from 'lucide-react';
import {
  createSharedSimulationClock,
  formatSimulatedClockLabel,
  getSimulatedDayHour,
  SharedSimulationClock,
} from '../../utils/battleClock';
import {
  interpolateBattleSnapshots,
  LiveSnapshotInterpolator,
} from '../../utils/battleInterpolation';
import { createMutableEnvSnapshot, evaluateEnvironmentTimeLapse } from './three/environmentTimeLapse';

interface DropPreviewState {
  x: number;
  y: number;
  valid: boolean;
  reason: string;
  unitTypeId: string;
  side: SideId;
  quantity: number;
}

interface MarqueeRect {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

export interface WarOfDotsCanvasProps {
  primaryTerrain: TerrainType;
  terrainFeatures: TerrainFeature[];
  objectives: BattleObjective[];
  divisions: PlacedDivision[];
  territoryField: number[];
  vectors?: CombatVector[];
  selectedDivisionId?: string | null;
  selectedDivisionIds?: string[];
  interactive?: boolean;
  interactionMode?: 'move' | 'draw_path' | 'select_box';
  onSelectDivision?: (divisionId: string | null) => void;
  onSelectDivisions?: (divisionIds: string[]) => void;
  onMoveDivision?: (divisionId: string, x: number, y: number) => void;
  onMoveDivisions?: (moves: Array<{ id: string; x: number; y: number }>) => void;
  onSetDivisionWaypoints?: (divisionId: string, waypoints: Point2D[]) => void;
  /** Drag-and-drop deployment from Military Inventory */
  draggedUnitPayload?: DragUnitPayload | null;
  onDropUnit?: (unitTypeId: string, side: SideId, quantity: number, x: number, y: number) => void;
  onPlacementRejected?: (reason: string) => void;
  /** Smooth 60 FPS continuous interpolation props */
  playbackSnapshots?: SimulationSnapshot[];
  playbackTurn?: number;
  isPlaying?: boolean;
  playbackSpeed?: number;
  onPlaybackTurnChange?: (turn: number) => void;
  onPlaybackComplete?: () => void;
  sharedClockRef?: React.MutableRefObject<SharedSimulationClock>;
}

const BASE_GROUND_COLOR: Record<TerrainType, string> = {
  plains: '#9db178',
  hills: '#b4a36e',
  mountains: '#8c877c',
  forest: '#6b8554',
  river_crossing: '#8eab75',
  desert: '#d5b27c',
  coastal: '#c4ba88',
  fortified_city: '#a4987e',
  mountain_pass: '#99927c',
};

const GROUND_PALETTES: Record<
  TerrainType,
  { base: string; patchA: string; patchB: string; speckleDark: string; speckleLight: string; mode: 'grass' | 'sand' | 'rock' | 'earth' }
> = {
  plains: { base: '#9bb074', patchA: '#8da367', patchB: '#acba80', speckleDark: 'rgba(63,82,36,0.22)', speckleLight: 'rgba(218,225,172,0.18)', mode: 'grass' },
  hills: { base: '#b2a26b', patchA: '#a08f59', patchB: '#c2b27a', speckleDark: 'rgba(84,70,38,0.24)', speckleLight: 'rgba(229,213,165,0.20)', mode: 'grass' },
  mountains: { base: '#8a857b', patchA: '#78736a', patchB: '#9e998e', speckleDark: 'rgba(42,40,36,0.32)', speckleLight: 'rgba(224,220,210,0.22)', mode: 'rock' },
  forest: { base: '#698353', patchA: '#5b7546', patchB: '#7a9461', speckleDark: 'rgba(32,56,28,0.28)', speckleLight: 'rgba(164,190,128,0.18)', mode: 'grass' },
  river_crossing: { base: '#8aa770', patchA: '#7a9761', patchB: '#9bb57d', speckleDark: 'rgba(54,79,40,0.22)', speckleLight: 'rgba(208,221,164,0.18)', mode: 'grass' },
  desert: { base: '#d6b37d', patchA: '#c7a069', patchB: '#e3c390', speckleDark: 'rgba(130,86,38,0.20)', speckleLight: 'rgba(252,238,208,0.24)', mode: 'sand' },
  coastal: { base: '#c2b786', patchA: '#b4a774', patchB: '#d2c897', speckleDark: 'rgba(102,90,52,0.20)', speckleLight: 'rgba(244,234,196,0.22)', mode: 'sand' },
  fortified_city: { base: '#a69a7f', patchA: '#94886e', patchB: '#b5aa8f', speckleDark: 'rgba(66,58,44,0.24)', speckleLight: 'rgba(228,220,198,0.20)', mode: 'earth' },
  mountain_pass: { base: '#99927b', patchA: '#86806b', patchB: '#aca48c', speckleDark: 'rgba(56,52,42,0.28)', speckleLight: 'rgba(222,216,198,0.20)', mode: 'rock' },
};

const cachedGroundTiles = new Map<TerrainType, HTMLCanvasElement>();

function getGroundTileCanvas(terrain: TerrainType): HTMLCanvasElement {
  const existing = cachedGroundTiles.get(terrain);
  if (existing) return existing;

  const tile = document.createElement('canvas');
  tile.width = 160;
  tile.height = 160;
  const tctx = tile.getContext('2d');
  if (tctx) {
    const pal = GROUND_PALETTES[terrain] || GROUND_PALETTES.plains;
    tctx.fillStyle = pal.base;
    tctx.fillRect(0, 0, 160, 160);

    // Deterministic organic earth/turf patches (tiles seamlessly via modulo wrap)
    let seed = terrain.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 17);
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let i = 0; i < 28; i++) {
      const px = rand() * 160;
      const py = rand() * 160;
      const rad = 10 + rand() * 18;
      tctx.fillStyle = i % 2 === 0 ? pal.patchA : pal.patchB;
      tctx.globalAlpha = 0.28;
      for (const ox of [-160, 0, 160]) {
        for (const oy of [-160, 0, 160]) {
          if (px + ox + rad < 0 || px + ox - rad > 160 || py + oy + rad < 0 || py + oy - rad > 160) continue;
          tctx.beginPath();
          tctx.arc(px + ox, py + oy, rad, 0, Math.PI * 2);
          tctx.fill();
        }
      }
    }

    tctx.globalAlpha = 1;
    if (pal.mode === 'sand') {
      // Subtle wind-blown desert ripples
      tctx.strokeStyle = pal.speckleDark;
      tctx.lineWidth = 1.1;
      for (let r = 8; r < 160; r += 22) {
        tctx.beginPath();
        tctx.moveTo(0, r);
        tctx.bezierCurveTo(45, r - 4, 115, r + 4, 160, r);
        tctx.stroke();
      }
    }

    // Fine grass blades, pebbles, or rocky grit
    for (let i = 0; i < 140; i++) {
      const gx = rand() * 160;
      const gy = rand() * 160;
      tctx.fillStyle = i % 3 === 0 ? pal.speckleLight : pal.speckleDark;
      if (pal.mode === 'grass' && i % 2 === 0) {
        tctx.fillRect(gx, gy, 1.3, 3.6);
        tctx.fillRect(gx + 2.2, gy + 0.5, 1.2, 3.0);
      } else if (pal.mode === 'rock' || pal.mode === 'earth') {
        tctx.fillRect(gx, gy, 2.4 + rand() * 2.4, 1.8 + rand() * 1.8);
      } else {
        tctx.fillRect(gx, gy, 1.8, 1.8);
      }
    }
  }
  cachedGroundTiles.set(terrain, tile);
  return tile;
}

interface ViewTransform2D {
  zoom: number;
  panX: number; // world-space pan offset in map pixels (0..MAP_WIDTH)
  panY: number; // world-space pan offset in map pixels (0..MAP_HEIGHT)
}

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  fx: number,
  fy: number,
  tx: number,
  ty: number,
  size: number
) {
  const angle = Math.atan2(ty - fy, tx - fx);
  ctx.beginPath();
  ctx.moveTo(tx, ty);
  ctx.lineTo(tx - size * Math.cos(angle - Math.PI / 6), ty - size * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(tx - size * Math.cos(angle + Math.PI / 6), ty - size * Math.sin(angle + Math.PI / 6));
  ctx.closePath();
  ctx.fill();
}

function renderWarOfDotsFrame(
  ctx: CanvasRenderingContext2D,
  dpr: number,
  params: {
    primaryTerrain: TerrainType;
    terrainFeatures: TerrainFeature[];
    objectives: BattleObjective[];
    divisions: PlacedDivision[];
    territoryField: number[];
    vectors: CombatVector[];
    projectileProgress: number;
    selectedIds: Set<string>;
    headings?: Map<string, number>;
    drawingPath: Point2D[];
    marqueeRect: MarqueeRect | null;
    dropPreview: DropPreviewState | null;
    interactive: boolean;
    view?: ViewTransform2D;
    pixelScaleX?: number;
    pixelScaleY?: number;
    ambientOverlayCss?: string;
  }
) {
  const {
    primaryTerrain,
    terrainFeatures,
    objectives,
    divisions,
    territoryField,
    vectors,
    projectileProgress,
    selectedIds,
    headings,
    drawingPath,
    marqueeRect,
    dropPreview,
    interactive,
    view = { zoom: 1, panX: 0, panY: 0 },
    pixelScaleX = dpr,
    pixelScaleY = dpr,
    ambientOverlayCss = '',
  } = params;

  ctx.setTransform(pixelScaleX, 0, 0, pixelScaleY, 0, 0);

  // Layer 0 (Full-Viewport Historical Textured Ground — guarantees complete coverage on zoom, pan & resize)
  ctx.fillStyle = BASE_GROUND_COLOR[primaryTerrain] || '#9db178';
  ctx.fillRect(0, 0, MAP_WIDTH, MAP_HEIGHT);

  const groundTile = getGroundTileCanvas(primaryTerrain);
  const pattern = ctx.createPattern(groundTile, 'repeat');
  if (pattern) {
    if (typeof pattern.setTransform === 'function' && typeof DOMMatrix !== 'undefined') {
      const mat = new DOMMatrix()
        .translate(MAP_WIDTH / 2 + view.panX, MAP_HEIGHT / 2 + view.panY)
        .scale(view.zoom, view.zoom)
        .translate(-MAP_WIDTH / 2, -MAP_HEIGHT / 2);
      pattern.setTransform(mat);
    }
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, MAP_WIDTH, MAP_HEIGHT);
  }

  // Enter world-space camera transform for map grid, terrain features, fortifications, paths & units
  ctx.save();
  ctx.translate(MAP_WIDTH / 2 + view.panX, MAP_HEIGHT / 2 + view.panY);
  ctx.scale(view.zoom, view.zoom);
  ctx.translate(-MAP_WIDTH / 2, -MAP_HEIGHT / 2);

  // Layer 1: Subtle battlefield cartographic boundary & coordinate grid
  ctx.strokeStyle = 'rgba(54, 44, 28, 0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(2, 2, MAP_WIDTH - 4, MAP_HEIGHT - 4);

  ctx.strokeStyle = 'rgba(52, 42, 26, 0.07)';
  ctx.lineWidth = 1;
  for (let x = 60; x < MAP_WIDTH; x += 60) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, MAP_HEIGHT);
    ctx.stroke();
  }
  for (let y = 60; y < MAP_HEIGHT; y += 60) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(MAP_WIDTH, y);
    ctx.stroke();
  }

  // 2. Dynamic Territorial Control Wash (soft translucent tint so underlying ground grain stays crisp)
  if (territoryField.length === FIELD_COLS * FIELD_ROWS) {
    const cw = MAP_WIDTH / FIELD_COLS;
    const ch = MAP_HEIGHT / FIELD_ROWS;
    for (let r = 0; r < FIELD_ROWS; r++) {
      for (let c = 0; c < FIELD_COLS; c++) {
        const val = territoryField[r * FIELD_COLS + c];
        if (Math.abs(val) < 0.08) continue;
        const intensity = Math.min(0.17, Math.abs(val) * 0.105);
        ctx.fillStyle =
          val > 0 ? `rgba(220, 38, 38, ${intensity})` : `rgba(37, 99, 235, ${intensity})`;
        ctx.fillRect(c * cw, r * ch, cw + 0.6, ch + 0.6);
      }
    }
  }

  // 3. Natural Geography Terrain Features
  for (const feat of terrainFeatures) {
    if (feat.kind === 'coast' || feat.kind === 'lake') {
      ctx.save();
      ctx.beginPath();
      feat.points.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.closePath();
      ctx.fillStyle = '#6da1be';
      ctx.fill();
      ctx.strokeStyle = '#3b6d88';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    } else if (feat.terrain === 'hills') {
      ctx.save();
      ctx.beginPath();
      feat.points.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.closePath();
      ctx.fillStyle = 'rgba(155, 130, 82, 0.36)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(110, 88, 48, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      const cx = feat.points.reduce((a, b) => a + b.x, 0) / feat.points.length;
      const cy = feat.points.reduce((a, b) => a + b.y, 0) / feat.points.length;
      ctx.beginPath();
      feat.points.forEach((p, idx) => {
        const sx = cx + (p.x - cx) * 0.62;
        const sy = cy + (p.y - cy) * 0.62;
        if (idx === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      });
      ctx.closePath();
      ctx.fillStyle = 'rgba(130, 108, 64, 0.25)';
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (feat.terrain === 'mountains') {
      ctx.save();
      ctx.beginPath();
      feat.points.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.closePath();
      ctx.fillStyle = '#736c62';
      ctx.fill();
      ctx.strokeStyle = '#3f3a34';
      ctx.lineWidth = 2;
      ctx.stroke();
      const minX = Math.min(...feat.points.map((p) => p.x));
      const maxX = Math.max(...feat.points.map((p) => p.x));
      const minY = Math.min(...feat.points.map((p) => p.y));
      const maxY = Math.max(...feat.points.map((p) => p.y));
      const mx = (minX + maxX) / 2;
      const my = (minY + maxY) / 2;
      for (const offset of [-55, 0, 55]) {
        const px = Math.max(minX + 25, Math.min(maxX - 25, mx + offset));
        ctx.beginPath();
        ctx.moveTo(px - 22, my + 16);
        ctx.lineTo(px, my - 18);
        ctx.lineTo(px + 22, my + 16);
        ctx.closePath();
        ctx.fillStyle = '#575148';
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(px - 8, my - 5);
        ctx.lineTo(px, my - 18);
        ctx.lineTo(px + 8, my - 5);
        ctx.closePath();
        ctx.fillStyle = '#efeadd';
        ctx.fill();
      }
      ctx.restore();
    } else if (feat.terrain === 'forest') {
      ctx.save();
      ctx.beginPath();
      feat.points.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.closePath();
      ctx.fillStyle = 'rgba(56, 108, 62, 0.34)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(38, 78, 44, 0.52)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      const cx = feat.points.reduce((a, b) => a + b.x, 0) / feat.points.length;
      const cy = feat.points.reduce((a, b) => a + b.y, 0) / feat.points.length;
      for (const [dx, dy, rad] of [
        [-24, -12, 13],
        [18, -16, 14],
        [-6, 14, 15],
        [26, 12, 12],
      ]) {
        ctx.beginPath();
        ctx.arc(cx + dx, cy + dy, rad, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(42, 95, 52, 0.45)';
        ctx.fill();
      }
      ctx.restore();
    } else if (feat.kind === 'city' || feat.kind === 'fortress') {
      ctx.save();
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const p of feat.points) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }
      const cx = (minX + maxX) * 0.5;
      const cy = (minY + maxY) * 0.5;
      const isKeep = feat.kind === 'fortress';

      // Courtyard cobblestone base
      ctx.beginPath();
      feat.points.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.closePath();
      ctx.fillStyle = isKeep ? 'rgba(118, 108, 92, 0.85)' : 'rgba(130, 122, 108, 0.72)';
      ctx.fill();

      // Solid curtain wall perimeter leaving West, East & South gatehouse corridors visibly open
      ctx.strokeStyle = isKeep ? '#2c2620' : '#3d3730';
      ctx.lineWidth = isKeep ? 7 : 6;
      ctx.beginPath();
      ctx.moveTo(minX, minY); ctx.lineTo(minX, cy - 30);
      ctx.moveTo(minX, cy + 30); ctx.lineTo(minX, maxY);
      ctx.moveTo(maxX, minY); ctx.lineTo(maxX, cy - 22);
      ctx.moveTo(maxX, cy + 22); ctx.lineTo(maxX, maxY);
      ctx.moveTo(minX, minY); ctx.lineTo(maxX, minY);
      ctx.moveTo(minX, maxY); ctx.lineTo(cx - 20, maxY);
      ctx.moveTo(cx + 20, maxY); ctx.lineTo(maxX, maxY);
      ctx.stroke();

      // Battlement inner trim & corner towers
      ctx.strokeStyle = '#d6c9b0';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      for (const [tx, ty] of [[minX, minY], [maxX, minY], [maxX, maxY], [minX, maxY]]) {
        ctx.beginPath();
        ctx.arc(tx, ty, isKeep ? 7.5 : 6.5, 0, Math.PI * 2);
        ctx.fillStyle = '#5c5347';
        ctx.fill();
        ctx.strokeStyle = '#e7dec8';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      // Inner keep structure
      ctx.fillStyle = isKeep ? '#4b4338' : '#5c5347';
      ctx.fillRect(cx - 12, cy - 14, 26, 28);
      ctx.strokeStyle = '#f5ecd7';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cx - 12, cy - 14, 26, 28);
      ctx.restore();
    } else if (feat.kind === 'harbor') {
      ctx.save();
      ctx.beginPath();
      feat.points.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.closePath();
      ctx.fillStyle = '#8b7b65';
      ctx.fill();
      ctx.strokeStyle = '#e5d9bc';
      ctx.lineWidth = 2;
      ctx.stroke();
      const cx = feat.points.reduce((a, b) => a + b.x, 0) / feat.points.length;
      const cy = feat.points.reduce((a, b) => a + b.y, 0) / feat.points.length;
      ctx.fillStyle = '#5c4328';
      ctx.fillRect(cx - 16, cy - 5, 32, 10);
      ctx.restore();
    } else if (feat.kind === 'seawall') {
      ctx.save();
      ctx.beginPath();
      feat.points.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.strokeStyle = '#4a4339';
      ctx.lineWidth = feat.width || 11;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.strokeStyle = '#d6cab0';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    } else if (feat.kind === 'watchtower') {
      ctx.save();
      const cx = feat.points.reduce((a, b) => a + b.x, 0) / feat.points.length;
      const cy = feat.points.reduce((a, b) => a + b.y, 0) / feat.points.length;
      ctx.beginPath();
      ctx.arc(cx, cy, 18, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(110, 96, 76, 0.72)';
      ctx.fill();
      ctx.strokeStyle = '#e7dcc2';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#463e34';
      ctx.fillRect(cx - 8, cy - 8, 16, 16);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(cx - 8, cy - 8, 16, 16);
      ctx.restore();
    } else if (feat.kind === 'siege_camp') {
      ctx.save();
      ctx.beginPath();
      feat.points.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.closePath();
      ctx.fillStyle = 'rgba(118, 92, 62, 0.34)';
      ctx.fill();
      ctx.strokeStyle = '#6b4726';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([5, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
      const cx = feat.points.reduce((a, b) => a + b.x, 0) / feat.points.length;
      const cy = feat.points.reduce((a, b) => a + b.y, 0) / feat.points.length;
      for (const [ox, oy] of [[-18, -16], [16, -16], [-18, 16], [16, 16]]) {
        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(cx + ox - 5, cy + oy - 4, 10, 8);
      }
      ctx.restore();
    } else if (feat.kind === 'trench') {
      ctx.save();
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const p of feat.points) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }
      const cx = (minX + maxX) * 0.5;
      ctx.fillStyle = 'rgba(84, 65, 44, 0.45)';
      ctx.fillRect(minX, minY, maxX - minX, maxY - minY);
      ctx.strokeStyle = '#3b2c1d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let y = minY + 6; y < maxY - 6; y += 16) {
        ctx.moveTo(cx - 8, y);
        ctx.lineTo(cx + 8, y + 8);
        ctx.lineTo(cx - 8, y + 16);
      }
      ctx.stroke();
      ctx.restore();
    } else if (feat.kind === 'road') {
      ctx.save();
      ctx.beginPath();
      feat.points.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.strokeStyle = 'rgba(139, 117, 86, 0.85)';
      ctx.lineWidth = feat.width || 14;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.strokeStyle = 'rgba(214, 198, 165, 0.55)';
      ctx.lineWidth = Math.max(4, (feat.width || 14) * 0.45);
      ctx.setLineDash([8, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    } else if (feat.kind === 'river') {
      ctx.save();
      ctx.beginPath();
      feat.points.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.strokeStyle = '#538aa8';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = feat.width || 24;
      ctx.stroke();
      ctx.strokeStyle = '#7bb4d2';
      ctx.lineWidth = Math.max(6, (feat.width || 24) * 0.45);
      ctx.stroke();

      if (feat.bridges) {
        for (const br of feat.bridges) {
          ctx.fillStyle = '#7c5c3e';
          ctx.fillRect(br.x - 16, br.y - 9, 32, 18);
          ctx.strokeStyle = '#f5e8c8';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(br.x - 16, br.y - 9, 32, 18);
        }
      }
      ctx.restore();
    }

    if (feat.label && feat.points.length > 0) {
      const lx = feat.points.reduce((a, b) => a + b.x, 0) / feat.points.length;
      const ly = feat.points.reduce((a, b) => a + b.y, 0) / feat.points.length;
      ctx.font = '600 10px Georgia, serif';
      ctx.fillStyle = 'rgba(42, 34, 22, 0.72)';
      ctx.textAlign = 'center';
      ctx.fillText(feat.label, lx, ly - 6);
    }
  }

  // Synchronized time-lapse daylight -> golden hour -> dusk -> night ambient wash over ground & features
  if (ambientOverlayCss) {
    ctx.fillStyle = ambientOverlayCss;
    ctx.fillRect(-MAP_WIDTH, -MAP_HEIGHT, MAP_WIDTH * 3, MAP_HEIGHT * 3);
  }

  // 4. Marching-Squares Dynamic Front Line Contour
  if (territoryField.length === FIELD_COLS * FIELD_ROWS) {
    const cw = MAP_WIDTH / FIELD_COLS;
    const ch = MAP_HEIGHT / FIELD_ROWS;
    ctx.save();
    ctx.strokeStyle = '#1e1b18';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    for (let r = 0; r < FIELD_ROWS - 1; r++) {
      for (let c = 0; c < FIELD_COLS - 1; c++) {
        const v0 = territoryField[r * FIELD_COLS + c];
        const v1 = territoryField[r * FIELD_COLS + (c + 1)];
        const v2 = territoryField[(r + 1) * FIELD_COLS + (c + 1)];
        const v3 = territoryField[(r + 1) * FIELD_COLS + c];
        const pts: Point2D[] = [];
        const interpEdge = (va: number, vb: number, ax: number, ay: number, bx: number, by: number) => {
          if ((va >= 0 && vb < 0) || (va < 0 && vb >= 0)) {
            const t = Math.abs(va) / (Math.abs(va) + Math.abs(vb) + 1e-6);
            pts.push({ x: ax + t * (bx - ax), y: ay + t * (by - ay) });
          }
        };
        const x0 = (c + 0.5) * cw, y0 = (r + 0.5) * ch;
        const x1 = (c + 1.5) * cw, y1 = (r + 1.5) * ch;
        interpEdge(v0, v1, x0, y0, x1, y0);
        interpEdge(v1, v2, x1, y0, x1, y1);
        interpEdge(v2, v3, x1, y1, x0, y1);
        interpEdge(v3, v0, x0, y1, x0, y0);
        if (pts.length >= 2) {
          ctx.moveTo(pts[0].x, pts[0].y);
          ctx.lineTo(pts[1].x, pts[1].y);
        }
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  // 5. Strategic Objectives
  for (const obj of objectives) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(obj.x, obj.y, obj.radius, 0, Math.PI * 2);
    ctx.fillStyle =
      obj.owner === 'red'
        ? 'rgba(220, 38, 38, 0.16)'
        : obj.owner === 'blue'
        ? 'rgba(37, 99, 235, 0.16)'
        : 'rgba(217, 119, 6, 0.14)';
    ctx.fill();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle =
      obj.owner === 'red' ? '#dc2626' : obj.owner === 'blue' ? '#2563eb' : '#b45309';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.moveTo(obj.x, obj.y + 8);
    ctx.lineTo(obj.x, obj.y - 16);
    ctx.strokeStyle = '#1f1b16';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(obj.x, obj.y - 16);
    ctx.lineTo(obj.x + 15, obj.y - 10);
    ctx.lineTo(obj.x, obj.y - 4);
    ctx.closePath();
    ctx.fillStyle =
      obj.owner === 'red' ? '#ef4444' : obj.owner === 'blue' ? '#3b82f6' : '#d97706';
    ctx.fill();

    ctx.font = 'bold 10px system-ui, sans-serif';
    const tw = ctx.measureText(obj.label).width + 10;
    ctx.fillStyle = 'rgba(20, 18, 15, 0.78)';
    ctx.fillRect(obj.x - tw / 2, obj.y + 12, tw, 15);
    ctx.fillStyle = '#f8f0dc';
    ctx.textAlign = 'center';
    ctx.fillText(obj.label, obj.x, obj.y + 23);
    ctx.restore();
  }

  // 6. Planned Movement Waypoint Paths & Visual Command Feedback (for interactive setup / selected units)
  for (const div of divisions) {
    if (div.currentIntegrity <= 0) continue;
    const isSelected = selectedIds.has(div.id);

    if (div.waypoints.length > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(div.x, div.y);
      div.waypoints.forEach((wp) => ctx.lineTo(wp.x, wp.y));
      ctx.strokeStyle = div.side === 'red' ? 'rgba(220, 38, 38, 0.78)' : 'rgba(37, 99, 235, 0.78)';
      ctx.lineWidth = isSelected ? 3 : 2.2;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
      const last = div.waypoints[div.waypoints.length - 1];
      const prev = div.waypoints.length > 1 ? div.waypoints[div.waypoints.length - 2] : { x: div.x, y: div.y };
      ctx.fillStyle = div.side === 'red' ? '#dc2626' : '#2563eb';
      drawArrowHead(ctx, prev.x, prev.y, last.x, last.y, 9);
      ctx.restore();
    } else if (interactive && isSelected) {
      // Visual command intent indicator even before simulation runs
      ctx.save();
      const dir = div.side === 'red' ? 1 : -1;
      if (div.stance === 'defensive' || div.stance === 'hold_position') {
        ctx.beginPath();
        ctx.arc(div.x, div.y, 26 + div.quantity * 1.4, -Math.PI * 0.45, Math.PI * 0.45);
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.6;
        ctx.stroke();
      } else if (div.stance === 'retreat_regroup' || div.stance === 'withdraw') {
        const tx = div.x - dir * 56;
        ctx.beginPath();
        ctx.moveTo(div.x, div.y);
        ctx.lineTo(tx, div.y);
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#f59e0b';
        drawArrowHead(ctx, div.x, div.y, tx, div.y, 8);
      } else if (div.stance === 'flank_left' || div.stance === 'flank_right' || div.stance === 'encircle') {
        const dy = div.stance === 'flank_left' ? -55 : 55;
        const cx = div.x + dir * 48;
        const cy = div.y + dy * 0.65;
        const tx = div.x + dir * 75;
        const ty = div.y + dy;
        ctx.beginPath();
        ctx.moveTo(div.x, div.y);
        ctx.quadraticCurveTo(cx, cy, tx, ty);
        ctx.strokeStyle = '#a855f7';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([5, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#a855f7';
        drawArrowHead(ctx, cx, cy, tx, ty, 8);
      } else {
        const tx = div.x + dir * 52;
        ctx.beginPath();
        ctx.moveTo(div.x, div.y);
        ctx.lineTo(tx, div.y);
        ctx.strokeStyle = div.side === 'red' ? '#dc2626' : '#2563eb';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.fillStyle = div.side === 'red' ? '#dc2626' : '#2563eb';
        drawArrowHead(ctx, div.x, div.y, tx, div.y, 8);
      }
      ctx.restore();
    }
  }

  // Active drag-drawn preview path with crisp waypoint pins
  if (drawingPath.length >= 2) {
    ctx.save();
    ctx.beginPath();
    drawingPath.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3.2;
    ctx.setLineDash([7, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
    for (let i = 1; i < drawingPath.length; i++) {
      ctx.beginPath();
      ctx.arc(drawingPath[i].x, drawingPath[i].y, i === drawingPath.length - 1 ? 5.5 : 3.5, 0, Math.PI * 2);
      ctx.fillStyle = i === drawingPath.length - 1 ? '#10b981' : '#fef08a';
      ctx.fill();
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    const prev = drawingPath[drawingPath.length - 2];
    const last = drawingPath[drawingPath.length - 1];
    ctx.fillStyle = '#fbbf24';
    drawArrowHead(ctx, prev.x, prev.y, last.x, last.y, 9);
    ctx.restore();
  }

  // 7. Combat Action Arrows, Animated Cannonballs / Arrows & Retreat Vectors
  for (const vec of vectors) {
    ctx.save();
    if (vec.kind === 'artillery' || vec.kind === 'arrow') {
      const midX = (vec.fromX + vec.toX) / 2;
      const midY = (vec.fromY + vec.toY) / 2 - (vec.kind === 'artillery' ? 46 : 22);
      ctx.beginPath();
      ctx.moveTo(vec.fromX, vec.fromY);
      ctx.quadraticCurveTo(midX, midY, vec.toX, vec.toY);
      ctx.strokeStyle = vec.kind === 'artillery' ? 'rgba(249,115,22,0.58)' : 'rgba(234,179,8,0.55)';
      ctx.lineWidth = vec.kind === 'artillery' ? 2.4 : 1.6;
      ctx.setLineDash(vec.kind === 'artillery' ? [6, 4] : [3, 3]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Traveling projectile along quadratic Bezier at projectileProgress (0..1)
      const pt = Math.max(0.05, Math.min(1, projectileProgress));
      const omt = 1 - pt;
      const px = omt * omt * vec.fromX + 2 * omt * pt * midX + pt * pt * vec.toX;
      const py = omt * omt * vec.fromY + 2 * omt * pt * midY + pt * pt * vec.toY;
      ctx.beginPath();
      ctx.arc(px, py, vec.kind === 'artillery' ? 4.2 : 2.6, 0, Math.PI * 2);
      ctx.fillStyle = vec.kind === 'artillery' ? '#fb923c' : '#fef08a';
      ctx.fill();

      // Impact ring flash near end of arc
      const ringRadius = (vec.kind === 'artillery' ? 14 : 8) * (0.5 + 0.5 * pt);
      ctx.beginPath();
      ctx.arc(vec.toX, vec.toY, ringRadius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(249, 115, 22, ${0.9 - pt * 0.4})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (vec.kind === 'retreat') {
      ctx.beginPath();
      ctx.moveTo(vec.fromX, vec.fromY);
      ctx.lineTo(vec.toX, vec.toY);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      drawArrowHead(ctx, vec.fromX, vec.fromY, vec.toX, vec.toY, 8);
    } else {
      ctx.beginPath();
      ctx.moveTo(vec.fromX, vec.fromY);
      ctx.lineTo(vec.toX, vec.toY);
      ctx.strokeStyle = vec.side === 'red' ? '#dc2626' : '#2563eb';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = vec.side === 'red' ? '#dc2626' : '#2563eb';
      drawArrowHead(ctx, vec.fromX, vec.fromY, vec.toX, vec.toY, 10);
    }
    ctx.restore();
  }

  // 8. Red & Blue Military Division Tokens with Unit Glyphs, Heading Chevron & Stack Count
  for (const div of divisions) {
    if (div.currentIntegrity <= 0) continue;
    const unit = getUnitById(div.unitTypeId);
    const r = 13 + Math.min(8, div.quantity) * 1.4;
    const isSelected = selectedIds.has(div.id);

    ctx.save();
    // Selected outer pulse aura
    if (isSelected) {
      ctx.beginPath();
      ctx.arc(div.x, div.y, r + 6.5, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Drop shadow
    ctx.beginPath();
    ctx.arc(div.x, div.y + 2.2, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fill();

    // Facing / Turning Indicator Wedge
    const heading =
      headings?.get(div.id) ?? (div.side === 'red' ? 0 : Math.PI);
    if (div.status === 'advancing' || div.status === 'flanking' || div.status === 'retreating') {
      const tipX = div.x + Math.cos(heading) * (r + 7);
      const tipY = div.y + Math.sin(heading) * (r + 7);
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(
        div.x + Math.cos(heading - 0.35) * (r + 0.5),
        div.y + Math.sin(heading - 0.35) * (r + 0.5)
      );
      ctx.lineTo(
        div.x + Math.cos(heading + 0.35) * (r + 0.5),
        div.y + Math.sin(heading + 0.35) * (r + 0.5)
      );
      ctx.closePath();
      ctx.fillStyle = div.side === 'red' ? '#fca5a5' : '#93c5fd';
      ctx.fill();
    }

    // Main faction disc
    ctx.beginPath();
    ctx.arc(div.x, div.y, r, 0, Math.PI * 2);
    ctx.fillStyle = div.side === 'red' ? '#dc2626' : '#2563eb';
    ctx.fill();
    ctx.lineWidth = isSelected ? 3 : 2;
    ctx.strokeStyle = isSelected ? '#facc15' : div.side === 'red' ? '#7f1d1d' : '#1e3a8a';
    ctx.stroke();

    // Integrity arc ring
    if (div.currentIntegrity < 100) {
      ctx.beginPath();
      ctx.arc(
        div.x,
        div.y,
        r + 3.8,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * (div.currentIntegrity / 100)
      );
      ctx.strokeStyle = div.currentIntegrity > 50 ? '#22c55e' : '#f59e0b';
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }

    // Draw distinct vector silhouette glyph inside token
    drawUnitTokenGlyph(
      ctx,
      div.unitTypeId,
      unit?.category || 'infantry',
      div.x,
      div.y,
      r,
      '#ffffff'
    );

    // Quantity badge top-right
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(div.x + r * 0.72, div.y - r * 0.72, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 8.5px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(div.quantity), div.x + r * 0.72, div.y - r * 0.68);

    // Compact label beneath dot
    const shortName = div.name.length > 22 ? div.name.slice(0, 20) + '…' : div.name;
    ctx.font = 'bold 9.5px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(20, 18, 14, 0.88)';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(shortName, div.x, div.y + r + 11);
    ctx.restore();
  }

  // 9. Marquee Selection Box
  if (marqueeRect) {
    const rx = Math.min(marqueeRect.startX, marqueeRect.endX);
    const ry = Math.min(marqueeRect.startY, marqueeRect.endY);
    const rw = Math.abs(marqueeRect.endX - marqueeRect.startX);
    const rh = Math.abs(marqueeRect.endY - marqueeRect.startY);
    ctx.save();
    ctx.fillStyle = 'rgba(250, 204, 21, 0.14)';
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(rx, ry, rw, rh);
    ctx.restore();
  }

  // 10. Drag-and-Drop Placement Preview
  if (dropPreview) {
    const unit = getUnitById(dropPreview.unitTypeId);
    const r = 13 + Math.min(8, dropPreview.quantity) * 1.4;
    ctx.save();
    ctx.beginPath();
    ctx.arc(dropPreview.x, dropPreview.y, r + 8, 0, Math.PI * 2);
    ctx.fillStyle = dropPreview.valid ? 'rgba(16, 185, 129, 0.22)' : 'rgba(239, 68, 68, 0.28)';
    ctx.fill();
    ctx.setLineDash([5, 3]);
    ctx.strokeStyle = dropPreview.valid ? '#10b981' : '#ef4444';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.arc(dropPreview.x, dropPreview.y, r, 0, Math.PI * 2);
    ctx.fillStyle = dropPreview.valid
      ? dropPreview.side === 'red'
        ? 'rgba(220, 38, 38, 0.72)'
        : 'rgba(37, 99, 235, 0.72)'
      : 'rgba(127, 29, 29, 0.72)';
    ctx.fill();
    drawUnitTokenGlyph(
      ctx,
      dropPreview.unitTypeId,
      unit?.category || 'infantry',
      dropPreview.x,
      dropPreview.y,
      r,
      '#ffffff'
    );

    const badgeText = `${dropPreview.valid ? '✓' : '✕'} ${dropPreview.reason}`;
    ctx.font = 'bold 10.5px system-ui, sans-serif';
    const bw = ctx.measureText(badgeText).width + 14;
    const bx = Math.max(8, Math.min(MAP_WIDTH - bw - 8, dropPreview.x - bw / 2));
    const by = Math.max(8, dropPreview.y - r - 28);
    ctx.fillStyle = dropPreview.valid ? 'rgba(6, 78, 59, 0.92)' : 'rgba(127, 29, 29, 0.94)';
    ctx.fillRect(bx, by, bw, 18);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, bx + bw / 2, by + 9);
    ctx.restore();
  }

  // Exit world camera transform cleanly
  ctx.restore();
}

export const WarOfDotsCanvas: React.FC<WarOfDotsCanvasProps> = ({
  primaryTerrain,
  terrainFeatures,
  objectives,
  divisions,
  territoryField,
  vectors = [],
  selectedDivisionId = null,
  selectedDivisionIds,
  interactive = false,
  interactionMode = 'draw_path',
  onSelectDivision,
  onSelectDivisions,
  onMoveDivision,
  onMoveDivisions,
  onSetDivisionWaypoints,
  draggedUnitPayload = null,
  onDropUnit,
  onPlacementRejected,
  playbackSnapshots,
  playbackTurn = 0,
  isPlaying = false,
  playbackSpeed = 1,
  onPlaybackTurnChange,
  onPlaybackComplete,
  sharedClockRef,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [draggingDivId, setDraggingDivId] = useState<string | null>(null);
  const dragLastPtRef = useRef<Point2D | null>(null);
  const [pathState, setPathState] = useState<PathInteractionState>('idle');
  const [pathTargetId, setPathTargetId] = useState<string | null>(null);
  const [drawingPath, setDrawingPath] = useState<Point2D[]>([]);
  const isTracingPathRef = useRef<boolean>(false);
  const [marqueeRect, setMarqueeRect] = useState<MarqueeRect | null>(null);
  const [dropPreview, setDropPreview] = useState<DropPreviewState | null>(null);

  const fallbackClockRef = useRef<SharedSimulationClock>(
    createSharedSimulationClock(playbackTurn, playbackSpeed, Math.max(1, (playbackSnapshots?.length ?? 2) - 1))
  );
  const activeClockRef = sharedClockRef ?? fallbackClockRef;
  const envSnapRef = useRef(createMutableEnvSnapshot());
  const clockHud2DRef = useRef<HTMLSpanElement | null>(null);
  const lastHudStamp2DRef = useRef<number>(0);

  // Smooth 60 FPS continuous animation & zoom/pan camera state kept in refs
  const animTurnRef = useRef<number>(activeClockRef.current.continuousTurn);
  const lastEmitTurnRef = useRef<number>(Math.floor(activeClockRef.current.continuousTurn));
  const headingsRef = useRef<Map<string, number>>(new Map());
  const isTabHiddenRef = useRef<boolean>(false);
  const dirtyFrameRef = useRef<boolean>(true);
  const draggingDivIdRef = useRef<string | null>(null);
  draggingDivIdRef.current = draggingDivId;
  const liveInterpRef = useRef<LiveSnapshotInterpolator>(new LiveSnapshotInterpolator(200));
  const lastRenderedDivsRef = useRef<
    Array<{ id: string; x: number; y: number; currentIntegrity: number; status: string }>
  >([]);

  const viewRef = useRef<ViewTransform2D>({ zoom: 1, panX: 0, panY: 0 });
  const [zoomDisplay, setZoomDisplay] = useState<number>(100);
  const [canvasLayoutRev, setCanvasLayoutRev] = useState<number>(0);
  const panDragRef = useRef<{
    active: boolean;
    startClientX: number;
    startClientY: number;
    startPanX: number;
    startPanY: number;
  } | null>(null);
  const redrawStaticRef = useRef<(() => void) | null>(null);

  const clampView2D = (zoom: number, panX: number, panY: number): ViewTransform2D => {
    const z = Math.max(0.8, Math.min(2.75, zoom));
    const maxPanX = MAP_WIDTH * 0.45 * z;
    const maxPanY = MAP_HEIGHT * 0.45 * z;
    return {
      zoom: z,
      panX: Math.max(-maxPanX, Math.min(maxPanX, panX)),
      panY: Math.max(-maxPanY, Math.min(maxPanY, panY)),
    };
  };

  const applyView2D = (next: ViewTransform2D) => {
    viewRef.current = next;
    setZoomDisplay(Math.round(next.zoom * 100));
    redrawStaticRef.current?.();
  };

  const selectedSet = useMemo(() => {
    const s = new Set<string>();
    if (selectedDivisionIds) {
      for (const id of selectedDivisionIds) s.add(id);
    }
    if (selectedDivisionId) s.add(selectedDivisionId);
    return s;
  }, [selectedDivisionIds, selectedDivisionId]);

  const toMapCoords = (clientX: number, clientY: number): Point2D => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 500, y: 300 };
    const rect = canvas.getBoundingClientRect();
    const sx = ((clientX - rect.left) / Math.max(1, rect.width)) * MAP_WIDTH;
    const sy = ((clientY - rect.top) / Math.max(1, rect.height)) * MAP_HEIGHT;
    const { zoom, panX, panY } = viewRef.current;
    const x = (sx - MAP_WIDTH / 2 - panX) / zoom + MAP_WIDTH / 2;
    const y = (sy - MAP_HEIGHT / 2 - panY) / zoom + MAP_HEIGHT / 2;
    return {
      x: Math.max(18, Math.min(MAP_WIDTH - 18, Math.round(x))),
      y: Math.max(18, Math.min(MAP_HEIGHT - 18, Math.round(y))),
    };
  };

  const findDivisionAt = (pt: Point2D): PlacedDivision | undefined => {
    for (let i = divisions.length - 1; i >= 0; i--) {
      const d = divisions[i];
      if (d.currentIntegrity <= 0) continue;
      const r = 16 + d.quantity * 1.5;
      if (Math.hypot(d.x - pt.x, d.y - pt.y) <= r) return d;
    }
    return undefined;
  };

  // Keep latest playback props accessible inside 60fps loop without tearing down RAF on speed/turn changes
  const activeTargetDiv = pathTargetId ? divisions.find((d) => d.id === pathTargetId) : null;
  const previewPts =
    activeTargetDiv && drawingPath.length > 0
      ? [{ x: activeTargetDiv.x, y: activeTargetDiv.y }, ...drawingPath]
      : drawingPath;
  const hasPlayback = Boolean(playbackSnapshots && playbackSnapshots.length >= 2);

  const liveRenderPropsRef = useRef({
    primaryTerrain,
    terrainFeatures,
    objectives,
    divisions,
    territoryField,
    vectors,
    selectedSet,
    previewPts,
    marqueeRect,
    dropPreview,
    interactive,
    playbackSnapshots,
    isPlaying,
    playbackSpeed,
    onPlaybackTurnChange,
    onPlaybackComplete,
  });
  liveRenderPropsRef.current = {
    primaryTerrain,
    terrainFeatures,
    objectives,
    divisions,
    territoryField,
    vectors,
    selectedSet,
    previewPts,
    marqueeRect,
    dropPreview,
    interactive,
    playbackSnapshots,
    isPlaying,
    playbackSpeed,
    onPlaybackTurnChange,
    onPlaybackComplete,
  };
  dirtyFrameRef.current = true;

  // Sync speed changes smoothly and apply explicit external scrub seeks only when bumped
  useEffect(() => {
    const clk = activeClockRef.current;
    clk.targetSpeed = Math.max(0.25, playbackSpeed);
  }, [playbackSpeed]);

  useEffect(() => {
    const clk = activeClockRef.current;
    if (clk.lastAppliedSeekVersion !== clk.seekVersion) {
      clk.lastAppliedSeekVersion = clk.seekVersion;
      animTurnRef.current = clk.continuousTurn;
      lastEmitTurnRef.current = Math.floor(clk.continuousTurn);
      dirtyFrameRef.current = true;
      redrawStaticRef.current?.();
    } else if (!sharedClockRef && (!isPlaying || Math.abs(animTurnRef.current - playbackTurn) >= 1.85)) {
      clk.continuousTurn = playbackTurn;
      animTurnRef.current = playbackTurn;
      lastEmitTurnRef.current = playbackTurn;
      dirtyFrameRef.current = true;
      redrawStaticRef.current?.();
    }
  }, [playbackTurn, isPlaying, sharedClockRef]);

  // Pause RAF cleanly when browser tab becomes inactive
  useEffect(() => {
    const onVisChange = () => {
      isTabHiddenRef.current = typeof document !== 'undefined' && document.hidden;
    };
    document.addEventListener('visibilitychange', onVisChange);
    return () => document.removeEventListener('visibilitychange', onVisChange);
  }, []);

  // Keep 2D canvas crisp across container resizes, zoom, and high-DPI switches without blank frames
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ro = new ResizeObserver(() => {
      setCanvasLayoutRev((n) => n + 1);
    });
    ro.observe(canvas);
    const onResize = () => setCanvasLayoutRev((n) => n + 1);
    window.addEventListener('resize', onResize);

    // Non-passive wheel zoom centered on pointer location cleanly inside canvas bounds
    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const sx = ((ev.clientX - rect.left) / Math.max(1, rect.width)) * MAP_WIDTH;
      const sy = ((ev.clientY - rect.top) / Math.max(1, rect.height)) * MAP_HEIGHT;
      const cur = viewRef.current;
      const factor = ev.deltaY < 0 ? 1.14 : 1 / 1.14;
      const nextZoom = Math.max(0.8, Math.min(2.75, cur.zoom * factor));
      const worldX = (sx - MAP_WIDTH / 2 - cur.panX) / cur.zoom + MAP_WIDTH / 2;
      const worldY = (sy - MAP_HEIGHT / 2 - cur.panY) / cur.zoom + MAP_HEIGHT / 2;
      const nextPanX = sx - MAP_WIDTH / 2 - (worldX - MAP_WIDTH / 2) * nextZoom;
      const nextPanY = sy - MAP_HEIGHT / 2 - (worldY - MAP_HEIGHT / 2) * nextZoom;
      applyView2D(clampView2D(nextZoom, nextPanX, nextPanY));
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });

    if (import.meta.env.DEV) {
      (window as unknown as Record<string, unknown>).__WARZONE_2D__ = {
        getView: () => ({ ...viewRef.current }),
        getPrimaryTerrain: () => primaryTerrain,
        getCanvasBox: () => canvas.getBoundingClientRect().toJSON(),
        resetView: () => applyView2D({ zoom: 1, panX: 0, panY: 0 }),
        getClock: () => ({ ...activeClockRef.current }),
        getAmbientTint: () => envSnapRef.current.overlay2DCss,
        getRenderedState: () => ({
          turn: animTurnRef.current,
          clock: { ...activeClockRef.current },
          divisions: lastRenderedDivsRef.current.map((d) => ({ ...d })),
        }),
      };
    }

    return () => {
      ro.disconnect();
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('wheel', onWheel);
    };
  }, [primaryTerrain]);

  // Feed live discrete updates (e.g. Online 1v1 200ms ticks) into shared segment interpolator when not in playback
  useEffect(() => {
    if (!hasPlayback) {
      const skip = draggingDivIdRef.current ? new Set([draggingDivIdRef.current]) : undefined;
      liveInterpRef.current.pushDivisions(divisions, performance.now(), skip);
    } else {
      liveInterpRef.current.reset();
    }
  }, [hasPlayback, divisions]);

  // Trigger clean redraw on static interactive Sandbox updates without resetting playback RAF
  useEffect(() => {
    dirtyFrameRef.current = true;
    redrawStaticRef.current?.();
  }, [
    divisions,
    objectives,
    territoryField,
    vectors,
    selectedSet,
    drawingPath,
    pathTargetId,
    marqueeRect,
    dropPreview,
    terrainFeatures,
    isPlaying,
  ]);

  // Persistent 60 FPS continuous RAF loop (never torn down on speed switches or turn emissions!)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssRect = canvas.getBoundingClientRect();
    const targetPixelW = Math.max(MAP_WIDTH, Math.round((cssRect.width || MAP_WIDTH) * dpr));
    const targetPixelH = Math.max(MAP_HEIGHT, Math.round((cssRect.height || MAP_HEIGHT) * dpr));
    if (canvas.width !== targetPixelW || canvas.height !== targetPixelH) {
      canvas.width = targetPixelW;
      canvas.height = targetPixelH;
    }
    const pixelScaleX = targetPixelW / MAP_WIDTH;
    const pixelScaleY = targetPixelH / MAP_HEIGHT;

    const drawCurrentStatic = () => {
      const p = liveRenderPropsRef.current;
      const snaps = p.playbackSnapshots;
      const clk = activeClockRef.current;
      if (snaps && snaps.length >= 2) {
        animTurnRef.current = clk.continuousTurn;
        const clampedT = Math.max(0, Math.min(snaps.length - 1, animTurnRef.current));
        const idx0 = Math.floor(clampedT);
        const idx1 = Math.min(snaps.length - 1, idx0 + 1);
        const idxPrev = Math.max(0, idx0 - 1);
        const idxNext = Math.min(snaps.length - 1, idx1 + 1);
        const frac = clampedT - idx0;
        const turnsPerSec = p.isPlaying ? 0.85 * clk.effectiveSpeed : 0;
        const interp = interpolateBattleSnapshots(
          snaps[idx0],
          snaps[idx1],
          frac,
          headingsRef.current,
          snaps[idxPrev],
          snaps[idxNext],
          turnsPerSec
        );
        headingsRef.current = interp.headings;
        lastRenderedDivsRef.current = interp.divisions.map((d) => ({
          id: d.id,
          x: d.x,
          y: d.y,
          currentIntegrity: d.currentIntegrity,
          status: d.status,
        }));
        const env = evaluateEnvironmentTimeLapse(
          getSimulatedDayHour(clk),
          p.primaryTerrain,
          envSnapRef.current
        );
        if (clockHud2DRef.current) {
          const lbl = formatSimulatedClockLabel(env.dayHour);
          clockHud2DRef.current.textContent = `${lbl.clockText} ${lbl.periodLabel} · ${clk.effectiveSpeed.toFixed(1)}x`;
        }
        renderWarOfDotsFrame(ctx, dpr, {
          primaryTerrain: p.primaryTerrain,
          terrainFeatures: p.terrainFeatures,
          objectives: interp.objectives,
          divisions: interp.divisions,
          territoryField: interp.territoryField,
          vectors: interp.vectors,
          projectileProgress: interp.projectileProgress,
          selectedIds: p.selectedSet,
          headings: interp.headings,
          drawingPath: p.previewPts,
          marqueeRect: p.marqueeRect,
          dropPreview: p.dropPreview,
          interactive: p.interactive,
          view: viewRef.current,
          pixelScaleX,
          pixelScaleY,
          ambientOverlayCss: env.overlay2DCss,
        });
      } else {
        const skip = draggingDivIdRef.current ? new Set([draggingDivIdRef.current]) : undefined;
        const sampled = liveInterpRef.current.sampleDivisions(p.divisions, performance.now(), skip);
        lastRenderedDivsRef.current = sampled.divisions.map((d) => ({
          id: d.id,
          x: d.x,
          y: d.y,
          currentIntegrity: d.currentIntegrity,
          status: d.status,
        }));
        renderWarOfDotsFrame(ctx, dpr, {
          primaryTerrain: p.primaryTerrain,
          terrainFeatures: p.terrainFeatures,
          objectives: p.objectives,
          divisions: sampled.divisions,
          territoryField: p.territoryField,
          vectors: p.vectors,
          projectileProgress: 0.72,
          selectedIds: p.selectedSet,
          headings: headingsRef.current,
          drawingPath: p.previewPts,
          marqueeRect: p.marqueeRect,
          dropPreview: p.dropPreview,
          interactive: p.interactive,
          view: viewRef.current,
          pixelScaleX,
          pixelScaleY,
        });
      }
      dirtyFrameRef.current = false;
    };

    redrawStaticRef.current = drawCurrentStatic;
    drawCurrentStatic();

    let rafId = 0;
    let lastNow = performance.now();
    lastHudStamp2DRef.current = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
      lastNow = now;
      const p = liveRenderPropsRef.current;
      const snaps = p.playbackSnapshots;
      const clk = activeClockRef.current;

      if (!hasPlayback) {
        if (!isTabHiddenRef.current) {
          const skip = draggingDivIdRef.current ? new Set([draggingDivIdRef.current]) : undefined;
          const sampled = liveInterpRef.current.sampleDivisions(p.divisions, now, skip);
          if (sampled.active || dirtyFrameRef.current) {
            lastRenderedDivsRef.current = sampled.divisions.map((d) => ({
              id: d.id,
              x: d.x,
              y: d.y,
              currentIntegrity: d.currentIntegrity,
              status: d.status,
            }));
            renderWarOfDotsFrame(ctx, dpr, {
              primaryTerrain: p.primaryTerrain,
              terrainFeatures: p.terrainFeatures,
              objectives: p.objectives,
              divisions: sampled.divisions,
              territoryField: p.territoryField,
              vectors: p.vectors,
              projectileProgress: 0.72,
              selectedIds: p.selectedSet,
              headings: headingsRef.current,
              drawingPath: p.previewPts,
              marqueeRect: p.marqueeRect,
              dropPreview: p.dropPreview,
              interactive: p.interactive,
              view: viewRef.current,
              pixelScaleX,
              pixelScaleY,
            });
            dirtyFrameRef.current = false;
          }
        }
        rafId = requestAnimationFrame(tick);
        return;
      }

      if (!isTabHiddenRef.current && dt > 0 && snaps && snaps.length >= 2) {
        const maxTurnIdx = snaps.length - 1;
        const speedLerpFactor = 1 - Math.exp(-8.0 * dt);
        clk.effectiveSpeed += (Math.max(0.25, p.playbackSpeed) - clk.effectiveSpeed) * speedLerpFactor;

        let needsRender = dirtyFrameRef.current;
        if (clk.glideTargetTurn !== null) {
          const targetT = Math.max(0, Math.min(maxTurnIdx, clk.glideTargetTurn));
          const glideFactor = 1 - Math.exp(-11.5 * dt);
          clk.continuousTurn += (targetT - clk.continuousTurn) * glideFactor;
          if (Math.abs(clk.continuousTurn - targetT) <= 0.015) {
            clk.continuousTurn = targetT;
            clk.glideTargetTurn = null;
          }
          needsRender = true;
        } else if (p.isPlaying) {
          const turnsPerSec = 0.85 * clk.effectiveSpeed;
          clk.continuousTurn = Math.min(maxTurnIdx, clk.continuousTurn + dt * turnsPerSec);
          needsRender = true;
        }

        if (needsRender) {
          animTurnRef.current = clk.continuousTurn;
          const idx0 = Math.floor(clk.continuousTurn);
          const idx1 = Math.min(maxTurnIdx, idx0 + 1);
          const idxPrev = Math.max(0, idx0 - 1);
          const idxNext = Math.min(maxTurnIdx, idx1 + 1);
          const frac = clk.continuousTurn - idx0;
          const turnsPerSec = p.isPlaying ? 0.85 * clk.effectiveSpeed : 0;
          const interp = interpolateBattleSnapshots(
            snaps[idx0],
            snaps[idx1],
            frac,
            headingsRef.current,
            snaps[idxPrev],
            snaps[idxNext],
            turnsPerSec
          );
          headingsRef.current = interp.headings;
          lastRenderedDivsRef.current = interp.divisions.map((d) => ({
            id: d.id,
            x: d.x,
            y: d.y,
            currentIntegrity: d.currentIntegrity,
            status: d.status,
          }));

          const env = evaluateEnvironmentTimeLapse(
            getSimulatedDayHour(clk),
            p.primaryTerrain,
            envSnapRef.current
          );
          if (clockHud2DRef.current && now - lastHudStamp2DRef.current >= 140) {
            lastHudStamp2DRef.current = now;
            const lbl = formatSimulatedClockLabel(env.dayHour);
            clockHud2DRef.current.textContent = `${lbl.clockText} ${lbl.periodLabel} · ${clk.effectiveSpeed.toFixed(1)}x`;
          }

          renderWarOfDotsFrame(ctx, dpr, {
            primaryTerrain: p.primaryTerrain,
            terrainFeatures: p.terrainFeatures,
            objectives: interp.objectives,
            divisions: interp.divisions,
            territoryField: interp.territoryField,
            vectors: interp.vectors,
            projectileProgress: interp.projectileProgress,
            selectedIds: p.selectedSet,
            headings: interp.headings,
            drawingPath: p.previewPts,
            marqueeRect: p.marqueeRect,
            dropPreview: p.dropPreview,
            interactive: p.interactive,
            view: viewRef.current,
            pixelScaleX,
            pixelScaleY,
            ambientOverlayCss: env.overlay2DCss,
          });
          dirtyFrameRef.current = false;

          const reportedTurn = Math.min(maxTurnIdx, Math.floor(clk.continuousTurn + 0.0001));
          if (reportedTurn !== lastEmitTurnRef.current) {
            lastEmitTurnRef.current = reportedTurn;
            p.onPlaybackTurnChange?.(reportedTurn);
          }

          if (p.isPlaying && clk.glideTargetTurn === null && clk.continuousTurn >= maxTurnIdx - 0.0001) {
            p.onPlaybackComplete?.();
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      redrawStaticRef.current = null;
    };
  }, [hasPlayback, primaryTerrain, interactive, canvasLayoutRev]);

  const applySelection = (ids: string[]) => {
    onSelectDivisions?.(ids);
    onSelectDivision?.(ids[0] ?? null);
  };

  // Sync explicit 2D path state machine with selection
  useEffect(() => {
    if (!interactive || selectedSet.size === 0) {
      setPathState('idle');
      setPathTargetId(null);
      setDrawingPath([]);
      isTracingPathRef.current = false;
      return;
    }
    const primaryId = selectedDivisionId || Array.from(selectedSet)[0] || null;
    if (pathState === 'path-drawing' && pathTargetId && selectedSet.has(pathTargetId)) return;
    if (primaryId) {
      setPathTargetId(primaryId);
      setPathState((prev) => (prev === 'path-confirmed' && pathTargetId === primaryId ? 'path-confirmed' : 'unit-selected'));
      setDrawingPath([]);
    }
  }, [interactive, selectedDivisionId, selectedSet]);

  const enterPathDrawing2D = (divisionId: string) => {
    setPathTargetId(divisionId);
    setDrawingPath([]);
    setPathState('path-drawing');
    isTracingPathRef.current = false;
  };

  const commitPath2D = () => {
    if (pathTargetId && drawingPath.length > 0) {
      const targetDiv = divisions.find((d) => d.id === pathTargetId);
      const unitCat = targetDiv ? getUnitById(targetDiv.unitTypeId)?.category : undefined;
      let pts = drawingPath;
      if (unitCat === 'naval') {
        pts = pts.filter((p) => isPointInNavigableWater(p.x, p.y, terrainFeatures));
        if (pts.length === 0) {
          onPlacementRejected?.('Naval fleet routes must remain inside navigable sea or lake waters.');
          setDrawingPath([]);
          isTracingPathRef.current = false;
          return;
        }
      }
      onSetDivisionWaypoints?.(pathTargetId, pts);
      setPathState('path-confirmed');
      setDrawingPath([]);
      isTracingPathRef.current = false;
    }
  };

  const cancelPath2D = () => {
    setDrawingPath([]);
    setPathState(selectedSet.size > 0 ? 'unit-selected' : 'idle');
    isTracingPathRef.current = false;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    // Allow right/middle drag panning anywhere (and left-drag pan when viewing or clicking empty terrain in move mode)
    if (e.button === 2 || e.button === 1 || !interactive) {
      panDragRef.current = {
        active: true,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startPanX: viewRef.current.panX,
        startPanY: viewRef.current.panY,
      };
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
      return;
    }

    const pt = toMapCoords(e.clientX, e.clientY);

    if (pathState === 'path-drawing' && pathTargetId) {
      const targetDiv = divisions.find((d) => d.id === pathTargetId);
      const unitCat = targetDiv ? getUnitById(targetDiv.unitTypeId)?.category : undefined;
      if (unitCat === 'naval' && !isPointInNavigableWater(pt.x, pt.y, terrainFeatures)) {
        onPlacementRejected?.('Naval fleet waypoints must stay inside navigable sea or lake waters.');
        return;
      }
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
      isTracingPathRef.current = true;
      setDrawingPath((prev) => {
        const last = prev[prev.length - 1];
        if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) >= 10) {
          return [...prev, pt];
        }
        return prev;
      });
      return;
    }

    const hit = findDivisionAt(pt);

    if (interactionMode === 'select_box' || (e.shiftKey && !hit)) {
      setMarqueeRect({ startX: pt.x, startY: pt.y, endX: pt.x, endY: pt.y });
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
      return;
    }

    if (hit) {
      if (e.shiftKey) {
        const next = new Set(selectedSet);
        if (next.has(hit.id)) next.delete(hit.id);
        else next.add(hit.id);
        applySelection(Array.from(next));
      } else if (!selectedSet.has(hit.id)) {
        applySelection([hit.id]);
      }

      if (interactionMode === 'draw_path') {
        enterPathDrawing2D(hit.id);
        isTracingPathRef.current = true;
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
        return;
      }

      setDraggingDivId(hit.id);
      dragLastPtRef.current = pt;
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
      return;
    }

    if (selectedSet.size > 0 && interactionMode === 'draw_path') {
      const targetId = selectedDivisionId || Array.from(selectedSet)[0];
      const targetDiv = divisions.find((d) => d.id === targetId);
      const unitCat = targetDiv ? getUnitById(targetDiv.unitTypeId)?.category : undefined;
      if (unitCat === 'naval' && !isPointInNavigableWater(pt.x, pt.y, terrainFeatures)) {
        onPlacementRejected?.('Naval fleet waypoints must stay inside navigable sea or lake waters.');
        return;
      }
      setPathTargetId(targetId);
      setPathState('path-drawing');
      setDrawingPath([pt]);
      isTracingPathRef.current = true;
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    } else if (selectedSet.size > 1 && interactionMode === 'move') {
      // Group move maintaining relative formation offsets around group centroid
      const selectedDivs = divisions.filter((d) => selectedSet.has(d.id) && d.currentIntegrity > 0);
      if (selectedDivs.length > 0) {
        const cx = selectedDivs.reduce((s, d) => s + d.x, 0) / selectedDivs.length;
        const cy = selectedDivs.reduce((s, d) => s + d.y, 0) / selectedDivs.length;
        const dx = pt.x - cx;
        const dy = pt.y - cy;
        const moves = selectedDivs
          .map((d) => ({
            div: d,
            x: Math.max(26, Math.min(MAP_WIDTH - 26, Math.round(d.x + dx))),
            y: Math.max(26, Math.min(MAP_HEIGHT - 26, Math.round(d.y + dy))),
          }))
          .filter((m) =>
            validateDivisionPlacement(
              m.x,
              m.y,
              getUnitById(m.div.unitTypeId)?.category || 'infantry',
              terrainFeatures,
              primaryTerrain,
              divisions,
              m.div.id
            ).valid
          )
          .map(({ div, x, y }) => ({ id: div.id, x, y }));
        if (moves.length > 0) onMoveDivisions?.(moves);
      }
    } else if (selectedDivisionId && interactionMode === 'move') {
      const selDiv = divisions.find((d) => d.id === selectedDivisionId);
      const chk = validateDivisionPlacement(
        pt.x,
        pt.y,
        selDiv ? getUnitById(selDiv.unitTypeId)?.category || 'infantry' : 'infantry',
        terrainFeatures,
        primaryTerrain,
        divisions,
        selectedDivisionId
      );
      if (!chk.valid) {
        onPlacementRejected?.(chk.reason);
        return;
      }
      onMoveDivision?.(selectedDivisionId, pt.x, pt.y);
    } else if (interactionMode === 'move') {
      panDragRef.current = {
        active: true,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startPanX: viewRef.current.panX,
        startPanY: viewRef.current.panY,
      };
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    } else {
      applySelection([]);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (panDragRef.current?.active) {
      const canvas = canvasRef.current;
      const rect = canvas?.getBoundingClientRect();
      const scaleX = rect ? MAP_WIDTH / Math.max(1, rect.width) : 1;
      const scaleY = rect ? MAP_HEIGHT / Math.max(1, rect.height) : 1;
      const dx = (e.clientX - panDragRef.current.startClientX) * scaleX;
      const dy = (e.clientY - panDragRef.current.startClientY) * scaleY;
      applyView2D(
        clampView2D(
          viewRef.current.zoom,
          panDragRef.current.startPanX + dx,
          panDragRef.current.startPanY + dy
        )
      );
      return;
    }
    if (!interactive) return;
    const pt = toMapCoords(e.clientX, e.clientY);

    if (marqueeRect) {
      setMarqueeRect((prev) => (prev ? { ...prev, endX: pt.x, endY: pt.y } : null));
      return;
    }

    if (pathState === 'path-drawing' && isTracingPathRef.current) {
      const targetDiv = pathTargetId ? divisions.find((d) => d.id === pathTargetId) : null;
      const unitCat = targetDiv ? getUnitById(targetDiv.unitTypeId)?.category : undefined;
      if (unitCat === 'naval' && !isPointInNavigableWater(pt.x, pt.y, terrainFeatures)) {
        return;
      }
      setDrawingPath((prev) => {
        const last = prev[prev.length - 1];
        if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) >= 22) {
          return [...prev, pt];
        }
        return prev;
      });
      return;
    }

    if (!draggingDivId) return;

    if (interactionMode === 'move') {
      if (selectedSet.size > 1 && selectedSet.has(draggingDivId) && dragLastPtRef.current) {
        const dx = pt.x - dragLastPtRef.current.x;
        const dy = pt.y - dragLastPtRef.current.y;
        dragLastPtRef.current = pt;
        const selectedDivs = divisions.filter((d) => selectedSet.has(d.id) && d.currentIntegrity > 0);
        const moves = selectedDivs
          .map((d) => ({
            div: d,
            x: Math.max(26, Math.min(MAP_WIDTH - 26, Math.round(d.x + dx))),
            y: Math.max(26, Math.min(MAP_HEIGHT - 26, Math.round(d.y + dy))),
          }))
          .filter((m) =>
            validateDivisionPlacement(
              m.x,
              m.y,
              getUnitById(m.div.unitTypeId)?.category || 'infantry',
              terrainFeatures,
              primaryTerrain,
              divisions,
              m.div.id
            ).valid
          )
          .map(({ div, x, y }) => ({ id: div.id, x, y }));
        if (moves.length > 0 && onMoveDivisions) onMoveDivisions(moves);
      } else {
        const dragged = divisions.find((d) => d.id === draggingDivId);
        const chk = validateDivisionPlacement(
          pt.x,
          pt.y,
          dragged ? getUnitById(dragged.unitTypeId)?.category || 'infantry' : 'infantry',
          terrainFeatures,
          primaryTerrain,
          divisions,
          draggingDivId
        );
        if (chk.valid) {
          onMoveDivision?.(draggingDivId, pt.x, pt.y);
        }
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {}

    if (panDragRef.current?.active) {
      panDragRef.current = null;
      return;
    }

    if (marqueeRect) {
      const minX = Math.min(marqueeRect.startX, marqueeRect.endX);
      const maxX = Math.max(marqueeRect.startX, marqueeRect.endX);
      const minY = Math.min(marqueeRect.startY, marqueeRect.endY);
      const maxY = Math.max(marqueeRect.startY, marqueeRect.endY);
      if (maxX - minX >= 8 || maxY - minY >= 8) {
        const captured = divisions
          .filter(
            (d) =>
              d.currentIntegrity > 0 &&
              d.x >= minX &&
              d.x <= maxX &&
              d.y >= minY &&
              d.y <= maxY
          )
          .map((d) => d.id);
        applySelection(captured);
      }
      setMarqueeRect(null);
      return;
    }

    if (pathState === 'path-drawing') {
      isTracingPathRef.current = false;
      return;
    }

    setDraggingDivId(null);
    dragLastPtRef.current = null;
  };

  const readDragPayload = (e: React.DragEvent<HTMLCanvasElement>): DragUnitPayload | null => {
    try {
      const raw = e.dataTransfer?.getData('application/x-warzone-unit');
      if (raw) return JSON.parse(raw) as DragUnitPayload;
    } catch {
      // Ignore synthetic events where getData is empty during dragover
    }
    return draggedUnitPayload;
  };

  const handleDragOver = (e: React.DragEvent<HTMLCanvasElement>) => {
    if (!interactive) return;
    const payload = readDragPayload(e);
    if (!payload) return;
    e.preventDefault();
    const pt = toMapCoords(e.clientX, e.clientY);
    const unit = getUnitById(payload.unitTypeId);
    const check = validateDivisionPlacement(
      pt.x,
      pt.y,
      unit?.category || 'infantry',
      terrainFeatures,
      primaryTerrain,
      divisions
    );
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = check.valid ? 'copy' : 'none';
    }
    setDropPreview({
      x: pt.x,
      y: pt.y,
      valid: check.valid,
      reason: check.reason,
      unitTypeId: payload.unitTypeId,
      side: payload.side,
      quantity: payload.quantity,
    });
  };

  const handleDragLeave = () => {
    setDropPreview(null);
  };

  const handleDrop = (e: React.DragEvent<HTMLCanvasElement>) => {
    if (!interactive) return;
    e.preventDefault();
    const payload = readDragPayload(e);
    setDropPreview(null);
    if (!payload) return;
    const pt = toMapCoords(e.clientX, e.clientY);
    const unit = getUnitById(payload.unitTypeId);
    const check = validateDivisionPlacement(
      pt.x,
      pt.y,
      unit?.category || 'infantry',
      terrainFeatures,
      primaryTerrain,
      divisions
    );
    if (!check.valid) {
      onPlacementRejected?.(check.reason);
      return;
    }
    onDropUnit?.(payload.unitTypeId, payload.side, payload.quantity, pt.x, pt.y);
  };

  const activePathDiv = pathTargetId ? divisions.find((d) => d.id === pathTargetId) : null;

  return (
    <div className="relative w-full shrink-0 min-h-[360px] sm:min-h-[420px] aspect-[5/3] rounded-xl overflow-hidden border border-gold/40 bg-charcoal-950 shadow-inner select-none">
      <canvas
        ref={canvasRef}
        data-testid="warzone-battlefield-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (interactive && pathState === 'path-drawing' && drawingPath.length > 0) {
            commitPath2D();
          }
        }}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onContextMenu={(e) => e.preventDefault()}
        style={{ touchAction: 'none', backgroundColor: BASE_GROUND_COLOR[primaryTerrain] || '#9db178' }}
        className={`w-full h-full block ${interactive ? 'cursor-crosshair' : 'cursor-grab'}`}
      />
      {/* 2D Viewport Zoom, Clock & Pan Controls (above canvas, never interfering with paths or units) */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1.5"
      >
        {hasPlayback && (
          <div
            data-testid="warzone-2d-sim-clock"
            className="flex items-center gap-1 bg-charcoal-950/90 backdrop-blur-sm border border-amber-500/40 rounded-lg px-2 py-1 text-[10px] text-amber-200 font-mono shadow-lg pointer-events-none"
          >
            <Clock className="w-3 h-3 text-amber-400" />
            <span ref={clockHud2DRef}>08:00 Morning · {playbackSpeed.toFixed(1)}x</span>
          </div>
        )}
        <div
          data-testid="warzone-2d-cam-controls"
          className="flex items-center gap-1 bg-charcoal-950/90 backdrop-blur-sm border border-charcoal-700 rounded-lg px-2 py-1 text-[10px] text-parchment-200 shadow-lg"
        >
        <button
          type="button"
          onClick={() =>
            applyView2D(clampView2D(viewRef.current.zoom / 1.2, viewRef.current.panX, viewRef.current.panY))
          }
          className="p-0.5 hover:text-gold"
          title="Zoom Out 2D Battlefield"
          aria-label="Zoom out 2D"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <span className="font-mono w-9 text-center text-parchment-300">{zoomDisplay}%</span>
        <button
          type="button"
          onClick={() =>
            applyView2D(clampView2D(viewRef.current.zoom * 1.2, viewRef.current.panX, viewRef.current.panY))
          }
          className="p-0.5 hover:text-gold"
          title="Zoom In 2D Battlefield"
          aria-label="Zoom in 2D"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => applyView2D({ zoom: 1, panX: 0, panY: 0 })}
          className="px-1 py-0.5 rounded hover:bg-charcoal-800 text-parchment-300 inline-flex items-center gap-0.5"
          title="Reset 2D View"
          aria-label="Reset 2D view"
        >
          <LocateFixed className="w-3 h-3" />
        </button>
        </div>
      </div>
      {interactive && pathState === 'path-drawing' && activePathDiv && (
        <div
          data-testid="path-drawing-hud-2d"
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute top-2.5 left-2.5 z-20 px-3 py-1.5 rounded-xl bg-charcoal-950/95 border border-amber-400/70 shadow-xl flex flex-wrap items-center gap-2 text-[11px]"
        >
          <span className="font-serif font-bold text-amber-300">
            Drawing Path: {activePathDiv.name} ({drawingPath.length} pts)
          </span>
          <button
            type="button"
            disabled={drawingPath.length === 0}
            onClick={() => setDrawingPath((p) => p.slice(0, -1))}
            className="px-2 py-0.5 rounded bg-charcoal-800 text-parchment-200 border border-charcoal-600 disabled:opacity-40"
          >
            Undo
          </button>
          <button
            type="button"
            onClick={cancelPath2D}
            className="px-2 py-0.5 rounded bg-red-950/70 text-red-200 border border-red-500/40"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={drawingPath.length === 0}
            onClick={commitPath2D}
            className="px-2.5 py-0.5 rounded bg-emerald-600 text-white font-bold disabled:opacity-40"
          >
            Confirm Path
          </button>
        </div>
      )}
      {interactive && pathState !== 'path-drawing' && activePathDiv && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute top-2.5 left-2.5 z-20 px-2.5 py-1 rounded-lg bg-charcoal-950/90 border border-charcoal-700 flex items-center gap-2 text-[10px]"
        >
          <span className="text-parchment-300">{activePathDiv.name}</span>
          <button
            type="button"
            onClick={() => enterPathDrawing2D(activePathDiv.id)}
            className="px-2 py-0.5 rounded bg-amber-500 text-charcoal-950 font-bold"
          >
            {activePathDiv.waypoints.length > 0 ? 'Replace Path' : 'Draw Path'}
          </button>
          {activePathDiv.waypoints.length > 0 && (
            <button
              type="button"
              onClick={() => onSetDivisionWaypoints?.(activePathDiv.id, [])}
              className="px-2 py-0.5 rounded bg-charcoal-800 text-parchment-300 border border-charcoal-600"
            >
              Clear ({activePathDiv.waypoints.length})
            </button>
          )}
        </div>
      )}
      <div className="absolute bottom-2 left-2 px-2.5 py-1 rounded bg-charcoal-950/85 border border-charcoal-700 text-[10px] text-parchment-200 flex items-center gap-3 pointer-events-none flex-wrap">
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block" /> Red Forces
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block" /> Blue Forces
        </span>
        <span className="flex items-center gap-1">
          <span className="w-4 border-t-2 border-dashed border-stone-200 inline-block" /> Dynamic Front Line
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-sm bg-amber-500 inline-block" /> Objective
        </span>
      </div>
    </div>
  );
};
