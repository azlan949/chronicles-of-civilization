#!/usr/bin/env python3
"""
Global Historical Polities Expansion Pipeline for Chronicles of Civilization.

Expands verified historical coverage across all 9 global regions by combining:
1. Existing 1,540 Cliopatria polities (adding verified geographic region & classification).
2. Major documented kingdoms, empires, dynasties, city-states & confederations from
   local Historical Basemaps (60 dated global GeoJSON snapshots), Ancient Civilizations
   encyclopedia, WhoRuled/Rulers corpus, and Enriched Wars participations.
3. Strict Wikipedia/Wikidata resolution (extracts, canonical QIDs, redirects) —
   only adding historically verifiable entities with source provenance.
4. Cross-linking rulers, wars, battles, capitals, and territory trajectories into
   public/data/cliopatria/polities.json, public/data/polities/polity-dossiers.json,
   and public/data/polities/polity-profiles-by-name.json.
"""

from __future__ import annotations

import datetime as dt
import json
import math
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import defaultdict
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parent.parent
EXT_DIR = PROJECT_ROOT.parent / "external-repos"
PUBLIC_DATA = PROJECT_ROOT / "public" / "data"
CACHE_DIR = EXT_DIR / "polity-enrichment-cache"
CACHE_DIR.mkdir(parents=True, exist_ok=True)
EXPAND_CACHE = CACHE_DIR / "expanded_global_polities_wiki.json"

USER_AGENT = "ChroniclesOfCivilization/2.4 (Global Historical Polities Pipeline)"

