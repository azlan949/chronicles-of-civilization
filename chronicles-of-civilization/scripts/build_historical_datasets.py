#!/usr/bin/env python3
"""
Reproducible Historical Dataset Pipeline for Chronicles of Civilization.

Reads ONLY from ../external-repos/ (never mutating raw source archives) and builds
validated, deduplicated, provenance-tagged JSON/GeoJSON datasets into public/data/.

Usage:
  python scripts/build_historical_datasets.py
"""

from __future__ import annotations

import csv
import datetime as dt
import glob
import hashlib
import json
import math
import os
import re
import shutil
import zipfile
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent.parent
EXT_DIR = ROOT_DIR.parent / "external-repos"
OUT_DIR = ROOT_DIR / "public" / "data"

# ChronoAtlas watercolor palette overrides + golden-angle desaturated HSL generator
COLOR_OVERRIDES: dict[str, str] = {
    "Roman Empire": "#c07a68",
    "Western Roman Empire": "#c07a68",
    "Eastern Roman Empire": "#7f94a3",
    "Byzantine Empire": "#7f94a3",
    "Rome": "#c07a68",
    "Roman Republic": "#c99380",
    "Han": "#c9a86a",
    "Han Empire": "#c9a86a",
    "Han Dynasty": "#c9a86a",
    "Qin": "#b3a179",
    "Qin Dynasty": "#b3a179",
    "Parthian Empire": "#a08bb0",
    "Parthia": "#a08bb0",
    "Mongol Empire": "#b98a74",
    "Mongols": "#b98a74",
    "Ottoman Empire": "#8aa58c",
    "Ottoman Sultanate": "#8aa58c",
    "Holy Roman Empire": "#c2b17e",
    "Abbasid Caliphate": "#93a98a",
    "Umayyad Caliphate": "#a3b295",
    "Carolingian Empire": "#9aa3b8",
    "Frankish Kingdom": "#9aa3b8",
    "Franks": "#9aa3b8",
    "Aztec Empire": "#c29268",
    "Inca Empire": "#c8b37e",
    "Mughal Empire": "#96ad9d",
    "Qing Empire": "#c4ae7d",
    "Qing Dynasty": "#c4ae7d",
    "Ming Empire": "#bd8a86",
    "Ming Dynasty": "#bd8a86",
    "USSR": "#b08379",
    "Soviet Union": "#b08379",
    "United States": "#93a1b6",
    "United States of America": "#93a1b6",
    "France": "#9aa8bc",
    "Spain": "#c4ab79",
    "Russian Empire": "#a494b3",
    "British Empire": "#b9a98e",
    "Achaemenid Empire": "#bd9a7a",
    "Sasanian Empire": "#ad8f7e",
    "Sassanid Empire": "#ad8f7e",
    "Mauryan Empire": "#b9a67c",
    "Maurya Empire": "#b9a67c",
    "Gupta Empire": "#b1a882",
    "Tang Empire": "#c39e78",
    "Tang Dynasty": "#c39e78",
    "Song Dynasty": "#a6b29a",
    "Khmer Empire": "#ad9a85",
    "Egypt": "#cdb384",
    "Ptolemaic Kingdom": "#cdb384",
    "Macedonian Empire": "#a8a2b8",
    "German Empire": "#a4a494",
    "Austrian Empire": "#ab9d94",
    "Kingdom of England": "#c38b83",
    "Kingdom of France": "#8fa2ba",
    "Delhi Sultanate": "#9cb094",
    "Safavid Empire": "#b89578",
    "Vijayanagara Empire": "#c2a170",
}

CURATED_POLITY_NAME_MAP: dict[str, str] = {
    "achaemenid empire": "achaemenid",
    "macedonian empire": "macedon",
    "empire of alexander": "macedon",
    "maurya empire": "maurya_empire",
    "mauryan empire": "maurya_empire",
    "roman empire": "roman_empire",
    "han dynasty": "han_dynasty",
    "han empire": "han_dynasty",
    "han": "han_dynasty",
    "byzantine empire": "byzantine_empire",
    "eastern roman empire": "byzantine_empire",
    "tang dynasty": "tang_dynasty",
    "tang empire": "tang_dynasty",
    "abbasid caliphate": "abbasid_caliphate",
    "song dynasty": "song_dynasty",
    "mongol empire": "mongol_empire",
    "ottoman empire": "ottoman_empire",
    "ming dynasty": "ming_dynasty",
    "ming empire": "ming_dynasty",
    "mughal empire": "mughal_empire",
    "french empire": "napoleonic_france",
    "napoleonic france": "napoleonic_france",
    "british empire": "british_empire",
    "qing dynasty": "qing_dynasty",
    "qing empire": "qing_dynasty",
}


