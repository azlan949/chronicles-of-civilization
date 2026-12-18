import * as THREE from 'three';

export const EARTH_RADIUS = 100;
const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

/**
 * Converts geographic (lat, lng) in degrees to 3D Cartesian coordinates matching
 * Three.js SphereGeometry UV orientation (equirectangular u=(lng+180)/360, v=(lat+90)/180).
 */
export function latLonToSphere(
  lat: number,
  lng: number,
  radius: number = EARTH_RADIUS,
  out: THREE.Vector3 = new THREE.Vector3()
): THREE.Vector3 {
  const latRad = Math.max(-89.9, Math.min(89.9, lat)) * DEG2RAD;
  const lngRad = lng * DEG2RAD;
  const cosLat = Math.cos(latRad);
  out.set(
    radius * cosLat * Math.cos(lngRad),
    radius * Math.sin(latRad),
    -radius * cosLat * Math.sin(lngRad)
  );
  return out;
}

/**
 * Converts a 3D point on/above the globe back into geographic [lat, lng] degrees.
 */
export function sphereToLatLon(vec: THREE.Vector3): { lat: number; lng: number } {
  const r = vec.length() || EARTH_RADIUS;
  const lat = Math.asin(Math.max(-1, Math.min(1, vec.y / r))) * RAD2DEG;
  const lng = Math.atan2(-vec.z, vec.x) * RAD2DEG;
  return { lat, lng };
}

/**
 * Builds a tangent-aligned local basis matrix so 3D surface objects & monuments
 * stand upright along the local outward sphere normal with north aligned.
 */
export function orientObjectOnSphere(
  obj: THREE.Object3D,
  lat: number,
  lng: number,
  radius: number = EARTH_RADIUS
): void {
  const pos = latLonToSphere(lat, lng, radius);
  obj.position.copy(pos);
  const normal = pos.clone().normalize();
  const northPole = new THREE.Vector3(0, 1, 0);
  const east = new THREE.Vector3().crossVectors(northPole, normal);
  if (east.lengthSq() < 1e-6) {
    east.set(0, 0, -1);
  } else {
    east.normalize();
  }
  const north = new THREE.Vector3().crossVectors(normal, east).normalize();
  const mat = new THREE.Matrix4().makeBasis(east, normal, north.negate());
  obj.quaternion.setFromRotationMatrix(mat);
}

function cleanRing(ring: number[][]): number[][] {
  if (!ring || ring.length < 3) return [];
  const out: number[][] = [];
  for (let i = 0; i < ring.length; i++) {
    const pt = ring[i];
    if (!Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) continue;
    if (
      out.length === 0 ||
      Math.abs(out[out.length - 1][0] - pt[0]) > 1e-5 ||
      Math.abs(out[out.length - 1][1] - pt[1]) > 1e-5
    ) {
      out.push([pt[0], pt[1]]);
    }
  }
  if (
    out.length > 1 &&
    Math.abs(out[0][0] - out[out.length - 1][0]) < 1e-5 &&
    Math.abs(out[0][1] - out[out.length - 1][1]) < 1e-5
  ) {
    out.pop();
  }
  return out.length >= 3 ? out : [];
}

/**
 * Unwraps antimeridian jumps on longitudes so rings crossing +-180 render continuously.
 */
function unwrapAntimeridianRing(ring: number[][]): number[][] {
  if (ring.length < 2) return ring;
  const out: number[][] = [[ring[0][0], ring[0][1]]];
  for (let i = 1; i < ring.length; i++) {
    let lng = ring[i][0];
    const prevLng = out[out.length - 1][0];
    while (lng - prevLng > 180) lng -= 360;
    while (lng - prevLng < -180) lng += 360;
    out.push([lng, ring[i][1]]);
  }
  return out;
}

/**
 * Resamples boundary ring edges larger than maxStepDeg to follow sphere curvature smoothly.
 */
function densifyRing(ring: number[][], maxStepDeg = 3.2): number[][] {
  if (ring.length < 3) return ring;
  const dense: number[][] = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    dense.push(a);
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d > maxStepDeg) {
      const steps = Math.min(24, Math.ceil(d / maxStepDeg));
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        dense.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    }
  }
  return dense;
}

/**
 * Unwraps a hole ring relative to an already-unwrapped reference longitude.
 */
function unwrapRingNear(ring: number[][], refLng: number): number[][] {
  if (ring.length === 0) return ring;
  let firstLng = ring[0][0];
  while (firstLng - refLng > 180) firstLng -= 360;
  while (firstLng - refLng < -180) firstLng += 360;
  const out: number[][] = [[firstLng, ring[0][1]]];
  for (let i = 1; i < ring.length; i++) {
    let lng = ring[i][0];
    const prevLng = out[out.length - 1][0];
    while (lng - prevLng > 180) lng -= 360;
    while (lng - prevLng < -180) lng += 360;
    out.push([lng, ring[i][1]]);
  }
  return out;
}