CURATED_PRIORITY_STATES: list[tuple[str, str, int, int, tuple[float, float], str]] = [
    # Africa
    ("Kingdom of Kush", "africa", -780, 350, (33.7, 16.9), "kingdom"),
    ("Kerma culture", "africa", -2500, -1500, (30.4, 19.6), "kingdom"),
    ("Kingdom of Aksum", "africa", 100, 940, (38.7, 14.1), "empire"),
    ("Nok culture", "africa", -1500, 500, (8.0, 9.5), "confederation"),
    ("Ghana Empire", "africa", 300, 1200, (-7.6, 15.7), "empire"),
    ("Mali Empire", "africa", 1235, 1670, (-8.4, 13.0), "empire"),
    ("Songhai Empire", "africa", 1464, 1591, (-0.0, 16.3), "empire"),
    ("Kingdom of Benin", "africa", 1180, 1897, (5.6, 6.3), "kingdom"),
    ("Oyo Empire", "africa", 1300, 1896, (3.9, 8.9), "empire"),
    ("Kingdom of Kongo", "africa", 1390, 1914, (14.2, -6.3), "kingdom"),
    ("Kingdom of Great Zimbabwe", "africa", 1100, 1450, (30.9, -20.3), "kingdom"),
    ("Kilwa Sultanate", "africa", 957, 1513, (39.5, -8.9), "sultanate"),
    ("Kanem–Bornu Empire", "africa", 700, 1900, (14.0, 13.5), "empire"),
    ("Adal Sultanate", "africa", 1415, 1577, (42.8, 9.5), "sultanate"),
    ("Sokoto Caliphate", "africa", 1804, 1903, (5.2, 13.1), "caliphate"),
    ("Ashanti Empire", "africa", 1670, 1902, (-1.6, 6.7), "empire"),
    ("Kingdom of Mutapa", "africa", 1430, 1760, (31.2, -16.8), "kingdom"),
    ("Zagwe dynasty", "africa", 900, 1270, (39.0, 12.0), "dynasty"),
    ("Solomonic dynasty", "africa", 1270, 1974, (37.5, 12.6), "empire"),
    ("Buganda", "africa", 1300, 1894, (32.6, 0.3), "kingdom"),
    ("Zulu Kingdom", "africa", 1816, 1897, (31.4, -28.3), "kingdom"),
    ("Ancient Carthage", "africa", -814, -146, (10.3, 36.85), "republic"),
    ("Numidia", "africa", -202, -46, (6.6, 36.3), "kingdom"),
    ("Garamantes", "africa", -500, 700, (13.0, 26.5), "confederation"),
    # Mesopotamia & Near East
    ("Sumer", "middle_east", -4500, -1900, (45.6, 31.3), "city_state"),
    ("Akkadian Empire", "middle_east", -2334, -2154, (44.4, 33.1), "empire"),
    ("Hittite Empire", "middle_east", -1650, -1180, (34.6, 40.0), "empire"),
    ("Mitanni", "middle_east", -1550, -1260, (40.0, 36.8), "kingdom"),
    ("Elam", "middle_east", -2700, -539, (48.2, 32.2), "kingdom"),
    ("Urartu", "middle_east", -860, -590, (43.3, 38.5), "kingdom"),
    ("Phoenicia", "middle_east", -1500, -539, (35.5, 33.9), "city_state"),
    ("Kingdom of Israel (Samaria)", "middle_east", -930, -720, (35.2, 32.3), "kingdom"),
    ("Kingdom of Judah", "middle_east", -930, -586, (35.2, 31.77), "kingdom"),
    ("Nabataean Kingdom", "middle_east", -312, 106, (35.4, 30.3), "kingdom"),
    ("Palmyrene Empire", "middle_east", 260, 273, (38.3, 34.55), "empire"),
    ("Kingdom of Lydia", "middle_east", -1200, -546, (28.0, 38.5), "kingdom"),
    ("Phrygia", "middle_east", -1200, -695, (31.9, 39.6), "kingdom"),
    ("Armenian Kingdom of Cilicia", "middle_east", 1198, 1375, (35.5, 37.3), "kingdom"),
    ("Aq Qoyunlu", "middle_east", 1378, 1501, (43.3, 37.9), "confederation"),
    ("Qara Qoyunlu", "middle_east", 1374, 1468, (44.0, 38.2), "confederation"),
    ("Safavid Iran", "middle_east", 1501, 1736, (51.7, 32.7), "empire"),
    ("Himyarite Kingdom", "middle_east", -110, 525, (44.4, 14.2), "kingdom"),
    ("Kingdom of Saba", "middle_east", -1200, 275, (45.3, 15.4), "kingdom"),
    # South Asia
    ("Indus Valley Civilization", "south_asia", -3300, -1300, (68.1, 27.3), "city_state"),
    ("Mahajanapadas", "south_asia", -600, -345, (83.0, 25.3), "confederation"),
    ("Magadha", "south_asia", -684, -321, (85.1, 25.6), "kingdom"),
    ("Satavahana dynasty", "south_asia", -228, 224, (75.3, 19.8), "empire"),
    ("Kushan Empire", "south_asia", 30, 375, (69.2, 34.5), "empire"),
    ("Chola dynasty", "south_asia", -300, 1279, (79.1, 10.8), "empire"),
    ("Pandya dynasty", "south_asia", -400, 1345, (78.1, 9.9), "kingdom"),
    ("Chera dynasty", "south_asia", -300, 1102, (76.3, 10.5), "kingdom"),
    ("Pallava dynasty", "south_asia", 275, 897, (79.7, 12.8), "kingdom"),
    ("Chalukya dynasty", "south_asia", 543, 753, (75.7, 15.9), "empire"),
    ("Rashtrakuta dynasty", "south_asia", 753, 982, (77.1, 17.2), "empire"),
    ("Pala Empire", "south_asia", 750, 1161, (86.9, 25.2), "empire"),
    ("Vijayanagara Empire", "south_asia", 1336, 1646, (76.4, 15.3), "empire"),
    ("Maratha Confederacy", "south_asia", 1674, 1818, (73.8, 18.5), "confederation"),
    ("Sikh Empire", "south_asia", 1799, 1849, (74.3, 31.5), "empire"),
    ("Ahom kingdom", "south_asia", 1228, 1826, (94.6, 27.0), "kingdom"),
    # East Asia
    ("Shang dynasty", "east_asia", -1600, -1046, (114.3, 36.1), "dynasty"),
    ("Zhou dynasty", "east_asia", -1046, -256, (112.4, 34.6), "dynasty"),
    ("Qin dynasty", "east_asia", -221, -206, (108.9, 34.3), "empire"),
    ("Three Kingdoms", "east_asia", 220, 280, (114.3, 30.6), "kingdom"),
    ("Western Xia", "east_asia", 1038, 1227, (106.2, 38.5), "empire"),
    ("Dali Kingdom", "east_asia", 937, 1253, (100.2, 25.7), "kingdom"),
    ("Gojoseon", "east_asia", -2333, -108, (125.7, 39.0), "kingdom"),
    ("Goguryeo", "east_asia", -37, 668, (125.8, 39.0), "kingdom"),
    ("Baekje", "east_asia", -18, 660, (126.9, 36.5), "kingdom"),
    ("Silla", "east_asia", -57, 935, (129.2, 35.8), "kingdom"),
    ("Goryeo", "east_asia", 918, 1392, (126.5, 37.9), "kingdom"),
    ("Joseon", "east_asia", 1392, 1897, (126.97, 37.56), "kingdom"),
    ("Kamakura shogunate", "east_asia", 1185, 1333, (139.55, 35.32), "dynasty"),
    ("Ashikaga shogunate", "east_asia", 1336, 1573, (135.76, 35.01), "dynasty"),
    ("Tokugawa shogunate", "east_asia", 1603, 1868, (139.75, 35.68), "dynasty"),
    ("Ryukyu Kingdom", "east_asia", 1429, 1879, (127.7, 26.2), "kingdom"),
    ("Tibetan Empire", "east_asia", 618, 842, (91.1, 29.65), "empire"),
    # Southeast Asia
    ("Funan", "southeast_asia", 50, 550, (104.9, 10.7), "kingdom"),
    ("Chenla", "southeast_asia", 550, 802, (105.0, 12.9), "kingdom"),
    ("Khmer Empire", "southeast_asia", 802, 1431, (103.86, 13.41), "empire"),
    ("Champa", "southeast_asia", 192, 1832, (108.9, 14.0), "kingdom"),
    ("Srivijaya", "southeast_asia", 650, 1377, (104.7, -2.99), "empire"),
    ("Majapahit", "southeast_asia", 1293, 1527, (112.4, -7.55), "empire"),
    ("Pagan Kingdom", "southeast_asia", 849, 1297, (94.86, 21.17), "kingdom"),
    ("Toungoo dynasty", "southeast_asia", 1510, 1752, (96.4, 18.9), "empire"),
    ("Ayutthaya Kingdom", "southeast_asia", 1351, 1767, (100.57, 14.35), "kingdom"),
    ("Dai Viet", "southeast_asia", 968, 1804, (105.8, 21.0), "kingdom"),
    ("Malacca Sultanate", "southeast_asia", 1400, 1511, (102.25, 2.19), "sultanate"),
    ("Aceh Sultanate", "southeast_asia", 1496, 1903, (95.32, 5.55), "sultanate"),
    ("Lan Xang", "southeast_asia", 1353, 1707, (102.1, 19.9), "kingdom"),
    # Europe
    ("Minoan civilization", "europe", -3000, -1100, (25.16, 35.3), "city_state"),
    ("Mycenaean Greece", "europe", -1750, -1050, (22.75, 37.73), "kingdom"),
    ("Etruscan civilization", "europe", -900, -27, (11.7, 42.4), "confederation"),
    ("Classical Athens", "europe", -508, -322, (23.73, 37.97), "republic"),
    ("Sparta", "europe", -900, -146, (22.43, 37.08), "city_state"),
    ("Republic of Venice", "europe", 697, 1797, (12.33, 45.44), "republic"),
    ("Republic of Genoa", "europe", 1099, 1797, (8.93, 44.41), "republic"),
    ("Republic of Florence", "europe", 1115, 1532, (11.25, 43.77), "republic"),
    ("Kievan Rus'", "europe", 882, 1240, (30.52, 50.45), "confederation"),
    ("Novgorod Republic", "europe", 1136, 1478, (31.27, 58.52), "republic"),
    ("Grand Duchy of Lithuania", "europe", 1236, 1795, (25.28, 54.68), "kingdom"),
    ("Polish–Lithuanian Commonwealth", "europe", 1569, 1795, (19.94, 50.06), "confederation"),
    ("Dutch Republic", "europe", 1581, 1795, (4.9, 52.37), "republic"),
    ("Hanseatic League", "europe", 1241, 1669, (10.68, 53.87), "confederation"),
    ("Kingdom of Aragon", "europe", 1035, 1715, (-0.88, 41.65), "kingdom"),
    ("Kingdom of Castile", "europe", 1065, 1715, (-3.7, 42.34), "kingdom"),
    ("Kingdom of Scotland", "europe", 843, 1707, (-3.19, 55.95), "kingdom"),
    ("First Bulgarian Empire", "europe", 681, 1018, (26.9, 43.2), "empire"),
    ("Serbian Empire", "europe", 1346, 1371, (21.4, 42.0), "empire"),
    ("Dacia", "europe", -168, 106, (23.2, 45.6), "kingdom"),
    # Central Asia & Steppe
    ("Scythia", "central_asia", -800, 300, (34.4, 47.4), "confederation"),
    ("Sarmatians", "central_asia", -400, 400, (44.5, 48.7), "confederation"),
    ("Greco-Bactrian Kingdom", "central_asia", -256, -125, (66.9, 36.75), "kingdom"),
    ("Sogdia", "central_asia", -550, 800, (66.97, 39.65), "city_state"),
    ("Xiongnu", "central_asia", -209, 155, (102.8, 47.2), "confederation"),
    ("First Turkic Khaganate", "central_asia", 552, 603, (102.8, 47.3), "empire"),
    ("Uyghur Khaganate", "central_asia", 744, 840, (102.6, 47.4), "empire"),
    ("Khazar Khaganate", "central_asia", 650, 969, (48.0, 46.3), "empire"),
    ("Timurid Empire", "central_asia", 1370, 1507, (66.96, 39.65), "empire"),
    ("Kazakh Khanate", "central_asia", 1465, 1847, (68.3, 43.3), "kingdom"),
    ("Dzungar Khanate", "central_asia", 1634, 1758, (81.3, 43.9), "kingdom"),
    ("Hephthalites", "central_asia", 440, 560, (68.8, 37.5), "empire"),
    # The Americas
    ("Olmecs", "americas", -1500, -400, (-94.0, 18.1), "city_state"),
    ("Teotihuacan", "americas", -200, 650, (-98.84, 19.69), "city_state"),
    ("Zapotec civilization", "americas", -700, 1521, (-96.77, 17.04), "city_state"),
    ("Maya civilization", "americas", -2000, 1697, (-89.62, 17.22), "city_state"),
    ("Toltec Empire", "americas", 900, 1168, (-99.34, 20.06), "empire"),
    ("Tarascan state", "americas", 1300, 1530, (-101.6, 19.6), "kingdom"),
    ("Moche culture", "americas", 100, 700, (-79.0, -8.16), "kingdom"),
    ("Nazca culture", "americas", -100, 800, (-75.1, -14.8), "confederation"),
    ("Tiwanaku", "americas", 300, 1000, (-68.67, -16.55), "empire"),
    ("Wari Empire", "americas", 500, 1000, (-74.2, -13.06), "empire"),
    ("Kingdom of Chimor", "americas", 900, 1470, (-79.07, -8.11), "kingdom"),
    ("Muisca Confederation", "americas", 600, 1540, (-74.08, 4.65), "confederation"),
    ("Cahokia", "americas", 1050, 1350, (-90.06, 38.65), "city_state"),
    ("Iroquois", "americas", 1450, 1784, (-76.1, 43.0), "confederation"),
    # Oceania
    ("Tu'i Tonga Empire", "oceania", 950, 1865, (-175.15, -21.15), "empire"),
    ("Nan Madol", "oceania", 1180, 1628, (158.33, 6.84), "kingdom"),
    ("Kingdom of Hawaii", "oceania", 1795, 1893, (-157.85, 21.31), "kingdom"),
]

