#!/usr/bin/env python3
"""
Reproducible Empire & Polity Enrichment Pipeline for Chronicles of Civilization.

Enriches all 1,540 Cliopatria polities + curated polities using:
- Cliopatria (CC BY 4.0): base polity boundaries, lifespans, Wikidata QIDs, Seshat IDs
- OpenHistory seed.geojson (CC0 / CC BY-SA 4.0): polity types, capitals, successors, summaries
- WarAtlas empire-wikipedia.json (MIT License): curated empire summaries
- Chronology of Civilizations polities.json (CC BY 4.0): region/subregion & index links
- Padişahlar Atlası / Atlas of the Sultans (CC BY 4.0): Ottoman sultans, events & territory changes
- WhoRuled (MIT / CC BY-SA 4.0): state rulers keyed by Wikidata QID
- Wikidata wbgetentities (CC0 1.0) & Wikipedia REST API (CC BY-SA 4.0) cached locally under
  ../external-repos/polity-enrichment-cache/

Outputs (never mutating raw external sources):
- public/data/polities/polity-dossiers.json
- public/data/polities/polity-profiles-by-name.json
- public/data/polities/ottoman-sultans-enriched.json
- Updates public/data/source-registry.json
"""

from __future__ import annotations

import csv
import datetime as dt
import json
import os
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parent.parent
WORKSPACE_ROOT = PROJECT_ROOT.parent
EXT = WORKSPACE_ROOT / "external-repos"
PUBLIC_DATA = PROJECT_ROOT / "public" / "data"
CACHE_DIR = EXT / "polity-enrichment-cache"
CACHE_DIR.mkdir(parents=True, exist_ok=True)

USER_AGENT = "ChroniclesOfCivilization/2.1 (Historical Research Atlas; local cached pipeline)"


def normalize_key(text: str | None) -> str:
    if not text:
        return ""
    s = re.sub(r"\([^)]*\)", "", text.lower())
    s = re.sub(r"[^a-z0-9 ]+", " ", s)
    return " ".join(s.split())


def fetch_json(url: str, retries: int = 4) -> dict[str, Any]:
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(req, timeout=20) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return {}
            if e.code in (429, 502, 503, 504) and attempt < retries - 1:
                time.sleep(1.8 * (attempt + 1))
                continue
            return {}
        except Exception:
            if attempt < retries - 1:
                time.sleep(1.2 * (attempt + 1))
                continue
            return {}
    return {}


def fetch_wikidata_batch(qids: list[str], props: str = "labels|descriptions|claims") -> dict[str, Any]:
    if not qids:
        return {}
    joined = "|".join(qids[:50])
    url = (
        "https://www.wikidata.org/w/api.php?action=wbgetentities"
        f"&ids={urllib.parse.quote(joined)}&props={urllib.parse.quote(props)}"
        "&languages=en&format=json"
    )
    res = fetch_json(url)
    return res.get("entities") or {}


def extract_claim_qids(claims: dict[str, Any], prop: str, limit: int = 5) -> list[str]:
    out: list[str] = []
    for st in (claims.get(prop) or [])[:limit]:
        try:
            val = st["mainsnak"]["datavalue"]["value"]
            if isinstance(val, dict) and val.get("id"):
                out.append(val["id"])
        except Exception:
            continue
    return out