def js_hash(s: str) -> int:
    h = 0
    for ch in s:
        h = (31 * h + ord(ch)) & 0xFFFFFFFF
        if h >= 0x80000000:
            h -= 0x100000000
    return abs(h)


def color_for_name(name: str | None) -> str:
    if not name:
        return "#b7ab96"
    if name in COLOR_OVERRIDES:
        return COLOR_OVERRIDES[name]
    seed = js_hash(name)
    hue = (seed * 137.508) % 360.0
    sat = 16 + (seed % 14)
    light = 60 + (seed % 10)
    return f"hsl({hue:.1f}, {sat}%, {light}%)"


def ink_for_name(name: str | None) -> str:
    if not name:
        return "#6f665a"
    seed = js_hash(name)
    hue = (seed * 137.508) % 360.0
    return f"hsl({hue:.1f}, 20%, 34%)"


def round_coords(obj: Any, decimals: int = 3) -> Any:
    if isinstance(obj, list):
        if len(obj) >= 2 and isinstance(obj[0], (int, float)) and isinstance(obj[1], (int, float)):
            return [round(float(obj[0]), decimals), round(float(obj[1]), decimals)]
        return [round_coords(item, decimals) for item in obj]
    return obj


def is_valid_coord(lng: float, lat: float) -> bool:
    return (
        math.isfinite(lng)
        and math.isfinite(lat)
        and -180.0 <= lng <= 180.0
        and -90.0 <= lat <= 90.0
    )


def validate_ring(ring: Any) -> bool:
    if not isinstance(ring, list) or len(ring) < 4:
        return False
    for pt in ring:
        if not isinstance(pt, list) or len(pt) < 2:
            return False
        if not is_valid_coord(float(pt[0]), float(pt[1])):
            return False
    return True


def validate_geometry(geom: Any) -> bool:
    if not isinstance(geom, dict):
        return False
    gtype = geom.get("type")
    coords = geom.get("coordinates")
    if gtype == "Polygon":
        return isinstance(coords, list) and len(coords) > 0 and all(validate_ring(r) for r in coords)
    if gtype == "MultiPolygon":
        return (
            isinstance(coords, list)
            and len(coords) > 0
            and all(isinstance(poly, list) and len(poly) > 0 and all(validate_ring(r) for r in poly) for poly in coords)
        )
    return False


def compute_geom_centroid(geom: dict[str, Any]) -> tuple[float, float] | None:
    gtype = geom.get("type")
    coords = geom.get("coordinates")
    pts: list[list[float]] = []
    if gtype == "Polygon" and coords:
        pts = coords[0]
    elif gtype == "MultiPolygon" and coords:
        # Pick largest ring by vertex count as representative centroid
        best_ring = max((poly[0] for poly in coords if poly and poly[0]), key=len, default=[])
        pts = best_ring
    if not pts:
        return None
    lng = sum(p[0] for p in pts) / len(pts)
    lat = sum(p[1] for p in pts) / len(pts)
    return (round(lng, 3), round(lat, 3))