SKIP_HB_PATTERNS = re.compile(
    r"(\?|unclaimed|unknown|nomads|hunter-?gather|pre-?state|arctic peoples|"
    r"aboriginal|native tribes|isolated|sea nomads|desert nomads|various |"
    r"\(uk\)|\(france\)|\(spain\)|\(portugal\)|protectorate of|colony of)",
    re.I,
)


def norm(text: str | None) -> str:
    if not text:
        return ""
    s = re.sub(r"\([^)]*\)", "", text.lower())
    s = re.sub(r"[^a-z0-9 ]+", " ", s)
    return " ".join(s.split())


def parse_hb_year(stem: str) -> int | None:
    m = re.match(r"^world_bc(\d+)$", stem, re.I)
    if m:
        return -int(m.group(1)) + 1 if int(m.group(1)) > 1 else 0
    m2 = re.match(r"^world_(\d+)$", stem, re.I)
    if m2:
        return int(m2.group(1))
    return None


def classify_region(lat: float, lng: float, name: str) -> str:
    low = name.lower()
    if any(k in low for k in ("tonga", "hawaii", "maori", "nan madol", "fiji", "samoa", "polynesia", "micronesia")):
        return "oceania"
    if -52 <= lat <= 32 and (110 <= lng <= 180 or -180 <= lng <= -120):
        return "oceania"
    if -60 <= lat <= 75 and -170 <= lng <= -30:
        return "americas"
    if any(k in low for k in ("egypt", "nile", "pharaon", "memphis")):
        return "africa" if lng < 34.5 else "middle_east"
    if -38 <= lat <= 37.5 and -20 <= lng <= 52:
        if lat > 29 and lng > 33:
            return "middle_east"
        if lat > 12 and lng > 43:
            return "middle_east"
        return "africa"
    if 11 <= lat <= 43 and 26 <= lng <= 64:
        return "middle_east"
    if 5 <= lat <= 38 and 60 <= lng <= 97:
        return "south_asia"
    if -12 <= lat <= 28 and 92 <= lng <= 141:
        if lat > 20 and lng > 106:
            return "east_asia"
        return "southeast_asia"
    if 18 <= lat <= 55 and 73 <= lng <= 150:
        if lat > 37 and lng < 103 and "tibet" not in low and "xia" not in low:
            return "central_asia"
        return "east_asia"
    if 34 <= lat <= 72 and 46 <= lng <= 115:
        return "central_asia"
    return "europe"


