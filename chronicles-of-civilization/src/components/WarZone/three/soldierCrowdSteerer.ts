import * as YUKA from 'yuka';
import { PlacedDivision, SideId, UnitStatus } from '../../../types/warzone';
import { getUnitById } from '../../../data/warzoneUnits';
import { computeFormationOffsets } from './warzone3dConfig';
import {
  resolveVATArchetypeKey,
  VAT_CLIP_ATTACK,
  VAT_CLIP_CHARGE,
  VAT_CLIP_IDLE,
  VAT_CLIP_WALK,
  VATArchetypeKey,
} from './vatCrowdSystem';

interface SteeredSoldierSlot {
  vehicle: YUKA.Vehicle;
  arrive: YUKA.ArriveBehavior;
  separation: YUKA.SeparationBehavior;
  headingSmoother: YUKA.Smoother;
  slotLocalX: number; // local +Z forward offset
  slotLocalZ: number; // local lateral offset
  walkPhase: number;
  wheelAngle: number;
  yaw: number;
  clipIdx: number;
  prevClipIdx: number;
  blendWeight: number;
  routWeight: number;
  speedNorm: number;
  scale: number;
}

export interface SteeredDivisionCrowd {
  divisionId: string;
  sig: string;
  side: SideId;
  archetype: VATArchetypeKey;
  headingSmoother: YUKA.Smoother;
  smoothYaw: number;
  slots: SteeredSoldierSlot[];
}

const GRID_CELL_SIZE = 2.0;
const GRID_COLS = 64;
const GRID_ROWS = 48;
const GRID_ORIGIN_X = -64;
const GRID_ORIGIN_Z = -48;

const _tmpSlotTarget = new YUKA.Vector3();
const _tmpRawDir = new YUKA.Vector3();
const _tmpSmoothDir = new YUKA.Vector3();

