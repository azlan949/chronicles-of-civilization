#!/usr/bin/env python3
"""
Reproducible Historical Battle Enrichment Pipeline for Chronicles of Civilization.

Combines:
1. Local Every Battle dataset (battles.csv + casualties.csv, Zenodo / CC BY 4.0 & CC0)
2. Structured Wikidata entity metadata & claims (CC0 1.0)
3. English Wikipedia Infobox military conflict + historical section narratives + cited <ref> sources (CC BY-SA 4.0)

Produces:
- public/data/battles/wikidata-battles.json (lightweight index for map markers & global search)
- public/data/battles/dossiers/shard_00.json .. shard_15.json (lazy-loaded rich encyclopedic dossiers)
- Updates public/data/source-registry.json with enrichment provenance

Raw HTTP responses are cached under ../external-repos/battle-enrichment-cache/ (git-ignored)
so subsequent builds are fast, reproducible, and offline-capable without overwriting source CSVs.
"""

from __future__ import annotations

import csv
import datetime as dt
import html
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any

from outcome_classifier import (
    classify_battle_outcome,
    clean_side_line,
    make_faction_id,
    replace_common_templates_v2,
)

PROJECT_ROOT = Path(__file__).resolve().parent.parent
WORKSPACE_ROOT = PROJECT_ROOT.parent
EXT_DIR = WORKSPACE_ROOT / "external-repos"
EVERY_BATTLE_DATA = EXT_DIR / "every-battle" / "every-battle-main" / "data"
WAR_ATLAS_DIR = EXT_DIR / "war_atlas_data" / "war_atlas_data-main"
CDB90_DATA_DIR = EXT_DIR / "CDB90" / "CDB90-main" / "data"
CACHE_DIR = EXT_DIR / "battle-enrichment-cache"
OUT_BATTLES_DIR = PROJECT_ROOT / "public" / "data" / "battles"
DOSSIERS_DIR = OUT_BATTLES_DIR / "dossiers"
REGISTRY_PATH = PROJECT_ROOT / "public" / "data" / "source-registry.json"

USER_AGENT = "ChroniclesOfCivilization/2.0 (Academic Historical Atlas; non-commercial research)"
NUM_SHARDS = 16

CHECKPOINT_YEARS = [
    -2999, -1499, -999, -499, -330, 1, 117, 476, 622, 750,
    1000, 1200, 1453, 1500, 1600, 1700, 1800, 1900, 1945, 2000,
]

# Known historical military/ruler link hints mapped to curated ruler IDs in src/data/rulers.ts
KNOWN_RULER_ALIASES: dict[str, str] = {
    "alexander the great": "alexander_the_great",
    "alexander iii of macedon": "alexander_the_great",
    "alexander iii": "alexander_the_great",
    "cyrus the great": "cyrus_the_great",
    "cyrus ii": "cyrus_the_great",
    "augustus": "augustus",
    "genghis khan": "genghis_khan",
    "temüjin": "genghis_khan",
    "mehmed ii": "mehmed_ii",
    "mehmed the conqueror": "mehmed_ii",
    "ashoka": "ashoka_the_great",
    "ashoka the great": "ashoka_the_great",
    "emperor taizong": "emperor_taizong_tang",
    "li shimin": "emperor_taizong_tang",
    "napoleon bonaparte": "napoleon_bonaparte",
    "napoleon": "napoleon_bonaparte",
    "napoleon i": "napoleon_bonaparte",
    "akbar": "akbar_the_great",
    "akbar the great": "akbar_the_great",
    "justinian i": "justinian_i",
    "justinian the great": "justinian_i",
}


def shard_for_qid(qid: str) -> int:
    digits = re.sub(r"\D", "", qid)
    if not digits:
        return 0
    return int(digits) % NUM_SHARDS


def fetch_json_url(url: str, retries: int = 6) -> dict[str, Any]:
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(req, timeout=30) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as err:
            if err.code in (429, 502, 503, 504) and attempt < retries - 1:
                retry_after = err.headers.get("Retry-After") if err.headers else None
                wait = float(retry_after) if retry_after and retry_after.isdigit() else (2.5 * (attempt + 1))
                time.sleep(wait)
                continue
            raise
        except Exception as err:
            if attempt == retries - 1:
                print(f"  [warn] Skipping failed request after {retries} attempts: {err}")
                return {}
            time.sleep(2.0 * (attempt + 1))
    return {}


def extract_balanced_template(text: str, start_idx: int) -> str | None:
    """Extracts a complete {{...}} template block starting at start_idx."""
    depth = 0
    i = start_idx
    n = len(text)
    while i < n - 1:
        two = text[i : i + 2]
        if two == "{{":
            depth += 1
            i += 2
            continue
        if two == "}}":
            depth -= 1
            i += 2
            if depth == 0:
                return text[start_idx:i]
            continue
        i += 1
    return None


def parse_template_params(tmpl: str) -> dict[str, str]:
    """Parses top-level |key=value parameters inside a {{...}} template string."""
    inner = tmpl[2:-2]
    params: dict[str, str] = {}
    buf: list[str] = []
    brace_depth = 0
    bracket_depth = 0
    i = 0
    n = len(inner)
    parts: list[str] = []

    while i < n:
        ch = inner[i]
        two = inner[i : i + 2]
        if two == "{{":
            brace_depth += 1
            buf.append(two)
            i += 2
            continue
        if two == "}}":
            brace_depth = max(0, brace_depth - 1)
            buf.append(two)
            i += 2
            continue
        if two == "[[":
            bracket_depth += 1
            buf.append(two)
            i += 2
            continue
        if two == "]]":
            bracket_depth = max(0, bracket_depth - 1)
            buf.append(two)
            i += 2
            continue
        if ch == "|" and brace_depth == 0 and bracket_depth == 0:
            parts.append("".join(buf))
            buf = []
            i += 1
            continue
        buf.append(ch)
        i += 1
    if buf:
        parts.append("".join(buf))

    pos_idx = 1
    for p in parts[1:]:  # skip template name
        if "=" in p:
            k, v = p.split("=", 1)
            k = k.strip().lower()
            if k:
                params[k] = v.strip()
        else:
            params[str(pos_idx)] = p.strip()
            pos_idx += 1
    return params


def extract_citations(wikitext: str, page_title: str) -> list[dict[str, Any]]:
    """Extracts structured academic/reference citations from <ref> tags cleanly."""
    citations: list[dict[str, Any]] = []
    seen_titles: set[str] = set()

    # Always include canonical Wikipedia article link as primary summary source
    wiki_url = f"https://en.wikipedia.org/wiki/{urllib.parse.quote(page_title.replace(' ', '_'))}"
    citations.append({
        "title": f"{page_title} — Wikipedia Historical Article",
        "authorOrInstitution": "Wikipedia Contributors (Wikimedia Foundation)",
        "url": wiki_url,
        "supports": "Battle overview, narrative structure, infobox compilation, and cited references",
        "verificationLevel": "historical_estimate",
    })

    for m in re.finditer(r"<ref[^>]*>(.*?)</ref>", wikitext, re.S | re.I):
        if len(citations) >= 9:
            break
        body = m.group(1).strip()
        if not body or body.startswith("{{sfn"):
            # Try simple sfn extraction: {{sfn|Author|Year|p=...}}
            sfn_m = re.match(r"\{\{sfn\|([^|}]+)\|([^|}]+)(?:\|[^}]*)?\}\}", body, re.I)
            if sfn_m:
                author = sfn_m.group(1).strip()
                yr = sfn_m.group(2).strip()
                key = f"{author} ({yr})".lower()
                if key not in seen_titles and len(author) > 1:
                    seen_titles.add(key)
                    citations.append({
                        "title": f"Referenced scholarly work by {author}",
                        "authorOrInstitution": author,
                        "publicationDate": yr if re.match(r"^\d{4}$", yr) else None,
                        "supports": "In-text scholarly citation (short footnote in article)",
                        "verificationLevel": "verified",
                    })
            continue

        cite_m = re.search(r"\{\{\s*cite\s+([a-z]+)\s*\|", body, re.I)
        if cite_m:
            tmpl = extract_balanced_template(body, cite_m.start())
            if tmpl:
                p = parse_template_params(tmpl)
                title = clean_inline_text(p.get("title") or p.get("chapter") or "")
                url = (p.get("url") or "").strip()
                if not title:
                    continue
                tkey = title.lower()
                if tkey in seen_titles:
                    continue
                seen_titles.add(tkey)
                author_parts = [
                    p.get("first") or p.get("first1") or "",
                    p.get("last") or p.get("last1") or p.get("author") or p.get("authors") or "",
                ]
                author = clean_inline_text(" ".join(x for x in author_parts if x).strip())
                pub = clean_inline_text(p.get("publisher") or p.get("work") or p.get("journal") or p.get("encyclopedia") or "")
                date = clean_inline_text(p.get("year") or p.get("date") or "")
                cite_type = cite_m.group(1).lower()
                citations.append({
                    "title": title[:180],
                    "authorOrInstitution": (f"{author} — {pub}" if author and pub else (author or pub or None)),
                    "publicationDate": date[:30] or None,
                    "url": url if url.startswith("http") else None,
                    "supports": f"Cited {cite_type} reference supporting article details",
                    "verificationLevel": "verified" if cite_type in ("book", "journal", "encyclopedia") else "historical_estimate",
                })

    return [ {k: v for k, v in c.items() if v is not None} for c in citations ]


