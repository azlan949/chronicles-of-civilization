import React, { useEffect, useState } from 'react';
import * as THREE from 'three';
import { SideId, UnitCategory } from '../../../types/warzone';
import { buildSingleUnitMesh3D } from './unitModels3d';
import { disposeObject3D } from './warzone3dConfig';
import { UnitSprite } from '../UnitSprite';

const THUMB_CACHE = new Map<string, string>();
let sharedRenderer: THREE.WebGLRenderer | null = null;
let webglThumbSupported: boolean | null = null;

function renderUnitThumbnailDataUrl(
  unitTypeId: string,
  category: UnitCategory,
  side: SideId
): string | null {
  const key = `${unitTypeId}__${side}`;
  const existing = THUMB_CACHE.get(key);
  if (existing) return existing;

  if (webglThumbSupported === false) return null;

  try {
    if (!sharedRenderer) {
      sharedRenderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        preserveDrawingBuffer: true,
      });
      sharedRenderer.setSize(112, 112);
      sharedRenderer.setPixelRatio(1);
      webglThumbSupported = true;
    }

    const scene = new THREE.Scene();
    const amb = new THREE.AmbientLight(0xffffff, 1.35);
    const dir = new THREE.DirectionalLight(0xfff4dd, 2.1);
    dir.position.set(2.5, 4.2, 3.0);
    const rim = new THREE.DirectionalLight(side === 'red' ? 0xfca5a5 : 0x93c5fd, 0.9);
    rim.position.set(-2.5, 2.0, -2.0);
    scene.add(amb, dir, rim);

    const mesh = buildSingleUnitMesh3D(unitTypeId, category, side);
    mesh.rotation.y = Math.PI * 0.24;
    scene.add(mesh);

    // Auto-frame bounding box cleanly so foot soldiers, elephants, cannons, and ships fill the frame
    const box = new THREE.Box3().setFromObject(mesh);
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);
    const maxDim = Math.max(0.9, size.x, size.y, size.z);

    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
    const dist = maxDim * 1.95;
    camera.position.set(center.x + dist * 0.45, center.y + dist * 0.48, center.z + dist * 0.88);
    camera.lookAt(center);

    sharedRenderer.clear();
    sharedRenderer.render(scene, camera);

    const dataUrl = sharedRenderer.domElement.toDataURL('image/png');
    scene.remove(mesh);
    disposeObject3D(mesh);

    if (dataUrl && dataUrl.startsWith('data:image/png')) {
      THUMB_CACHE.set(key, dataUrl);
      return dataUrl;
    }
    return null;
  } catch {
    webglThumbSupported = false;
    return null;
  }
}

export interface Unit3DThumbnailProps {
  unitTypeId: string;
  category: UnitCategory;
  side?: SideId;
  size?: number;
  className?: string;
}

/**
 * Renders an authentic offscreen Three.js 3D preview snapshot for every inventory unit,
 * reusing one shared WebGL renderer cleanly and falling back to UnitSprite if unavailable.
 */
export const Unit3DThumbnail: React.FC<Unit3DThumbnailProps> = ({
  unitTypeId,
  category,
  side = 'red',
  size = 44,
  className = '',
}) => {
  const [src, setSrc] = useState<string | null>(() =>
    THUMB_CACHE.get(`${unitTypeId}__${side}`) ?? null
  );

  useEffect(() => {
    const cached = THUMB_CACHE.get(`${unitTypeId}__${side}`);
    if (cached) {
      setSrc(cached);
      return;
    }
    const rendered = renderUnitThumbnailDataUrl(unitTypeId, category, side);
    setSrc(rendered);
  }, [unitTypeId, category, side]);

  if (!src) {
    return (
      <UnitSprite
        unitTypeId={unitTypeId}
        category={category}
        side={side}
        size={size}
        className={className}
      />
    );
  }

  return (
    <img
      src={src}
      alt={unitTypeId}
      width={size}
      height={size}
      draggable={false}
      className={`object-contain select-none ${className}`}
      style={{ width: size, height: size }}
    />
  );
};