/**
 * Recursively subdivides any large triangle in (lng, lat) space so no triangle chord
 * dips noticeably beneath the curved Earth sphere.
 */
function subdivideTrianglesForSphere(
  verts2d: number[][],
  tris: number[],
  maxEdgeDeg: number,
  maxTris: number
): { verts2d: number[][]; tris: number[] } {
  const curVerts = verts2d.map((v) => [v[0], v[1]]);
  let curTris = tris;
  const midpointCache = new Map<string, number>();

  const getMid = (ia: number, ib: number): number => {
    const key = ia < ib ? `${ia}_${ib}` : `${ib}_${ia}`;
    const existing = midpointCache.get(key);
    if (existing !== undefined) return existing;
    const va = curVerts[ia];
    const vb = curVerts[ib];
    const ni = curVerts.length;
    curVerts.push([(va[0] + vb[0]) * 0.5, (va[1] + vb[1]) * 0.5]);
    midpointCache.set(key, ni);
    return ni;
  };

  // Coarse-to-fine threshold sweep: guarantees massive interior continental chords
  // (>3.2 deg, keeping spherical sagitta < 0.04 well above Earth sphere curvature) are ALWAYS
  // subdivided so territory fills never sink under the globe at maximum zoom.
  const thresholds = [22, 11, 5.4, 3.2, maxEdgeDeg];
  const minSafeEdge = 3.2;

  for (const threshold of thresholds) {
    const nextTris: number[] = [];
    let subdividedAny = false;
    let remainingTris = curTris.length / 3;
    for (let t = 0; t < curTris.length; t += 3) {
      const i0 = curTris[t];
      const i1 = curTris[t + 1];
      const i2 = curTris[t + 2];
      const p0 = curVerts[i0];
      const p1 = curVerts[i1];
      const p2 = curVerts[i2];
      const e01 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      const e12 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
      const e20 = Math.hypot(p0[0] - p2[0], p0[1] - p2[1]);
      const longest = Math.max(e01, e12, e20);

      const mustSplitForSphereClearance = longest > minSafeEdge;
      const canRefine = nextTris.length / 3 + remainingTris < maxTris;
      if (longest > threshold && (mustSplitForSphereClearance || canRefine)) {
        const m01 = getMid(i0, i1);
        const m12 = getMid(i1, i2);
        const m20 = getMid(i2, i0);
        nextTris.push(i0, m01, m20, m01, i1, m12, m20, m12, i2, m01, m12, m20);
        subdividedAny = true;
      } else {
        nextTris.push(i0, i1, i2);
      }
      remainingTris -= 1;
    }
    curTris = nextTris;
    if (!subdividedAny && threshold <= maxEdgeDeg) break;
  }

  return { verts2d: curVerts, tris: curTris };
}

function signedArea2D(ring: number[][]): number {
  let sum = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    sum += a[0] * b[1] - b[0] * a[1];
  }
  return sum / 2;
}

function pointInRing2D(pt: number[], ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1];
    const xj = ring[j][0], yj = ring[j][1];
    if (((yi > pt[1]) !== (yj > pt[1])) && (pt[0] < ((xj - xi) * (pt[1] - yi)) / ((yj - yi) || 1e-12) + xi)) {
      inside = !inside;
    }
  }
  return inside;
}

/**
 * Converts a GeoJSON Polygon or MultiPolygon into a single curved Three.js BufferGeometry
 * sitting tightly at `radius` above the sphere center.
 */
