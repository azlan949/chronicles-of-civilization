import * as THREE from 'three';
import { EARTH_RADIUS, latLonToSphere } from '../../../utils/sphericalGeometry';

export interface CameraTargetState {
  lat: number;
  lng: number;
  altitude: number; // height above EARTH_RADIUS
  tiltRad: number;  // 0 = straight nadir, ~0.55 = oblique horizon glimpse
}

/**
 * Converts a legacy MapLibre-like zoom level (1.4 .. 11) to orbital altitude above EARTH_RADIUS=100.
 */
export function zoomToAltitude(zoom: number): number {
  const clamped = Math.max(1.2, Math.min(11, zoom));
  // zoom 1.5 -> ~210, zoom 2.2 -> ~160, zoom 4.5 -> ~64, zoom 6.5 -> ~28, zoom 9 -> ~12
  return Math.max(8.5, Math.min(240, 290 * Math.pow(0.68, clamped - 0.8)));
}

export function altitudeToZoom(altitude: number): number {
  const clamped = Math.max(8.5, Math.min(240, altitude));
  return 0.8 + Math.log(clamped / 290) / Math.log(0.68);
}

/**
 * Critically-damped spherical orbit + smooth flyTo controller around EARTH_RADIUS.
 * Scales drag speed inversely with orbital altitude so inspecting cities/battles feels precise
 * while spinning across continents remains effortless.
 */
export class EarthCameraController {
  public current: CameraTargetState;
  public target: CameraTargetState;
  private velLat = 0;
  private velLng = 0;
  private isDragging = false;
  private isTilting = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private dragDistPx = 0;
  private activeFlyDuration = 0;

  private readonly tmpSurf = new THREE.Vector3();
  private readonly tmpNormal = new THREE.Vector3();
  private readonly tmpNorth = new THREE.Vector3();
  private readonly tmpEast = new THREE.Vector3();
  private readonly tmpCamPos = new THREE.Vector3();
  private readonly tmpLook = new THREE.Vector3();

  constructor(initialLat = 28, initialLng = 24, initialZoom = 2.1) {
    const alt = zoomToAltitude(initialZoom);
    this.current = { lat: initialLat, lng: initialLng, altitude: alt, tiltRad: 0.08 };
    this.target = { ...this.current };
  }

  public get didDragMove(): boolean {
    return this.dragDistPx > 6;
  }

  public get currentZoom(): number {
    return altitudeToZoom(this.current.altitude);
  }

  public flyTo(lat: number, lng: number, zoom = 4.8): void {
    const wrappedLng = this.shortestLongitudeTarget(this.current.lng, lng);
    const alt = zoomToAltitude(zoom);
    this.target.lat = Math.max(-80, Math.min(80, lat));
    this.target.lng = wrappedLng;
    this.target.altitude = alt;
    // Slight oblique angle when close to the Earth gives great 3D perspective on monuments/territories
    this.target.tiltRad = alt < 48 ? 0.36 : alt < 95 ? 0.2 : 0.08;
    this.velLat = 0;
    this.velLng = 0;
    this.activeFlyDuration = 1.0;
  }

  public resetToGlobal(): void {
    this.flyTo(26, 20, 1.9);
    this.target.tiltRad = 0.05;
  }

  public adjustZoomBy(factor: number): void {
    this.target.altitude = Math.max(8.5, Math.min(240, this.target.altitude * factor));
    if (this.target.altitude > 110 && this.target.tiltRad > 0.16) {
      this.target.tiltRad = 0.08;
    }
  }

  public setTilt(tiltRad: number): void {
    this.target.tiltRad = Math.max(0, Math.min(0.68, tiltRad));
  }

  public onPointerDown(clientX: number, clientY: number, button: number, shiftKey: boolean): void {
    this.isDragging = true;
    this.isTilting = button === 2 || shiftKey;
    this.lastPointerX = clientX;
    this.lastPointerY = clientY;
    this.dragDistPx = 0;
    this.velLat = 0;
    this.velLng = 0;
    this.activeFlyDuration = 0;
  }

  public onPointerMove(clientX: number, clientY: number): void {
    if (!this.isDragging) return;
    const dx = clientX - this.lastPointerX;
    const dy = clientY - this.lastPointerY;
    this.lastPointerX = clientX;
    this.lastPointerY = clientY;
    this.dragDistPx += Math.hypot(dx, dy);

    if (this.isTilting) {
      this.target.tiltRad = Math.max(0, Math.min(0.68, this.target.tiltRad - dy * 0.0045));
      return;
    }

    const scaleDegPerPx = Math.max(0.025, (this.current.altitude / EARTH_RADIUS) * 0.21);
    const cosLat = Math.max(0.3, Math.cos((this.current.lat * Math.PI) / 180));
    const dLng = -(dx * scaleDegPerPx) / cosLat;
    const dLat = dy * scaleDegPerPx;

    this.target.lng += dLng;
    this.target.lat = Math.max(-80, Math.min(80, this.target.lat + dLat));

    // Record gentle throw velocity for smooth release inertia
    this.velLng = dLng * 0.35;
    this.velLat = dLat * 0.35;
  }