def replace_common_templates(text: str) -> str:
    """Unwraps MediaWiki inline templates cleanly into readable text."""
    return replace_common_templates_v2(text)


def clean_inline_text(text: str) -> str:
    txt = replace_common_templates(text)
    txt = re.sub(r"[\*\•]+", " ", txt)
    txt = re.sub(r"\s+", " ", txt).strip()
    return txt


def split_list_items(raw: str) -> list[str]:
    """Splits Wikipedia infobox multiline / bulleted / comma-separated lists into clean entries."""
    if not raw:
        return []
    txt = replace_common_templates(raw)
    lines = []
    for line in re.split(r"[\n\r]+", txt):
        cleaned = clean_side_line(line)
        if cleaned:
            lines.append(cleaned)
    # Deduplicate preserving order
    out: list[str] = []
    seen: set[str] = set()
    for x in lines:
        k = x.lower()
        if k not in seen:
            seen.add(k)
            out.append(x)
    return out


def parse_infobox(wikitext: str) -> dict[str, str]:
    m = re.search(r"\{\{\s*Infobox\s+military\s+conflict\b", wikitext, re.I)
    if not m:
        m = re.search(r"\{\{\s*Infobox\s+(?:battle|siege|civilian attack|historical event)\b", wikitext, re.I)
    if not m:
        return {}
    tmpl = extract_balanced_template(wikitext, m.start())
    if not tmpl:
        return {}
    return parse_template_params(tmpl)


def parse_sections(wikitext: str) -> dict[str, str]:
    """Parses Wikipedia wikitext into lead + named top-level/sub sections cleaned for reading."""
    # Remove infobox / header templates from start of text before grabbing lead
    cleaned = wikitext
    m = re.search(r"\{\{\s*Infobox\s+[^\n]+", cleaned, re.I)
    if m:
        tmpl = extract_balanced_template(cleaned, m.start())
        if tmpl:
            cleaned = cleaned[: m.start()] + cleaned[m.start() + len(tmpl) :]

    # Split by headings == Heading ==
    parts = re.split(r"(?m)^(={2,4})\s*([^=\n]+?)\s*\1\s*$", cleaned)
    sections: dict[str, str] = {}

    def _clean_prose(raw_sec: str, max_chars: int = 1200) -> str:
        t = replace_common_templates(raw_sec)
        paras = []
        for p in re.split(r"\n\s*\n", t):
            p = re.sub(r"(?m)^[\*\|\{\}].*$", "", p)
            p = re.sub(r"\s+", " ", p).strip()
            if len(p) >= 35 and not p.startswith("See also"):
                paras.append(p)
        joined = "\n\n".join(paras[:3])
        if len(joined) > max_chars:
            cut = joined[:max_chars].rsplit(". ", 1)[0]
            joined = (cut + ".") if len(cut) > 120 else (joined[:max_chars].rstrip() + "…")
        return joined

    lead = _clean_prose(parts[0], 950)
    if lead:
        sections["_lead"] = lead

    KEEP_SEC_KWS = (
        "background", "prelude", "context", "strategic", "cause", "origin",
        "build-up", "buildup", "motivation", "forces", "order of battle",
        "armies", "composition", "opposing", "battle", "engagement", "course",
        "siege", "assault", "action", "conflict", "turning", "decisive",
        "climax", "breakthrough", "collapse", "aftermath", "consequence",
        "outcome", "impact", "casualt", "significance", "legacy", "historical",
    )
    i = 1
    while i + 2 < len(parts):
        title = clean_inline_text(parts[i + 1]).lower()
        if any(kw in title for kw in KEEP_SEC_KWS):
            body = _clean_prose(parts[i + 2], 1250)
            if body:
                sections[title] = body
        i += 3
    return sections


def classify_outcome(result_raw: str, sides: list[dict[str, Any]]) -> dict[str, Any]:
    res_clean = clean_inline_text(result_raw)
    if not res_clean:
        return {
            "result": "Outcome not reliably documented",
            "classification": "unknown",
        }
    low = res_clean.lower()
    classification = "victory"
    if any(w in low for w in ("disputed", "unclear", "debated", "contested")):
        classification = "disputed"
    elif any(w in low for w in ("inconclusive", "indecisive", "stalemate", "draw", "tactical victory", "strategic victory")):
        classification = "indecisive" if ("inconclusive" in low or "indecisive" in low or "stalemate" in low or "draw" in low) else "victory"
    elif "decisive" in low:
        classification = "decisive"
    elif "unknown" in low:
        classification = "unknown"

    # Match winning side only when explicitly unambiguous in result text
    winning_side = None
    defeated_side = None
    if classification in ("decisive", "victory") and len(sides) >= 2:
        matched_winners = []
        for s in sides:
            pname = s["polityName"].lower()
            # Check keywords from side polityName (ignoring "kingdom of", "empire", etc.)
            tokens = [t for t in re.split(r"[\s\-]+", pname) if len(t) >= 4 and t not in ("kingdom", "empire", "republic", "dynasty", "sultanate", "caliphate", "forces", "army", "allied", "coalition")]
            if pname in low or any(tok in low for tok in tokens):
                matched_winners.append(s["polityName"])
        if len(matched_winners) == 1:
            winning_side = matched_winners[0]
            defeated = [s["polityName"] for s in sides if s["polityName"] != winning_side]
            if defeated:
                defeated_side = ", ".join(defeated)

    out: dict[str, Any] = {
        "result": res_clean,
        "classification": classification,
    }
    if winning_side:
        out["winningSide"] = winning_side
    if defeated_side:
        out["defeatedSide"] = defeated_side
    if classification == "disputed":
        out["disputedNotes"] = f"Primary and modern historical accounts differ on the result: {res_clean}"
    return out


