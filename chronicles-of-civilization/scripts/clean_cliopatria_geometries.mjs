/**
 * Clean Cliopatria GeoJSON bundles:
 * 1. Remove the two stray 0.005 deg^2 rectangular boxes on the Pakistan-Afghanistan border
 *    falsely attached to `Republic of India` (1948..2024) in `era_15.json`
 *    (which caused two spurious "REPUBLIC OF INDIA" map labels on the Pak-Afghan border).
 * 2. Remove the post-1971 East Bengal Sundarbans stray square (`[89.96..90.13, 21.95..22.08]`)
 *    still attached to `Islamic Republic of Pakistan` for `fromYear >= 1972`.
 * 3. Normalize all rings across era_01..era_15 (dedup consecutive identical points,
 *    ensure closure, strip empty/degenerate rings < 4 coords, strip any hole outside outer ring).
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = 'd:/3rd sem/default word doc/vibe c tests/my first ever project/chronicles-of-civilization-fixed (1)/chronicles-of-civilization';
const BUNDLES_DIR = path.join(ROOT, 'public/data/cliopatria/bundles');

function bbox(ring) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of ring) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return [minX, minY, maxX, maxY];
}

function ringAreaAbs(ring) {
  let a = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    a += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
  }
  return Math.abs(a) / 2;
}

function cleanRing(ring) {
  const out = [];
  for (const pt of ring) {
    if (!Array.isArray(pt) || pt.length < 2) continue;
    const x = pt[0], y = pt[1];
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    if (out.length === 0 || out[out.length - 1][0] !== x || out[out.length - 1][1] !== y) {
      out.push([x, y]);
    }
  }
  if (out.length >= 3) {
    const first = out[0], last = out[out.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) {
      out.push([first[0], first[1]]);
    }
  }
  return out;
}

function ptInRing(pt, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
    if (((yi > pt[1]) !== (yj > pt[1])) && (pt[0] < (xj - xi) * (pt[1] - yi) / ((yj - yi) || 1e-12) + xi)) {
      inside = !inside;
    }
  }
  return inside;
}

let removedIndiaPakBorderBoxes = 0;
let removedPakBengalBoxes = 0;
let strippedBadHoles = 0;
let hanPropsSample = null;

for (const bf of fs.readdirSync(BUNDLES_DIR).sort()) {
  const fp = path.join(BUNDLES_DIR, bf);
  const fc = JSON.parse(fs.readFileSync(fp, 'utf8'));
  let changed = false;

  for (const f of fc.features) {
    const p = f.properties;
    if (!hanPropsSample && /han dynasty/i.test(p.name) && p.fromYear <= 100 && p.toYear >= 1) {
      hanPropsSample = { ...p };
    }
    const g = f.geometry;
    if (!g) continue;
    const isMulti = g.type === 'MultiPolygon';
    const rawPolys = isMulti ? g.coordinates : [g.coordinates];
    const cleanPolys = [];

    for (const poly of rawPolys) {
      if (!poly.length) continue;
      const outer = cleanRing(poly[0]);
      if (outer.length < 4 || ringAreaAbs(outer) < 1e-9) {
        changed = true;
        continue;
      }
      const [minX, minY, maxX, maxY] = bbox(outer);
      const area = ringAreaAbs(outer);

      // 1. Remove stray Pak-Afghan border micro-squares from Republic of India (1948..2024)
      if (/republic of india/i.test(p.name) && area < 0.02 && maxX < 68 && minY > 28 && maxY < 32) {
        removedIndiaPakBorderBoxes++;
        changed = true;
        continue;
      }
      // 2. Remove stray Bengal square attached to Pakistan post-1971
      if (/pakistan/i.test(p.name) && p.fromYear >= 1972 && area < 0.03 && minX > 88 && maxX < 92 && minY > 20 && maxY < 24) {
        removedPakBengalBoxes++;
        changed = true;
        continue;
      }

      const validHoles = [];
      for (let hi = 1; hi < poly.length; hi++) {
        const hr = cleanRing(poly[hi]);
        if (hr.length < 4 || ringAreaAbs(hr) < 1e-9) {
          changed = true;
          continue;
        }
        const samples = [hr[0], hr[Math.floor(hr.length / 3)], hr[Math.floor((2 * hr.length) / 3)]];
        if (!samples.some((pt) => ptInRing(pt, outer))) {
          strippedBadHoles++;
          changed = true;
          continue;
        }
        validHoles.push(hr);
      }
      cleanPolys.push([outer, ...validHoles]);
    }

    if (cleanPolys.length > 0) {
      if (isMulti) g.coordinates = cleanPolys;
      else g.coordinates = cleanPolys[0];
    }
  }

  if (changed) {
    fs.writeFileSync(fp, JSON.stringify(fc), 'utf8');
    console.log('Updated', bf);
  }
}

console.log({
  removedIndiaPakBorderBoxes,
  removedPakBengalBoxes,
  strippedBadHoles,
  hanPropsSample,
});