def slugify(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return s or "unknown"


def build_basemap() -> dict[str, Any]:
    out_base = OUT_DIR / "basemap"
    out_base.mkdir(parents=True, exist_ok=True)

    ne_src = EXT_DIR / "borderdrift" / "borderdrift-main" / "data" / "imports" / "natural-earth"
    copied = {}
    for fname, out_name in [
        ("ne_50m_land.geojson", "ne_50m_land.geojson"),
        ("ne_50m_lakes.geojson", "ne_50m_lakes.geojson"),
        ("ne_50m_rivers_lake_centerlines.geojson", "ne_50m_rivers.geojson"),
    ]:
        src = ne_src / fname
        dst = out_base / out_name
        if src.exists():
            shutil.copy2(src, dst)
            copied[out_name] = dst.stat().st_size

    # Modern countries from Natural Earth 1:50m (via WhoRuled borders-ne)
    countries_src = EXT_DIR / "WhoRuled" / "WhoRuled-main" / "data" / "borders-ne" / "ne_50m_admin_0_countries.geojson"
    country_count = 0
    if countries_src.exists():
        with open(countries_src, "r", encoding="utf-8") as f:
            raw = json.load(f)
        features = []
        for feat in raw.get("features", []):
            props = feat.get("properties") or {}
            geom = feat.get("geometry")
            if not validate_geometry(geom):
                continue
            name = props.get("NAME") or props.get("ADMIN") or props.get("SOVEREIGNT")
            iso = props.get("ISO_A3") or props.get("ADM0_A3") or ""
            if not name:
                continue
            features.append({
                "type": "Feature",
                "properties": {
                    "name": name,
                    "iso": iso,
                    "continent": props.get("CONTINENT") or "",
                },
                "geometry": {
                    "type": geom["type"],
                    "coordinates": round_coords(geom["coordinates"], 3),
                },
            })
        country_count = len(features)
        out_countries = out_base / "modern_countries.geojson"
        with open(out_countries, "w", encoding="utf-8") as f:
            json.dump({"type": "FeatureCollection", "features": features}, f, separators=(",", ":"))
        copied["modern_countries.geojson"] = out_countries.stat().st_size

    print(f"[basemap] Built Natural Earth layers: {copied}, countries={country_count}")
    return {"files": copied, "modernCountriesCount": country_count}


def build_cliopatria() -> dict[str, Any]:
    out_clio = OUT_DIR / "cliopatria"
    bundles_dir = out_clio / "bundles"
    bundles_dir.mkdir(parents=True, exist_ok=True)

    shapes_dir = EXT_DIR / "borderdrift" / "borderdrift-main" / "data" / "imports" / "cliopatria" / "shapes"
    shape_files = sorted(shapes_dir.glob("cliopatria-*.geojson"))
    if not shape_files:
        raise FileNotFoundError(f"No Cliopatria shapes found in {shapes_dir}")

    eras = [
        ("era_01", -3400, -1500),
        ("era_02", -1499, -800),
        ("era_03", -799, -400),
        ("era_04", -399, -100),
        ("era_05", -99, 200),
        ("era_06", 201, 500),
        ("era_07", 501, 750),
        ("era_08", 751, 1000),
        ("era_09", 1001, 1200),
        ("era_10", 1201, 1400),
        ("era_11", 1401, 1600),
        ("era_12", 1601, 1750),
        ("era_13", 1751, 1870),
        ("era_14", 1871, 1945),
        ("era_15", 1946, 2024),
    ]

    bundle_features: dict[str, list[dict[str, Any]]] = {eid: [] for eid, _, _ in eras}
    polities_agg: dict[str, dict[str, Any]] = {}
    seen_ids: set[str] = set()
    snapshot_years_set: set[int] = set()
    valid_shapes = 0
    skipped_invalid = 0

    # Also read UC Merced Cliopatria v1.2 manifest if present for snapshot years
    ucm_manifest = EXT_DIR / "cliopatria" / "data" / "manifest.json"
    if ucm_manifest.exists():
        with open(ucm_manifest, "r", encoding="utf-8") as f:
            manifest_data = json.load(f)
            for y in manifest_data.get("yearValues", []):
                if isinstance(y, int):
                    snapshot_years_set.add(y)

    for path in shape_files:
        with open(path, "r", encoding="utf-8") as f:
            feat = json.load(f)

        props = feat.get("properties") or {}
        geom = feat.get("geometry")
        fid = str(props.get("id") or path.stem)
        if fid in seen_ids:
            continue
        if not validate_geometry(geom):
            skipped_invalid += 1
            continue

        name = str(props.get("cliopatria_name") or "").strip()
        if not name:
            skipped_invalid += 1
            continue

        from_year = props.get("cliopatria_from_year")
        to_year = props.get("cliopatria_to_year")
        if not isinstance(from_year, int) or not isinstance(to_year, int) or from_year > to_year:
            skipped_invalid += 1
            continue

        seen_ids.add(fid)
        valid_shapes += 1
        snapshot_years_set.add(from_year)
        snapshot_years_set.add(to_year)

        wikidata_id = props.get("cliopatria_wikidata") or None
        seshat_id = props.get("cliopatria_seshat_id") or None
        wikipedia = props.get("cliopatria_wikipedia") or None
        area_km2 = props.get("cliopatria_area_km2")
        edge_precision = props.get("edge_precision") or "unknown"

        polity_id = f"clio_{slugify(name)}"
        curated_id = CURATED_POLITY_NAME_MAP.get(name.lower())

        clean_geom = {
            "type": geom["type"],
            "coordinates": round_coords(geom["coordinates"], 3),
        }
        centroid = compute_geom_centroid(clean_geom)

        out_feat = {
            "type": "Feature",
            "properties": {
                "id": fid,
                "polityId": polity_id,
                "name": name,
                "fromYear": from_year,
                "toYear": to_year,
                "areaKm2": round(area_km2, 1) if isinstance(area_km2, (int, float)) else None,
                "wikidataId": wikidata_id,
                "seshatId": seshat_id,
                "wikipedia": wikipedia,
                "edgePrecision": edge_precision,
                "fillColor": color_for_name(name),
                "inkColor": ink_for_name(name),
                "curatedPolityId": curated_id,
                "source": "Cliopatria (CC BY 4.0)",
            },
            "geometry": clean_geom,
        }

        for eid, emin, emax in eras:
            if from_year <= emax and to_year >= emin:
                bundle_features[eid].append(out_feat)

        agg = polities_agg.get(polity_id)
        if not agg:
            polities_agg[polity_id] = {
                "id": polity_id,
                "name": name,
                "startYear": from_year,
                "endYear": to_year,
                "wikidataId": wikidata_id,
                "seshatId": seshat_id,
                "wikipedia": wikipedia,
                "maxAreaKm2": round(area_km2, 1) if isinstance(area_km2, (int, float)) else None,
                "centroid": list(centroid) if centroid else None,
                "shapeCount": 1,
                "curatedPolityId": curated_id,
                "source": "Cliopatria (Bennett et al., Scientific Data 2025 / UC Merced GIS Center)",
                "license": "CC BY 4.0",
            }
        else:
            agg["startYear"] = min(agg["startYear"], from_year)
            agg["endYear"] = max(agg["endYear"], to_year)
            agg["shapeCount"] += 1
            if not agg["wikidataId"] and wikidata_id:
                agg["wikidataId"] = wikidata_id
            if not agg["seshatId"] and seshat_id:
                agg["seshatId"] = seshat_id
            if not agg["wikipedia"] and wikipedia:
                agg["wikipedia"] = wikipedia
            if isinstance(area_km2, (int, float)) and (agg["maxAreaKm2"] is None or area_km2 > agg["maxAreaKm2"]):
                agg["maxAreaKm2"] = round(area_km2, 1)
                if centroid:
                    agg["centroid"] = list(centroid)

    era_index = []
    for eid, emin, emax in eras:
        feats = bundle_features[eid]
        out_path = bundles_dir / f"{eid}.json"
        with open(out_path, "w", encoding="utf-8") as f:
            json.dump({"type": "FeatureCollection", "features": feats}, f, separators=(",", ":"))
        era_index.append({
            "id": eid,
            "minYear": emin,
            "maxYear": emax,
            "file": f"/data/cliopatria/bundles/{eid}.json",
            "featureCount": len(feats),
        })

    polities_list = sorted(polities_agg.values(), key=lambda p: (-(p["maxAreaKm2"] or 0), p["name"]))
    with open(out_clio / "polities.json", "w", encoding="utf-8") as f:
        json.dump(polities_list, f, separators=(",", ":"))

    with open(out_clio / "era_index.json", "w", encoding="utf-8") as f:
        json.dump(era_index, f, indent=2)

    snapshot_years = sorted(y for y in snapshot_years_set if -3400 <= y <= 2026)
    with open(out_clio / "snapshot_years.json", "w", encoding="utf-8") as f:
        json.dump(snapshot_years, f, separators=(",", ":"))

    print(
        f"[cliopatria] Processed {valid_shapes} valid polygons (skipped {skipped_invalid}), "
        f"{len(polities_list)} polities across {len(era_index)} era bundles, {len(snapshot_years)} snapshot years"
    )
    return {
        "validShapes": valid_shapes,
        "skippedInvalid": skipped_invalid,
        "politiesCount": len(polities_list),
        "eraBundles": len(era_index),
        "snapshotYearsCount": len(snapshot_years),
    }


def parse_int_or_none(val: str | None) -> int | None:
    if not val:
        return None
    val = val.strip()
    if not val:
        return None
    try:
        return int(float(val))
    except ValueError:
        return None


def build_pleiades() -> dict[str, Any]:
    gis_dir = EXT_DIR / "pleiades.datasets" / "data" / "gis"
    out_dir = OUT_DIR / "ancient-places"
    out_dir.mkdir(parents=True, exist_ok=True)

    # 1. Load place types per place_id
    place_types_map: dict[str, list[str]] = {}
    with open(gis_dir / "places_place_types.csv", "r", encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            pid = row.get("place_id", "").strip()
            pt = row.get("place_type", "").strip()
            if pid and pt:
                place_types_map.setdefault(pid, []).append(pt)

    # 2. Load names & temporal bounds from names.csv
    names_map: dict[str, list[dict[str, str]]] = {}
    temporal_map: dict[str, list[int]] = {}
    with open(gis_dir / "names.csv", "r", encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            pid = row.get("place_id", "").strip()
            if not pid:
                continue
            title = (row.get("title") or "").strip()
            rom = (row.get("romanized_form_1") or "").strip()
            lang = (row.get("language_tag") or "").strip()
            name_val = title or rom
            if name_val:
                arr = names_map.setdefault(pid, [])
                if len(arr) < 10 and not any(x["name"] == name_val for x in arr):
                    entry: dict[str, str] = {"name": name_val}
                    if lang:
                        entry["language"] = lang
                    if rom and rom != name_val:
                        entry["romanized"] = rom
                    arr.append(entry)
            y1 = parse_int_or_none(row.get("year_after_which"))
            y2 = parse_int_or_none(row.get("year_before_which"))
            # Exclude modern cataloging dates (e.g., 1700..2100) from ancient temporal spans
            if y1 is not None and y1 < 1500:
                temporal_map.setdefault(pid, []).append(y1)
            if y2 is not None and y2 < 1500:
                temporal_map.setdefault(pid, []).append(y2)

    # 3. Load accuracy_radius & location temporal bounds from location_points.csv
    accuracy_map: dict[str, float] = {}
    with open(gis_dir / "location_points.csv", "r", encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            pid = row.get("place_id", "").strip()
            if not pid:
                continue
            rad_raw = (row.get("accuracy_radius") or "").strip()
            if rad_raw:
                try:
                    rad = float(rad_raw)
                    if math.isfinite(rad) and rad >= 0:
                        if pid not in accuracy_map or rad < accuracy_map[pid]:
                            accuracy_map[pid] = round(rad, 1)
                except ValueError:
                    pass
            y1 = parse_int_or_none(row.get("year_after_which"))
            y2 = parse_int_or_none(row.get("year_before_which"))
            if y1 is not None and y1 < 1500:
                temporal_map.setdefault(pid, []).append(y1)
            if y2 is not None and y2 < 1500:
                temporal_map.setdefault(pid, []).append(y2)

    # 4. Load connections from connections.csv
    conn_map: dict[str, list[dict[str, str]]] = {}
    with open(gis_dir / "connections.csv", "r", encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            pid = row.get("place_id", "").strip()
            target_uri = (row.get("connects_to") or "").strip()
            ctitle = (row.get("title") or "").strip()
            ctype = (row.get("connection_type") or "connection").strip()
            if pid and target_uri and ctitle:
                target_id = target_uri.rstrip("/").split("/")[-1]
                arr = conn_map.setdefault(pid, [])
                if len(arr) < 8 and not any(c["targetId"] == target_id for c in arr):
                    arr.append({"targetId": target_id, "title": ctitle, "type": ctype})

    # 5. Process places.csv: validate, deduplicate, and classify historical places
    allowed_types = {
        "settlement", "urban", "fortified-settlement", "port", "fort", "fort-2",
        "sanctuary", "temple", "temple-2", "palace", "citadel", "oasis", "station",
        "monument", "archaeological-site", "agora", "harbor", "bridge", "aqueduct",
        "region", "province", "church", "theater", "amphitheatre"
    }
    settlement_priority_types = {"settlement", "urban", "fortified-settlement", "port", "sanctuary", "palace", "citadel", "fort"}

    seen_pids: set[str] = set()
    places_records: list[dict[str, Any]] = []
    skipped_unlocated = 0
    skipped_invalid_coords = 0
    skipped_type = 0

    with open(gis_dir / "places.csv", "r", encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            pid = (row.get("id") or "").strip()
            if not pid or pid in seen_pids:
                continue
            types = place_types_map.get(pid, [])
            if "unlocated" in types:
                skipped_unlocated += 1
                continue
            if not types or not (set(types) & allowed_types):
                skipped_type += 1
                continue

            try:
                lat = float(row.get("representative_latitude") or "")
                lng = float(row.get("representative_longitude") or "")
            except ValueError:
                skipped_invalid_coords += 1
                continue

            if not is_valid_coord(lng, lat):
                skipped_invalid_coords += 1
                continue

            title = (row.get("title") or "").strip()
            if not title:
                continue

            seen_pids.add(pid)
            uri = (row.get("uri") or f"https://pleiades.stoa.org/places/{pid}").strip()
            precision = (row.get("location_precision") or "rough").strip()
            desc = (row.get("description") or "").strip()
            prov = (row.get("provenance") or "Pleiades").strip()

            alt_names = [n for n in names_map.get(pid, []) if n["name"].lower() != title.lower()]
            conns = conn_map.get(pid, [])
            years = temporal_map.get(pid, [])
            min_year = min(years) if years else None
            max_year = max(years) if years else None

            # Importance heuristic for zoom-level decluttering (NOT fabricating history)
            imp = len(alt_names) * 2 + len(conns) * 2
            if set(types) & settlement_priority_types:
                imp += 4
            if precision == "precise":
                imp += 2
            if len(desc) > 80:
                imp += 2

            places_records.append({
                "id": f"pleiades_{pid}",
                "pleiadesId": int(pid),
                "uri": uri,
                "title": title,
                "altNames": alt_names,
                "placeTypes": types[:5],
                "coordinates": [round(lat, 5), round(lng, 5)],
                "locationPrecision": precision,
                "accuracyRadiusMeters": accuracy_map.get(pid),
                "minYear": min_year,
                "maxYear": max_year,
                "description": desc,
                "provenance": prov,
                "connections": conns,
                "importance": imp,
                "source": "Pleiades Gazetteer (ISAW NYU)",
                "license": "CC BY 3.0",
            })

    places_records.sort(key=lambda x: (-x["importance"], x["pleiadesId"]))

    # Build GeoJSON FeatureCollection for fast WebGL MapLibre rendering (all validated places)
    geojson_features = []
    for p in places_records:
        lat, lng = p["coordinates"]
        geojson_features.append({
            "type": "Feature",
            "properties": {
                "id": p["id"],
                "pleiadesId": p["pleiadesId"],
                "title": p["title"],
                "placeType": p["placeTypes"][0] if p["placeTypes"] else "site",
                "precision": p["locationPrecision"],
                "minYear": p["minYear"],
                "maxYear": p["maxYear"],
                "importance": p["importance"],
            },
            "geometry": {
                "type": "Point",
                "coordinates": [lng, lat],
            },
        })

    with open(out_dir / "places.geojson", "w", encoding="utf-8") as f:
        json.dump({"type": "FeatureCollection", "features": geojson_features}, f, separators=(",", ":"))

    # Major places subset (prominent settlements/sanctuaries/ports/forts, ~6000 sites) for snappy WebGL rendering
    major_features = [f for f in geojson_features if (f["properties"]["importance"] or 0) >= 6][:6500]
    with open(out_dir / "places-major.geojson", "w", encoding="utf-8") as f:
        json.dump({"type": "FeatureCollection", "features": major_features}, f, separators=(",", ":"))

    # Lightweight index (top 4000 places) for instant sidebar & search without loading 11MB on boot
    with open(out_dir / "places-index.json", "w", encoding="utf-8") as f:
        json.dump(places_records[:4000], f, separators=(",", ":"))

    # Full lookup map by pleiades_<id> loaded lazily for full detail modals
    lookup = {p["id"]: p for p in places_records}
    with open(out_dir / "places-lookup.json", "w", encoding="utf-8") as f:
        json.dump(lookup, f, separators=(",", ":"))

    print(
        f"[pleiades] Processed {len(places_records)} ancient places "
        f"(skipped unlocated={skipped_unlocated}, invalid_coords={skipped_invalid_coords}, non_settlement_types={skipped_type})"
    )
    return {
        "placesCount": len(places_records),
        "skippedUnlocated": skipped_unlocated,
        "skippedInvalidCoords": skipped_invalid_coords,
        "skippedNonSelectedTypes": skipped_type,
    }


def build_every_battle() -> dict[str, Any]:
    csv_path = EXT_DIR / "every-battle" / "every-battle-main" / "data" / "battles.csv"
    out_dir = OUT_DIR / "battles"
    out_dir.mkdir(parents=True, exist_ok=True)

    seen_qids: set[str] = set()
    records: list[dict[str, Any]] = []
    skipped = 0

    with open(csv_path, "r", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            qid = (row.get("qid") or "").strip()
            name = (row.get("label") or "").strip()
            if not qid or not name or qid in seen_qids:
                skipped += 1
                continue
            year = parse_int_or_none(row.get("year"))
            try:
                lat = float(row.get("lat") or "")
                lng = float(row.get("lon") or "")
            except ValueError:
                skipped += 1
                continue
            if year is None or not is_valid_coord(lng, lat):
                skipped += 1
                continue

            seen_qids.add(qid)
            sitelinks = parse_int_or_none(row.get("sitelinks")) or 0
            records.append({
                "id": f"wd_{qid}",
                "qid": qid,
                "name": name,
                "year": year,
                "yearText": (row.get("year_text") or str(year)).strip(),
                "coordinates": [round(lat, 4), round(lng, 4)],
                "coordFrom": (row.get("coord_from") or "wikidata").strip(),
                "location": (row.get("location") or "").strip() or None,
                "country": (row.get("country") or "").strip() or None,
                "continent": (row.get("continent") or "").strip() or None,
                "kind": (row.get("kind") or "Battle").strip(),
                "war": (row.get("war") or "").strip() or None,
                "sitelinks": sitelinks,
                "source": "Every Battle in History (Hotham 2026 / Wikidata)",
                "license": "CC BY 4.0 (Wikidata CC0)",
            })

    records.sort(key=lambda r: (-r["sitelinks"], r["year"]))
    with open(out_dir / "wikidata-battles.json", "w", encoding="utf-8") as f:
        json.dump(records, f, separators=(",", ":"))

    print(f"[every-battle] Processed {len(records)} geocoded & dated battles (skipped {skipped} undated/unlocated)")
    return {"battlesCount": len(records), "skipped": skipped}


def build_whoruled() -> dict[str, Any]:
    facts_dir = EXT_DIR / "WhoRuled" / "WhoRuled-main" / "data" / "facts"
    out_dir = OUT_DIR / "whoruled"
    out_dir.mkdir(parents=True, exist_ok=True)

    by_qid: dict[str, Any] = {}
    for p in sorted(facts_dir.glob("Q*.json")):
        with open(p, "r", encoding="utf-8") as f:
            data = json.load(f)
        qid = data.get("qid")
        if not qid:
            continue
        by_qid[qid] = {
            "qid": qid,
            "name": data.get("name"),
            "summary": data.get("summary"),
            "rulers": data.get("rulers", [])[:40],
            "events": data.get("events", [])[:20],
            "source": "WhoRuled (CC0 / CC BY-SA 4.0)",
        }

    with open(out_dir / "rulers-by-qid.json", "w", encoding="utf-8") as f:
        json.dump(by_qid, f, separators=(",", ":"))

    print(f"[whoruled] Indexed {len(by_qid)} Wikidata QID state ruler dossiers")
    return {"politiesCount": len(by_qid)}


def write_source_registry(stats: dict[str, Any]) -> None:
    registry = {
        "generatedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
        "pipelineScript": "scripts/build_historical_datasets.py",
        "sources": [
            {
                "id": "cliopatria",
                "name": "Cliopatria — Aligned Historical Polity Boundaries",
                "repositoryUrl": "https://github.com/ucmerced-giscenter/cliopatria",
                "upstreamUrl": "https://github.com/Seshat-Global-History-Databank/cliopatria",
                "license": "CC BY 4.0",
                "attribution": "Bennett, J. S., Mutch, E., Tollefson, A., et al. (2025). Cliopatria, Scientific Data 12, 247; UC Merced Library GIS Center Aligned Release.",
                "temporalCoverage": "3400 BCE – 2024 CE",
                "geographicCoverage": "Global (all inhabited continents; pre-modern frontier/stateless zones reflect historical source sparsity)",
                "limitations": "Snapshot/interval polygons; external Wikidata and SeshatID metadata preserved from upstream without live API queries.",
                "stats": stats["cliopatria"],
            },
            {
                "id": "pleiades",
                "name": "Pleiades: A Gazetteer of Past Places (v4.1)",
                "repositoryUrl": "https://github.com/isawnyu/pleiades.datasets",
                "license": "CC BY 3.0",
                "attribution": "Pleiades Gazetteer, Institute for the Study of the Ancient World (NYU) & Ancient World Mapping Center.",
                "temporalCoverage": "Predominantly Bronze Age – Late Antiquity / Early Medieval",
                "geographicCoverage": "Primarily Mediterranean, Near East, Europe, North Africa, and parts of Asia (not a complete global ancient cities gazetteer).",
                "limitations": "Includes both precise and rough representative coordinates; unlocated places excluded; places are not automatically classified as capitals.",
                "stats": stats["pleiades"],
            },
            {
                "id": "every-battle",
                "name": "Every Battle in History (Wikidata Extract)",
                "repositoryUrl": "https://doi.org/10.5281/zenodo.23857870",
                "license": "CC BY 4.0 (Wikidata source CC0)",
                "attribution": "Hotham, T. (2026) Every battle in history: five thousand years of battles in Wikidata. Zenodo.",
                "temporalCoverage": "3001 BCE – 2026 CE",
                "geographicCoverage": "Global, with documented modern & European weighting bias in Wikidata.",
                "limitations": "Undated or unlocated Wikidata items excluded; legendary early dates reflect Wikidata entries.",
                "stats": stats["every_battle"],
            },
            {
                "id": "whoruled",
                "name": "WhoRuled Historical Rulers & Events",
                "repositoryUrl": "https://github.com/nsijwali/WhoRuled",
                "license": "MIT (code), CC0 1.0 / CC BY-SA 4.0 (facts)",
                "attribution": "WhoRuled contributors & cited Wikipedia/Wikidata sources.",
                "temporalCoverage": "1000 BCE – 2026 CE",
                "geographicCoverage": "Global sovereign states keyed by Wikidata QID.",
                "limitations": "Covers major states with QID fact sheets; linked only when Wikidata QID matches.",
                "stats": stats["whoruled"],
            },
            {
                "id": "natural-earth",
                "name": "Natural Earth 1:50m Physical & Cultural Vectors",
                "repositoryUrl": "https://www.naturalearthdata.com/",
                "license": "Public Domain",
                "attribution": "Made with Natural Earth.",
                "temporalCoverage": "Modern baseline physical geography & country reference borders",
                "geographicCoverage": "Global",
                "limitations": "Modern shorelines differ slightly from ancient coastlines (e.g. Aral Sea, river deltas).",
                "stats": stats["basemap"],
            },
        ],
    }
    with open(OUT_DIR / "source-registry.json", "w", encoding="utf-8") as f:
        json.dump(registry, f, indent=2)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    stats = {
        "basemap": build_basemap(),
        "cliopatria": build_cliopatria(),
        "pleiades": build_pleiades(),
        "every_battle": build_every_battle(),
        "whoruled": build_whoruled(),
    }
    write_source_registry(stats)
    print("[done] All historical datasets built in", OUT_DIR)


if __name__ == "__main__":
    main()