def load_wikidata_polities_cached(qids: list[str]) -> tuple[dict[str, Any], dict[str, str]]:
    wd_cache_path = CACHE_DIR / "wikidata_polities.json"
    lbl_cache_path = CACHE_DIR / "wikidata_labels.json"

    wd_cache: dict[str, Any] = json.load(open(wd_cache_path, encoding="utf-8")) if wd_cache_path.exists() else {}
    lbl_cache: dict[str, str] = json.load(open(lbl_cache_path, encoding="utf-8")) if lbl_cache_path.exists() else {}

    missing = [q for q in qids if q and q not in wd_cache]
    if missing:
        print(f"[Wikidata Polities] Fetching {len(missing)} polity entities in batches of 50...", flush=True)
        batches = [missing[i : i + 50] for i in range(0, len(missing), 50)]
        for idx, b in enumerate(batches, 1):
            ents = fetch_wikidata_batch(b, "labels|descriptions|claims")
            for q, ent in ents.items():
                claims = ent.get("claims") or {}
                wd_cache[q] = {
                    "label": (ent.get("labels") or {}).get("en", {}).get("value"),
                    "description": (ent.get("descriptions") or {}).get("en", {}).get("value"),
                    "capitals": extract_claim_qids(claims, "P36", 4),
                    "government": extract_claim_qids(claims, "P122", 3),
                    "religions": extract_claim_qids(claims, "P140", 4),
                    "languages": extract_claim_qids(claims, "P37", 4),
                    "precededBy": extract_claim_qids(claims, "P1365", 4) or extract_claim_qids(claims, "P155", 4),
                    "succeededBy": extract_claim_qids(claims, "P1366", 4) or extract_claim_qids(claims, "P156", 4),
                    "continent": extract_claim_qids(claims, "P30", 2),
                }
            if idx % 5 == 0 or idx == len(batches):
                with open(wd_cache_path, "w", encoding="utf-8") as f:
                    json.dump(wd_cache, f)
                print(f"  Polity WD batch {idx}/{len(batches)} ({len(wd_cache)} cached)", flush=True)
            time.sleep(0.15)

    # Collect referenced QIDs needing English labels
    ref_qids: set[str] = set()
    for ent in wd_cache.values():
        for fld in ("capitals", "government", "religions", "languages", "precededBy", "succeededBy", "continent"):
            for q in ent.get(fld) or []:
                if q and q not in lbl_cache:
                    ref_qids.add(q)

    if ref_qids:
        ref_list = sorted(ref_qids)
        print(f"[Wikidata Labels] Resolving {len(ref_list)} referenced entity labels...", flush=True)
        batches = [ref_list[i : i + 50] for i in range(0, len(ref_list), 50)]
        for idx, b in enumerate(batches, 1):
            ents = fetch_wikidata_batch(b, "labels")
            for q, ent in ents.items():
                lbl = (ent.get("labels") or {}).get("en", {}).get("value")
                if lbl:
                    lbl_cache[q] = lbl
            if idx % 5 == 0 or idx == len(batches):
                with open(lbl_cache_path, "w", encoding="utf-8") as f:
                    json.dump(lbl_cache, f)
            time.sleep(0.12)

    return wd_cache, lbl_cache


def fetch_wiki_summary(title: str) -> dict[str, Any] | None:
    slug = urllib.parse.quote(title.replace(" ", "_"), safe="")
    url = f"https://en.wikipedia.org/api/rest_v1/page/summary/{slug}"
    d = fetch_json(url, retries=2)
    if not d or d.get("type") == "https://mediawiki.org/wiki/HyperSwitch/errors/not_found":
        return None
    extract = (d.get("extract") or "").strip()
    if not extract:
        return None
    return {
        "title": d.get("title") or title,
        "summary": (d.get("description") or "").strip(),
        "extract": extract[:1100],
        "wikipediaUrl": ((d.get("content_urls") or {}).get("desktop") or {}).get("page")
        or f"https://en.wikipedia.org/wiki/{slug}",
    }


def load_wiki_summaries_cached(titles: list[str]) -> dict[str, Any]:
    cache_path = CACHE_DIR / "wiki_polity_summaries.json"
    cache: dict[str, Any] = json.load(open(cache_path, encoding="utf-8")) if cache_path.exists() else {}
    missing = [t for t in titles if t and t not in cache]
    if missing:
        print(f"[Wikipedia REST] Fetching summaries for {len(missing)} polities...", flush=True)
        done = 0
        with ThreadPoolExecutor(max_workers=4) as pool:
            futs = {pool.submit(fetch_wiki_summary, t): t for t in missing}
            for f in as_completed(futs):
                t = futs[f]
                res = f.result()
                cache[t] = res or {"missing": True}
                done += 1
                if done % 100 == 0 or done == len(missing):
                    with open(cache_path, "w", encoding="utf-8") as cf:
                        json.dump(cache, cf)
                    print(f"  Wikipedia REST progress: {done}/{len(missing)}", flush=True)
    return cache