def parse_strength_or_casualties(raw: str, side_source: str) -> tuple[str | None, list[dict[str, Any]]]:
    items = split_list_items(raw)
    if not items:
        return None, []
    summary = "; ".join(items[:6])
    structured: list[dict[str, Any]] = []
    for item in items[:6]:
        low = item.lower()
        method = "wikipedia_infobox"
        uncert = None
        if any(k in low for k in ("modern", "historian", "scholars", "estimated")):
            method = "modern_estimate"
        elif any(k in low for k in ("ancient", "chronic", "contemporary", "claimed", "according to")):
            method = "contemporary_account"
            uncert = "Contemporary or ancient chronicle claim; modern historians often treat exact figures cautiously."
        elif any(k in low for k in ("~", "c.", "circa", "approx", "about", "around", "?")):
            uncert = "Approximate figure reported in historical sources."

        # Parse numeric range e.g. 10,000-15,000 or 200
        rng = re.search(r"(\d[\d,]*)\s*[–\-−to]+\s*(\d[\d,]*)", item)
        single = re.search(r"\b(\d[\d,]*)\b", item)
        entry: dict[str, Any] = {
            "value": item,
            "source": side_source,
            "estimationMethod": method,
        }
        if rng:
            try:
                entry["min"] = int(rng.group(1).replace(",", ""))
                entry["max"] = int(rng.group(2).replace(",", ""))
            except ValueError:
                pass
        elif single:
            try:
                val = int(single.group(1).replace(",", ""))
                entry["min"] = val
                entry["max"] = val
            except ValueError:
                pass
        if uncert:
            entry["uncertaintyNotes"] = uncert
        structured.append(entry)
    return summary, structured


def parse_commanders(raw: str, polity_name: str, qid_map: dict[str, str]) -> list[dict[str, Any]]:
    items = split_list_items(raw)
    out: list[dict[str, Any]] = []
    for item in items[:8]:
        # Extract parenthetical role/fate like (KIA), (POW), (cavalry), etc.
        role = None
        name = item
        par_m = re.search(r"\(([^)]+)\)\s*$", item)
        if par_m:
            role = par_m.group(1).strip()
            name = item[: par_m.start()].strip()
        if not name or name.lower() in ("unknown", "various", "none"):
            continue
        ruler_id = KNOWN_RULER_ALIASES.get(name.lower())
        cmd: dict[str, Any] = {
            "name": name,
            "polityName": polity_name,
        }
        if role:
            cmd["role"] = role
        if ruler_id:
            cmd["rulerId"] = ruler_id
        out.append(cmd)
    return out