export function buildCurvedGeoPolygonGeometry(
  geometry: GeoJSON.Polygon | GeoJSON.MultiPolygon,
  radius: number = EARTH_RADIUS + 0.22,
  maxEdgeDeg = 4.2,
  maxTriangles = 4200
): THREE.BufferGeometry | null {
  const polygons =
    geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;

  const allPositions: number[] = [];
  const allNormals: number[] = [];
  const allIndices: number[] = [];
  let vertexOffset = 0;
  const tmpVec = new THREE.Vector3();
  const tmpNorm = new THREE.Vector3();

  // Compute area weight per part so large continental mainland polygons get proportional triangle budget
  const polyBounds: Array<{ unwrapped: number[][]; areaWeight: number; rawHoles: number[][][] }> = [];
  let totalAreaWeight = 0;
  for (const poly of polygons) {
    if (!poly || !poly[0]) continue;
    const cleaned = cleanRing(poly[0]);
    if (cleaned.length < 3) continue;
    let unwrapped = unwrapAntimeridianRing(cleaned);
    let minLng = Infinity, maxLng = -Infinity, minLat = Infinity, maxLat = -Infinity;
    for (const pt of unwrapped) {
      if (pt[0] < minLng) minLng = pt[0];
      if (pt[0] > maxLng) maxLng = pt[0];
      if (pt[1] < minLat) minLat = pt[1];
      if (pt[1] > maxLat) maxLat = pt[1];
    }
    if (maxLng - minLng > 355) continue;
    if (signedArea2D(unwrapped) < 0) unwrapped = [...unwrapped].reverse();
    const w = Math.max(0.5, (maxLng - minLng) * (maxLat - minLat));
    totalAreaWeight += w;
    polyBounds.push({ unwrapped, areaWeight: w, rawHoles: poly.slice(1) });
  }

  for (const item of polyBounds) {
    const denseOuter = densifyRing(item.unwrapped, maxEdgeDeg);
    const contourVecs = denseOuter.map(([lng, lat]) => new THREE.Vector2(lng, lat));
    const holeRings: number[][][] = [];
    const holeVecs: THREE.Vector2[][] = [];
    for (const rawH of item.rawHoles) {
      const cleanedHole = cleanRing(rawH);
      if (cleanedHole.length < 3) continue;
      let unwrappedHole = unwrapRingNear(cleanedHole, denseOuter[0][0]);
      // Guard against hole_outside_outer corrupting ShapeUtils ear-clipping
      const samplePts = [
        unwrappedHole[0],
        unwrappedHole[Math.floor(unwrappedHole.length / 3)],
        unwrappedHole[Math.floor((2 * unwrappedHole.length) / 3)],
      ];
      if (!samplePts.some((pt) => pointInRing2D(pt, item.unwrapped))) continue;
      if (signedArea2D(unwrappedHole) > 0) unwrappedHole = [...unwrappedHole].reverse();
      const denseHole = densifyRing(unwrappedHole, maxEdgeDeg);
      holeRings.push(denseHole);
      holeVecs.push(denseHole.map(([lng, lat]) => new THREE.Vector2(lng, lat)));
    }

    let triFaces = THREE.ShapeUtils.triangulateShape(contourVecs, holeVecs);
    // Fallback if overlapping enclave holes corrupt ear-clipping and leave empty void
    if ((!triFaces || triFaces.length === 0) && holeVecs.length > 0) {
      holeRings.length = 0;
      triFaces = THREE.ShapeUtils.triangulateShape(contourVecs, []);
    }
    if (!triFaces || triFaces.length === 0) continue;

    const tris: number[] = [];
    for (let t = 0; t < triFaces.length; t++) {
      const f = triFaces[t];
      tris.push(f[0], f[1], f[2]);
    }
    const combinedVerts2d: number[][] = [...denseOuter];
    for (const hr of holeRings) combinedVerts2d.push(...hr);

    const partBudget = Math.max(
      1400,
      Math.floor((maxTriangles * item.areaWeight) / Math.max(0.5, totalAreaWeight))
    );
    const sub = subdivideTrianglesForSphere(
      combinedVerts2d,
      tris,
      maxEdgeDeg,
      partBudget
    );

    for (const pt of sub.verts2d) {
      latLonToSphere(pt[1], pt[0], radius, tmpVec);
      allPositions.push(tmpVec.x, tmpVec.y, tmpVec.z);
      tmpNorm.copy(tmpVec).normalize();
      allNormals.push(tmpNorm.x, tmpNorm.y, tmpNorm.z);
    }

    for (const idx of sub.tris) {
      allIndices.push(vertexOffset + idx);
    }
    vertexOffset += sub.verts2d.length;
  }

  if (allIndices.length < 3) return null;

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(allPositions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(allNormals, 3));
  geo.setIndex(allIndices);
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Generates curved 3D line-segment pairs (for THREE.LineSegments) hugging the sphere surface
 * for polygon borders, roads, waterways, and geographic coastlines.
 */
export function buildSphericalLineSegmentsPositions(
  ringsOrLines: number[][][],
  radius: number = EARTH_RADIUS + 0.3,
  maxSegmentDeg = 2.6,
  closeRings = true
): Float32Array {
  const segs: number[] = [];
  const pA = new THREE.Vector3();
  const pB = new THREE.Vector3();

  for (const rawLine of ringsOrLines) {
    if (!rawLine || rawLine.length < 2) continue;
    const unwrapped = unwrapAntimeridianRing(rawLine);
    const count = closeRings ? unwrapped.length : unwrapped.length - 1;
    for (let i = 0; i < count; i++) {
      const a = unwrapped[i];
      const b = unwrapped[(i + 1) % unwrapped.length];
      if (!Number.isFinite(a[0]) || !Number.isFinite(a[1]) || !Number.isFinite(b[0]) || !Number.isFinite(b[1])) {
        continue;
      }
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (d > 170) continue; // Skip spurious antimeridian wrap lines
      const steps = Math.max(1, Math.min(20, Math.ceil(d / maxSegmentDeg)));
      for (let s = 0; s < steps; s++) {
        const t0 = s / steps;
        const t1 = (s + 1) / steps;
        latLonToSphere(
          a[1] + (b[1] - a[1]) * t0,
          a[0] + (b[0] - a[0]) * t0,
          radius,
          pA
        );
        latLonToSphere(
          a[1] + (b[1] - a[1]) * t1,
          a[0] + (b[0] - a[0]) * t1,
          radius,
          pB
        );
        segs.push(pA.x, pA.y, pA.z, pB.x, pB.y, pB.z);
      }
    }
  }
  return new Float32Array(segs);
}

/**
 * Generates an elevated great-circle spherical arc between two geographic coordinates
 * for military campaign vectors and diplomatic/trade links.
 */
export function buildGreatCircleArcPoints(
  fromLatLng: [number, number],
  toLatLng: [number, number],
  segments = 32,
  baseRadius: number = EARTH_RADIUS + 0.45,
  peakAltitude = 4.2
): THREE.Vector3[] {
  const start = latLonToSphere(fromLatLng[0], fromLatLng[1], 1).normalize();
  const end = latLonToSphere(toLatLng[0], toLatLng[1], 1).normalize();
  const angle = Math.acos(Math.max(-1, Math.min(1, start.dot(end))));
  const dynamicPeak = Math.min(peakAltitude, Math.max(0.8, angle * EARTH_RADIUS * 0.14));

  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const dir = new THREE.Vector3().copy(start).lerp(end, t).normalize();
    const arcLift = Math.sin(t * Math.PI) * dynamicPeak;
    pts.push(dir.multiplyScalar(baseRadius + arcLift));
  }
  return pts;
}