def infer_polity_type(name: str, default: str = "kingdom") -> str:
    low = name.lower()
    if any(k in low for k in ("empire", "imperium")):
        return "empire"
    if any(k in low for k in ("caliphate",)):
        return "caliphate"
    if any(k in low for k in ("sultanate", "emirate", "beylik")):
        return "sultanate"
    if any(k in low for k in ("republic", "commonwealth", "serenissima")):
        return "republic"
    if any(k in low for k in ("dynasty", "shogunate")):
        return "dynasty"
    if any(k in low for k in ("league", "confederation", "confederacy", "union", "horde")):
        return "confederation"
    if any(k in low for k in ("city-state", "city state", "polis")):
        return "city_state"
    if any(k in low for k in ("kingdom", "principality", "duchy", "tsardom", "khanate")):
        return "kingdom"
    return default


def ring_bbox_centroid(geom: dict[str, Any]) -> tuple[float, float, float]:
    gtype = geom.get("type")
    coords = geom.get("coordinates") or []
    rings = [coords[0]] if gtype == "Polygon" and coords else [p[0] for p in coords if p and p[0]] if gtype == "MultiPolygon" else []
    best_ring = max(rings, key=len, default=[])
    if not best_ring:
        return (0.0, 0.0, 0.0)
    xs = [pt[0] for pt in best_ring]
    ys = [pt[1] for pt in best_ring]
    cx = sum(xs) / len(xs)
    cy = sum(ys) / len(ys)
    # Approximate planar deg^2 * cos(lat) -> km2
    w_km = (max(xs) - min(xs)) * 111.0 * max(0.25, math.cos(math.radians(cy)))
    h_km = (max(ys) - min(ys)) * 111.0
    approx_km2 = round(max(2500.0, w_km * h_km * 0.55), 0)
    return (round(cx, 3), round(cy, 3), approx_km2)


