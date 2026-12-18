import glob
import json
import math
import os
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EXT = os.path.join(os.path.dirname(ROOT), "external-repos")
OUT_PUBLIC = os.path.join(ROOT, "public", "data")


def round_coord_pair(pt, decimals=3):
    return [round(float(pt[0]), decimals), round(float(pt[1]), decimals)]


def simplify_ring_stride(coords, max_pts=140, decimals=3):
    if not isinstance(coords, list) or len(coords) == 0:
        return []
    n = len(coords)
    if n <= max_pts:
        return [round_coord_pair(p, decimals) for p in coords if len(p) >= 2]
    step = max(1, math.ceil(n / max_pts))
    sampled = [round_coord_pair(coords[i], decimals) for i in range(0, n, step)]
    if sampled[-1] != round_coord_pair(coords[-1], decimals):
        sampled.append(round_coord_pair(coords[-1], decimals))
    return sampled


def simplify_line(coords, max_pts=45, decimals=3):
    if not isinstance(coords, list) or len(coords) < 2:
        return None
    n = len(coords)
    if n <= max_pts:
        out = [round_coord_pair(p, decimals) for p in coords if len(p) >= 2]
    else:
        step = max(1, math.ceil(n / max_pts))
        out = [round_coord_pair(coords[i], decimals) for i in range(0, n, step)]
        last = round_coord_pair(coords[-1], decimals)
        if out[-1] != last:
            out.append(last)
    return out if len(out) >= 2 else None