/**
 * Approximate geographic centroid [lat, lng] of a GeoJSON Polygon/MultiPolygon outer ring.
 */
export function getGeoPolygonCentroid(
  geometry: GeoJSON.Polygon | GeoJSON.MultiPolygon
): [number, number] | null {
  const outer =
    geometry.type === 'Polygon'
      ? geometry.coordinates[0]
      : geometry.coordinates.reduce<number[][]>((best, poly) => {
          const r = poly[0] || [];
          return r.length > best.length ? r : best;
        }, []);

  if (!outer || outer.length < 3) return null;
  let sumLat = 0;
  let sumLng = 0;
  const unwrapped = unwrapAntimeridianRing(outer);
  for (const pt of unwrapped) {
    sumLng += pt[0];
    sumLat += pt[1];
  }
  const lng = sumLng / unwrapped.length;
  const normalizedLng = ((((lng + 180) % 360) + 360) % 360) - 180;
  return [sumLat / unwrapped.length, normalizedLng];
}

/**
 * Generates up to `maxSamples` distributed interior [lat, lng] label anchors across
 * large MultiPolygons or wide continental empires so zoomed-in views still display labels.
 */
export function getGeoPolygonSampleAnchors(
  geometry: GeoJSON.Polygon | GeoJSON.MultiPolygon,
  maxSamples = 4
): Array<[number, number]> {
  const polys = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  if (!polys || polys.length === 0) return [];

  const ranked: Array<{ area: number; centroid: [number, number] }> = [];
  for (const poly of polys) {
    const outer = poly?.[0];
    if (!outer || outer.length < 3) continue;
    const unwrapped = unwrapAntimeridianRing(outer);
    const area = Math.abs(signedArea2D(unwrapped));
    let sumLat = 0;
    let sumLng = 0;
    for (const pt of unwrapped) {
      sumLng += pt[0];
      sumLat += pt[1];
    }
    const lng = ((((sumLng / unwrapped.length + 180) % 360) + 360) % 360) - 180;
    const lat = sumLat / unwrapped.length;
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      ranked.push({ area, centroid: [lat, lng] });
    }
  }

  if (ranked.length === 0) return [];
  ranked.sort((a, b) => b.area - a.area);

  const anchors: Array<[number, number]> = [ranked[0].centroid];
  const primaryArea = ranked[0].area;
  for (let i = 1; i < ranked.length && anchors.length < maxSamples; i++) {
    // Only add distinct regional anchors for substantial disconnected holdings
    if (ranked[i].area < Math.max(4, primaryArea * 0.12)) continue;
    const farEnough = anchors.every(
      ([la, lo]) => Math.hypot(la - ranked[i].centroid[0], lo - ranked[i].centroid[1]) > 9
    );
    if (farEnough) anchors.push(ranked[i].centroid);
  }
  return anchors;
}