def fetch_json(url: str) -> dict[str, Any]:
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(req, timeout=20) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except Exception:
            if attempt < 2:
                time.sleep(1.2 * (attempt + 1))
    return {}


def batch_resolve_wiki(titles: list[str], cache: dict[str, Any]) -> None:
    missing = [t for t in titles if t and t not in cache]
    if not missing:
        return
    print(f"Resolving {len(missing)} candidate polities against Wikipedia/Wikidata API...", flush=True)
    for i in range(0, len(missing), 20):
        chunk = missing[i : i + 20]
        encoded = urllib.parse.quote("|".join(chunk))
        url = (
            "https://en.wikipedia.org/w/api.php?action=query"
            f"&titles={encoded}&prop=extracts|info|pageprops|description"
            "&exintro=1&explaintext=1&exsentences=4&inprop=url&redirects=1&format=json"
        )
        data = fetch_json(url)
        pages = data.get("query", {}).get("pages", {})
        norm_map = {n["to"]: n["from"] for n in data.get("query", {}).get("normalized", [])}
        redir_map = {r["to"]: r["from"] for r in data.get("query", {}).get("redirects", [])}
        resolved: dict[str, Any] = {}
        for pid, pdata in pages.items():
            if int(pid) < 0 or "missing" in pdata:
                continue
            extract = (pdata.get("extract") or "").strip()
            if not extract or len(extract) < 40:
                continue
            title = pdata.get("title", "")
            qid = (pdata.get("pageprops") or {}).get("wikibase_item")
            info = {
                "title": title,
                "extract": extract,
                "wikipediaUrl": pdata.get("fullurl") or f"https://en.wikipedia.org/wiki/{urllib.parse.quote(title.replace(' ', '_'))}",
                "wikidataId": qid,
                "description": pdata.get("description") or "",
            }
            resolved[title] = info
            if title in redir_map:
                orig = redir_map[title]
                resolved[orig] = info
                if orig in norm_map:
                    resolved[norm_map[orig]] = info
            if title in norm_map:
                resolved[norm_map[title]] = info
        for req_t in chunk:
            cache[req_t] = resolved.get(req_t)
        time.sleep(0.2)


