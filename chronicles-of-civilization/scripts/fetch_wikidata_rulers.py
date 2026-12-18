#!/usr/bin/env python3
"""
Phase 3 Data Acquisition: Cached Wikidata SPARQL + Entity/Title Resolution + Commons Metadata.

Strictly caches every API/SPARQL response under ../external-repos/ruler-enrichment-cache/
so subsequent builds are fast, reproducible, and offline-resilient.
Respects WDQS & Wikimedia User-Agent and rate-limiting guidelines.
"""

from __future__ import annotations

import csv
import gzip
import json
import re
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import zlib
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parent.parent
WORKSPACE_ROOT = PROJECT_ROOT.parent
EXT_DIR = WORKSPACE_ROOT / "external-repos"
CACHE_DIR = EXT_DIR / "ruler-enrichment-cache"
SPARQL_CACHE = CACHE_DIR / "sparql"
ENTITIES_CACHE = CACHE_DIR / "entities"
WIKI_TITLE_CACHE = CACHE_DIR / "wiki_titles"
WIKI_EXTRACT_CACHE = CACHE_DIR / "wiki_extracts"
COMMONS_CACHE = CACHE_DIR / "commons"

for d in (CACHE_DIR, SPARQL_CACHE, ENTITIES_CACHE, WIKI_TITLE_CACHE, WIKI_EXTRACT_CACHE, COMMONS_CACHE):
    d.mkdir(parents=True, exist_ok=True)

HEADERS = {
    "User-Agent": "ChroniclesOfCivilization/3.0 (Historical Research Atlas; mailto:research@chronicles-atlas.local)",
    "Accept": "application/json",
    "Accept-Encoding": "gzip, deflate",
}

