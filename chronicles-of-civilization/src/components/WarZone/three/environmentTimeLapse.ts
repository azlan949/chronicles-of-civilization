import * as THREE from 'three';
import { TerrainType } from '../../../types/warzone';

export interface EnvironmentLightingSnapshot {
  dayHour: number;
  skyTopColor: THREE.Color;
  skyHorizonColor: THREE.Color;
  fogColor: THREE.Color;
  sunColor: THREE.Color;
  sunIntensity: number;
  sunPos: THREE.Vector3;
  hemiSkyColor: THREE.Color;
  hemiGroundColor: THREE.Color;
  hemiIntensity: number;
  fillIntensity: number;
  campfireBoost: number;
  /** Subtle RGBA atmospheric wash for synchronized 2D tactical ground */
  overlay2DCss: string;
}

interface EnvKeyframe {
  hour: number;
  skyTop: number;
  skyHorizon: number;
  sunCol: number;
  sunInt: number;
  sunElDeg: number; // elevation above horizon
  sunAzDeg: number; // East (90) -> South (180) -> West (270)
  hemiSky: number;
  hemiGround: number;
  hemiInt: number;
  fillInt: number;
  campfireBoost: number;
  tint2DRgb: [number, number, number];
  tint2DAlpha: number;
}

const KEYFRAMES: EnvKeyframe[] = [
  {
    hour: 0.0, // Midnight
    skyTop: 0x0b1326,
    skyHorizon: 0x1a2742,
    sunCol: 0x9bb8e8,
    sunInt: 0.42,
    sunElDeg: 28,
    sunAzDeg: 210,
    hemiSky: 0x3b5280,
    hemiGround: 0x161c26,
    hemiInt: 0.58,
    fillInt: 0.34,
    campfireBoost: 1.45,
    tint2DRgb: [15, 28, 60],
    tint2DAlpha: 0.22,
  },
  {
    hour: 5.5, // Pre-Dawn
    skyTop: 0x1e2c4d,
    skyHorizon: 0x7c5869,
    sunCol: 0xffb38a,
    sunInt: 0.72,
    sunElDeg: 10,
    sunAzDeg: 75,
    hemiSky: 0x746d8c,
    hemiGround: 0x26282b,
    hemiInt: 0.72,
    fillInt: 0.4,
    campfireBoost: 1.25,
    tint2DRgb: [92, 66, 98],
    tint2DAlpha: 0.14,
  },
  {
    hour: 7.5, // Early Morning
    skyTop: 0x3f74a3,
    skyHorizon: 0x9ec4de,
    sunCol: 0xffe4bc,
    sunInt: 1.55,
    sunElDeg: 26,
    sunAzDeg: 105,
    hemiSky: 0xffe9d2,
    hemiGround: 0x3b4932,
    hemiInt: 0.94,
    fillInt: 0.52,
    campfireBoost: 1.0,
    tint2DRgb: [255, 224, 178],
    tint2DAlpha: 0.05,
  },
  {
    hour: 12.0, // High Noon Daylight
    skyTop: 0x3772a8,
    skyHorizon: 0x92bdd9,
    sunCol: 0xfff5df,
    sunInt: 1.95,
    sunElDeg: 54,
    sunAzDeg: 165,
    hemiSky: 0xfff8ed,
    hemiGround: 0x415238,
    hemiInt: 1.04,
    fillInt: 0.58,
    campfireBoost: 0.85,
    tint2DRgb: [255, 250, 235],
    tint2DAlpha: 0.0,
  },
  {
    hour: 16.0, // Golden Afternoon
    skyTop: 0x477099,
    skyHorizon: 0xd4b68c,
    sunCol: 0xffd291,
    sunInt: 1.65,
    sunElDeg: 28,
    sunAzDeg: 225,
    hemiSky: 0xffdfba,
    hemiGround: 0x4a432d,
    hemiInt: 0.92,
    fillInt: 0.48,
    campfireBoost: 1.08,
    tint2DRgb: [245, 168, 82],
    tint2DAlpha: 0.09,
  },
  {
    hour: 18.2, // Sunset / Evening Dusk
    skyTop: 0x2b3c64,
    skyHorizon: 0xd97d54,
    sunCol: 0xff8c52,
    sunInt: 1.05,
    sunElDeg: 12,
    sunAzDeg: 255,
    hemiSky: 0xd88875,
    hemiGround: 0x312a24,
    hemiInt: 0.78,
    fillInt: 0.42,
    campfireBoost: 1.32,
    tint2DRgb: [195, 92, 54],
    tint2DAlpha: 0.16,
  },
  {
    hour: 20.5, // Nightfall
    skyTop: 0x0f1932,
    skyHorizon: 0x263554,
    sunCol: 0x9bb8e8,
    sunInt: 0.48,
    sunElDeg: 25,
    sunAzDeg: 245,
    hemiSky: 0x445d8c,
    hemiGround: 0x1a202b,
    hemiInt: 0.62,
    fillInt: 0.36,
    campfireBoost: 1.45,
    tint2DRgb: [20, 34, 72],
    tint2DAlpha: 0.21,
  },
  {
    hour: 24.0, // Wrap seamlessly to Midnight
    skyTop: 0x0b1326,
    skyHorizon: 0x1a2742,
    sunCol: 0x9bb8e8,
    sunInt: 0.42,
    sunElDeg: 28,
    sunAzDeg: 210,
    hemiSky: 0x3b5280,
    hemiGround: 0x161c26,
    hemiInt: 0.58,
    fillInt: 0.34,
    campfireBoost: 1.45,
    tint2DRgb: [15, 28, 60],
    tint2DAlpha: 0.22,
  },
];