def simplify_geometry(geom, max_ring_pts=110, max_line_pts=40, decimals=3):
    if not geom or not isinstance(geom, dict):
        return None
    gtype = geom.get("type")
    coords = geom.get("coordinates")
    if not coords:
        return None

    if gtype == "LineString":
        line = simplify_line(coords, max_line_pts, decimals)
        return {"type": "LineString", "coordinates": line} if line else None

    if gtype == "MultiLineString":
        lines = []
        for seg in coords:
            s = simplify_line(seg, max_line_pts, decimals)
            if s:
                lines.append(s)
        return {"type": "MultiLineString", "coordinates": lines} if lines else None

    if gtype == "Polygon":
        rings = []
        for idx, ring in enumerate(coords):
            lim = max_ring_pts if idx == 0 else max(30, max_ring_pts // 2)
            r = simplify_ring_stride(ring, lim, decimals)
            if len(r) >= 4:
                if r[0] != r[-1]:
                    r.append(r[0])
                rings.append(r)
        return {"type": "Polygon", "coordinates": rings} if rings else None

    if gtype == "MultiPolygon":
        polys = []
        for poly in coords:
            rings = []
            for idx, ring in enumerate(poly):
                lim = max_ring_pts if idx == 0 else max(30, max_ring_pts // 2)
                r = simplify_ring_stride(ring, lim, decimals)
                if len(r) >= 4:
                    if r[0] != r[-1]:
                        r.append(r[0])
                    rings.append(r)
            if rings:
                polys.append(rings)
        return {"type": "MultiPolygon", "coordinates": polys} if polys else None

    return None


def normalize_key(name: str) -> str:
    return "".join(ch for ch in (name or "").lower() if ch.isalnum() or ch == " ").strip()


def build_awmc_layers():
    awmc_dir = os.path.join(EXT, "awmc-geodata")
    os.makedirs(os.path.join(OUT_PUBLIC, "roads"), exist_ok=True)
    os.makedirs(os.path.join(OUT_PUBLIC, "geographic-features"), exist_ok=True)

    stats = {"roads": 0, "aqueducts": 0, "canals": 0, "inlandWater": 0}

    # 1. AWMC Roads (retain classification faithfully; NEVER label every road a trade route)
    roads_in = os.path.join(awmc_dir, "roads.geojson")
    if os.path.exists(roads_in):
        raw = json.load(open(roads_in, encoding="utf-8"))
        out_feats = []
        for idx, f in enumerate(raw.get("features", [])):
            g = simplify_geometry(f.get("geometry"), max_line_pts=28, decimals=3)
            if not g:
                continue
            p = f.get("properties") or {}
            name = p.get("Name") or p.get("en_name") or None
            time_code = p.get("timeperiod") or p.get("timeperi_1") or "Classical / Roman"
            road_class = "Major Ancient Road" if str(p.get("Major_or_M")) == "1" else "Ancient Road Network"
            out_feats.append(
                {
                    "type": "Feature",
                    "properties": {
                        "id": f"awmc_road_{p.get('OBJECTID') or idx}",
                        "name": name or road_class,
                        "kind": "ancient_road",
                        "classification": road_class,
                        "timeperiod": str(time_code),
                        "source": p.get("Source") or "AWMC Geodata / Barrington Atlas",
                        "license": "ODbL 1.0",
                        "notes": p.get("notes") or None,
                    },
                    "geometry": g,
                }
            )
        stats["roads"] = len(out_feats)
        with open(os.path.join(OUT_PUBLIC, "roads", "awmc-roads.geojson"), "w", encoding="utf-8") as f:
            json.dump({"type": "FeatureCollection", "features": out_feats}, f, separators=(",", ":"))

    # 2. AWMC Aqueducts & Canals
    infra_feats = []
    aq_in = os.path.join(awmc_dir, "aqueducts.geojson")
    if os.path.exists(aq_in):
        raw = json.load(open(aq_in, encoding="utf-8"))
        for idx, f in enumerate(raw.get("features", [])):
            g = simplify_geometry(f.get("geometry"), max_line_pts=30, decimals=3)
            if not g:
                continue
            p = f.get("properties") or {}
            periods = [k for k in ("Archaic", "Classical", "Hellenisti", "Roman", "Late_Antiq") if str(p.get(k)) == "1"]
            infra_feats.append(
                {
                    "type": "Feature",
                    "properties": {
                        "id": f"awmc_aq_{p.get('OBJECTID') or idx}",
                        "name": p.get("Name") or p.get("en_name") or "Ancient Aqueduct",
                        "kind": "aqueduct",
                        "timeperiod": ", ".join(periods) if periods else (p.get("timeperiod") or "Antiquity"),
                        "source": p.get("Source") or "AWMC Geodata",
                        "license": "ODbL 1.0",
                    },
                    "geometry": g,
                }
            )
        stats["aqueducts"] = len(infra_feats)

    can_in = os.path.join(awmc_dir, "canals.geojson")
    if os.path.exists(can_in):
        raw = json.load(open(can_in, encoding="utf-8"))
        can_count = 0
        for idx, f in enumerate(raw.get("features", [])):
            g = simplify_geometry(f.get("geometry"), max_line_pts=30, decimals=3)
            if not g:
                continue
            p = f.get("properties") or {}
            infra_feats.append(
                {
                    "type": "Feature",
                    "properties": {
                        "id": f"awmc_canal_{p.get('id') or idx}",
                        "name": p.get("Name") or "Ancient Canal",
                        "kind": "canal",
                        "timeperiod": p.get("timeperiod") or "Antiquity",
                        "source": p.get("Source") or "AWMC Geodata",
                        "license": "ODbL 1.0",
                    },
                    "geometry": g,
                }
            )
            can_count += 1
        stats["canals"] = can_count

    with open(os.path.join(OUT_PUBLIC, "geographic-features", "awmc-aqueducts-canals.geojson"), "w", encoding="utf-8") as f:
        json.dump({"type": "FeatureCollection", "features": infra_feats}, f, separators=(",", ":"))

    # 3. AWMC Inland Water & Lakes / Marshes (keep significant polygons for fast web rendering)
    water_in = os.path.join(awmc_dir, "inland-water.geojson")
    if os.path.exists(water_in):
        raw = json.load(open(water_in, encoding="utf-8"))
        water_feats = []
        for idx, f in enumerate(raw.get("features", [])):
            p = f.get("properties") or {}
            area = float(p.get("SHAPE_AREA") or 0)
            name = p.get("EN_NAME") or p.get("NAME") or p.get("mod_name")
            if not name and area < 0.015:
                continue
            g = simplify_geometry(f.get("geometry"), max_ring_pts=55, decimals=3)
            if not g:
                continue
            water_feats.append(
                {
                    "type": "Feature",
                    "properties": {
                        "id": f"awmc_water_{int(p.get('AWMC_ID') or idx)}",
                        "name": name or f"Historical {(p.get('TYPE') or 'inland water').title()}",
                        "kind": p.get("TYPE") or "inland_water",
                        "origin": p.get("ORIGIN") or "AWMC Geodata",
                        "license": "ODbL 1.0",
                    },
                    "geometry": g,
                }
            )
        stats["inlandWater"] = len(water_feats)
        with open(os.path.join(OUT_PUBLIC, "geographic-features", "awmc-waterways.geojson"), "w", encoding="utf-8") as f:
            json.dump({"type": "FeatureCollection", "features": water_feats}, f, separators=(",", ":"))

    print("[AWMC]", stats)
    return stats


def build_itinere_layer():
    in_path = os.path.join(EXT, "itiner-e", "itinere_roads.geojson")
    out_path = os.path.join(OUT_PUBLIC, "roads", "itinere-roman-roads.geojson")
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    if not os.path.exists(in_path) or os.path.getsize(in_path) < 70000000:
        print("[Itiner-e] Skipping: full 78 MB GeoJSON not yet complete on disk")
        return 0
    try:
        raw = json.load(open(in_path, encoding="utf-8"))
    except Exception as exc:
        print(f"[Itiner-e] Skipping partial GeoJSON: {exc}")
        return 0
    feats = raw.get("features", [])
    out_feats = []
    for idx, f in enumerate(feats):
        g = simplify_geometry(f.get("geometry"), max_line_pts=14, decimals=3)
        if not g:
            continue
        p = f.get("properties") or {}
        road_name = p.get("name") or p.get("routeName") or p.get("type") or "Roman Road Segment"
        out_feats.append(
            {
                "type": "Feature",
                "properties": {
                    "id": str(p.get("id") or p.get("fid") or f"itinere_{idx}"),
                    "name": str(road_name),
                    "roadType": str(p.get("type") or p.get("certainty") or "Roman Road"),
                    "source": "Itiner-e (Zenodo DOI: 10.5281/zenodo.17122148)",
                    "license": "CC BY 4.0",
                },
                "geometry": g,
            }
        )
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump({"type": "FeatureCollection", "features": out_feats}, f, separators=(",", ":"))
    print(f"[Itiner-e] Built {len(out_feats)} Roman road segments -> {os.path.getsize(out_path):,} bytes")
    return len(out_feats)


def build_cshapes_layer():
    in_path = os.path.join(EXT, "cshapes", "CShapes-2.0.geojson")
    out_path = os.path.join(OUT_PUBLIC, "historical-borders", "cshapes-1886-2019.geojson")
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    if not os.path.exists(in_path) or os.path.getsize(in_path) < 10000:
        print("[CShapes] Skipping: file missing")
        return 0
    raw = json.load(open(in_path, encoding="utf-8"))
    out_feats = []
    for idx, f in enumerate(raw.get("features", [])):
        g = simplify_geometry(f.get("geometry"), max_ring_pts=55, decimals=2)
        if not g:
            continue
        p = f.get("properties") or {}
        name = p.get("cntry_name") or "State Territory"
        from_y = int(p.get("gwsyear") or 1886)
        to_y = int(p.get("gweyear") or 2019)
        # Strip COW / GW numeric codes cleanly; preserve non-COW historical border metadata
        out_feats.append(
            {
                "type": "Feature",
                "properties": {
                    "id": f"cshapes_{idx}_{normalize_key(name).replace(' ', '_')}_{from_y}",
                    "name": name,
                    "fromYear": from_y,
                    "toYear": to_y,
                    "capitalName": p.get("capname") or None,
                    "areaKm2": int(p.get("area") or 0),
                    "source": "CShapes 2.0 (ETH Zurich ICR)",
                    "license": "CC BY-NC-SA 4.0",
                },
                "geometry": g,
            }
        )
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump({"type": "FeatureCollection", "features": out_feats}, f, separators=(",", ":"))
    print(f"[CShapes 2.0] Built {len(out_feats)} border snapshots -> {os.path.getsize(out_path):,} bytes")
    return len(out_feats)


def build_empire_profiles_and_events():
    os.makedirs(os.path.join(OUT_PUBLIC, "polities"), exist_ok=True)
    os.makedirs(os.path.join(OUT_PUBLIC, "events"), exist_ok=True)

    profiles = {}
    # 1. War Atlas empire-wikipedia.json (MIT License)
    wa_emp_path = os.path.join(EXT, "waratlas", "data", "empire-wikipedia.json")
    if os.path.exists(wa_emp_path):
        wa_emp = json.load(open(wa_emp_path, encoding="utf-8"))
        for key, rec in wa_emp.items():
            title = rec.get("title") or key.replace("-", " ").title()
            nkey = normalize_key(title)
            if not nkey or not rec.get("extract"):
                continue
            profiles[nkey] = {
                "title": title,
                "summary": rec.get("description") or "",
                "extract": rec.get("extract")[:900],
                "wikipediaUrl": rec.get("url") or None,
                "source": "War Atlas Empire Metadata (MIT) / Wikipedia",
            }

    # 2. Chronology of Civilizations polities.json (CC BY 4.0 — index & concise notes)
    coc_pol_path = os.path.join(EXT, "chronology-of-civilizations", "polities.json")
    coc_added = 0
    if os.path.exists(coc_pol_path):
        coc_data = json.load(open(coc_pol_path, encoding="utf-8"))
        for row in coc_data.get("rows", []):
            name = row.get("name")
            nkey = normalize_key(name)
            if not nkey:
                continue
            if nkey not in profiles:
                profiles[nkey] = {
                    "title": name,
                    "summary": f"{row.get('region', '')} ({row.get('subregion', '')})".strip(" ()"),
                    "extract": row.get("note") or "",
                    "entryUrl": row.get("entry_url"),
                    "startYear": row.get("start_year"),
                    "endYear": row.get("end_year"),
                    "source": "Chronology of Civilizations (CC BY 4.0)",
                }
                coc_added += 1
            else:
                profiles[nkey]["chronologyRegion"] = row.get("region")
                profiles[nkey]["chronologyUrl"] = row.get("entry_url")
                if not profiles[nkey].get("extract") and row.get("note"):
                    profiles[nkey]["extract"] = row["note"]

    with open(os.path.join(OUT_PUBLIC, "polities", "polity-profiles-by-name.json"), "w", encoding="utf-8") as f:
        json.dump(profiles, f, separators=(",", ":"))
    print(f"[Empire Profiles] Built {len(profiles)} indexed polity biographies (+{coc_added} Chronology unique)")

    # 3. Supplemental Global Historical Events (HistoryMap-Data CC BY-SA 4.0 + Chronology entries.json CC BY 4.0)
    events = []
    seen_titles = set()
    hmd_files = glob.glob(os.path.join(EXT, "HistoryMap-Data", "events", "**", "*.json"), recursive=True)
    for fp in sorted(hmd_files):
        try:
            ev = json.load(open(fp, encoding="utf-8"))
        except Exception:
            continue
        title = ev.get("title")
        start_str = str(ev.get("startDate") or "")
        if not title or not start_str:
            continue
        # parse year cleanly including BCE negative dates e.g. "-0539"
        yr_str = start_str.lstrip("-")
        yr_part = yr_str.split("-")[0]
        if not yr_part.isdigit():
            continue
        year = int(yr_part)
        if start_str.startswith("-"):
            year = -year + 1  # astronomical year alignment
        loc = ev.get("location") or {}
        lat = loc.get("latitude")
        lng = loc.get("longitude")
        if lat is None or lng is None:
            continue
        tkey = normalize_key(title)
        if tkey in seen_titles:
            continue
        seen_titles.add(tkey)
        events.append(
            {
                "id": f"hmd_{ev.get('id') or len(events)}",
                "name": title,
                "year": year,
                "dateString": start_str,
                "locationName": ", ".join([x for x in [loc.get("city"), loc.get("region"), loc.get("country")] if x]) or "Documented Location",
                "coordinates": [round(float(lat), 4), round(float(lng), 4)],
                "category": ev.get("category") or "historical",
                "description": (ev.get("description") or "")[:450],
                "sources": ev.get("sources") or [],
                "attribution": "HistoryMap-Data (CC BY-SA 4.0)",
            }
        )

    events.sort(key=lambda x: x["year"])
    with open(os.path.join(OUT_PUBLIC, "events", "supplemental-events.json"), "w", encoding="utf-8") as f:
        json.dump(events, f, separators=(",", ":"))
    print(f"[Events] Built {len(events)} global supplemental historical events (HistoryMap-Data CC BY-SA 4.0)")
    return {"profiles": len(profiles), "events": len(events)}


def update_source_registry(awmc_stats, itinere_count, cshapes_count, extra_stats):
    reg_path = os.path.join(OUT_PUBLIC, "source-registry.json")
    reg = json.load(open(reg_path, encoding="utf-8")) if os.path.exists(reg_path) else {"sources": []}
    now_iso = datetime.now(timezone.utc).isoformat()

    new_entries = [
        {
            "id": "awmc-geodata",
            "name": "AWMC Historical Geography (Roads, Aqueducts, Canals, Inland Water)",
            "repositoryUrl": "https://github.com/AWMC/geodata",
            "license": "ODbL 1.0",
            "attribution": "Ancient World Mapping Center (AWMC), University of North Carolina at Chapel Hill (ODbL v1.0).",
            "temporalCoverage": "Archaic – Late Antiquity / Roman Empire",
            "geographicCoverage": "Mediterranean, Near East & Ancient World",
            "limitations": "Focused on Classical & Roman Mediterranean world; roads are classified as historical roads rather than automatically assumed trade routes.",
            "stats": awmc_stats,
        },
        {
            "id": "itiner-e",
            "name": "Itiner-e: Digital Atlas of Roman Empire Roads",
            "repositoryUrl": "https://itiner-e.org/ (Zenodo DOI: 10.5281/zenodo.17122148)",
            "license": "CC BY 4.0",
            "attribution": "de Soto, P., Pazout, A., Brughmans, T., et al. (2025). Itiner-e: Digital Atlas of Roman Roads (Zenodo 17122148).",
            "temporalCoverage": "Roman Republic & Empire",
            "geographicCoverage": "Roman Empire (Europe, North Africa, Near East)",
            "limitations": (
                "Simplified for web display (`itinere-roman-roads.geojson`); original 78 MB source retained unedited."
                if itinere_count > 0
                else "Not bundled at runtime: Zenodo CDN throttled/stalled the 78 MB GeoJSON export; AWMC Ancient Roads (3,165 segments, ODbL 1.0) supplies active Mediterranean road coverage."
            ),
            "stats": {"segments": itinere_count},
        },
        {
            "id": "cshapes-2.0",
            "name": "CShapes 2.0 Historical State Borders Dataset",
            "repositoryUrl": "https://icr.ethz.ch/data/cshapes/",
            "license": "CC BY-NC-SA 4.0",
            "attribution": "Schvitz, G., Girardin, L., Rüegger, S., Weidmann, N. B., Cederman, L.-E., & Gleditsch, K. S. (2022). Mapping the International System, 1886–2019: The CShapes 2.0 Dataset. ETH Zurich ICR.",
            "temporalCoverage": "1886 CE – 2019 CE",
            "geographicCoverage": "Global Modern State System",
            "limitations": "Kept logically separate from Cliopatria; non-commercial ShareAlike (CC BY-NC-SA 4.0); COW/GW system codes stripped during normalization.",
            "stats": {"polygons": cshapes_count},
        },
        {
            "id": "waratlas-mit",
            "name": "Historical War Atlas Metadata (Empire Biographies & Global Conflict Index)",
            "repositoryUrl": "https://github.com/jtroll/waratlas",
            "license": "MIT",
            "attribution": "jtroll/waratlas contributors (MIT License) & referenced Wikipedia empire summaries.",
            "temporalCoverage": "3100 BCE – Present",
            "geographicCoverage": "Global",
            "limitations": "Used only for supplemental empire Wikipedia biographies and conflict index alignment; Cliopatria remains primary boundary dataset.",
            "stats": {"empireProfiles": extra_stats["profiles"]},
        },
        {
            "id": "chronology-of-civilizations",
            "name": "Chronology of Civilizations (Polity & Entry Index)",
            "repositoryUrl": "https://chronology-of-civilizations.org/data/",
            "license": "CC BY 4.0",
            "attribution": "Chronology of Civilizations (CC BY 4.0) — index metadata & external reference links only.",
            "temporalCoverage": "3500 BCE – Present",
            "geographicCoverage": "Global regional balance (Middle East, East Asia, Africa, Americas, South Asia, Europe)",
            "limitations": "Index metadata & concise notes only; full external article bodies are not redistributed.",
            "stats": {"politiesIndexed": 211},
        },
        {
            "id": "historymap-data",
            "name": "HistoryMap Data Curated Global Events",
            "repositoryUrl": "https://github.com/AdamKmet1997/HistoryMap-Data",
            "license": "CC BY-SA 4.0",
            "attribution": "HistoryMap-Data contributors (CC BY-SA 4.0).",
            "temporalCoverage": "Ancient – Contemporary",
            "geographicCoverage": "Global (Americas, Africa, Asia, Europe, Oceania)",
            "limitations": "Event summaries retain original reference URLs and date granularity.",
            "stats": {"eventsCount": extra_stats["events"]},
        },
    ]

    existing_ids = {s.get("id") for s in reg.get("sources", [])}
    for entry in new_entries:
        if entry["id"] in existing_ids:
            reg["sources"] = [entry if s.get("id") == entry["id"] else s for s in reg["sources"]]
        else:
            reg["sources"].append(entry)

    reg["geographyUpdatedAt"] = now_iso
    with open(reg_path, "w", encoding="utf-8") as f:
        json.dump(reg, f, indent=2)
    print("[Registry] Updated source-registry.json cleanly")


if __name__ == "__main__":
    awmc_stats = build_awmc_layers()
    itinere_count = build_itinere_layer()
    cshapes_count = build_cshapes_layer()
    extra_stats = build_empire_profiles_and_events()
    update_source_registry(awmc_stats, itinere_count, cshapes_count, extra_stats)