function shortestAngleDiff(fromRad: number, toRad: number): number {
  let d = toRad - fromRad;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Integrates YUKA MIT steering behaviors (Vehicle, ArriveBehavior, SeparationBehavior, Smoother)
 * to animate coherent multi-soldier formation movement, smooth cornering, and anti-overlap melee
 * separation around the authoritative 2D division centers (zero trajectory drift from 2D).
 */
export class SoldierCrowdSteerer {
  private readonly divisions = new Map<string, SteeredDivisionCrowd>();
  private readonly spatialBuckets: SteeredSoldierSlot[][];

  constructor() {
    const n = GRID_COLS * GRID_ROWS;
    this.spatialBuckets = Array.from({ length: n }, () => []);
  }

  public syncDivision(
    div: PlacedDivision,
    worldX: number,
    worldZ: number,
    initYaw: number,
    subUnitsScale: number
  ): SteeredDivisionCrowd {
    const unit = getUnitById(div.unitTypeId);
    const category = unit?.category || 'infantry';
    const isHeavyPlatform =
      category === 'elephants' ||
      category === 'siege' ||
      category === 'artillery' ||
      category === 'naval' ||
      category === 'armor';
    const baseCount = isHeavyPlatform
      ? Math.min(4, Math.max(1, div.quantity))
      : Math.min(10, Math.max(3, div.quantity + 2));
    const soldierCount = Math.max(1, Math.round(baseCount * subUnitsScale));
    const sig = `${div.unitTypeId}_${div.side}_${soldierCount}_${div.formation || 'line'}`;

    const existing = this.divisions.get(div.id);
    if (existing && existing.sig === sig) {
      return existing;
    }

    const archetype = resolveVATArchetypeKey(div.unitTypeId, category);
    const offsets = computeFormationOffsets(div.formation, soldierCount);
    const sinY = Math.sin(initYaw);
    const cosY = Math.cos(initYaw);

    const slots: SteeredSoldierSlot[] = [];
    for (let i = 0; i < soldierCount; i++) {
      const off = offsets[i] || { fx: 0, fz: 0 };
      const localZ = off.fx * 1.15; // forward axis (+Z in rig space)
      const localX = off.fz * 1.15; // lateral axis (+X in rig space)
      const wx = worldX + cosY * localX + sinY * localZ;
      const wz = worldZ - sinY * localX + cosY * localZ;

      const vehicle = new YUKA.Vehicle();
      vehicle.position.set(wx, 0, wz);
      vehicle.maxSpeed = category === 'cavalry' || category === 'chariots' ? 28 : 20;
      vehicle.maxForce = 120;
      vehicle.mass = 1;
      vehicle.updateOrientation = false;

      const arrive = new YUKA.ArriveBehavior(new YUKA.Vector3(wx, 0, wz), 0.14, 0.015);
      arrive.weight = 3.2;
      const separation = new YUKA.SeparationBehavior();
      separation.weight = isHeavyPlatform ? 0.45 : 0.68;

      vehicle.steering.add(arrive);
      vehicle.steering.add(separation);

      slots.push({
        vehicle,
        arrive,
        separation,
        headingSmoother: new YUKA.Smoother(4),
        slotLocalX: localX,
        slotLocalZ: localZ,
        walkPhase: (i * 0.57) % (Math.PI * 2),
        wheelAngle: 0,
        yaw: initYaw,
        clipIdx: VAT_CLIP_IDLE,
        prevClipIdx: VAT_CLIP_IDLE,
        blendWeight: 1,
        routWeight: 0,
        speedNorm: 0,
        scale: 1,
      });
    }

    const crowdDiv: SteeredDivisionCrowd = {
      divisionId: div.id,
      sig,
      side: div.side,
      archetype,
      headingSmoother: new YUKA.Smoother(5),
      smoothYaw: initYaw,
      slots,
    };
    this.divisions.set(div.id, crowdDiv);
    return crowdDiv;
  }

  public pruneMissing(activeIds: Set<string>): void {
    for (const id of this.divisions.keys()) {
      if (!activeIds.has(id)) {
        this.divisions.delete(id);
      }
    }
  }

  public getDivision(id: string): SteeredDivisionCrowd | undefined {
    return this.divisions.get(id);
  }

  /**
   * Advances Yuka steering + separation spatial grid at fixed simulation sub-steps
   * while freezing phases/poses accurately during playback pause.
   */
  public stepDivisions(
    inputs: Array<{
      div: PlacedDivision;
      wx: number;
      wz: number;
      yaw: number;
      speedNorm: number;
      status: UnitStatus;
      isMoving: boolean;
    }>,
    dt: number,
    paused: boolean
  ): void {
    if (paused) return;

    // 1. Rebuild flat spatial hash grid (zero allocations) for O(1) neighbor lookup
    for (let i = 0; i < this.spatialBuckets.length; i++) {
      this.spatialBuckets[i].length = 0;
    }

    for (let i = 0; i < inputs.length; i++) {
      const inp = inputs[i];
      if (inp.div.currentIntegrity <= 0) continue;
      const crowd = this.divisions.get(inp.div.id);
      if (!crowd) continue;

      _tmpRawDir.set(Math.sin(inp.yaw), 0, Math.cos(inp.yaw));
      crowd.headingSmoother.calculate(_tmpRawDir, _tmpSmoothDir);
      const sLen = _tmpSmoothDir.length();
      if (sLen > 0.05) {
        crowd.smoothYaw += shortestAngleDiff(crowd.smoothYaw, Math.atan2(_tmpSmoothDir.x, _tmpSmoothDir.z)) * Math.min(1, dt * 14);
      } else {
        crowd.smoothYaw = inp.yaw;
      }

      for (let s = 0; s < crowd.slots.length; s++) {
        const slot = crowd.slots[s];
        const px = slot.vehicle.position.x;
        const pz = slot.vehicle.position.z;
        const col = Math.max(0, Math.min(GRID_COLS - 1, ((px - GRID_ORIGIN_X) / GRID_CELL_SIZE) | 0));
        const row = Math.max(0, Math.min(GRID_ROWS - 1, ((pz - GRID_ORIGIN_Z) / GRID_CELL_SIZE) | 0));
        this.spatialBuckets[row * GRID_COLS + col].push(slot);
      }
    }

    const simStep = Math.min(0.035, Math.max(0.002, dt));

    // 2. Steer every soldier smoothly toward its rotating formation slot + local neighbor separation
    for (let i = 0; i < inputs.length; i++) {
      const inp = inputs[i];
      if (inp.div.currentIntegrity <= 0) continue;
      const crowd = this.divisions.get(inp.div.id);
      if (!crowd) continue;

      const sinY = Math.sin(crowd.smoothYaw);
      const cosY = Math.cos(crowd.smoothYaw);

      const targetClip =
        inp.status === 'engaging'
          ? VAT_CLIP_ATTACK
          : inp.speedNorm > 1.08 || inp.status === 'flanking' || inp.status === 'retreating'
          ? VAT_CLIP_CHARGE
          : inp.isMoving || inp.speedNorm > 0.08
          ? VAT_CLIP_WALK
          : VAT_CLIP_IDLE;

      const targetRout = inp.status === 'routed' ? 1 : 0;

      for (let s = 0; s < crowd.slots.length; s++) {
        const slot = crowd.slots[s];
        const targetX = inp.wx + cosY * slot.slotLocalX + sinY * slot.slotLocalZ;
        const targetZ = inp.wz - sinY * slot.slotLocalX + cosY * slot.slotLocalZ;
        _tmpSlotTarget.set(targetX, 0, targetZ);
        slot.arrive.target.copy(_tmpSlotTarget);

        const px = slot.vehicle.position.x;
        const pz = slot.vehicle.position.z;

        // If far teleport (initial spawn / scrub), snap cleanly without dragging across the battlefield
        if (Math.hypot(targetX - px, targetZ - pz) > 10) {
          slot.vehicle.position.set(targetX, 0, targetZ);
          slot.vehicle.velocity.set(0, 0, 0);
          slot.yaw = crowd.smoothYaw;
        } else {
          // Populate nearby 3x3 spatial cell neighbors (max 5 closest to cap cost cleanly)
          const neighbors = slot.vehicle.neighbors;
          neighbors.length = 0;
          const col = Math.max(0, Math.min(GRID_COLS - 1, ((px - GRID_ORIGIN_X) / GRID_CELL_SIZE) | 0));
          const row = Math.max(0, Math.min(GRID_ROWS - 1, ((pz - GRID_ORIGIN_Z) / GRID_CELL_SIZE) | 0));
          for (let dr = -1; dr <= 1 && neighbors.length < 5; dr++) {
            const nr = row + dr;
            if (nr < 0 || nr >= GRID_ROWS) continue;
            for (let dc = -1; dc <= 1 && neighbors.length < 5; dc++) {
              const nc = col + dc;
              if (nc < 0 || nc >= GRID_COLS) continue;
              const bucket = this.spatialBuckets[nr * GRID_COLS + nc];
              for (let b = 0; b < bucket.length && neighbors.length < 5; b++) {
                const cand = bucket[b];
                if (cand === slot) continue;
                const d2 =
                  (cand.vehicle.position.x - px) * (cand.vehicle.position.x - px) +
                  (cand.vehicle.position.z - pz) * (cand.vehicle.position.z - pz);
                if (d2 > 0.0001 && d2 < 1.32) {
                  neighbors.push(cand.vehicle);
                }
              }
            }
          }

          const oldX = px;
          const oldZ = pz;
          slot.vehicle.update(simStep);

          // Hard-tether soldier cleanly within 0.85m of assigned slot so formation cohesion never breaks
          const nx = slot.vehicle.position.x;
          const nz = slot.vehicle.position.z;
          const devX = nx - targetX;
          const devZ = nz - targetZ;
          const devDist = Math.hypot(devX, devZ);
          if (devDist > 0.85) {
            const clampScale = 0.85 / devDist;
            slot.vehicle.position.x = targetX + devX * clampScale;
            slot.vehicle.position.z = targetZ + devZ * clampScale;
          }

          const stepDist = Math.hypot(slot.vehicle.position.x - oldX, slot.vehicle.position.z - oldZ);
          if (stepDist > 0.0004) {
            const maxVisualStep = 28 * simStep;
            slot.walkPhase += Math.min(stepDist * 3.4, maxVisualStep);
            slot.wheelAngle += Math.min(stepDist * 2.2, maxVisualStep * 0.7);
          } else if (inp.status === 'engaging') {
            slot.walkPhase += simStep * 4.2;
          }

          // Smooth soldier yaw toward division smooth heading
          slot.yaw += shortestAngleDiff(slot.yaw, crowd.smoothYaw) * Math.min(1, simStep * 12);
        }

        slot.speedNorm += (inp.speedNorm - slot.speedNorm) * Math.min(1, simStep * 10);
        slot.routWeight += (targetRout - slot.routWeight) * Math.min(1, simStep * 8);

        if (slot.clipIdx !== targetClip) {
          slot.prevClipIdx = slot.clipIdx;
          slot.clipIdx = targetClip;
          slot.blendWeight = 0.02;
        } else if (slot.blendWeight < 1) {
          slot.blendWeight = Math.min(1, slot.blendWeight + simStep * 5.2);
        }
      }
    }
  }
}