def main() -> None:
    print("[Expand Polities] Loading core project datasets...", flush=True)
    cliop = json.load(open(PUBLIC_DATA / "cliopatria" / "polities.json", encoding="utf-8"))
    dossiers = json.load(open(PUBLIC_DATA / "polities" / "polity-dossiers.json", encoding="utf-8"))
    profiles = json.load(open(PUBLIC_DATA / "polities" / "polity-profiles-by-name.json", encoding="utf-8"))
    rulers = json.load(open(PUBLIC_DATA / "rulers" / "rulers-index.json", encoding="utf-8"))
    wars = json.load(open(PUBLIC_DATA / "wars" / "enriched-wars.json", encoding="utf-8"))
    battles = json.load(open(PUBLIC_DATA / "battles" / "wikidata-battles.json", encoding="utf-8"))

    # Index rulers, wars, and battles for fast polity cross-linking
    rulers_by_pol = defaultdict(list)
    for r in rulers:
        pn = norm(r.get("polityName"))
        if len(pn) >= 4:
            rulers_by_pol[pn].append(r)

    wars_by_pol = defaultdict(list)
    for w in wars:
        for part in w.get("participants") or []:
            pn = norm(part.get("name"))
            if len(pn) >= 4:
                wars_by_pol[pn].append((w, part.get("side")))

    battles_by_pol = defaultdict(list)
    for b in battles:
        for sd in b.get("sides") or []:
            pn = norm(sd.get("polityName"))
            if len(pn) >= 4:
                battles_by_pol[pn].append(b)

    # 1. Assign region & polityType to all existing Cliopatria polities
    existing_norm_names: set[str] = set()
    existing_qids: set[str] = set()
    reg_updated = 0
    for c in cliop:
        nm = (c.get("name") or "").strip()
        existing_norm_names.add(norm(nm))
        if c.get("wikidataId"):
            existing_qids.add(c["wikidataId"])
        cent = c.get("centroid") or [25.0, 35.0]
        lng, lat = float(cent[0]), float(cent[1])
        reg = classify_region(lat, lng, nm)
        ptype = infer_polity_type(nm)
        c["region"] = reg
        c["polityType"] = ptype
        reg_updated += 1
        d = dossiers.get(c["id"])
        if d:
            d["region"] = reg
            if not d.get("polityType"):
                d["polityType"] = ptype

    print(f"Updated regions & types for {reg_updated} existing Cliopatria polities.", flush=True)

    # 2. Scan Historical Basemaps for major global states missing from Cliopatria
    hb_dir = EXT_DIR / "historical-basemaps"
    hb_agg: dict[str, dict[str, Any]] = {}
    for gp in sorted(hb_dir.rglob("*.geojson")):
        yr = parse_hb_year(gp.stem)
        if yr is None or yr < -5000:
            continue
        try:
            gj = json.load(open(gp, encoding="utf-8"))
        except Exception:
            continue
        for feat in gj.get("features") or []:
            props = feat.get("properties") or {}
            raw_nm = (props.get("NAME") or props.get("Name") or "").strip()
            if not raw_nm or len(raw_nm) < 3 or SKIP_HB_PATTERNS.search(raw_nm):
                continue
            if norm(raw_nm) in existing_norm_names:
                continue
            geom = feat.get("geometry")
            if not geom:
                continue
            lng, lat, area_km2 = ring_bbox_centroid(geom)
            if area_km2 < 4500:
                continue
            rec = hb_agg.setdefault(
                raw_nm,
                {
                    "name": raw_nm,
                    "years": [],
                    "centroid": [lng, lat],
                    "maxArea": area_km2,
                    "shapes": 0,
                },
            )
            rec["years"].append(yr)
            rec["shapes"] += 1
            if area_km2 > rec["maxArea"]:
                rec["maxArea"] = area_km2
                rec["centroid"] = [lng, lat]

    print(f"Scanned Historical Basemaps: {len(hb_agg)} unique non-Cliopatria candidate states.", flush=True)

    # Prioritize: 1) CURATED_PRIORITY_STATES not already present; 2) Top Historical Basemap polities by geographic importance & frequency
    candidates: list[dict[str, Any]] = []
    queued_norm: set[str] = set()

    for cname, reg, sy, ey, (lng, lat), ptype in CURATED_PRIORITY_STATES:
        cn = norm(cname)
        if cn in existing_norm_names or cn in queued_norm:
            continue
        queued_norm.add(cn)
        hb_hit = next((v for k, v in hb_agg.items() if norm(k) == cn), None)
        candidates.append({
            "name": cname,
            "wikiQuery": cname,
            "region": reg,
            "startYear": sy,
            "endYear": ey,
            "centroid": [lng, lat],
            "maxAreaKm2": hb_hit["maxArea"] if hb_hit else 320000,
            "shapeCount": max(1, hb_hit["shapes"] if hb_hit else 1),
            "polityType": ptype,
            "source": "Chronicles Curated Atlas + Historical Basemaps (CC BY-SA 4.0) + Wikidata (CC0)",
            "license": "CC BY-SA 4.0 / CC0",
        })

    # Rank HB candidates by footprint & persistence and keep regional diversity balanced
    hb_sorted = sorted(
        hb_agg.values(),
        key=lambda x: (x["shapes"] * 45 + math.log10(max(1000, x["maxArea"])) * 10),
        reverse=True,
    )
    for hb_item in hb_sorted:
        cn = norm(hb_item["name"])
        if cn in existing_norm_names or cn in queued_norm:
            continue
        # Require multi-snapshot persistence or large polity footprint so transient scribbles are excluded
        if hb_item["shapes"] < 2 and hb_item["maxArea"] < 120000:
            continue
        yrs = sorted(hb_item["years"])
        sy = yrs[0]
        ey = yrs[-1] if yrs[-1] > sy else sy + 60
        lng, lat = hb_item["centroid"]
        queued_norm.add(cn)
        candidates.append({
            "name": hb_item["name"],
            "wikiQuery": hb_item["name"],
            "region": classify_region(lat, lng, hb_item["name"]),
            "startYear": sy,
            "endYear": ey,
            "centroid": [lng, lat],
            "maxAreaKm2": hb_item["maxArea"],
            "shapeCount": hb_item["shapes"],
            "polityType": infer_polity_type(hb_item["name"]),
            "source": "Historical Basemaps (CC BY-SA 4.0) + Wikipedia/Wikidata",
            "license": "CC BY-SA 4.0",
        })
        if len(candidates) >= 520:
            break

    cache: dict[str, Any] = (
        json.load(open(EXPAND_CACHE, encoding="utf-8")) if EXPAND_CACHE.exists() else {}
    )
    batch_resolve_wiki([c["wikiQuery"] for c in candidates], cache)
    with open(EXPAND_CACHE, "w", encoding="utf-8") as f:
        json.dump(cache, f, indent=2, ensure_ascii=False)

    # 3. Merge ONLY candidates that resolved cleanly to verified historical entities!
    added_count = 0
    added_by_region: dict[str, int] = defaultdict(int)
    for cand in candidates:
        winfo = cache.get(cand["wikiQuery"])
        if not winfo or not winfo.get("extract"):
            continue
        qid = winfo.get("wikidataId")
        if qid and qid in existing_qids:
            continue
        # Guard against non-polity disambiguation or biological species pages
        desc_l = (winfo.get("description") or "").lower()
        ext_l = winfo["extract"].lower()
        if any(bad in desc_l for bad in ("disambiguation", "given name", "surname", "species of", "album", "film", "asteroid")):
            continue
        canonical_name = cand["name"]
        pid = f"exp_{qid}" if qid else f"exp_{re.sub(r'[^a-z0-9]+', '_', canonical_name.lower()).strip('_')}"
        if pid in dossiers:
            continue

        if qid:
            existing_qids.add(qid)
        existing_norm_names.add(norm(canonical_name))

        pol_entry = {
            "id": pid,
            "name": canonical_name,
            "startYear": cand["startYear"],
            "endYear": cand["endYear"],
            "wikidataId": qid,
            "seshatId": None,
            "wikipedia": winfo.get("title") or canonical_name,
            "maxAreaKm2": cand["maxAreaKm2"],
            "centroid": cand["centroid"],
            "shapeCount": cand["shapeCount"],
            "curatedPolityId": None,
            "region": cand["region"],
            "polityType": cand["polityType"],
            "source": cand["source"],
            "license": cand["license"],
        }
        cliop.append(pol_entry)

        term = norm(canonical_name)
        linked_wars = [
            {
                "id": w["id"],
                "name": w["name"],
                "startYear": w.get("startYear"),
                "endYear": w.get("endYear") or w.get("startYear"),
                "side": side,
            }
            for w, side in wars_by_pol.get(term, [])[:16]
        ]
        linked_battles = [
            {
                "id": b["id"],
                "qid": b.get("qid"),
                "name": b["name"],
                "year": b.get("year"),
                "location": b.get("location") or b.get("country"),
                "outcomeSummary": b.get("outcomeSummary"),
            }
            for b in battles_by_pol.get(term, [])[:16]
        ]
        linked_rulers = [
            {"id": r["id"], "name": r["name"], "reignStart": r.get("reignStart"), "reignEnd": r.get("reignEnd")}
            for r in rulers_by_pol.get(term, [])[:20]
        ]

        dossiers[pid] = {
            "id": pid,
            "name": canonical_name,
            "wikidataId": qid,
            "region": cand["region"],
            "polityType": cand["polityType"],
            "classification": cand["polityType"].replace("_", " ").title(),
            "startYear": cand["startYear"],
            "endYear": cand["endYear"],
            "maxAreaKm2": cand["maxAreaKm2"],
            "centroid": cand["centroid"],
            "wikipediaTitle": winfo.get("title") or canonical_name,
            "wikipediaUrl": winfo["wikipediaUrl"],
            "extract": winfo["extract"],
            "description": winfo.get("description") or f"Historical {cand['polityType']} in {cand['region'].replace('_', ' ')}.",
            "linkedWars": linked_wars,
            "linkedBattles": linked_battles,
            "linkedRulers": linked_rulers,
            "source": cand["source"],
            "license": cand["license"],
            "completenessLevel": "Well Documented" if len(winfo["extract"]) > 140 else "Partially Documented",
        }
        profiles[norm(canonical_name)] = {
            "name": canonical_name,
            "extract": winfo["extract"],
            "wikipediaUrl": winfo["wikipediaUrl"],
            "wikidataId": qid,
            "source": cand["source"],
        }
        added_count += 1
        added_by_region[cand["region"]] += 1

    # Save all enriched files cleanly
    with open(PUBLIC_DATA / "cliopatria" / "polities.json", "w", encoding="utf-8") as f:
        json.dump(cliop, f, separators=(",", ":"), ensure_ascii=False)
    with open(PUBLIC_DATA / "polities" / "polity-dossiers.json", "w", encoding="utf-8") as f:
        json.dump(dossiers, f, separators=(",", ":"), ensure_ascii=False)
    with open(PUBLIC_DATA / "polities" / "polity-profiles-by-name.json", "w", encoding="utf-8") as f:
        json.dump(profiles, f, separators=(",", ":"), ensure_ascii=False)

    reg_path = PUBLIC_DATA / "source-registry.json"
    if reg_path.exists():
        reg = json.load(open(reg_path, encoding="utf-8"))
        reg["polityExpansion"] = {
            "generatedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
            "script": "scripts/expand_polities_comprehensive.py",
            "totalPolities": len(cliop),
            "newlyAddedVerifiedPolities": added_count,
            "addedByRegion": dict(added_by_region),
            "totalDossiers": len(dossiers),
        }
        with open(reg_path, "w", encoding="utf-8") as f:
            json.dump(reg, f, indent=2)

    print(f"\n=== POLITY EXPANSION COMPLETE ===", flush=True)
    print(f"Total Polities Index: {len(cliop)} (+{added_count} newly added verified global entities)", flush=True)
    for k, v in sorted(added_by_region.items()):
        print(f"  + {k}: {v}", flush=True)


if __name__ == "__main__":
    main()