# Concrete sovereign & head-of-state Wikidata position QIDs grouped by region/era
# Avoids expensive transitive P279* scans on WDQS that can time out at 60s.
POSITION_QUERIES: list[tuple[str, str, list[str]]] = [
    ("mesopotamia_near_east", "middle_east", [
        "Q2916686",   # King of Babylon
        "Q4329241",   # King of Assyria
        "Q17782605",  # Shahanshah / King of Kings
        "Q187713",    # Parthian monarch (if P39 used)
        "Q485549",    # King of Israel
        "Q1667978",   # King of Judah
        "Q6412361",   # King of Urartu
        "Q19843955",  # King of Sumer and Akkad
        "Q1786512",   # King of the Hittites
        "Q6412264",   # King of Lydia
        "Q6412194",   # King of Armenia
    ]),
    ("islamic_caliphates_middle_east", "middle_east", [
        "Q131401",    # Caliph
        "Q4854082",   # Abbasid caliph
        "Q199462",    # Caliph of Islam / Rashidun? (also currency check filtered via P31:Q5)
        "Q17107268",  # Mamluk Sultan of Cairo
        "Q20110796",  # Shah of Safavid Iran
        "Q23956202",  # Sultan of the Ottoman Empire
        "Q15315411",  # Ottoman sultan
        "Q21022048",  # Seljuk Sultan
        "Q181765",    # Sultan
        "Q610221",    # Emir
        "Q307434",    # Shah of Persia / Qajar / Pahlavi
        "Q16020808",  # Sultan of Oman
    ]),
    ("south_asia_india", "south_asia", [
        "Q3222792",   # Mughal emperor
        "Q229411",    # Sultan of Delhi
        "Q17497978",  # Maurya emperor
        "Q18144839",  # Gupta emperor
        "Q2973241",   # Chola monarch
        "Q15077087",  # Maharaja
        "Q1161070",   # Chhatrapati (Maratha)
        "Q6412169",   # Peshwa
        "Q19646910",  # Ruler of Vijayanagara
        "Q685970",    # Maharaja of Mysore
        "Q2118874",   # Nizam of Hyderabad
        "Q18219232",  # Emperor of India
        "Q132050",    # Governor-General
        "Q16020806",  # King of Nepal
        "Q6412277",   # King of Kandy / Sri Lanka
    ]),
    ("east_asia_china_korea_japan", "east_asia", [
        "Q268218",    # Emperor of China
        "Q208233",    # Emperor of Japan
        "Q131767",    # Shogun
        "Q28179",     # Monarch of Joseon
        "Q16927108",  # King of Goryeo
        "Q6412286",   # King of Silla
        "Q6412242",   # King of Goguryeo
        "Q1706675",   # King of Baekje
        "Q17497994",  # Emperor of Qing dynasty
        "Q18144844",  # Emperor of Ming dynasty
        "Q18144847",  # Emperor of Tang dynasty
        "Q18144848",  # Emperor of Han dynasty
        "Q18144846",  # Emperor of Song dynasty
    ]),
    ("southeast_asia_central_asia", "southeast_asia", [
        "Q1807587",   # King of Cambodia
        "Q27330121",  # King of Thailand / Siam
        "Q25711484",  # King of Ayutthaya
        "Q6412369",   # Emperor of Vietnam
        "Q19646949",  # King of Burma / Ava / Konbaung
        "Q19843958",  # Khagan of the Mongol Empire
        "Q6412257",   # Khan of the Golden Horde
        "Q6412274",   # Ilkhan
        "Q6412214",   # Timurid ruler
        "Q186538",    # Dalai Lama
    ]),
    ("africa_kingdoms_empires", "africa", [
        "Q253429",    # Emperor of Ethiopia
        "Q247779",    # Monarch of Kush
        "Q15726387",  # Oba of Benin
        "Q17107271",  # Mansa of Mali
        "Q17107274",  # Manikongo of Kongo
        "Q3124903",   # King of Zulu
        "Q20110799",  # King of Morocco / Sultan of Morocco
        "Q1750770",   # Bey of Tunis
        "Q6412199",   # Asantehene
        "Q17497967",  # Kabaka of Buganda
        "Q6412283",   # Mwami of Rwanda
        "Q1667977",   # King of Madagascar / Merina
        "Q37110",     # Pharaoh
    ]),
    ("americas_oceania_europe_sup", "americas", [
        "Q745089",    # Huey Tlatoani (Aztec Emperor)
        "Q653220",    # Sapa Inca
        "Q686684",    # Monarch of Hawaii
        "Q6412292",   # King of Tonga
        "Q1497649",   # Holy Roman Emperor
        "Q43292",     # Tsar of Russia / Emperor of All Russia
        "Q238332",    # Doge of Venice
        "Q19546",     # Pope (Sovereign of Papal States)
        "Q116",       # Monarch (top notable with >= 25 sitelinks via dedicated query)
        "Q16511993",  # Queen regnant (explicit female sovereigns coverage)
        "Q1348088",   # Regent (explicit regents coverage)
    ]),
]


def http_get_json(url: str, retries: int = 5, timeout: int = 45) -> dict[str, Any]:
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                raw_bytes = resp.read()
                enc = (resp.headers.get("Content-Encoding") or "").lower()
                if "gzip" in enc or raw_bytes[:2] == b"\x1f\x8b":
                    raw_bytes = gzip.decompress(raw_bytes)
                elif "deflate" in enc:
                    raw_bytes = zlib.decompress(raw_bytes)
                return json.loads(raw_bytes.decode("utf-8"))
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return {}
            wait = 2.5 * (attempt + 1)
            if e.code in (429, 502, 503, 504):
                ra = e.headers.get("Retry-After")
                if ra and ra.isdigit():
                    wait = max(wait, float(ra) + 0.5)
            if attempt < retries - 1:
                time.sleep(wait)
                continue
            return {}
        except Exception:
            if attempt < retries - 1:
                time.sleep(2.0 * (attempt + 1))
                continue
            return {}
    return {}


def run_sparql(cache_name: str, sparql: str) -> list[dict[str, Any]]:
    cache_path = SPARQL_CACHE / f"{cache_name}.json"
    if cache_path.exists():
        try:
            return json.loads(cache_path.read_text(encoding="utf-8"))
        except Exception:
            pass
    url = "https://query.wikidata.org/sparql?format=json&query=" + urllib.parse.quote(sparql)
    res = http_get_json(url, retries=4, timeout=60)
    bindings = (res.get("results") or {}).get("bindings") or []
    if bindings:
        cache_path.write_text(json.dumps(bindings, ensure_ascii=False), encoding="utf-8")
    else:
        # Cache empty result too only if request succeeded with results key
        if "results" in res:
            cache_path.write_text("[]", encoding="utf-8")
    time.sleep(1.1)
    return bindings


