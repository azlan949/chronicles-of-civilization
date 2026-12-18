import * as THREE from 'three';
import { SideId } from '../../../types/warzone';

export const MAX_BATCHED_DIVISIONS = 256;

const _dummy = new THREE.Object3D();
const _col = new THREE.Color();

/**
 * Renders ground rings, facing chevrons, banner poles, waving faction banners,
 * and health bars for ALL active divisions (across LOD0/LOD1/LOD2) in 6 total WebGL draw calls.
 */
export class DivisionChromeBatch {
  public readonly group = new THREE.Group();
  private readonly ringInst: THREE.InstancedMesh;
  private readonly chevInst: THREE.InstancedMesh;
  private readonly poleInst: THREE.InstancedMesh;
  private readonly bannerInst: THREE.InstancedMesh;
  private readonly hpBgInst: THREE.InstancedMesh;
  private readonly hpFillInst: THREE.InstancedMesh;
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private count = 0;

  constructor() {
    this.group.name = 'division_chrome_batch';

    const ringGeo = new THREE.RingGeometry(1.78, 2.12, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
    });
    this.ringInst = new THREE.InstancedMesh(ringGeo, ringMat, MAX_BATCHED_DIVISIONS);

    const chevGeo = new THREE.ConeGeometry(0.32, 0.56, 4);
    chevGeo.rotateX(Math.PI / 2);
    const chevMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.chevInst = new THREE.InstancedMesh(chevGeo, chevMat, MAX_BATCHED_DIVISIONS);

    const poleGeo = new THREE.CylinderGeometry(0.04, 0.05, 2.95, 6);
    const poleMat = new THREE.MeshLambertMaterial({ color: 0xfbbf24 });
    this.poleInst = new THREE.InstancedMesh(poleGeo, poleMat, MAX_BATCHED_DIVISIONS);

    const bannerGeo = new THREE.BoxGeometry(0.05, 0.64, 0.92);
    const bannerMat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x222222 });
    this.bannerInst = new THREE.InstancedMesh(bannerGeo, bannerMat, MAX_BATCHED_DIVISIONS);

    const hpBgGeo = new THREE.BoxGeometry(1.6, 0.16, 0.05);
    const hpBgMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    this.hpBgInst = new THREE.InstancedMesh(hpBgGeo, hpBgMat, MAX_BATCHED_DIVISIONS);

    const hpFillGeo = new THREE.BoxGeometry(1.52, 0.11, 0.07);
    const hpFillMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.hpFillInst = new THREE.InstancedMesh(hpFillGeo, hpFillMat, MAX_BATCHED_DIVISIONS);

    const all = [
      this.ringInst,
      this.chevInst,
      this.poleInst,
      this.bannerInst,
      this.hpBgInst,
      this.hpFillInst,
    ];
    for (const inst of all) {
      inst.frustumCulled = false;
      inst.castShadow = false;
      inst.receiveShadow = false;
      inst.count = 0;
      inst.setColorAt(0, _col.setHex(0xffffff)); // Ensure instanceColor buffer exists before initial shader compile
      this.group.add(inst);
    }

    this.disposables.push(
      ringGeo,
      ringMat,
      chevGeo,
      chevMat,
      poleGeo,
      poleMat,
      bannerGeo,
      bannerMat,
      hpBgGeo,
      hpBgMat,
      hpFillGeo,
      hpFillMat
    );
  }

  public beginFrame(): void {
    this.count = 0;
  }

  public pushDivision(
    wx: number,
    gy: number,
    wz: number,
    yaw: number,
    side: SideId,
    isSelected: boolean,
    integrity: number,
    flutterAngle: number
  ): void {
    if (this.count >= MAX_BATCHED_DIVISIONS) return;
    const i = this.count++;
    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);

    // 1. Ground ring
    _dummy.position.set(wx, gy + 0.08, wz);
    _dummy.rotation.set(0, yaw, 0);
    _dummy.scale.set(isSelected ? 1.06 : 0.96, 1, isSelected ? 1.06 : 0.96);
    _dummy.updateMatrix();
    this.ringInst.setMatrixAt(i, _dummy.matrix);
    _col.setHex(isSelected ? 0xfacc15 : side === 'red' ? 0xdc2626 : 0x2563eb);
    this.ringInst.setColorAt(i, _col);

    // 2. Forward chevron (local z = +2.38)
    _dummy.position.set(wx + sinY * 2.38, gy + 0.14, wz + cosY * 2.38);
    _dummy.rotation.set(0, yaw, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    this.chevInst.setMatrixAt(i, _dummy.matrix);
    _col.setHex(side === 'red' ? 0xfbbf24 : 0x93c5fd);
    this.chevInst.setColorAt(i, _col);

    // 3. Banner pole (local z = -1.05)
    _dummy.position.set(wx - sinY * 1.05, gy + 1.48, wz - cosY * 1.05);
    _dummy.rotation.set(0, yaw, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    this.poleInst.setMatrixAt(i, _dummy.matrix);

    // 4. Banner cloth (local z = -1.50, y = 2.40 + wind flutter)
    _dummy.position.set(wx - sinY * 1.5, gy + 2.4, wz - cosY * 1.5);
    _dummy.rotation.set(0, yaw + flutterAngle, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    this.bannerInst.setMatrixAt(i, _dummy.matrix);
    _col.setHex(side === 'red' ? 0xdc2626 : 0x2563eb);
    this.bannerInst.setColorAt(i, _col);

    // 5. Health bar background & fill
    _dummy.position.set(wx, gy + 3.22, wz);
    _dummy.rotation.set(0, yaw, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    this.hpBgInst.setMatrixAt(i, _dummy.matrix);

    const hpRatio = Math.max(0.05, Math.min(1, integrity / 100));
    const offsetX = -(1 - hpRatio) * 0.76;
    _dummy.position.set(wx + cosY * offsetX, gy + 3.22, wz - sinY * offsetX);
    _dummy.rotation.set(0, yaw, 0);
    _dummy.scale.set(hpRatio, 1, 1);
    _dummy.updateMatrix();
    this.hpFillInst.setMatrixAt(i, _dummy.matrix);
    _col.setHex(side === 'red' ? 0xef4444 : 0x3b82f6);
    this.hpFillInst.setColorAt(i, _col);
  }

  public commitFrame(): void {
    const n = this.count;
    const all = [
      this.ringInst,
      this.chevInst,
      this.poleInst,
      this.bannerInst,
      this.hpBgInst,
      this.hpFillInst,
    ];
    for (const inst of all) {
      inst.count = n;
      inst.visible = n > 0;
      if (n > 0) {
        inst.instanceMatrix.needsUpdate = true;
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      }
    }
  }

  public dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
    this.group.clear();
  }
}