// Reusable scratch colors to prevent per-frame GC allocation inside RAF
const _cA = new THREE.Color();
const _cB = new THREE.Color();
const _terrainTint = new THREE.Color();

export function createMutableEnvSnapshot(): EnvironmentLightingSnapshot {
  return {
    dayHour: 8.5,
    skyTopColor: new THREE.Color(0x3b719f),
    skyHorizonColor: new THREE.Color(0x8fb8d6),
    fogColor: new THREE.Color(0x8fb8d6),
    sunColor: new THREE.Color(0xfff2d6),
    sunIntensity: 1.9,
    sunPos: new THREE.Vector3(38, 56, 32),
    hemiSkyColor: new THREE.Color(0xfff8eb),
    hemiGroundColor: new THREE.Color(0x3b4a33),
    hemiIntensity: 1.0,
    fillIntensity: 0.58,
    campfireBoost: 1.0,
    overlay2DCss: 'rgba(0,0,0,0)',
  };
}

/**
 * Evaluates smooth continuous time-of-day atmosphere, lighting, and directional sun orbit
 * strictly from simulation clock hours (0..24) with zero allocations.
 */
export function evaluateEnvironmentTimeLapse(
  dayHour: number,
  primaryTerrain: TerrainType,
  out: EnvironmentLightingSnapshot
): EnvironmentLightingSnapshot {
  const h = ((dayHour % 24) + 24) % 24;
  out.dayHour = h;

  let k0 = KEYFRAMES[0];
  let k1 = KEYFRAMES[KEYFRAMES.length - 1];
  for (let i = 0; i < KEYFRAMES.length - 1; i++) {
    if (h >= KEYFRAMES[i].hour && h <= KEYFRAMES[i + 1].hour) {
      k0 = KEYFRAMES[i];
      k1 = KEYFRAMES[i + 1];
      break;
    }
  }
  const span = Math.max(0.001, k1.hour - k0.hour);
  const rawT = Math.max(0, Math.min(1, (h - k0.hour) / span));
  // Smoothstep blend between keyframe hours
  const t = rawT * rawT * (3 - 2 * rawT);

  const lerpColorInto = (hex0: number, hex1: number, dst: THREE.Color) => {
    _cA.setHex(hex0);
    _cB.setHex(hex1);
    dst.copy(_cA).lerp(_cB, t);
  };

  lerpColorInto(k0.skyTop, k1.skyTop, out.skyTopColor);
  lerpColorInto(k0.skyHorizon, k1.skyHorizon, out.skyHorizonColor);
  lerpColorInto(k0.sunCol, k1.sunCol, out.sunColor);
  lerpColorInto(k0.hemiSky, k1.hemiSky, out.hemiSkyColor);
  lerpColorInto(k0.hemiGround, k1.hemiGround, out.hemiGroundColor);

  // Subtle regional atmosphere tint without jarring color snaps
  if (primaryTerrain === 'desert') {
    _terrainTint.setHex(0xe0be8c);
    out.skyHorizonColor.lerp(_terrainTint, 0.25);
  } else if (primaryTerrain === 'mountains' || primaryTerrain === 'mountain_pass') {
    _terrainTint.setHex(0x8aa4bc);
    out.skyHorizonColor.lerp(_terrainTint, 0.18);
  }
  out.fogColor.copy(out.skyHorizonColor);

  out.sunIntensity = THREE.MathUtils.lerp(k0.sunInt, k1.sunInt, t);
  out.hemiIntensity = THREE.MathUtils.lerp(k0.hemiInt, k1.hemiInt, t);
  out.fillIntensity = THREE.MathUtils.lerp(k0.fillInt, k1.fillInt, t);
  out.campfireBoost = THREE.MathUtils.lerp(k0.campfireBoost, k1.campfireBoost, t);

  const elRad = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(k0.sunElDeg, k1.sunElDeg, t));
  const azRad = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(k0.sunAzDeg, k1.sunAzDeg, t));
  const dist = 76;
  out.sunPos.set(
    Math.cos(elRad) * Math.sin(azRad) * dist,
    Math.sin(elRad) * dist,
    Math.cos(elRad) * Math.cos(azRad) * dist
  );

  const r2 = Math.round(THREE.MathUtils.lerp(k0.tint2DRgb[0], k1.tint2DRgb[0], t));
  const g2 = Math.round(THREE.MathUtils.lerp(k0.tint2DRgb[1], k1.tint2DRgb[1], t));
  const b2 = Math.round(THREE.MathUtils.lerp(k0.tint2DRgb[2], k1.tint2DRgb[2], t));
  const a2 = Number(THREE.MathUtils.lerp(k0.tint2DAlpha, k1.tint2DAlpha, t).toFixed(3));
  out.overlay2DCss = a2 > 0.005 ? `rgba(${r2}, ${g2}, ${b2}, ${a2})` : '';

  return out;
}