def fetch_sparql_positions() -> dict[str, dict[str, Any]]:
    """Query WDQS cleanly by concrete sovereign position QIDs & return human QID map."""
    collected: dict[str, dict[str, Any]] = {}
    for batch_name, region_hint, pos_qids in POSITION_QUERIES:
        # Special handling for high-cardinality Q116 / Q16511993 / Q1348088 -> require sitelinks >= 20 or country
        for pq in pos_qids:
            sitelink_filter = "FILTER(?sitelinks >= 18)" if pq in ("Q116", "Q1348088") else (
                "FILTER(?sitelinks >= 6)" if pq in ("Q16511993", "Q181765", "Q610221") else ""
            )
            query = f"""
SELECT DISTINCT ?person ?personLabel ?personDescription ?sitelinks ?birth ?death ?img ?start ?end ?dynastyLabel ?polityLabel ?gender ?article WHERE {{
  ?person p:P39 ?stmt .
  ?stmt ps:P39 wd:{pq} .
  ?person wdt:P31 wd:Q5 .
  OPTIONAL {{ ?person wikibase:sitelinks ?sitelinks . }}
  OPTIONAL {{ ?person wdt:P569 ?birth . }}
  OPTIONAL {{ ?person wdt:P570 ?death . }}
  OPTIONAL {{ ?person wdt:P18 ?img . }}
  OPTIONAL {{ ?person wdt:P21 ?gender . }}
  OPTIONAL {{ ?person wdt:P53 ?dynasty . }}
  OPTIONAL {{ ?stmt pq:P580 ?start . }}
  OPTIONAL {{ ?stmt pq:P582 ?end . }}
  OPTIONAL {{ ?stmt pq:P642 ?polity . }}
  OPTIONAL {{ ?article schema:about ?person ; schema:isPartOf <https://en.wikipedia.org/> . }}
  {sitelink_filter}
  SERVICE wikibase:label {{ bd:serviceParam wikibase:language "en,zh,ar,fa,fr,es,de,ja,ko". }}
}}
LIMIT 600
"""
            rows = run_sparql(f"pos_{pq}", query)
            for b in rows:
                uri = (b.get("person") or {}).get("value", "")
                qid = uri.rsplit("/", 1)[-1]
                if not re.match(r"^Q\d+$", qid):
                    continue
                rec = collected.setdefault(qid, {
                    "qid": qid,
                    "label": (b.get("personLabel") or {}).get("value", ""),
                    "description": (b.get("personDescription") or {}).get("value", ""),
                    "sitelinks": int((b.get("sitelinks") or {}).get("value", 0) or 0),
                    "birth": (b.get("birth") or {}).get("value"),
                    "death": (b.get("death") or {}).get("value"),
                    "imageUrl": (b.get("img") or {}).get("value"),
                    "genderQid": ((b.get("gender") or {}).get("value") or "").rsplit("/", 1)[-1] or None,
                    "dynasty": (b.get("dynastyLabel") or {}).get("value"),
                    "articleUrl": (b.get("article") or {}).get("value"),
                    "regionHints": set(),
                    "positions": [],
                })
                rec["regionHints"].add(region_hint)
                rec["positions"].append({
                    "positionQid": pq,
                    "start": (b.get("start") or {}).get("value"),
                    "end": (b.get("end") or {}).get("value"),
                    "polityLabel": (b.get("polityLabel") or {}).get("value"),
                })
        print(f"SPARQL batch '{batch_name}' complete -> running unique QIDs: {len(collected)}")

    # Query Cliopatria polities' Wikidata QIDs via P35 (head of state) to bridge Cliopatria polities -> rulers
    clio_path = PROJECT_ROOT / "public" / "data" / "cliopatria" / "polities.json"
    if clio_path.exists():
        clio_data = json.loads(clio_path.read_text(encoding="utf-8"))
        items = clio_data if isinstance(clio_data, list) else list(clio_data.values())
        clio_qids = sorted({
            str(it.get("wikidataId")).strip()
            for it in items
            if it.get("wikidataId") and re.match(r"^Q\d+$", str(it.get("wikidataId")).strip())
        })
        print(f"Querying P35 (head of state) for {len(clio_qids)} Cliopatria polity QIDs in chunks of 60...")
        for i in range(0, len(clio_qids), 60):
            chunk = clio_qids[i : i + 60]
            vals = " ".join(f"wd:{q}" for q in chunk)
            q_str = f"""
SELECT DISTINCT ?polity ?polityLabel ?person ?personLabel ?personDescription ?sitelinks ?birth ?death ?img ?start ?end ?dynastyLabel ?gender ?article WHERE {{
  VALUES ?polity {{ {vals} }}
  ?polity p:P35 ?st .
  ?st ps:P35 ?person .
  ?person wdt:P31 wd:Q5 .
  OPTIONAL {{ ?person wikibase:sitelinks ?sitelinks . }}
  OPTIONAL {{ ?person wdt:P569 ?birth . }}
  OPTIONAL {{ ?person wdt:P570 ?death . }}
  OPTIONAL {{ ?person wdt:P18 ?img . }}
  OPTIONAL {{ ?person wdt:P21 ?gender . }}
  OPTIONAL {{ ?person wdt:P53 ?dynasty . }}
  OPTIONAL {{ ?st pq:P580 ?start . }}
  OPTIONAL {{ ?st pq:P582 ?end . }}
  OPTIONAL {{ ?article schema:about ?person ; schema:isPartOf <https://en.wikipedia.org/> . }}
  SERVICE wikibase:label {{ bd:serviceParam wikibase:language "en,zh,ar,fa,fr,es,de,ja,ko". }}
}}
"""
            rows = run_sparql(f"clio_p35_{i//60:03d}", q_str)
            for b in rows:
                uri = (b.get("person") or {}).get("value", "")
                qid = uri.rsplit("/", 1)[-1]
                if not re.match(r"^Q\d+$", qid):
                    continue
                pol_qid = ((b.get("polity") or {}).get("value") or "").rsplit("/", 1)[-1]
                pol_lbl = (b.get("polityLabel") or {}).get("value", "")
                rec = collected.setdefault(qid, {
                    "qid": qid,
                    "label": (b.get("personLabel") or {}).get("value", ""),
                    "description": (b.get("personDescription") or {}).get("value", ""),
                    "sitelinks": int((b.get("sitelinks") or {}).get("value", 0) or 0),
                    "birth": (b.get("birth") or {}).get("value"),
                    "death": (b.get("death") or {}).get("value"),
                    "imageUrl": (b.get("img") or {}).get("value"),
                    "genderQid": ((b.get("gender") or {}).get("value") or "").rsplit("/", 1)[-1] or None,
                    "dynasty": (b.get("dynastyLabel") or {}).get("value"),
                    "articleUrl": (b.get("article") or {}).get("value"),
                    "regionHints": set(),
                    "positions": [],
                })
                rec["positions"].append({
                    "positionQid": "P35",
                    "start": (b.get("start") or {}).get("value"),
                    "end": (b.get("end") or {}).get("value"),
                    "polityLabel": pol_lbl,
                    "polityQid": pol_qid,
                })

    out = {}
    for qid, rec in collected.items():
        rec["regionHints"] = sorted(rec["regionHints"])
        out[qid] = rec
    (CACHE_DIR / "sparql_rulers_merged.json").write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
    print(f"Saved SPARQL merged unique QIDs: {len(out)}")
    return out