def main() -> None:
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    DOSSIERS_DIR.mkdir(parents=True, exist_ok=True)
    wd_cache_path = CACHE_DIR / "wikidata_entities.json"
    wp_cache_path = CACHE_DIR / "wikipedia_pages.json"

    wd_cache: dict[str, Any] = json.loads(wd_cache_path.read_text(encoding="utf-8")) if wd_cache_path.exists() else {}
    wp_cache: dict[str, Any] = json.loads(wp_cache_path.read_text(encoding="utf-8")) if wp_cache_path.exists() else {}

    # 1. Load casualties.csv keyed by QID
    cas_by_qid: dict[str, dict[str, Any]] = {}
    cas_path = EVERY_BATTLE_DATA / "casualties.csv"
    with open(cas_path, "r", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            q = (row.get("qid") or "").strip()
            if not q:
                continue
            try:
                lo = int(float(row["casualties_low"])) if row.get("casualties_low") else None
            except ValueError:
                lo = None
            try:
                hi = int(float(row["casualties_high"])) if row.get("casualties_high") else None
            except ValueError:
                hi = None
            cas_by_qid[q] = {
                "table": (row.get("table") or "").strip(),
                "wikiTitle": (row.get("wikipedia_title") or "").strip(),
                "casualtiesLow": lo,
                "casualtiesHigh": hi,
                "conflict": (row.get("conflict") or "").strip(),
            }

    # 2. Load raw every-battle battles.csv cleanly (preserving extra columns!)
    battles_path = EVERY_BATTLE_DATA / "battles.csv"
    seen_qids: set[str] = set()
    base_battles: list[dict[str, Any]] = []
    with open(battles_path, "r", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            qid = (row.get("qid") or "").strip()
            name = (row.get("label") or "").strip()
            if not qid or not name or qid in seen_qids:
                continue
            try:
                year = int(float(row.get("year") or ""))
                lat = float(row.get("lat") or "")
                lon = float(row.get("lon") or "")
            except ValueError:
                continue
            if not (-90 <= lat <= 90 and -180 <= lon <= 180):
                continue
            seen_qids.add(qid)
            try:
                sitelinks = int(float(row.get("sitelinks") or 0))
            except ValueError:
                sitelinks = 0

            cas = cas_by_qid.get(qid)
            war_val = (row.get("war") or row.get("conflict") or (cas["conflict"] if cas else "")).strip() or None
            rec: dict[str, Any] = {
                "id": f"wb_{qid}",
                "qid": qid,
                "name": name,
                "year": year,
                "yearText": (row.get("year_text") or str(year)).strip(),
                "era": (row.get("era") or "").strip() or None,
                "century": (row.get("century") or "").strip() or None,
                "coordinates": [round(lat, 5), round(lon, 5)],
                "coordFrom": (row.get("coord_from") or "own").strip(),
                "location": (row.get("location") or "").strip() or None,
                "country": (row.get("country") or "").strip() or None,
                "continent": (row.get("continent") or "").strip() or None,
                "atSea": (row.get("at_sea") or "").strip().lower() == "yes",
                "kind": (row.get("kind") or "Battle").strip(),
                "war": war_val,
                "conflict": (row.get("conflict") or "").strip() or None,
                "sitelinks": sitelinks,
                "source": "Every Battle in History (Wikidata extract, Hotham 2026)",
                "license": "CC BY 4.0 (Wikidata CC0)",
            }
            if cas:
                if cas["casualtiesLow"] is not None:
                    rec["casualtiesLow"] = cas["casualtiesLow"]
                if cas["casualtiesHigh"] is not None:
                    rec["casualtiesHigh"] = cas["casualtiesHigh"]
                if cas["wikiTitle"]:
                    rec["wikipediaTitle"] = cas["wikiTitle"]
                if cas["table"]:
                    rec["battleCategory"] = cas["table"]
            base_battles.append({k: v for k, v in rec.items() if v is not None})

    base_battles.sort(key=lambda x: (-x["sitelinks"], x["year"]))
    print(f"[battles] Loaded {len(base_battles)} Every Battle records ({len(cas_by_qid)} with casualties.csv data)")

    # 2b. Load Purcell-Analytics/war_atlas_data (CC BY 4.0)
    wa_by_qid: dict[str, dict[str, Any]] = {}
    wa_sources: dict[str, dict[str, str]] = {}
    wa_wars: dict[str, str] = {}
    wa_cmd_bio: dict[str, dict[str, str]] = {}
    if WAR_ATLAS_DIR.exists():
        for row in csv.DictReader(open(WAR_ATLAS_DIR / "sources.csv", encoding="utf-8")):
            if row.get("slug"):
                wa_sources[row["slug"]] = row
        for row in csv.DictReader(open(WAR_ATLAS_DIR / "wars.csv", encoding="utf-8")):
            if row.get("slug") and row.get("title"):
                wa_wars[row["slug"]] = row["title"]
        for row in csv.DictReader(open(WAR_ATLAS_DIR / "commanders.csv", encoding="utf-8")):
            if row.get("slug"):
                wa_cmd_bio[row["slug"]] = row
        wa_battles = json.loads((WAR_ATLAS_DIR / "battles.json").read_text(encoding="utf-8"))
        added_wa = 0
        for wb_item in wa_battles:
            q = (wb_item.get("wikidata_qid") or "").strip()
            if not q:
                continue
            wa_by_qid[q] = wb_item
            if q not in seen_qids:
                try:
                    yr = int(wb_item.get("year"))
                    lat = float(wb_item.get("lat"))
                    lon = float(wb_item.get("lng"))
                except (TypeError, ValueError):
                    continue
                if not (-90 <= lat <= 90 and -180 <= lon <= 180):
                    continue
                seen_qids.add(q)
                wp_title = None
                wurl = wb_item.get("wikipedia_url") or ""
                if "/wiki/" in wurl:
                    wp_title = urllib.parse.unquote(wurl.split("/wiki/", 1)[1]).replace("_", " ")
                rec_wa: dict[str, Any] = {
                    "id": f"wb_{q}",
                    "qid": q,
                    "name": wb_item.get("title") or q,
                    "year": yr,
                    "yearText": str(yr) if yr > 0 else f"{1 - yr} BCE",
                    "coordinates": [round(lat, 5), round(lon, 5)],
                    "coordFrom": wb_item.get("coord_source") or "battle_p625",
                    "location": wb_item.get("location") or None,
                    "war": wa_wars.get(wb_item.get("war_slug") or "") or None,
                    "sitelinks": 12 if wp_title else 5,
                    "wikipediaTitle": wp_title,
                    "source": "The War Atlas Open Dataset (CC BY 4.0) & Wikidata",
                    "license": "CC BY 4.0",
                }
                base_battles.append({k: v for k, v in rec_wa.items() if v is not None})
                added_wa += 1
        print(f"[war_atlas_data] Indexed {len(wa_by_qid)} battles, added {added_wa} new battles, {len(wa_sources)} bibliographic sources")

    # 2c. Load jrnold/CDB90 (US Army CAA / CC0 1.0)
    cdb_by_qid: dict[str, dict[str, Any]] = {}
    if CDB90_DATA_DIR.exists():
        cdb_links_by_isqno: dict[str, list[dict[str, str]]] = {}
        for row in csv.DictReader(open(CDB90_DATA_DIR / "relational" / "battle_links.csv", encoding="utf-8")):
            if row.get("wikidata_id"):
                cdb_links_by_isqno.setdefault(row["isqno"], []).append(row)
        cdb_narr_by_isqno: dict[str, dict[str, str]] = {}
        for row in csv.DictReader(open(CDB90_DATA_DIR / "flat" / "narratives.csv", encoding="utf-8")):
            cdb_narr_by_isqno[row["isqno"]] = row
        cdb_sides_by_isqno: dict[str, list[dict[str, str]]] = {}
        for row in csv.DictReader(open(CDB90_DATA_DIR / "flat" / "sides.csv", encoding="utf-8")):
            cdb_sides_by_isqno.setdefault(row["isqno"], []).append(row)

        added_cdb = 0
        for isqno, links in cdb_links_by_isqno.items():
            # Prefer exact match='battle' link
            best = next((l for l in links if l.get("match") == "battle"), links[0])
            q = (best.get("wikidata_id") or "").strip()
            if not q:
                continue
            sides_rows = cdb_sides_by_isqno.get(isqno, [])
            narr_row = cdb_narr_by_isqno.get(isqno)
            cdb_by_qid[q] = {
                "isqno": isqno,
                "wikiTitle": best.get("wikipedia_title") or "",
                "wikiUrl": best.get("wikipedia_url") or "",
                "sides": sides_rows,
                "narrative": narr_row,
            }
            if q not in seen_qids and sides_rows:
                s0 = sides_rows[0]
                try:
                    yr = int(float(s0.get("year") or ""))
                    lat = float(s0.get("latitude") or "")
                    lon = float(s0.get("longitude") or "")
                except ValueError:
                    continue
                if not (-90 <= lat <= 90 and -180 <= lon <= 180):
                    continue
                seen_qids.add(q)
                rec_cdb: dict[str, Any] = {
                    "id": f"wb_{q}",
                    "qid": q,
                    "name": (s0.get("battle_name") or best.get("wikipedia_title") or q).title(),
                    "year": yr,
                    "yearText": str(yr),
                    "coordinates": [round(lat, 5), round(lon, 5)],
                    "coordFrom": "own",
                    "war": (s0.get("war") or "").title() or None,
                    "sitelinks": 10,
                    "wikipediaTitle": best.get("wikipedia_title") or None,
                    "source": "CDB90 U.S. Army CAA Database of Battles (CC0 1.0)",
                    "license": "CC0 1.0",
                }
                base_battles.append({k: v for k, v in rec_cdb.items() if v is not None})
                added_cdb += 1
        print(f"[CDB90] Indexed {len(cdb_by_qid)} battles with military studies, added {added_cdb} new battles")

    base_battles.sort(key=lambda x: (-x["sitelinks"], x["year"]))

    # 3. Select target QIDs for deep Wikidata + Wikipedia + GitHub repo dossier enrichment
    # Enrich ALL battles with any Wikipedia sitelink (>=1) or external GitHub/checkpoint link
    target_qids = [
        b["qid"]
        for b in base_battles
        if b.get("sitelinks", 0) >= 1
        or b["qid"] in cas_by_qid
        or b["qid"] in wa_by_qid
        or b["qid"] in cdb_by_qid
        or any(abs(b["year"] - cp) <= 2 for cp in CHECKPOINT_YEARS)
    ]
    print(f"[battles] Total={len(base_battles)}, Selected {len(target_qids)} battles for rich dossier enrichment")

    # 4. Fetch missing Wikidata entities in batches of 50
    missing_wd = [q for q in target_qids if q not in wd_cache]
    if missing_wd:
        print(f"[wikidata] Fetching {len(missing_wd)} entities in {(len(missing_wd)+49)//50} batches...")
        batches = [missing_wd[i : i + 50] for i in range(0, len(missing_wd), 50)]

        def _fetch_wd_batch(batch: list[str]) -> dict[str, Any]:
            ids = "|".join(batch)
            url = (
                "https://www.wikidata.org/w/api.php?action=wbgetentities"
                f"&ids={ids}&props=labels|descriptions|aliases|claims|sitelinks&languages=en&format=json"
            )
            data = fetch_json_url(url)
            out = {}
            for qid, ent in (data.get("entities") or {}).items():
                claims = ent.get("claims") or {}
                def _claim_ids(prop: str) -> list[str]:
                    res = []
                    for c in claims.get(prop, []):
                        val = (((c.get("mainsnak") or {}).get("datavalue") or {}).get("value") or {})
                        if isinstance(val, dict) and val.get("id"):
                            res.append(val["id"])
                    return res

                out[qid] = {
                    "desc": ((ent.get("descriptions") or {}).get("en") or {}).get("value"),
                    "aliases": [a.get("value") for a in ((ent.get("aliases") or {}).get("en") or []) if a.get("value")],
                    "enwiki": ((ent.get("sitelinks") or {}).get("enwiki") or {}).get("title"),
                    "participants": _claim_ids("P710"),
                    "winners": _claim_ids("P1346"),
                    "partOf": _claim_ids("P361"),
                    "locations": _claim_ids("P276"),
                }
            return out

        for done, b in enumerate(batches, 1):
            wd_cache.update(_fetch_wd_batch(b))
            if done % 15 == 0 or done == len(batches):
                print(f"  [wikidata] batch {done}/{len(batches)}")
                wd_cache_path.write_text(json.dumps(wd_cache, separators=(",", ":")), encoding="utf-8")
            time.sleep(0.25)

    # Resolve labels for linked Wikidata participant/winner/partOf QIDs so even battles without enwiki get sides!
    linked_qids: set[str] = set()
    for q in target_qids:
        ent = wd_cache.get(q) or {}
        for k in ("participants", "winners", "partOf"):
            for lq in ent.get(k, []):
                if lq not in wd_cache:
                    linked_qids.add(lq)
    missing_labels = sorted(linked_qids)
    if missing_labels:
        print(f"[wikidata] Resolving {len(missing_labels)} participant/winner/war labels...")
        lbatches = [missing_labels[i : i + 50] for i in range(0, len(missing_labels), 50)]
        def _fetch_label_batch(batch: list[str]) -> dict[str, Any]:
            url = (
                "https://www.wikidata.org/w/api.php?action=wbgetentities"
                f"&ids={'|'.join(batch)}&props=labels&languages=en&format=json"
            )
            data = fetch_json_url(url)
            return {
                q: {"label": ((e.get("labels") or {}).get("en") or {}).get("value")}
                for q, e in (data.get("entities") or {}).items()
            }
        for done, b in enumerate(lbatches, 1):
            wd_cache.update(_fetch_label_batch(b))
            if done % 5 == 0 or done == len(lbatches):
                print(f"  [wikidata-labels] batch {done}/{len(lbatches)}")
                wd_cache_path.write_text(json.dumps(wd_cache, separators=(",", ":")), encoding="utf-8")
            time.sleep(0.2)

    # 5. Fetch missing English Wikipedia pages in batches of 30
    titles_needed: list[str] = []
    seen_t: set[str] = set()
    for b in base_battles:
        q = b["qid"]
        if q not in target_qids:
            continue
        t = (wd_cache.get(q) or {}).get("enwiki") or b.get("wikipediaTitle")
        if t and t not in wp_cache and t not in seen_t:
            seen_t.add(t)
            titles_needed.append(t)

    if titles_needed:
        print(f"[wikipedia] Fetching {len(titles_needed)} articles in {(len(titles_needed)+29)//30} batches...")
        tbatches = [titles_needed[i : i + 30] for i in range(0, len(titles_needed), 30)]

        def _fetch_wp_batch(batch: list[str]) -> dict[str, Any]:
            joined = "|".join(batch)
            url = (
                "https://en.wikipedia.org/w/api.php?action=query"
                f"&titles={urllib.parse.quote(joined)}&redirects=1"
                "&prop=revisions&rvprop=content&rvslots=main&format=json"
            )
            data = fetch_json_url(url)
            out: dict[str, Any] = {}
            norm = {n["from"]: n["to"] for n in (data.get("query") or {}).get("normalized", [])}
            redir = {r["from"]: r["to"] for r in (data.get("query") or {}).get("redirects", [])}
            pages = (data.get("query") or {}).get("pages") or {}
            by_title = {
                p.get("title"): (((p.get("revisions") or [{}])[0].get("slots") or {}).get("main") or {}).get("*", "")
                for p in pages.values()
                if p.get("title") and not p.get("missing")
            }
            for orig in batch:
                resolved = redir.get(norm.get(orig, orig), norm.get(orig, orig))
                wt = by_title.get(resolved) or by_title.get(orig) or ""
                if wt:
                    out[orig] = {"resolvedTitle": resolved, "wikitext": wt}
                else:
                    out[orig] = {"resolvedTitle": resolved, "wikitext": ""}
            return out

        for done, b in enumerate(tbatches, 1):
            wp_cache.update(_fetch_wp_batch(b))
            if done % 5 == 0 or done == len(tbatches):
                print(f"  [wikipedia] batch {done}/{len(tbatches)}")
                wp_cache_path.write_text(json.dumps(wp_cache, separators=(",", ":")), encoding="utf-8")
            time.sleep(0.2)

    # 6. Build structured BattleDossier shards & update wikidata-battles.json index
    shards: dict[int, dict[str, Any]] = {i: {} for i in range(NUM_SHARDS)}
    target_set = set(target_qids)
    enriched_count = 0
    with_sides = 0
    with_commanders = 0
    with_narratives = 0
    with_strength = 0
    with_casualties = 0

    for b_idx, b in enumerate(base_battles, 1):
        if b_idx % 2500 == 0:
            print(f"  [battles] Processed {b_idx}/{len(base_battles)} dossiers...", flush=True)
        qid = b["qid"]
        wd = wd_cache.get(qid) or {}
        enwiki = wd.get("enwiki") or b.get("wikipediaTitle")
        if enwiki:
            b["wikipediaTitle"] = enwiki

        if qid not in target_set:
            b["hasDossier"] = False
            continue

        wp_entry = wp_cache.get(enwiki) if enwiki else None
        resolved_title = (wp_entry or {}).get("resolvedTitle") or enwiki or b["name"]
        wikitext = (wp_entry or {}).get("wikitext") or ""

        ib = parse_infobox(wikitext) if wikitext else {}
        secs = parse_sections(wikitext) if wikitext else {}

        # Alternative names from Wikidata aliases + Infobox
        alt_names: list[str] = []
        seen_alt = {b["name"].lower()}
        for cand in (wd.get("aliases") or []) + split_list_items(ib.get("other_name") or ib.get("alt_names") or ""):
            c_clean = clean_inline_text(cand)
            if c_clean and c_clean.lower() not in seen_alt:
                seen_alt.add(c_clean.lower())
                alt_names.append(c_clean)

        # Fix documented source-coordinate / source-date anomalies verified during audit
        if qid == "Q55703076":  # Battle of Malatya (Aug 1, 1473) wrongly inherited Otlukbeli's coord in source CSV
            b["coordinates"] = [38.3552, 38.3095]
            b["coordFrom"] = "corrected_malatya_region"
            b["location"] = b.get("location") or "Malatya, Eastern Anatolia"
        elif qid == "Q235344" and b.get("year") == 2001:  # Battle of the Alamo (1836)
            b["year"] = 1836
            b["yearText"] = "1836"
            b["era"] = "1800 to 1899"
            b["century"] = "19th century"
        elif qid == "Q786657" and b.get("year") == 2000:  # Battle of Calderón Bridge (1811)
            b["year"] = 1811
            b["yearText"] = "1811"
            b["era"] = "1800 to 1899"
            b["century"] = "19th century"

        # Opposing sides (supporting 1..4 combatant columns dynamically!)
        sides: list[dict[str, Any]] = []
        used_faction_ids: set[str] = set()
        for idx in (1, 2, 3, 4):
            comb_raw = ib.get(f"combatant{idx}") or ""
            comb_items = split_list_items(comb_raw)
            if not comb_items:
                continue
            primary_name = comb_items[0]
            allies = comb_items[1:]
            fid = make_faction_id(primary_name, idx, used_faction_ids)
            used_faction_ids.add(fid)
            cmd_raw = ib.get(f"commander{idx}") or ""
            str_raw = ib.get(f"strength{idx}") or ""
            cas_raw = ib.get(f"casualties{idx}") or ""
            units_raw = ib.get(f"units{idx}") or ""

            src_label = f"Wikipedia Infobox ({resolved_title})"
            str_sum, str_struct = parse_strength_or_casualties(str_raw, src_label)
            cas_sum, cas_struct = parse_strength_or_casualties(cas_raw, src_label)
            cmds = parse_commanders(cmd_raw, primary_name, wd_cache)
            units = split_list_items(units_raw)

            side_obj: dict[str, Any] = {
                "sideKey": f"side_{idx}",
                "factionId": fid,
                "polityName": primary_name,
                "commanders": cmds,
            }
            if allies:
                side_obj["allies"] = allies
            if units:
                side_obj["militaryComposition"] = units
            if str_sum:
                side_obj["estimatedStrength"] = str_sum
                side_obj["strengthBreakdown"] = str_struct
                side_obj["strengthSource"] = src_label
            if cas_sum:
                side_obj["casualtiesReported"] = cas_sum
                side_obj["casualtiesStructured"] = cas_struct
            sides.append(side_obj)

        # Fallback to Wikidata P710 participants if no Wikipedia infobox combatants were parsed
        if not sides and wd.get("participants"):
            for idx, pq in enumerate(wd["participants"][:4], 1):
                pname = (wd_cache.get(pq) or {}).get("label")
                if pname:
                    fid = make_faction_id(pname, idx, used_faction_ids)
                    used_faction_ids.add(fid)
                    sides.append({
                        "sideKey": f"side_{idx}",
                        "factionId": fid,
                        "polityQid": pq,
                        "polityName": pname,
                        "commanders": [],
                    })

        # Citations collected first so outcome verificationStatus can account for scholarly references
        sources = extract_citations(wikitext, resolved_title) if wikitext else []
        if qid == "Q2007212":
            sources.extend([
                {
                    "title": "Otlukbeli Savaşı — TDV İslâm Ansiklopedisi (Vol. 34)",
                    "authorOrInstitution": "Türkiye Diyanet Vakfı (TDV İslâm Araştırmaları Merkezi)",
                    "url": "https://islamansiklopedisi.org.tr/otlukbeli-savasi",
                    "supports": "Authoritative Turkish scholarly synthesis: Mehmed II vs Uzun Hasan, Ottoman victory (11 August 1473)",
                    "verificationLevel": "verified",
                },
                {
                    "title": "Āq Qoyunlū — Encyclopaedia Iranica",
                    "authorOrInstitution": "R. Quiring-Zoche (Columbia University / Encyclopaedia Iranica Foundation)",
                    "url": "https://www.iranicaonline.org/articles/aq-qoyunlu/",
                    "supports": "Aq Qoyunlu dynasty history and Uzun Hasan's defeat at Otlukbeli",
                    "verificationLevel": "verified",
                },
                {
                    "title": "Türk Silahlı Kuvvetleri Tarihi: Otlukbeli Meydan Muharebesi (11 Ağustos 1473)",
                    "authorOrInstitution": "Republic of Türkiye Ministry of National Defence (MSB) ATASE Archive",
                    "url": "https://www.msb.gov.tr/Content/Upload/Docs/askeritariharsiv/37_tskt_otlukbeli_11_agu_1473.pdf",
                    "supports": "Official military archive study of troop movements and Ottoman victory",
                    "verificationLevel": "verified",
                },
            ])
        elif qid == "Q486124":
            sources.extend([
                {
                    "title": "Battle of Badr — Oxford Academic Historical Monograph Reference",
                    "authorOrInstitution": "Oxford University Press (Encyclopaedia of Islam Historiography)",
                    "url": "https://academic.oup.com/book/57350/chapter-abstract/464644817",
                    "supports": "Early Islamic historiography confirming decisive Muslim victory over Quraysh (624 CE)",
                    "verificationLevel": "verified",
                },
                {
                    "title": "Battle of Badr — Islam Museum Historical Archive",
                    "authorOrInstitution": "Islam Museum",
                    "url": "https://islam.museum/en/event/battle-of-badr/",
                    "supports": "Commanders, force sizes (~313 vs ~950–1,000), and decisive Muslim victory",
                    "verificationLevel": "verified",
                },
            ])

        wd_win_names = [
            (wd_cache.get(wq) or {}).get("label")
            for wq in (wd.get("winners") or [])
            if (wd_cache.get(wq) or {}).get("label")
        ]
        cdb_item = cdb_by_qid.get(qid)
        cdb_sides_pre = (cdb_item or {}).get("sides") or []
        outcome = classify_battle_outcome(
            battle_id=b["id"],
            raw_res=ib.get("result") or "",
            sides=sides,
            wd_win_names=wd_win_names,
            cdb_sides=cdb_sides_pre,
            sources=sources,
            year=b.get("year") or 0,
        )

        # Map Wikipedia narrative sections cleanly
        def _pick_sec(keywords: tuple[str, ...]) -> str | None:
            matched = [v for k, v in secs.items() if k != "_lead" and any(kw in k for kw in keywords)]
            return "\n\n".join(matched[:2]) if matched else None

        bg = _pick_sec(("background", "prelude", "context", "strategic"))
        causes_sec = _pick_sec(("cause", "origin", "build-up", "buildup", "motivation"))
        if not bg and secs.get("_lead"):
            bg = secs["_lead"]
        elif not bg and wd.get("desc"):
            bg = wd["desc"]

        forces_sec = _pick_sec(("forces", "order of battle", "armies", "composition", "opposing"))
        battle_sec = _pick_sec(("battle", "engagement", "course", "siege", "assault", "action", "conflict"))
        turning_sec = _pick_sec(("turning", "decisive", "climax", "breakthrough", "collapse"))
        conseq_sec = _pick_sec(("aftermath", "consequence", "outcome", "impact", "casualt"))
        sig_sec = _pick_sec(("significance", "legacy", "historical"))

        territory_chg = clean_inline_text(ib.get("territory") or "")
        if territory_chg:
            outcome["consequences"] = (
                f"Territorial change: {territory_chg}. {conseq_sec}"
                if conseq_sec
                else f"Territorial change: {territory_chg}."
            )
        elif conseq_sec:
            outcome["consequences"] = conseq_sec

        narratives: dict[str, str] = {}
        if bg:
            narratives["background"] = bg
        if causes_sec:
            narratives["causes"] = causes_sec
        if forces_sec:
            narratives["forcesAndCommanders"] = forces_sec
        if battle_sec:
            narratives["battleNarrative"] = battle_sec
        if turning_sec:
            narratives["turningPoints"] = turning_sec
        if conseq_sec:
            narratives["consequences"] = conseq_sec
        if sig_sec:
            narratives["historicalSignificance"] = sig_sec

        # Enrich from war_atlas_data (Purcell-Analytics, CC BY 4.0)
        had_sides_before_extra = bool(sides)
        wa_item = wa_by_qid.get(qid)
        if wa_item:
            wa_forces = wa_item.get("forces") or []
            wa_cas = wa_item.get("casualties") or []
            wa_cmds = wa_item.get("commanders") or []
            if not sides and (wa_forces or wa_cmds):
                side_names = []
                for x in wa_forces + wa_cmds:
                    sn = (x.get("side") or "").strip()
                    if sn and sn not in side_names:
                        side_names.append(sn)
                for idx, sname in enumerate(side_names[:4], 1):
                    cmds_for_side = []
                    for wc in wa_cmds:
                        if (wc.get("side") or "").strip() == sname:
                            bio_row = wa_cmd_bio.get(wc.get("slug") or "") or {}
                            by, dy = bio_row.get("birth_year"), bio_row.get("death_year")
                            life = f"({by}–{dy})" if by and dy else (f"(b. {by})" if by else "")
                            cmds_for_side.append({
                                "name": wc["name"],
                                "role": wc.get("rank") or None,
                                "polityName": sname,
                                "qid": bio_row.get("wikidata_qid") or None,
                                "bio": f"Historical dates: {life}" if life else None,
                            })
                            cmds_for_side[-1] = {k: v for k, v in cmds_for_side[-1].items() if v}
                    fid = make_faction_id(sname, idx, used_faction_ids)
                    used_faction_ids.add(fid)
                    sides.append({
                        "sideKey": f"side_{idx}",
                        "factionId": fid,
                        "polityName": sname,
                        "commanders": cmds_for_side,
                    })

            # Attach War Atlas force bounds & casualty bounds where sides are missing them
            for wf in wa_forces:
                sname = (wf.get("side") or "").strip()
                lo, hi = wf.get("strength_low"), wf.get("strength_high")
                if not sname or (lo is None and hi is None):
                    continue
                target_side = next((s for s in sides if sname.lower() in s["polityName"].lower() or s["polityName"].lower() in sname.lower()), None)
                if not target_side:
                    idx_new = len(sides) + 1
                    fid = make_faction_id(sname, idx_new, used_faction_ids)
                    used_faction_ids.add(fid)
                    target_side = {"sideKey": f"side_{idx_new}", "factionId": fid, "polityName": sname, "commanders": []}
                    sides.append(target_side)
                if not target_side.get("estimatedStrength"):
                    val_str = f"{int(lo):,}–{int(hi):,} personnel" if (lo and hi and lo != hi) else f"~{int(hi or lo):,} personnel"
                    target_side["estimatedStrength"] = val_str
                    target_side["strengthSource"] = "The War Atlas Open Dataset (CC BY 4.0)"
                    target_side["strengthBreakdown"] = [{
                        "value": val_str,
                        "min": int(lo or hi),
                        "max": int(hi or lo),
                        "unit": "personnel",
                        "source": "The War Atlas Open Dataset",
                        "estimationMethod": "modern_estimate",
                        "uncertaintyNotes": f"Confidence reported by The War Atlas: {wf.get('confidence') or 'medium'}",
                    }]

            for wc_item in wa_cas:
                sname = (wc_item.get("side") or "").strip()
                lo, hi = wc_item.get("casualties_low"), wc_item.get("casualties_high")
                if not sname or (lo is None and hi is None):
                    continue
                target_side = next((s for s in sides if sname.lower() in s["polityName"].lower() or s["polityName"].lower() in sname.lower()), None)
                if target_side and not target_side.get("casualtiesReported"):
                    val_str = f"{int(lo):,}–{int(hi):,} casualties" if (lo and hi and lo != hi) else f"~{int(hi or lo):,} casualties"
                    target_side["casualtiesReported"] = val_str

            # Add real monograph/bibliographic sources from sources.csv
            for slug in (wa_item.get("source_slugs") or [])[:4]:
                srow = wa_sources.get(slug)
                if srow and srow.get("title"):
                    sources.append({
                        "title": srow["title"][:180],
                        "authorOrInstitution": f"The War Atlas Bibliography ({srow.get('source_type') or 'source'})",
                        "url": srow["url"] if (srow.get("url") or "").startswith("http") else None,
                        "supports": "Force strength, casualty estimates, and battle facts (The War Atlas)",
                        "verificationLevel": "verified" if srow.get("source_type") in ("monograph", "journal", "archive") else "historical_estimate",
                    })
                    sources[-1] = {k: v for k, v in sources[-1].items() if v is not None}

        # Enrich from jrnold/CDB90 (U.S. Army CAA Database of Battles, CC0 1.0)
        cdb_item = cdb_by_qid.get(qid)
        if cdb_item:
            cdb_sides = cdb_item.get("sides") or []
            cdb_narr = cdb_item.get("narrative") or {}
            cdb_added_sides = False
            if not sides and cdb_sides:
                for idx, cs in enumerate(cdb_sides, 1):
                    sname = (cs.get("actors") or cs.get("nam") or f"Side {idx}").strip()
                    cmd_name = (cs.get("co") or "").strip()
                    cmds = [{"name": cmd_name.title(), "polityName": sname}] if cmd_name and cmd_name.upper() != "UNKNOWN" else []
                    fid = make_faction_id(sname, idx, used_faction_ids)
                    used_faction_ids.add(fid)
                    sides.append({"sideKey": f"side_{idx}", "factionId": fid, "polityName": sname, "commanders": cmds})
                cdb_added_sides = True

            for cs in cdb_sides:
                sname = (cs.get("actors") or cs.get("nam") or "").strip()
                target_side = next(
                    (s for s in sides if sname and (sname.lower() in s["polityName"].lower() or s["polityName"].lower() in sname.lower())),
                    None,
                )
                if not target_side:
                    continue
                unit_parts = []
                breakdown = list(target_side.get("strengthBreakdown") or [])
                for field, label in [("str", "Total strength"), ("cav", "Cavalry"), ("arty", "Artillery pieces"), ("tank", "Tanks / armor"), ("fly", "Air sorties")]:
                    v_raw = (cs.get(field) or "").strip()
                    if v_raw and v_raw.isdigit() and int(v_raw) > 0:
                        num = int(v_raw)
                        unit_parts.append(f"{num:,} {label.lower()}")
                        breakdown.append({
                            "value": f"{num:,} {label}",
                            "min": num,
                            "max": num,
                            "unit": label.lower(),
                            "source": "CDB90 (U.S. Army Concepts Analysis Agency)",
                            "estimationMethod": "modern_estimate",
                        })
                if unit_parts and not target_side.get("estimatedStrength"):
                    target_side["estimatedStrength"] = "; ".join(unit_parts)
                    target_side["strengthSource"] = "CDB90 (U.S. Army CAA / HERO)"
                if breakdown:
                    target_side["strengthBreakdown"] = breakdown
                cas_val = (cs.get("cas") or "").strip()
                if cas_val and cas_val.isdigit() and int(cas_val) > 0 and not target_side.get("casualtiesReported"):
                    target_side["casualtiesReported"] = f"~{int(cas_val):,} casualties (CDB90 USACAA)"

            if (cdb_added_sides or outcome["classification"] == "unknown" or (not had_sides_before_extra and sides)) and (cdb_sides or sides):
                prev_conseq = outcome.get("consequences")
                outcome = classify_battle_outcome(
                    battle_id=b["id"],
                    raw_res=ib.get("result") or "",
                    sides=sides,
                    wd_win_names=wd_win_names,
                    cdb_sides=cdb_sides,
                    sources=sources,
                    year=b.get("year") or 0,
                )
                if prev_conseq:
                    outcome["consequences"] = prev_conseq

            if cdb_narr:
                if cdb_narr.get("narrative") and not battle_sec:
                    battle_sec = cdb_narr["narrative"].strip()
                    narratives["battleNarrative"] = battle_sec
                if cdb_narr.get("significance") and not sig_sec:
                    sig_sec = cdb_narr["significance"].strip()
                    narratives["historicalSignificance"] = sig_sec
                sources.append({
                    "title": f"CDB90 Military Study: {cdb_narr.get('hero_title') or b['name']}",
                    "authorOrInstitution": "U.S. Army Concepts Analysis Agency / HERO (jrnold/CDB90)",
                    "url": "https://github.com/jrnold/CDB90",
                    "supports": f"Force breakdowns, casualties, battle narrative & significance ({cdb_narr.get('sources') or 'HERO archive'})",
                    "verificationLevel": "verified",
                })

        if not had_sides_before_extra and sides and not cdb_item and not outcome.get("sideAId"):
            prev_conseq = outcome.get("consequences")
            outcome = classify_battle_outcome(
                battle_id=b["id"],
                raw_res=ib.get("result") or "",
                sides=sides,
                wd_win_names=wd_win_names,
                cdb_sides=[],
                sources=sources,
                year=b.get("year") or 0,
            )
            if prev_conseq:
                outcome["consequences"] = prev_conseq

        sources.append({
            "title": f"Wikidata Entity {qid} ({b['name']})",
            "authorOrInstitution": "Wikidata Contributors",
            "url": f"https://www.wikidata.org/wiki/{qid}",
            "supports": "Coordinates, date, conflict membership, and multilingual structured links",
            "verificationLevel": "verified",
        })
        sources.append({
            "title": "Every Battle in History (2026)",
            "authorOrInstitution": "Tristan Hotham (Zenodo Dataset)",
            "publicationDate": "2026",
            "url": "https://doi.org/10.5281/zenodo.23857870",
            "supports": "Unified spatiotemporal battle geocoding and casualty compilation",
            "verificationLevel": "verified",
        })
        src_urls = list(dict.fromkeys(s["url"] for s in sources if s.get("url")))
        if src_urls:
            outcome["historicalSources"] = src_urls[:8]

        # Track explicitly missing fields for honest transparency
        missing: list[str] = []
        if not sides:
            missing.append("Opposing armies")
        if not any(s.get("commanders") for s in sides):
            missing.append("Documented commanders")
        if not any(s.get("estimatedStrength") for s in sides):
            missing.append("Reliable force strength numbers")
        if not battle_sec:
            missing.append("Detailed chronological battle narrative")
        if not any(s.get("casualtiesReported") for s in sides) and not b.get("casualtiesHigh"):
            missing.append("Casualty and loss figures")

        date_str = clean_inline_text(ib.get("date") or "") or b["yearText"]
        loc_str = clean_inline_text(ib.get("place") or "") or b.get("location") or b.get("country") or "Coordinates only"
        war_str = clean_inline_text(ib.get("partof") or ib.get("part_of") or "") or b.get("war")

        cas_summary_parts = []
        for s in sides:
            if s.get("casualtiesReported"):
                cas_summary_parts.append(f"{s['polityName']}: {s['casualtiesReported']}")
        if b.get("casualtiesLow") is not None or b.get("casualtiesHigh") is not None:
            lo = b.get("casualtiesLow")
            hi = b.get("casualtiesHigh")
            if lo is not None and hi is not None and lo != hi:
                cas_summary_parts.append(f"Wikipedia-compiled aggregate range (Hotham 2026): {lo:,}–{hi:,} total casualties")
            elif hi is not None:
                cas_summary_parts.append(f"Wikipedia-compiled aggregate estimate (Hotham 2026): ~{hi:,} casualties")

        has_sides_flag = len(sides) >= 2
        has_cmds_flag = any(s.get("commanders") for s in sides)
        has_str_flag = any(s.get("estimatedStrength") for s in sides)
        has_narr_flag = bool(battle_sec or bg)
        has_cas_flag = bool(cas_summary_parts)
        has_winner_flag = outcome["classification"] != "unknown"
        score = sum([has_sides_flag, has_cmds_flag, has_str_flag, has_narr_flag, has_cas_flag, has_winner_flag])
        if score >= 5:
            completeness_lvl = "Well Documented"
        elif score >= 2:
            completeness_lvl = "Partially Documented"
        else:
            completeness_lvl = "Limited Historical Records"

        conf = "high" if completeness_lvl == "Well Documented" else ("medium" if completeness_lvl == "Partially Documented" else "basic")

        dossier: dict[str, Any] = {
            "id": b["id"],
            "qid": qid,
            "name": b["name"],
            "alternativeNames": alt_names or None,
            "dateString": date_str,
            "datePrecision": "approximate" if any(k in date_str.lower() for k in ("c.", "circa", "?", "century")) else "documented",
            "year": b["year"],
            "period": b.get("era") or b.get("century"),
            "locationName": loc_str,
            "coordinates": b["coordinates"],
            "coordFrom": b["coordFrom"],
            "historicalRegion": b.get("continent"),
            "presentDayCountry": b.get("country"),
            "associatedWarName": war_str,
            "atSea": b.get("atSea", False),
            "kind": b.get("kind"),
            "sides": sides,
            "outcome": outcome,
            "casualtiesSummary": " | ".join(cas_summary_parts) if cas_summary_parts else None,
            "casualtiesLow": b.get("casualtiesLow"),
            "casualtiesHigh": b.get("casualtiesHigh"),
            "narratives": narratives,
            "sources": sources,
            "missingFields": missing or None,
            "completenessLevel": completeness_lvl,
            "confidence": conf,
            "lastUpdated": dt.date.today().isoformat(),
        }
        dossier = {k: v for k, v in dossier.items() if v is not None}

        shards[shard_for_qid(qid)][qid] = dossier
        b["hasDossier"] = True
        b["completenessLevel"] = completeness_lvl
        if outcome["classification"] != "unknown":
            b["outcomeSummary"] = outcome["result"][:100]
        if outcome.get("outcomeValue"):
            b["outcomeValue"] = outcome["outcomeValue"]
        if outcome.get("winningSide"):
            b["winningSide"] = outcome["winningSide"]
        if outcome.get("defeatedSide"):
            b["defeatedSide"] = outcome["defeatedSide"]
        if outcome.get("winningSideId"):
            b["winningSideId"] = outcome["winningSideId"]
        if outcome.get("losingSideId"):
            b["losingSideId"] = outcome["losingSideId"]
        if outcome.get("verificationStatus"):
            b["verificationStatus"] = outcome["verificationStatus"]
        enriched_count += 1
        if sides:
            with_sides += 1
        if any(s.get("commanders") for s in sides):
            with_commanders += 1
        if battle_sec or bg:
            with_narratives += 1
        if any(s.get("estimatedStrength") for s in sides):
            with_strength += 1
        if cas_summary_parts:
            with_casualties += 1

    # Write shard files
    for idx, content in shards.items():
        sp = DOSSIERS_DIR / f"shard_{idx:02d}.json"
        sp.write_text(json.dumps(content, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    # Compute formal Section 14A Battle Completeness Audit
    all_dossiers: dict[str, Any] = {}
    for content in shards.values():
        all_dossiers.update(content)

    audit = {
        "generatedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
        "totalBattles": len(base_battles),
        "enrichedDossiers": enriched_count,
        "wellDocumented": 0,
        "partiallyDocumented": 0,
        "limitedHistoricalRecords": 0,
        "nameOrLocationOnly": 0,
        "missingParticipants": 0,
        "unknownWinner": 0,
        "missingArmyStrength": 0,
        "missingHistoricalDescriptions": 0,
        "missingReferences": 0,
        "uncertainDatesOrLocations": 0,
        "verifiedWinners": 0,
        "disputedOutcomes": 0,
        "inconclusiveOrDraws": 0,
        "undeterminedOutcomes": 0,
    }
    for b in base_battles:
        d = all_dossiers.get(b["qid"])
        if b.get("coordFrom") != "own":
            audit["uncertainDatesOrLocations"] += 1
        if not d:
            b.setdefault("completenessLevel", "Limited Historical Records")
            audit["limitedHistoricalRecords"] += 1
            audit["nameOrLocationOnly"] += 1
            audit["missingParticipants"] += 1
            audit["unknownWinner"] += 1
            audit["missingArmyStrength"] += 1
            audit["missingHistoricalDescriptions"] += 1
            continue
        lvl = d.get("completenessLevel", "Limited Historical Records")
        if lvl == "Well Documented":
            audit["wellDocumented"] += 1
        elif lvl == "Partially Documented":
            audit["partiallyDocumented"] += 1
        else:
            audit["limitedHistoricalRecords"] += 1
        sides_d = d.get("sides") or []
        narr_d = d.get("narratives") or {}
        if not sides_d:
            audit["missingParticipants"] += 1
        out_d = d.get("outcome") or {}
        if out_d.get("classification") == "unknown":
            audit["unknownWinner"] += 1
        ov = out_d.get("outcomeValue")
        if ov == "Victory" and out_d.get("winningSideId"):
            audit["verifiedWinners"] += 1
        elif ov == "Disputed":
            audit["disputedOutcomes"] += 1
        elif ov in ("Inconclusive", "Draw"):
            audit["inconclusiveOrDraws"] += 1
        else:
            audit["undeterminedOutcomes"] += 1
        if not any(s.get("estimatedStrength") for s in sides_d):
            audit["missingArmyStrength"] += 1
        if not (narr_d.get("battleNarrative") or narr_d.get("background")):
            audit["missingHistoricalDescriptions"] += 1
        if not (d.get("sources") or []):
            audit["missingReferences"] += 1
        if not sides_d and not (narr_d.get("battleNarrative") or narr_d.get("background")):
            audit["nameOrLocationOnly"] += 1

    audit_path = OUT_BATTLES_DIR / "completeness-audit.json"
    audit_path.write_text(json.dumps(audit, indent=2, ensure_ascii=False), encoding="utf-8")

    # Write updated lightweight index
    OUT_BATTLES_DIR.mkdir(parents=True, exist_ok=True)
    idx_path = OUT_BATTLES_DIR / "wikidata-battles.json"
    idx_path.write_text(json.dumps(base_battles, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    # Update source-registry.json
    if REGISTRY_PATH.exists():
        reg = json.loads(REGISTRY_PATH.read_text(encoding="utf-8"))
        reg["battleEnrichment"] = {
            "generatedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
            "script": "scripts/build_battle_enrichment.py",
            "totalBattles": len(base_battles),
            "enrichedDossiers": enriched_count,
            "withOpposingSides": with_sides,
            "withCommanders": with_commanders,
            "withNarratives": with_narratives,
            "withStrength": with_strength,
            "withCasualties": with_casualties,
            "shards": NUM_SHARDS,
            "attribution": "Wikidata (CC0 1.0), English Wikipedia military conflict articles & cited references (CC BY-SA 4.0), Every Battle in History (Hotham 2026, CC BY 4.0), The War Atlas Open Dataset (Purcell-Analytics, CC BY 4.0), and CDB90 U.S. Army CAA Database of Battles (jrnold/CDB90, CC0 1.0).",
        }
        REGISTRY_PATH.write_text(json.dumps(reg, indent=2, ensure_ascii=False), encoding="utf-8")

    print(
        f"[complete] Wrote {len(base_battles)} battles, {enriched_count} rich dossiers "
        f"(sides={with_sides}, commanders={with_commanders}, narratives={with_narratives}, "
        f"strength={with_strength}, casualties={with_casualties}) across {NUM_SHARDS} shards."
    )


if __name__ == "__main__":
    main()
