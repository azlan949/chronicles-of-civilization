import * as THREE from 'three';
import { FormationShape, GraphicsQuality, Point2D } from '../../../types/warzone';
import { MAP_HEIGHT, MAP_WIDTH } from '../../../data/warzoneScenarios';

export const WORLD_WIDTH = 100;
export const WORLD_DEPTH = 60;

export interface QualityPreset {
  maxPixelRatio: number;
  shadows: boolean;
  shadowMapSize: number;
  terrainSegX: number;
  terrainSegZ: number;
  treesPerForest: number;
  subUnitsScale: number;
  particles: boolean;
  fogDensity: number;
}

export const QUALITY_PRESETS: Record<GraphicsQuality, QualityPreset> = {
  low: {
    maxPixelRatio: 1,
    shadows: false,
    shadowMapSize: 512,
    terrainSegX: 60,
    terrainSegZ: 36,
    treesPerForest: 8,
    subUnitsScale: 0.65,
    particles: false,
    fogDensity: 0.004,
  },
  medium: {
    maxPixelRatio: 1.5,
    shadows: true,
    shadowMapSize: 1024,
    terrainSegX: 96,
    terrainSegZ: 58,
    treesPerForest: 16,
    subUnitsScale: 1.0,
    particles: true,
    fogDensity: 0.0055,
  },
  high: {
    maxPixelRatio: 2,
    shadows: true,
    shadowMapSize: 2048,
    terrainSegX: 128,
    terrainSegZ: 76,
    treesPerForest: 26,
    subUnitsScale: 1.25,
    particles: true,
    fogDensity: 0.006,
  },
};

export function mapToWorld(x: number, y: number): { wx: number; wz: number } {
  return {
    wx: (x / MAP_WIDTH - 0.5) * WORLD_WIDTH,
    wz: (y / MAP_HEIGHT - 0.5) * WORLD_DEPTH,
  };
}

export function worldToMap(wx: number, wz: number): Point2D {
  return {
    x: Math.max(20, Math.min(MAP_WIDTH - 20, Math.round((wx / WORLD_WIDTH + 0.5) * MAP_WIDTH))),
    y: Math.max(20, Math.min(MAP_HEIGHT - 20, Math.round((wz / WORLD_DEPTH + 0.5) * MAP_HEIGHT))),
  };
}

/**
 * Computes relative 3D local offsets (x = forward, z = lateral) for individual 3D soldiers
 * or engines inside a tactical formation.
 */
export function computeFormationOffsets(
  formation: FormationShape | undefined,
  count: number
): Array<{ fx: number; fz: number }> {
  const shape = formation || 'line';
  const offsets: Array<{ fx: number; fz: number }> = [];
  const spacing = 1.05;

  if (count <= 1) return [{ fx: 0, fz: 0 }];

  if (shape === 'column') {
    const cols = 2;
    for (let i = 0; i < count; i++) {
      const row = Math.floor(i / cols);
      const col = i % cols;
      offsets.push({
        fx: -row * spacing + 0.6,
        fz: (col - 0.5) * spacing,
      });
    }
    return offsets;
  }

  if (shape === 'wedge') {
    // Spearhead triangle pointing +X
    let idx = 0;
    for (let r = 0; idx < count; r++) {
      const inRow = r + 1;
      for (let k = 0; k < inRow && idx < count; k++) {
        offsets.push({
          fx: (1 - r) * spacing * 0.95,
          fz: (k - (inRow - 1) / 2) * spacing,
        });
        idx++;
      }
    }
    return offsets;
  }

  if (shape === 'square') {
    const side = Math.ceil(Math.sqrt(count));
    for (let i = 0; i < count; i++) {
      const r = Math.floor(i / side);
      const c = i % side;
      offsets.push({
        fx: ((side - 1) / 2 - r) * spacing,
        fz: (c - (side - 1) / 2) * spacing,
      });
    }
    return offsets;
  }

  if (shape === 'flanking') {
    for (let i = 0; i < count; i++) {
      const half = (count - 1) / 2;
      const lat = (i - half) * spacing * 1.15;
      offsets.push({
        fx: -Math.abs(i - half) * 0.55 + 0.5,
        fz: lat,
      });
    }
    return offsets;
  }

  if (shape === 'scattered') {
    for (let i = 0; i < count; i++) {
      const angle = i * 2.39996;
      const rad = 0.65 * Math.sqrt(i + 1);
      offsets.push({
        fx: Math.cos(angle) * rad,
        fz: Math.sin(angle) * rad,
      });
    }
    return offsets;
  }

  if (shape === 'defensive_line') {
    const rows = count >= 5 ? 2 : 1;
    const perRow = Math.ceil(count / rows);
    for (let i = 0; i < count; i++) {
      const r = Math.floor(i / perRow);
      const c = i % perRow;
      const actualInRow = Math.min(perRow, count - r * perRow);
      offsets.push({
        fx: (0.5 - r) * spacing * 0.85,
        fz: (c - (actualInRow - 1) / 2) * spacing * 0.95,
      });
    }
    return offsets;
  }

  // Default 'line' (broad shallow frontage perpendicular to facing)
  const rows = count > 6 ? 2 : 1;
  const perRow = Math.ceil(count / rows);
  for (let i = 0; i < count; i++) {
    const r = Math.floor(i / perRow);
    const c = i % perRow;
    const actualInRow = Math.min(perRow, count - r * perRow);
    offsets.push({
      fx: -r * spacing * 0.95 + 0.35,
      fz: (c - (actualInRow - 1) / 2) * spacing,
    });
  }
  return offsets;
}

export function checkWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !mesh.userData?.sharedGeometry && !mesh.geometry.userData?.sharedGeometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (!m.userData?.sharedMaterial) {
          m.dispose();
        }
      }
    }
  });
}