def resolve_enwiki_titles_to_qids(titles: list[str]) -> dict[str, str]:
    """Batch-resolve English Wikipedia page titles to Wikidata QIDs via en.wikipedia API."""
    resolved: dict[str, str] = {}
    cache_file = WIKI_TITLE_CACHE / "enwiki_to_qid.json"
    if cache_file.exists():
        resolved = json.loads(cache_file.read_text(encoding="utf-8"))

    missing = [t for t in titles if t and t not in resolved]
    print(f"Resolving {len(missing)} new enwiki titles to QIDs (cached: {len(resolved)})...")
    for i in range(0, len(missing), 50):
        batch = missing[i : i + 50]
        url = (
            "https://en.wikipedia.org/w/api.php?action=query&prop=pageprops&ppprop=wikibase_item"
            f"&redirects=1&format=json&titles={urllib.parse.quote('|'.join(batch))}"
        )
        data = http_get_json(url)
        q = data.get("query") or {}
        norm_map: dict[str, str] = {}
        for n in q.get("normalized") or []:
            norm_map[n["to"]] = n["from"]
        for r in q.get("redirects") or []:
            src = norm_map.get(r["from"], r["from"])
            norm_map[r["to"]] = src
        pages = (q.get("pages") or {}).values()
        for pg in pages:
            title = pg.get("title", "")
            qid = (pg.get("pageprops") or {}).get("wikibase_item")
            if qid:
                resolved[title] = qid
                orig = norm_map.get(title)
                if orig:
                    resolved[orig] = qid
        for t in batch:
            resolved.setdefault(t, "")  # negative cache miss so no repeat requests
        if (i // 50) % 20 == 19:
            cache_file.write_text(json.dumps(resolved, ensure_ascii=False), encoding="utf-8")
        time.sleep(0.12)
    cache_file.write_text(json.dumps(resolved, ensure_ascii=False), encoding="utf-8")
    return resolved


def fetch_wikidata_entities(qids: list[str]) -> dict[str, Any]:
    """Batch-fetch Wikidata wbgetentities (25 per batch, 4 concurrent gzipped workers) with persistent cache."""
    out: dict[str, Any] = {}
    need: list[str] = []
    for q in qids:
        if not re.match(r"^Q\d+$", q):
            continue
        p = ENTITIES_CACHE / f"{q}.json"
        if p.exists():
            try:
                out[q] = json.loads(p.read_text(encoding="utf-8"))
                continue
            except Exception:
                pass
        need.append(q)

    print(f"Fetching wbgetentities for {len(need)} QIDs (cached: {len(out)})...", flush=True)
    if not need:
        return out

    kept_props = ("P31", "P21", "P18", "P39", "P53", "P102", "P22", "P25", "P26", "P40", "P569", "P570", "P19", "P20", "P27", "P1559", "P1365", "P1366", "P155", "P156")
    batches = [need[i : i + 25] for i in range(0, len(need), 25)]
    lock = threading.Lock()
    done_cnt = 0

    def _work(batch: list[str]) -> dict[str, Any]:
        url = (
            "https://www.wikidata.org/w/api.php?action=wbgetentities"
            f"&ids={urllib.parse.quote('|'.join(batch))}"
            "&props=labels|aliases|descriptions|claims|sitelinks"
            "&languages=en|zh|ar|fa|ja|ko|tr|ru|hi|el|la"
            "&format=json"
        )
        res = http_get_json(url, retries=4, timeout=45)
        entities = res.get("entities") or {}
        local_out: dict[str, Any] = {}
        for q, ent in entities.items():
            claims = ent.get("claims") or {}
            trimmed_claims = {k: claims[k] for k in kept_props if k in claims}
            sitelinks = ent.get("sitelinks") or {}
            kept_sitelinks = {k: sitelinks[k] for k in ("enwiki", "zhwiki") if k in sitelinks}
            compact = {
                "id": q,
                "labels": ent.get("labels") or {},
                "aliases": ent.get("aliases") or {},
                "descriptions": ent.get("descriptions") or {},
                "claims": trimmed_claims,
                "sitelinks": kept_sitelinks,
            }
            (ENTITIES_CACHE / f"{q}.json").write_text(json.dumps(compact, ensure_ascii=False), encoding="utf-8")
            local_out[q] = compact
        time.sleep(0.12)
        return local_out

    with ThreadPoolExecutor(max_workers=4) as ex:
        futs = [ex.submit(_work, b) for b in batches]
        for fut in as_completed(futs):
            part = fut.result()
            with lock:
                out.update(part)
                done_cnt += 1
                if done_cnt % 15 == 0 or done_cnt == len(batches):
                    print(f"  wbgetentities progress: {done_cnt}/{len(batches)} batches ({len(out)} cached)", flush=True)
    return out


def fetch_wikidata_labels(qids: list[str]) -> dict[str, dict[str, Any]]:
    """Lightweight label-only wbgetentities fetch for secondary linked QIDs (parents/predecessors/dynasties)."""
    cache_file = CACHE_DIR / "related_labels.json"
    out: dict[str, dict[str, Any]] = {}
    if cache_file.exists():
        try:
            out = json.loads(cache_file.read_text(encoding="utf-8"))
        except Exception:
            out = {}
    need = [q for q in qids if re.match(r"^Q\d+$", q) and q not in out]
    print(f"Fetching lightweight English labels for {len(need)} related QIDs (cached: {len(out)})...", flush=True)
    if not need:
        return out
    batches = [need[i : i + 50] for i in range(0, len(need), 50)]
    lock = threading.Lock()

    def _work(batch: list[str]) -> dict[str, Any]:
        url = (
            "https://www.wikidata.org/w/api.php?action=wbgetentities"
            f"&ids={urllib.parse.quote('|'.join(batch))}"
            "&props=labels&languages=en&format=json"
        )
        res = http_get_json(url, retries=4, timeout=30)
        part = {}
        for q, ent in (res.get("entities") or {}).items():
            part[q] = {"id": q, "labels": ent.get("labels") or {}}
        time.sleep(0.08)
        return part

    with ThreadPoolExecutor(max_workers=4) as ex:
        for i, fut in enumerate(as_completed([ex.submit(_work, b) for b in batches]), 1):
            part = fut.result()
            with lock:
                out.update(part)
                if i % 15 == 0:
                    cache_file.write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
    cache_file.write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
    return out


def fetch_wiki_extracts(titles: list[str]) -> dict[str, dict[str, Any]]:
    """Batch-fetch English Wikipedia extracts (20 titles/call, 4 workers, persistent cache)."""
    out: dict[str, dict[str, Any]] = {}
    cache_file = WIKI_EXTRACT_CACHE / "extracts_by_title.json"
    if cache_file.exists():
        out = json.loads(cache_file.read_text(encoding="utf-8"))

    missing = [t for t in titles if t and t not in out]
    print(f"Fetching Wikipedia extracts for {len(missing)} titles (cached: {len(out)})...", flush=True)
    if not missing:
        return out

    batches = [missing[i : i + 20] for i in range(0, len(missing), 20)]
    lock = threading.Lock()

    def _work(batch: list[str]) -> dict[str, dict[str, Any]]:
        url = (
            "https://en.wikipedia.org/w/api.php?action=query&prop=extracts|pageimages&exintro=1"
            "&explaintext=1&piprop=thumbnail|original&pithumbsize=360&redirects=1&format=json"
            f"&titles={urllib.parse.quote('|'.join(batch))}"
        )
        data = http_get_json(url, retries=4, timeout=30)
        q = data.get("query") or {}
        norm_map: dict[str, str] = {}
        for n in q.get("normalized") or []:
            norm_map[n["to"]] = n["from"]
        for r in q.get("redirects") or []:
            norm_map[r["to"]] = norm_map.get(r["from"], r["from"])
        local: dict[str, dict[str, Any]] = {}
        for pg in (q.get("pages") or {}).values():
            title = pg.get("title", "")
            rec = {
                "title": title,
                "extract": (pg.get("extract") or "").strip(),
                "thumb": (pg.get("thumbnail") or {}).get("source"),
                "origImg": (pg.get("original") or {}).get("source"),
            }
            if rec["extract"] or rec["thumb"]:
                local[title] = rec
                orig_t = norm_map.get(title)
                if orig_t:
                    local[orig_t] = rec
        for t in batch:
            local.setdefault(t, {"title": t, "extract": "", "thumb": None})
        time.sleep(0.1)
        return local

    with ThreadPoolExecutor(max_workers=4) as ex:
        futs = [ex.submit(_work, b) for b in batches]
        for idx, fut in enumerate(as_completed(futs), 1):
            local = fut.result()
            with lock:
                out.update(local)
                if idx % 20 == 0 or idx == len(batches):
                    print(f"  wiki extracts progress: {idx}/{len(batches)} batches", flush=True)
                    cache_file.write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
    cache_file.write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
    return out


def fetch_commons_imageinfo(filenames: list[str]) -> dict[str, dict[str, Any]]:
    """Batch-fetch Wikimedia Commons extmetadata (40/call, 4 workers)."""
    out: dict[str, dict[str, Any]] = {}
    cache_file = COMMONS_CACHE / "commons_extmeta.json"
    if cache_file.exists():
        out = json.loads(cache_file.read_text(encoding="utf-8"))

    missing = [fn for fn in filenames if fn and fn not in out]
    print(f"Fetching Wikimedia Commons imageinfo for {len(missing)} images (cached: {len(out)})...", flush=True)
    if not missing:
        return out
    strip_re = re.compile(r"<[^>]+>")
    batches = [missing[i : i + 40] for i in range(0, len(missing), 40)]
    lock = threading.Lock()

    def _work(batch: list[str]) -> dict[str, dict[str, Any]]:
        file_titles = "|".join(f"File:{fn}" for fn in batch)
        url = (
            "https://commons.wikimedia.org/w/api.php?action=query&prop=imageinfo"
            "&iiprop=url|extmetadata&iiurlwidth=360&redirects=1&format=json"
            f"&titles={urllib.parse.quote(file_titles)}"
        )
        data = http_get_json(url, retries=4, timeout=30)
        q = data.get("query") or {}
        norm_map: dict[str, str] = {}
        for n in q.get("normalized") or []:
            norm_map[n["to"]] = n["from"]
        for r in q.get("redirects") or []:
            norm_map[r["to"]] = norm_map.get(r["from"], r["from"])
        local: dict[str, dict[str, Any]] = {}
        for pg in (q.get("pages") or {}).values():
            full_title = pg.get("title", "")
            fn_clean = full_title.replace("File:", "", 1)
            ii = (pg.get("imageinfo") or [{}])[0]
            ext = ii.get("extmetadata") or {}
            artist = strip_re.sub("", (ext.get("Artist") or {}).get("value", "")).strip()[:160]
            lic = (ext.get("LicenseShortName") or {}).get("value", "").strip()
            date_orig = strip_re.sub("", (ext.get("DateTimeOriginal") or {}).get("value", "")).strip()[:80]
            obj_name = strip_re.sub("", (ext.get("ObjectName") or {}).get("value", "")).strip()[:160]
            credit = strip_re.sub("", (ext.get("Credit") or {}).get("value", "")).strip()[:160]
            rec = {
                "filename": fn_clean,
                "thumbUrl": ii.get("thumburl") or ii.get("url"),
                "descriptionUrl": ii.get("descriptionurl") or f"https://commons.wikimedia.org/wiki/File:{urllib.parse.quote(fn_clean.replace(' ', '_'))}",
                "license": lic or "Wikimedia Commons (see source file)",
                "artist": artist or None,
                "credit": credit or None,
                "dateOriginal": date_orig or None,
                "objectName": obj_name or None,
            }
            local[fn_clean] = rec
            local[fn_clean.replace(" ", "_")] = rec
            orig = norm_map.get(full_title)
            if orig:
                local[orig.replace("File:", "", 1)] = rec
        for fn in batch:
            local.setdefault(fn, {
                "filename": fn,
                "thumbUrl": f"https://commons.wikimedia.org/wiki/Special:FilePath/{urllib.parse.quote(fn)}?width=360",
                "descriptionUrl": f"https://commons.wikimedia.org/wiki/File:{urllib.parse.quote(fn)}",
                "license": "Wikimedia Commons",
                "artist": None,
            })
        time.sleep(0.1)
        return local

    with ThreadPoolExecutor(max_workers=4) as ex:
        futs = [ex.submit(_work, b) for b in batches]
        for idx, fut in enumerate(as_completed(futs), 1):
            local = fut.result()
            with lock:
                out.update(local)
                if idx % 20 == 0 or idx == len(batches):
                    print(f"  commons imageinfo progress: {idx}/{len(batches)} batches", flush=True)
                    cache_file.write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
    cache_file.write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
    return out


if __name__ == "__main__":
    sparql_data = fetch_sparql_positions()
    print("Total SPARQL unique ruler QIDs cached:", len(sparql_data))