  public onPointerUp(): void {
    this.isDragging = false;
    this.isTilting = false;
  }

  public onWheel(deltaY: number, anchorCoords?: { lat: number; lng: number } | null): void {
    const clamped = Math.max(-140, Math.min(140, deltaY));
    const scale = Math.exp(clamped * 0.00145);
    const prevTargetAlt = this.target.altitude;
    const nextAlt = Math.max(8.5, Math.min(240, prevTargetAlt * scale));
    this.target.altitude = nextAlt;

    // When zooming in around a hovered geographic coordinate, gently bias focus toward that point
    if (anchorCoords && nextAlt < prevTargetAlt) {
      const zoomFrac = Math.min(0.22, (1 - nextAlt / prevTargetAlt) * 0.65);
      const tgtLng = this.shortestLongitudeTarget(this.target.lng, anchorCoords.lng);
      this.target.lat = Math.max(-80, Math.min(80, this.target.lat + (anchorCoords.lat - this.target.lat) * zoomFrac));
      this.target.lng = this.target.lng + (tgtLng - this.target.lng) * zoomFrac;
    }
  }

  public panByDegrees(dLat: number, dLng: number): void {
    const scale = Math.max(0.2, this.current.altitude / EARTH_RADIUS);
    this.target.lat = Math.max(-80, Math.min(80, this.target.lat + dLat * scale));
    this.target.lng += dLng * scale;
  }

  private shortestLongitudeTarget(fromLng: number, toLng: number): number {
    let diff = ((((toLng - fromLng) % 360) + 540) % 360) - 180;
    return fromLng + diff;
  }

  public update(dtSec: number, camera: THREE.PerspectiveCamera): boolean {
    const dt = Math.min(0.05, Math.max(0.001, dtSec));

    if (!this.isDragging && this.activeFlyDuration <= 0) {
      if (Math.abs(this.velLng) > 0.002 || Math.abs(this.velLat) > 0.002) {
        this.target.lng += this.velLng;
        this.target.lat = Math.max(-80, Math.min(80, this.target.lat + this.velLat));
        const decay = Math.exp(-7.5 * dt);
        this.velLng *= decay;
        this.velLat *= decay;
      }
    }

    if (this.activeFlyDuration > 0) {
      this.activeFlyDuration = Math.max(0, this.activeFlyDuration - dt);
    }

    const alpha = 1 - Math.exp(-(this.isDragging ? 18 : 7.2) * dt);
    this.current.lat += (this.target.lat - this.current.lat) * alpha;
    this.current.lng += (this.target.lng - this.current.lng) * alpha;
    this.current.altitude += (this.target.altitude - this.current.altitude) * alpha;
    this.current.tiltRad += (this.target.tiltRad - this.current.tiltRad) * alpha;

    // Normalize both angles around [-180, 180] once converged cleanly
    if (Math.abs(this.target.lng - this.current.lng) < 0.01 && !this.isDragging) {
      const wrapped = ((((this.current.lng + 180) % 360) + 360) % 360) - 180;
      const offset = wrapped - this.current.lng;
      this.current.lng += offset;
      this.target.lng += offset;
    }

    // Compute world camera position and oblique look-at point on sphere surface
    latLonToSphere(this.current.lat, this.current.lng, EARTH_RADIUS, this.tmpSurf);
    this.tmpNormal.copy(this.tmpSurf).normalize();

    const upAxis = new THREE.Vector3(0, 1, 0);
    this.tmpEast.crossVectors(upAxis, this.tmpNormal).normalize();
    this.tmpNorth.crossVectors(this.tmpNormal, this.tmpEast).normalize();

    const backOffset = Math.sin(this.current.tiltRad) * this.current.altitude;
    const radialOffset = Math.cos(this.current.tiltRad) * this.current.altitude;

    this.tmpCamPos
      .copy(this.tmpSurf)
      .addScaledVector(this.tmpNormal, radialOffset)
      .addScaledVector(this.tmpNorth, -backOffset);

    // Prevent camera from dipping under sphere surface on extreme tilt
    const minRadius = EARTH_RADIUS + 4.5;
    if (this.tmpCamPos.length() < minRadius) {
      this.tmpCamPos.normalize().multiplyScalar(minRadius);
    }

    camera.position.copy(this.tmpCamPos);
    camera.up.copy(this.tmpNorth);
    this.tmpLook.copy(this.tmpSurf);
    camera.lookAt(this.tmpLook);

    const moved =
      Math.abs(this.target.lat - this.current.lat) > 0.01 ||
      Math.abs(this.target.lng - this.current.lng) > 0.01 ||
      Math.abs(this.target.altitude - this.current.altitude) > 0.05 ||
      Math.abs(this.target.tiltRad - this.current.tiltRad) > 0.002 ||
      Math.abs(this.velLat) > 0.003 ||
      Math.abs(this.velLng) > 0.003;
    return moved;
  }
}