def build_ottoman_sultans() -> dict[str, Any]:
    pad_dir = EXT / "padisahlar-atlasi-data"
    if not pad_dir.exists():
        return {"sultans": [], "events": [], "territorialChangesCount": 0}

    sultans: list[dict[str, Any]] = []
    with open(pad_dir / "sultans.csv", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            sultans.append(
                {
                    "reignSeq": int(r["reign_seq"] or 0),
                    "sultanNo": int(r["sultan_no"]) if (r.get("sultan_no") or "").isdigit() else None,
                    "name": r["name_en"],
                    "nameTr": r["name_tr"],
                    "epithet": r.get("epithet_en") or None,
                    "title": r.get("title") or "Sultan",
                    "reignStart": int(r["reign_start"]),
                    "reignEnd": int(r["reign_end"]),
                    "birthYear": int(r["birth_year"]) if r.get("birth_year") else None,
                    "deathYear": int(r["death_year"]) if r.get("death_year") else None,
                    "areaAtAccessionKm2": int(r["area_at_accession_km2"] or 0),
                    "areaAtEndKm2": int(r["area_at_end_km2"] or 0),
                    "peakAreaKm2": int(r["peak_area_km2"] or 0),
                    "gainsCount": int(r["gains"] or 0),
                    "lossesCount": int(r["losses"] or 0),
                }
            )

    events: list[dict[str, Any]] = []
    with open(pad_dir / "events.csv", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            events.append(
                {
                    "id": r.get("id") or f"pad_ev_{len(events)}",
                    "year": int(r["year"]) if (r.get("year") or "").lstrip("-").isdigit() else None,
                    "name": r.get("title_en") or r.get("name_en") or r.get("title_tr") or "Ottoman Event",
                    "type": r.get("type") or r.get("category") or "historical",
                    "description": (r.get("summary_en") or r.get("description_en") or "")[:400],
                    "source": r.get("source") or "TDV İslâm Ansiklopedisi / Padişahlar Atlası",
                }
            )

    tc_rows = list(csv.DictReader(open(pad_dir / "territorial_changes.csv", encoding="utf-8")))
    out = {
        "source": "Padişahlar Atlası / Atlas of the Ottoman Sultans (Oğuz Emre Öngel, 2026)",
        "license": "CC BY 4.0",
        "doi": "https://doi.org/10.5281/zenodo.24258905",
        "sultans": sultans,
        "events": [e for e in events if e.get("year") is not None][:120],
        "territorialChangesCount": len(tc_rows),
        "sampleTerritorialChanges": [
            {
                "year": int(r["year"]) if (r.get("year") or "").lstrip("-").isdigit() else None,
                "action": r.get("change_type") or r.get("direction") or r.get("action"),
                "region": r.get("zone_name_en") or r.get("zone_id"),
                "areaKm2": int(float(r["area_km2"])) if r.get("area_km2") else None,
                "reason": r.get("event_title_en") or r.get("notes_en") or r.get("source"),
            }
            for r in tc_rows[:60]
        ],
    }
    out_path = PUBLIC_DATA / "polities" / "ottoman-sultans-enriched.json"
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(out, f, separators=(",", ":"))
    print(f"[Atlas of Sultans] Saved {len(sultans)} reigns & {len(tc_rows)} territory changes -> {out_path.name}")
    return out


def main() -> None:
    cliop = json.load(open(PUBLIC_DATA / "cliopatria" / "polities.json", encoding="utf-8"))
    whoruled = json.load(open(PUBLIC_DATA / "whoruled" / "rulers-by-qid.json", encoding="utf-8"))
    enriched_wars = json.load(open(PUBLIC_DATA / "wars" / "enriched-wars.json", encoding="utf-8"))
    wb_battles = json.load(open(PUBLIC_DATA / "battles" / "wikidata-battles.json", encoding="utf-8"))

    # 1. Load WarAtlas MIT & Chronology of Civilizations CC BY 4.0
    profiles_by_name: dict[str, Any] = {}
    wa_emp_path = EXT / "waratlas" / "data" / "empire-wikipedia.json"
    if wa_emp_path.exists():
        for key, rec in json.load(open(wa_emp_path, encoding="utf-8")).items():
            title = rec.get("title") or key.replace("-", " ").title()
            nkey = normalize_key(title)
            if nkey and rec.get("extract"):
                profiles_by_name[nkey] = {
                    "title": title,
                    "summary": rec.get("description") or "",
                    "extract": rec["extract"][:950],
                    "wikipediaUrl": rec.get("url") or None,
                    "source": "War Atlas Empire Metadata (MIT) / Wikipedia",
                }

    coc_by_name: dict[str, Any] = {}
    coc_path = EXT / "chronology-of-civilizations" / "polities.json"
    if coc_path.exists():
        for row in json.load(open(coc_path, encoding="utf-8")).get("rows", []):
            nk = normalize_key(row.get("name"))
            if nk:
                coc_by_name[nk] = row

    # 2. Load OpenHistory seed.geojson (indexed by wikidataQid)
    oh_by_qid: dict[str, dict[str, Any]] = {}
    oh_path = EXT / "openhistory" / "frontend" / "public" / "data" / "seed.geojson"
    if oh_path.exists():
        seed = json.load(open(oh_path, encoding="utf-8"))
        for feat in seed.get("features", []):
            p = feat.get("properties") or {}
            q = p.get("wikidataQid")
            if q and p.get("featureType") == "polity":
                oh_by_qid[q] = p

    # 3. Wikidata structured claims for all 1,540 Cliopatria QIDs
    all_qids = sorted({c["wikidataId"] for c in cliop if c.get("wikidataId")})
    wd_cache, lbl_cache = load_wikidata_polities_cached(all_qids)

    # 4. Wikipedia summaries for Cliopatria polities missing WarAtlas/OpenHistory extract
    need_wiki_titles: list[str] = []
    for c in cliop:
        wtitle = c.get("wikipedia")
        qid = c.get("wikidataId")
        nk_name = normalize_key(c.get("name"))
        nk_wiki = normalize_key(wtitle)
        has_wa = nk_name in profiles_by_name or nk_wiki in profiles_by_name
        has_oh = bool(qid and oh_by_qid.get(qid, {}).get("wikipediaSummary"))
        if wtitle and not (has_wa or has_oh):
            need_wiki_titles.append(wtitle)
    wiki_cache = load_wiki_summaries_cached(sorted(set(need_wiki_titles)))

    # Index enriched wars & battles quickly by lowercase participant name for O(1) lookup
    wars_by_term: dict[str, list[dict[str, Any]]] = {}
    for w in enriched_wars:
        for p in w.get("participants") or []:
            pk = normalize_key(p.get("name"))
            if pk and len(pk) >= 4:
                wars_by_term.setdefault(pk, []).append(
                    {
                        "id": w["id"],
                        "name": w["name"],
                        "startYear": w["startYear"],
                        "endYear": w["endYear"],
                        "side": p.get("side"),
                    }
                )

    # Index top 8000 highest-sitelink battles to link battles cleanly without bloating JSON
    wb_sorted = sorted(wb_battles, key=lambda b: -(b.get("sitelinks") or 0))[:4500]
    battles_by_year_war: list[tuple[int, str, str, str, int, str]] = [
        (b["year"], b["id"], b["name"], (b.get("war") or b.get("conflict") or "").lower(), b.get("sitelinks") or 0, b.get("outcomeSummary") or "")
        for b in wb_sorted
    ]

    # 5. Build complete 1,540 dossiers
    ottoman_data = build_ottoman_sultans()
    dossiers: dict[str, Any] = {}
    well = partial = limited = 0

    for c in cliop:
        cid = c["id"]
        name = c["name"]
        qid = c.get("wikidataId") or ""
        wtitle = c.get("wikipedia") or ""
        nk_name = normalize_key(name)
        nk_wiki = normalize_key(wtitle)

        wd = wd_cache.get(qid) or {}
        oh = oh_by_qid.get(qid) or {}
        coc = coc_by_name.get(nk_name) or coc_by_name.get(nk_wiki)
        wa_prof = profiles_by_name.get(nk_name) or profiles_by_name.get(nk_wiki)
        wk_prof = wiki_cache.get(wtitle) if wtitle else None
        if wk_prof and wk_prof.get("missing"):
            wk_prof = None

        # Choose richest extract & preserve exact source attribution
        extract = ""
        summary = ""
        desc_source = ""
        wiki_url = oh.get("wikipediaUrl") or (f"https://en.wikipedia.org/wiki/{urllib.parse.quote(wtitle.replace(' ', '_'))}" if wtitle else None)
        if wa_prof and wa_prof.get("extract"):
            extract = wa_prof["extract"]
            summary = wa_prof.get("summary") or ""
            desc_source = wa_prof["source"]
            wiki_url = wa_prof.get("wikipediaUrl") or wiki_url
        elif oh.get("wikipediaSummary"):
            extract = oh["wikipediaSummary"][:1100]
            summary = wd.get("description") or ""
            desc_source = "OpenHistory Metadata / Wikipedia (CC BY-SA 4.0)"
        elif wk_prof and wk_prof.get("extract"):
            extract = wk_prof["extract"]
            summary = wk_prof.get("summary") or wd.get("description") or ""
            desc_source = "Wikipedia REST Summary (CC BY-SA 4.0)"
            wiki_url = wk_prof.get("wikipediaUrl") or wiki_url
        elif coc and coc.get("note"):
            extract = coc["note"]
            summary = f"{coc.get('region', '')} ({coc.get('subregion', '')})".strip(" ()")
            desc_source = "Chronology of Civilizations (CC BY 4.0)"
        elif wd.get("description"):
            summary = wd["description"]
            desc_source = "Wikidata Structured Description (CC0 1.0)"

        capitals = [lbl_cache[q] for q in (wd.get("capitals") or []) if q in lbl_cache]
        if oh.get("capitalName") and oh["capitalName"] not in capitals:
            capitals.insert(0, oh["capitalName"])

        government = [lbl_cache[q] for q in (wd.get("government") or []) if q in lbl_cache]
        religions = [lbl_cache[q] for q in (wd.get("religions") or []) if q in lbl_cache]
        languages = [lbl_cache[q] for q in (wd.get("languages") or []) if q in lbl_cache]

        prec_qids = list(dict.fromkeys((wd.get("precededBy") or []) + ([oh["precededByQid"]] if oh.get("precededByQid") else [])))
        succ_qids = list(dict.fromkeys((wd.get("succeededBy") or []) + ([oh["succeededByQid"]] if oh.get("succeededByQid") else [])))
        preceded_by = [lbl_cache.get(q) or q for q in prec_qids[:4] if q in lbl_cache]
        succeeded_by = [lbl_cache.get(q) or q for q in succ_qids[:4] if q in lbl_cache]

        continent_lbls = [lbl_cache[q] for q in (wd.get("continent") or []) if q in lbl_cache]
        region = (coc.get("region") if coc else None) or (continent_lbls[0] if continent_lbls else None)
        subregion = coc.get("subregion") if coc else None
        polity_type = oh.get("polityType") or ("Empire" if "empire" in nk_name else "Kingdom" if "kingdom" in nk_name else "Sultanate" if "sultanate" in nk_name else "Caliphate" if "caliphate" in nk_name else "Republic" if "republic" in nk_name else "Historical Polity")

        aliases = list(dict.fromkeys([a for a in (oh.get("aliases") or []) if isinstance(a, str) and a != name][:6]))

        linked_wars = (wars_by_term.get(nk_name) or wars_by_term.get(nk_wiki) or [])[:12]

        # Ensure polity-profiles-by-name has every Cliopatria polity key for backwards-compatible lookup too!
        if extract and nk_name not in profiles_by_name:
            profiles_by_name[nk_name] = {
                "title": name,
                "summary": summary,
                "extract": extract,
                "wikipediaUrl": wiki_url,
                "chronologyRegion": region,
                "chronologyUrl": coc.get("entry_url") if coc else None,
                "source": desc_source,
            }
        if extract and nk_wiki and nk_wiki not in profiles_by_name:
            profiles_by_name[nk_wiki] = profiles_by_name.get(nk_name) or {
                "title": wtitle,
                "summary": summary,
                "extract": extract,
                "wikipediaUrl": wiki_url,
                "source": desc_source,
            }

        has_rulers = bool(qid in whoruled and whoruled[qid].get("rulers")) or ("ottoman" in nk_name)
        score = sum([
            2 if extract else 0,
            1 if capitals else 0,
            1 if has_rulers else 0,
            1 if (government or religions or languages) else 0,
            1 if (preceded_by or succeeded_by or linked_wars) else 0,
        ])
        level = "Well Documented" if score >= 4 else "Partially Documented" if score >= 2 else "Limited Historical Records"
        if level == "Well Documented":
            well += 1
        elif level == "Partially Documented":
            partial += 1
        else:
            limited += 1

        sources = [
            {
                "title": "Cliopatria Aligned Historical Polity Boundaries",
                "license": "CC BY 4.0",
                "url": "https://github.com/ucmerced-giscenter/cliopatria",
            }
        ]
        if desc_source:
            sources.append({"title": desc_source, "license": "CC BY-SA 4.0 / CC BY 4.0 / MIT", "url": wiki_url})
        if qid in whoruled:
            sources.append({"title": "WhoRuled Historical Rulers & Officeholders", "license": "MIT / CC BY-SA 4.0", "url": "https://github.com/nsijwali/WhoRuled"})
        if qid in oh_by_qid:
            sources.append({"title": "OpenHistory Wikidata Polity Metadata", "license": "CC0 / CC BY-SA 4.0", "url": "https://github.com/kdhillon/openhistory"})
        if "ottoman" in nk_name and ottoman_data["sultans"]:
            sources.append({"title": ottoman_data["source"], "license": ottoman_data["license"], "url": ottoman_data["doi"]})

        dossiers[cid] = {
            "id": cid,
            "name": name,
            "alternatives": aliases,
            "polityType": polity_type,
            "region": region,
            "subregion": subregion,
            "startYear": c["startYear"],
            "endYear": c["endYear"],
            "maxAreaKm2": c.get("maxAreaKm2"),
            "capitals": capitals,
            "government": government,
            "religions": religions,
            "languages": languages,
            "precededBy": preceded_by,
            "succeededBy": succeeded_by,
            "summary": summary,
            "extract": extract,
            "wikipediaUrl": wiki_url,
            "chronologyUrl": coc.get("entry_url") if coc else None,
            "linkedWars": linked_wars,
            "completenessLevel": level,
            "sources": sources,
        }

    with open(PUBLIC_DATA / "polities" / "polity-dossiers.json", "w", encoding="utf-8") as f:
        json.dump(dossiers, f, separators=(",", ":"))
    with open(PUBLIC_DATA / "polities" / "polity-profiles-by-name.json", "w", encoding="utf-8") as f:
        json.dump(profiles_by_name, f, separators=(",", ":"))

    # Update source-registry.json cleanly
    reg_path = PUBLIC_DATA / "source-registry.json"
    reg = json.load(open(reg_path, encoding="utf-8")) if reg_path.exists() else {"sources": []}
    extra_sources = [
        {
            "id": "openhistory",
            "name": "OpenHistory Polity Metadata (Wikidata QIDs, Capitals & Succession)",
            "repositoryUrl": "https://github.com/kdhillon/openhistory",
            "license": "CC BY-SA 4.0 / CC0 1.0",
            "attribution": "OpenHistory Contributors / Wikidata & Wikipedia.",
            "temporalCoverage": "9600 BCE – Present",
            "geographicCoverage": "Global",
            "limitations": "Used for metadata linking (polityType, capitals, succession QIDs, summaries); Cliopatria remains geometry source.",
            "stats": {"polityMatches": len([c for c in cliop if c.get("wikidataId") in oh_by_qid])},
        },
        {
            "id": "padisahlar-atlasi",
            "name": "Padişahlar Atlası / Atlas of the Ottoman Sultans (1299–1939)",
            "repositoryUrl": "https://github.com/padisahlaratlasi/padisahlar-atlasi-data",
            "license": "CC BY 4.0",
            "attribution": "Öngel, Oğuz Emre (2026). Padişahlar Atlası / Atlas of the Ottoman Sultans (Zenodo 24258905; TDV İslâm Ansiklopedisi).",
            "temporalCoverage": "1299 CE – 1939 CE",
            "geographicCoverage": "Ottoman Empire & Republic of Turkey",
            "limitations": "Scoped strictly to Ottoman Empire & Turkish Republic succession; 282 dated territorial changes, 40 sultan reigns.",
            "stats": {"sultanReigns": len(ottoman_data["sultans"]), "events": len(ottoman_data["events"])},
        },
    ]
    by_id = {s["id"]: s for s in reg.get("sources", [])}
    for es in extra_sources:
        by_id[es["id"]] = es
    reg["sources"] = list(by_id.values())
    reg["polityEnrichment"] = {
        "generatedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
        "script": "scripts/build_polity_enrichment.py",
        "totalPolities": len(dossiers),
        "withExtract": sum(1 for d in dossiers.values() if d["extract"]),
        "wellDocumented": well,
        "partiallyDocumented": partial,
        "limitedRecords": limited,
    }
    with open(reg_path, "w", encoding="utf-8") as f:
        json.dump(reg, f, indent=2)

    print(
        f"[Polity Enrichment Complete] {len(dossiers)} dossiers "
        f"(withExtract={reg['polityEnrichment']['withExtract']}, well={well}, partial={partial}, limited={limited})"
    )


if __name__ == "__main__":
    main()
