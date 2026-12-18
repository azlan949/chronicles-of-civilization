#!/usr/bin/env python3
"""
Step 5 Complete Expansion Pipeline for Chronicles of Civilization:
- Fills all 200 undossiered battles in wikidata-battles.json using Wikidata/Wikipedia + CDB90 + CDB13
- Enriches CDB90 battle narratives (610 battles) & CDB13 commanders into matching battle dossiers
- Repairs 31 wars missing belligerent participants and adds war summaries/outcomes from Wikipedia/Wikidata
- Expands supplemental-events.json with global verified Ancient-to-Modern historical milestones
- Expands ancient-places globally with Villages-to-Empire Assyrian sites & curated global UNESCO/archaeological sites
"""

from __future__ import annotations

import csv
import datetime as dt
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import defaultdict
from pathlib import Path
from typing import Any

from outcome_classifier import classify_battle_outcome, make_faction_id

PROJECT_ROOT = Path(__file__).resolve().parent.parent
WORKSPACE_ROOT = PROJECT_ROOT.parent
EXT_DIR = WORKSPACE_ROOT / "external-repos"
PUBLIC_DATA = PROJECT_ROOT / "public" / "data"
BATTLE_CACHE = EXT_DIR / "battle-enrichment-cache"
WAR_CACHE = EXT_DIR / "war-enrichment-cache"
BATTLE_CACHE.mkdir(parents=True, exist_ok=True)
WAR_CACHE.mkdir(parents=True, exist_ok=True)

USER_AGENT = "ChroniclesOfCivilization/2.2 (Historical Research Atlas; local cached pipeline)"
NUM_SHARDS = 16


def norm(s: str | None) -> str:
    if not s:
        return ""
    s = re.sub(r"\([^)]*\)", "", s.lower())
    return " ".join(re.sub(r"[^a-z0-9 ]+", " ", s).split())


def shard_for_qid(qid: str) -> int:
    digits = re.sub(r"\D", "", qid)
    return int(digits) % NUM_SHARDS if digits else 0


def fetch_json(url: str, retries: int = 3) -> dict[str, Any]:
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(req, timeout=22) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            if e.code in (400, 404):
                return {}
            if e.code in (429, 502, 503, 504) and attempt < retries - 1:
                time.sleep(2.0 * (attempt + 1))
                continue
            return {}
        except Exception:
            if attempt < retries - 1:
                time.sleep(1.5 * (attempt + 1))
                continue
            return {}
    return {}


def extract_qids(claims: dict[str, Any], prop: str, limit: int = 8) -> list[str]:
    out: list[str] = []
    for st in (claims.get(prop) or [])[:limit]:
        try:
            v = st["mainsnak"]["datavalue"]["value"]
            if isinstance(v, dict) and v.get("id"):
                out.append(v["id"])
        except Exception:
            continue
    return out


def astro_label(y: int | None) -> str:
    if y is None:
        return "Undated"
    return f"{abs(y) + 1} BCE" if y <= 0 else f"{y} CE"


def batch_wiki_extracts(titles: list[str], cache_file: Path) -> dict[str, Any]:
    cache: dict[str, Any] = json.load(open(cache_file, encoding="utf-8")) if cache_file.exists() else {}
    needed = [t for t in dict.fromkeys(titles) if t and not isinstance(cache.get(t), dict)]
    if needed:
        print(f"  Batch-fetching {len(needed)} Wikipedia abstracts -> {cache_file.name}", flush=True)
        for i in range(0, len(needed), 20):
            batch = needed[i : i + 20]
            url = (
                "https://en.wikipedia.org/w/api.php?action=query"
                f"&titles={urllib.parse.quote('|'.join(batch))}"
                "&prop=extracts|description|info&exintro=1&explaintext=1&redirects=1&inprop=url"
                "&format=json&formatversion=2"
            )
            data = fetch_json(url)
            qobj = data.get("query") or {}
            norm_map = {nm["to"]: nm["from"] for nm in (qobj.get("normalized") or [])}
            redir_map: dict[str, list[str]] = defaultdict(list)
            for rd in qobj.get("redirects") or []:
                redir_map[rd["to"]].append(norm_map.get(rd["from"], rd["from"]))
            for pg in qobj.get("pages") or []:
                if pg.get("missing") or not (pg.get("extract") or "").strip():
                    continue
                ft = pg.get("title") or ""
                entry = {
                    "title": ft,
                    "summary": (pg.get("description") or "").strip(),
                    "extract": (pg.get("extract") or "").strip()[:1100],
                    "url": pg.get("fullurl") or f"https://en.wikipedia.org/wiki/{urllib.parse.quote(ft.replace(' ', '_'))}",
                }
                for k in (ft, norm_map.get(ft, ""), *redir_map.get(ft, [])):
                    if k:
                        cache[k] = entry
            for t in batch:
                cache.setdefault(t, {"missing": True})
            time.sleep(0.15)
        with open(cache_file, "w", encoding="utf-8") as f:
            json.dump(cache, f)
    return cache


def enrich_battles_and_cdb() -> tuple[list[dict[str, Any]], dict[int, dict[str, Any]]]:
    wb_path = PUBLIC_DATA / "battles" / "wikidata-battles.json"
    doss_dir = PUBLIC_DATA / "battles" / "dossiers"
    wb: list[dict[str, Any]] = json.load(open(wb_path, encoding="utf-8"))
    shards: dict[int, dict[str, Any]] = {
        i: json.load(open(doss_dir / f"shard_{i:02d}.json", encoding="utf-8"))
        for i in range(NUM_SHARDS)
    }

    # 1. Load CDB90 narratives & CDB13 commanders
    cdb90_by_norm: dict[str, dict[str, str]] = {}
    cdb90_path = EXT_DIR / "CDB90" / "CDB90-main" / "data" / "flat" / "narratives.csv"
    if cdb90_path.exists():
        with open(cdb90_path, encoding="utf-8", errors="ignore") as f:
            for r in csv.DictReader(f):
                nm = norm(r.get("name"))
                if nm and r.get("narrative"):
                    cdb90_by_norm[nm] = r

    cdb13_cmds_by_norm: dict[str, list[dict[str, str]]] = defaultdict(list)
    cdb13_b_path = EXT_DIR / "cdb13_ml_analysis" / "data" / "battles.csv"
    cdb13_c_path = EXT_DIR / "cdb13_ml_analysis" / "data" / "commanders.csv"
    if cdb13_b_path.exists() and cdb13_c_path.exists():
        isq_to_bname: dict[str, str] = {}
        with open(cdb13_b_path, encoding="utf-8", errors="ignore") as f:
            for r in csv.DictReader(f):
                if r.get("isqno") and r.get("name"):
                    isq_to_bname[r["isqno"]] = norm(r["name"])
        with open(cdb13_c_path, encoding="utf-8", errors="ignore") as f:
            for r in csv.DictReader(f):
                bn = isq_to_bname.get(r.get("isqno") or "")
                if bn and r.get("commanders"):
                    cdb13_cmds_by_norm[bn].append(r)

    # 2. Fetch Wikidata + Wikipedia extracts for the ~200 battles lacking dossiers
    missing_b = [b for b in wb if not b.get("hasDossier") and b.get("qid")]
    print(f"[Battles] Enriching {len(missing_b)} battles lacking dossiers + CDB90/CDB13 merge...", flush=True)

    wd_extra_path = BATTLE_CACHE / "wikidata_undossiered.json"
    wd_extra: dict[str, Any] = json.load(open(wd_extra_path, encoding="utf-8")) if wd_extra_path.exists() else {}
    qids_needed = [b["qid"] for b in missing_b if b["qid"] not in wd_extra]
    ref_qids: set[str] = set()
    if qids_needed:
        for i in range(0, len(qids_needed), 50):
            chunk = qids_needed[i : i + 50]
            url = (
                "https://www.wikidata.org/w/api.php?action=wbgetentities"
                f"&ids={urllib.parse.quote('|'.join(chunk))}"
                "&props=labels|descriptions|claims|sitelinks&sitefilter=enwiki&languages=en&format=json"
            )
            ents = fetch_json(url).get("entities") or {}
            for q, ent in ents.items():
                claims = ent.get("claims") or {}
                parts = extract_qids(claims, "P710", 8)
                wins = extract_qids(claims, "P1346", 4)
                wars = extract_qids(claims, "P361", 2)
                for rq in parts + wins + wars:
                    ref_qids.add(rq)
                wd_extra[q] = {
                    "desc": (ent.get("descriptions") or {}).get("en", {}).get("value"),
                    "enwiki": ((ent.get("sitelinks") or {}).get("enwiki") or {}).get("title"),
                    "parts": parts,
                    "wins": wins,
                    "wars": wars,
                }
            time.sleep(0.15)
        with open(wd_extra_path, "w", encoding="utf-8") as f:
            json.dump(wd_extra, f)

    lbl_path = BATTLE_CACHE / "wikidata_limited_labels.json"
    lbl_cache: dict[str, str] = json.load(open(lbl_path, encoding="utf-8")) if lbl_path.exists() else {}
    ref_missing = [q for q in ref_qids if q not in lbl_cache]
    if ref_missing:
        for i in range(0, len(ref_missing), 50):
            chunk = ref_missing[i : i + 50]
            url = f"https://www.wikidata.org/w/api.php?action=wbgetentities&ids={urllib.parse.quote('|'.join(chunk))}&props=labels&languages=en&format=json"
            for q, ent in (fetch_json(url).get("entities") or {}).items():
                lbl = (ent.get("labels") or {}).get("en", {}).get("value")
                if lbl:
                    lbl_cache[q] = lbl
            time.sleep(0.12)
        with open(lbl_path, "w", encoding="utf-8") as f:
            json.dump(lbl_cache, f)

    wiki_titles = [
        (wd_extra.get(b["qid"]) or {}).get("enwiki") or b.get("wikipediaTitle") or b.get("name")
        for b in missing_b
    ]
    wiki_extra = batch_wiki_extracts(wiki_titles, BATTLE_CACHE / "wiki_undossiered.json")

    created_dossiers = 0
    cdb_enriched = 0
    for b in wb:
        qid = b.get("qid") or ""
        if not qid:
            continue
        sh_id = shard_for_qid(qid)
        dossier = shards[sh_id].get(qid)
        b_norm = norm(b.get("name"))
        b_short_norm = norm(re.sub(r"^(battle|siege|capture|fall|destruction)\s+of\s+(the\s+)?", "", b.get("name") or "", flags=re.I))

        if not dossier:
            we = wd_extra.get(qid) or {}
            wtitle = we.get("enwiki") or b.get("wikipediaTitle") or b.get("name")
            wk = wiki_extra.get(wtitle) if isinstance(wiki_extra.get(wtitle), dict) else None
            if wk and wk.get("missing"):
                wk = None

            parts = [lbl_cache[q] for q in (we.get("parts") or []) if q in lbl_cache]
            wins = [lbl_cache[q] for q in (we.get("wins") or []) if q in lbl_cache]
            wars = [lbl_cache[q] for q in (we.get("wars") or []) if q in lbl_cache]
            war_name = b.get("war") or b.get("conflict") or (wars[0] if wars else None)

            sides = []
            for idx, pname in enumerate(parts):
                sides.append(
                    {
                        "sideKey": f"side_{idx + 1}",
                        "factionId": make_faction_id(pname),
                        "polityName": pname,
                        "commanders": [],
                        "allies": [],
                        "militaryComposition": [],
                    }
                )

            outcome_text = f"{wins[0]} victory" if wins else (b.get("outcomeSummary") or "Outcome not recorded")
            win_id = make_faction_id(wins[0]) if wins else None
            loss_name = next((p for p in parts if p not in wins), None)
            loss_id = make_faction_id(loss_name) if loss_name and wins else None

            narratives = {}
            if wk and wk.get("extract"):
                narratives["battleNarrative"] = wk["extract"]
            elif we.get("desc"):
                narratives["battleNarrative"] = f"{b['name']} ({b.get('yearText') or astro_label(b.get('year'))}): {we['desc']}."

            comp_level = (
                "Well Documented"
                if (narratives.get("battleNarrative") and len(sides) >= 2 and wins)
                else "Partially Documented"
                if (narratives.get("battleNarrative") or len(sides) >= 1)
                else "Limited Historical Records"
            )

            sources = [
                {
                    "title": f"Wikidata Entity ({qid})",
                    "url": f"https://www.wikidata.org/wiki/{qid}",
                    "license": "CC0 1.0",
                    "type": "wikidata",
                }
            ]
            if wk and wk.get("url"):
                sources.append(
                    {
                        "title": f"Wikipedia — {wk.get('title') or wtitle}",
                        "url": wk["url"],
                        "license": "CC BY-SA 4.0",
                        "type": "encyclopedia",
                    }
                )

            dossier = {
                "id": b["id"],
                "qid": qid,
                "name": b["name"],
                "dateString": b.get("yearText") or astro_label(b.get("year")),
                "datePrecision": "approximate" if (b.get("year") or 0) < 0 else "documented",
                "year": b["year"],
                "period": b.get("era") or "History",
                "locationName": b.get("location") or b.get("country") or b.get("continent") or "Location documented in Wikidata",
                "coordinates": b["coordinates"],
                "coordFrom": b.get("coordFrom") or "wikidata",
                "historicalRegion": b.get("continent"),
                "presentDayCountry": b.get("country"),
                "associatedWarName": war_name,
                "atSea": bool(b.get("atSea")),
                "kind": b.get("kind") or "Battle",
                "sides": sides,
                "outcome": {
                    "classification": "victory" if wins else "unknown",
                    "outcomeValue": "Victory" if wins else "Undetermined",
                    "winningSide": wins[0] if wins else None,
                    "defeatedSide": loss_name if wins else None,
                    "winningSideId": win_id,
                    "losingSideId": loss_id,
                    "summary": outcome_text,
                    "disputed": False,
                    "verificationStatus": "corroborated" if (wk and wins) else "single_source",
                },
                "casualtiesSummary": None,
                "casualtiesHigh": b.get("casualtiesHigh"),
                "narratives": narratives,
                "sources": sources,
                "completenessLevel": comp_level,
                "confidence": "medium" if wk else "low",
                "lastUpdated": dt.date.today().isoformat(),
            }
            shards[sh_id][qid] = dossier
            b["hasDossier"] = True
            b["completenessLevel"] = comp_level
            if war_name and not b.get("war"):
                b["war"] = war_name
            if wins and not b.get("winningSide"):
                b["winningSide"] = wins[0]
                b["winningSideId"] = win_id
                b["defeatedSide"] = loss_name
                b["losingSideId"] = loss_id
                b["outcomeValue"] = "Victory"
                b["outcomeSummary"] = outcome_text
            created_dossiers += 1

        # Enrich matching CDB90 narrative / CDB13 commanders when thin
        cdb_rec = cdb90_by_norm.get(b_short_norm) or cdb90_by_norm.get(b_norm)
        if cdb_rec and dossier:
            narrs = dossier.setdefault("narratives", {})
            changed = False
            if not narrs.get("battleNarrative") and cdb_rec.get("narrative"):
                narrs["battleNarrative"] = cdb_rec["narrative"][:1400]
                changed = True
            if not narrs.get("significance") and cdb_rec.get("significance"):
                narrs["significance"] = cdb_rec["significance"][:700]
                changed = True
            if changed:
                if not any("CDB90" in (s.get("title") or "") for s in (dossier.get("sources") or [])):
                    dossier.setdefault("sources", []).append(
                        {
                            "title": f"CDB90 US Army CAA ({cdb_rec.get('document') or 'CAA-SR-84-6'}) — {cdb_rec.get('sources') or 'Historical Compendium'}",
                            "url": "https://github.com/jrnold/CDB90",
                            "license": "CC0 1.0",
                            "type": "dataset",
                        }
                    )
                cdb_enriched += 1

        cdb_cmds = cdb13_cmds_by_norm.get(b_short_norm) or cdb13_cmds_by_norm.get(b_norm)
        if cdb_cmds and dossier and dossier.get("sides"):
            for side in dossier["sides"]:
                if side.get("commanders"):
                    continue
                sname = norm(side.get("polityName"))
                for cr in cdb_cmds:
                    aname = norm(cr.get("cdb13_actors"))
                    if sname and aname and (sname in aname or aname in sname):
                        cname = (cr.get("commanders") or "").strip().title()
                        if cname:
                            side.setdefault("commanders", []).append(
                                {"name": cname, "polityName": side["polityName"]}
                            )

    for i, sd in shards.items():
        with open(doss_dir / f"shard_{i:02d}.json", "w", encoding="utf-8") as f:
            json.dump(sd, f, separators=(",", ":"))
    with open(wb_path, "w", encoding="utf-8") as f:
        json.dump(wb, f, separators=(",", ":"))

    audit = {
        "generatedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
        "totalBattles": len(wb),
        "withDossiers": sum(1 for b in wb if b.get("hasDossier")),
        "wellDocumented": sum(1 for b in wb if b.get("completenessLevel") == "Well Documented"),
        "partiallyDocumented": sum(1 for b in wb if b.get("completenessLevel") == "Partially Documented"),
        "limitedHistoricalRecords": sum(1 for b in wb if b.get("completenessLevel") == "Limited Historical Records"),
        "byOutcomeValue": {},
    }
    for b in wb:
        ov = b.get("outcomeValue") or "Undetermined"
        audit["byOutcomeValue"][ov] = audit["byOutcomeValue"].get(ov, 0) + 1
    with open(PUBLIC_DATA / "battles" / "completeness-audit.json", "w", encoding="utf-8") as f:
        json.dump(audit, f, indent=2)

    print(f"[Battles Done] created={created_dossiers}, cdbEnriched={cdb_enriched}, totalWithDossiers={audit['withDossiers']}/{len(wb)}", flush=True)
    return wb, shards


def enrich_wars_catalog(wb: list[dict[str, Any]], shards: dict[int, dict[str, Any]]) -> None:
    wars_path = PUBLIC_DATA / "wars" / "enriched-wars.json"
    wars: list[dict[str, Any]] = json.load(open(wars_path, encoding="utf-8"))
    b_by_id = {b["id"]: b for b in wb}

    # Fetch Wikipedia summaries for top 500 historical wars without descriptions yet
    need_desc_titles = [
        w["name"]
        for w in sorted(wars, key=lambda x: -(x.get("battleCount") or 0))[:600]
        if not w.get("description")
    ]
    w_wiki = batch_wiki_extracts(need_desc_titles, WAR_CACHE / "wiki_wars.json")

    fixed_participants = 0
    added_descriptions = 0
    for w in wars:
        if not w.get("participants"):
            inferred: dict[str, dict[str, Any]] = {}
            for bid in (w.get("battleIds") or [])[:15]:
                b = b_by_id.get(bid)
                if not b or not b.get("qid"):
                    continue
                d = shards[shard_for_qid(b["qid"])].get(b["qid"])
                for s in (d or {}).get("sides") or []:
                    pn = s.get("polityName")
                    if pn and norm(pn) not in inferred:
                        inferred[norm(pn)] = {"name": pn, "side": s.get("sideKey") or "Belligerent", "role": "Battle-linked belligerent"}
            if inferred:
                w["participants"] = list(inferred.values())[:10]
                fixed_participants += 1

        if not w.get("description"):
            wk = w_wiki.get(w["name"])
            if isinstance(wk, dict) and wk.get("extract"):
                w["description"] = wk["extract"]
                if wk.get("url"):
                    w["wikipediaUrl"] = wk["url"]
                added_descriptions += 1

    with open(wars_path, "w", encoding="utf-8") as f:
        json.dump(wars, f, separators=(",", ":"))
    print(f"[Wars Done] fixedParticipants={fixed_participants}, addedDescriptions={added_descriptions}, totalWars={len(wars)}", flush=True)


def expand_global_events() -> None:
    ev_path = PUBLIC_DATA / "events" / "supplemental-events.json"
    existing: list[dict[str, Any]] = json.load(open(ev_path, encoding="utf-8"))
    by_key = {(norm(e.get("name")), int(e.get("year") or 0)): e for e in existing}

    CURATED_GLOBAL_ANCIENT_EVENTS = [
        {"id": "ev_cuneiform_uruk", "name": "Emergence of Archaic Cuneiform Accounting (Uruk)", "year": -3199, "dateString": "c. 3200 BCE", "locationName": "Uruk, Southern Mesopotamia", "coordinates": [31.324, 45.636], "category": "Cultural & Writing", "description": "Proto-cuneiform clay tablets at Uruk record rations, livestock, and temple administration — among the earliest surviving writing systems in human history.", "sources": ["OpenStax World History Vol. 1", "British Museum"]},
        {"id": "ev_egypt_unification", "name": "Early Dynastic Unification of Upper & Lower Egypt", "year": -3099, "dateString": "c. 3100 BCE", "locationName": "Hierakonpolis / Memphis, Egypt", "coordinates": [29.844, 31.250], "category": "Political Foundation", "description": "Commemorated on the Narmer Palette, unified rule along the Nile initiated the First Dynasty and centralized irrigation and royal administration.", "sources": ["The Oxford History of Ancient Egypt"]},
        {"id": "ev_caral_urban", "name": "Monumental Urban Construction at Caral-Supe", "year": -2599, "dateString": "c. 2600 BCE", "locationName": "Supe Valley, Peru", "coordinates": [-10.893, -77.520], "category": "Urbanization", "description": "The Norte Chico (Caral-Supe) civilization erected sunken circular plazas and platform mounds contemporaneous with Old Kingdom pyramids without pottery.", "sources": ["Shady Solís et al., Science (2001)", "UNESCO World Heritage Centre"]},
        {"id": "ev_indus_mature_phase", "name": "Mature Urban Grid Planning at Mohenjo-daro & Harappa", "year": -2499, "dateString": "c. 2500 BCE", "locationName": "Mohenjo-daro, Sindh", "coordinates": [27.329, 68.138], "category": "Urban Engineering", "description": "Standardized baked bricks, covered street drainage, Great Bath water management, and standardized weights flourished across the Indus Basin.", "sources": ["Possehl, The Indus Civilization", "UNESCO World Heritage"]},
        {"id": "ev_sargon_akkad", "name": "Unification of Mesopotamia under Sargon of Akkad", "year": -2333, "dateString": "c. 2334 BCE", "locationName": "Akkad, Mesopotamia", "coordinates": [33.100, 44.300], "category": "Imperial Conquest", "description": "Sargon of Akkad unified Sumerian city-states into the earliest documented multi-ethnic territorial empire stretching toward Syria and Elam.", "sources": ["Van De Mieroop, A History of the Ancient Near East"]},
        {"id": "ev_code_hammurabi", "name": "Promulgation of the Code of Hammurabi", "year": -1749, "dateString": "c. 1750 BCE", "locationName": "Babylon (Stele later moved to Susa)", "coordinates": [32.536, 44.420], "category": "Law & Governance", "description": "King Hammurabi of Babylon inscribed 282 legal provisions on a basalt stele regulating contracts, property, family law, and scaled penalties.", "sources": ["Louvre Museum", "Roth, Law Collections from Mesopotamia"]},
        {"id": "ev_kadesh_treaty", "name": "Egyptian-Hittite Eternal Peace Treaty (Kadesh Accord)", "year": -1258, "dateString": "c. 1259 BCE", "locationName": "Pi-Ramesses & Hattusa", "coordinates": [34.558, 36.520], "category": "Diplomacy", "description": "Concluded between Ramesses II and Hattusili III following decades of Syrian rivalry, preserving the earliest surviving bilateral international peace treaty.", "sources": ["Istanbul Archaeology Museum", "UNESCO Memory of the World"]},
        {"id": "ev_oracle_bones_yinxu", "name": "Royal Oracle Bone Inscriptions at Yinxu (Late Shang)", "year": -1249, "dateString": "c. 1250 BCE", "locationName": "Yinxu (Anyang), China", "coordinates": [36.121, 114.324], "category": "Cultural & Writing", "description": "Ox scapulae and turtle plastrons inscribed for royal divination document early Chinese script, astronomical observations, and Shang genealogy.", "sources": ["UNESCO World Heritage", "Keightley, Sources of Shang History"]},
        {"id": "ev_zhou_mandate", "name": "Battle of Muye & Zhou Doctrine of the Mandate of Heaven", "year": -1045, "dateString": "c. 1046 BCE", "locationName": "Muye / Haojing, China", "coordinates": [35.430, 114.150], "category": "Political Reform", "description": "The Western Zhou overthrew the Shang dynasty and articulated Tianming (Mandate of Heaven), tying political legitimacy to moral governance.", "sources": ["Cambridge History of Ancient China"]},
        {"id": "ev_aksum_ezana", "name": "King Ezana Adopts Christianity in Aksum & Mints Ge'ez Stelae", "year": 335, "dateString": "c. 330–340 CE", "locationName": "Aksum, Tigray", "coordinates": [14.131, 38.719], "category": "Religious Transition", "description": "Aksumite coinage transitioned from solar disc-and-crescent to cross emblems as Aksum became one of the earliest kingdoms in Africa to adopt Christianity.", "sources": ["Phillipson, Foundations of an African Civilisation"]},
        {"id": "ev_mali_kurukan_fuga", "name": "Mandinka Assembly at Kangaba & Founding of the Mali Empire", "year": 1236, "dateString": "c. 1235–1236 CE", "locationName": "Kangaba / Niani, Mali", "coordinates": [11.930, -8.420], "category": "Political Foundation", "description": "Following victory over Sosso, Sundiata Keita convened federated clans at Kangaba (traditionally associated with the Kouroukan Fouga charter).", "sources": ["Niane, Sundiata; UNESCO Intangible Heritage"]},
        {"id": "ev_zimbabwe_enclosure", "name": "Expansion of the Great Zimbabwe Dry-Stone Capital", "year": 1250, "dateString": "c. 1250–1450 CE", "locationName": "Masvingo, Zimbabwe", "coordinates": [-20.268, 30.933], "category": "Architecture & Trade", "description": "Granite dry-stone Great Enclosure walls anchored an inland trading polity exchanging gold and ivory via Kilwa into the Indian Ocean network.", "sources": ["UNESCO World Heritage", "Pikirayi, The Zimbabwe Culture"]},
        {"id": "ev_angkor_yasodharapura", "name": "Founding of Angkor Kingdom by Jayavarman II", "year": 802, "dateString": "802 CE", "locationName": "Phnom Kulen / Angkor, Cambodia", "coordinates": [13.567, 104.100], "category": "Political Foundation", "description": "Royal consecration on Mount Mahendraparvata inaugurated the centralized Khmer Empire and its hydraulic baray reservoir architecture.", "sources": ["Higham, The Civilization of Angkor"]},
        {"id": "ev_hangul_proclaimed", "name": "Promulgation of Hunminjeongeum (Hangul Alphabet) in Joseon", "year": 1446, "dateString": "1446 CE", "locationName": "Hanseong (Seoul), Korea", "coordinates": [37.566, 126.978], "category": "Cultural & Writing", "description": "King Sejong the Great promulgated a phonetic featural script designed to spread literacy across Korean society alongside classical Chinese.", "sources": ["UNESCO Memory of the World"]},
    ]
    for ev in CURATED_GLOBAL_ANCIENT_EVENTS:
        k = (norm(ev["name"]), ev["year"])
        if k not in by_key:
            by_key[k] = ev

    # Add dated events from Chronology of Civilizations (concise global coverage)
    coc_p = EXT_DIR / "chronology-of-civilizations" / "entries.json"
    if coc_p.exists():
        raw_c = json.load(open(coc_p, encoding="utf-8"))
        rows = raw_c.get("rows") if isinstance(raw_c, dict) else raw_c
        for row in rows:
            yr = row.get("start_year")
            title = (row.get("name") or "").strip()
            summ = (row.get("summary") or "").strip()
            if yr is None or not title or len(summ) < 40:
                continue
            k = (norm(title), int(yr))
            if k in by_key:
                continue
            region_coords = {
                "Middle East": [32.5, 44.4],
                "East Asia": [34.3, 109.0],
                "South Asia": [25.6, 85.1],
                "Europe": [41.9, 12.5],
                "Africa": [18.0, 30.0],
                "Americas": [19.4, -99.1],
            }.get(row.get("region") or "", [25.0, 45.0])
            by_key[k] = {
                "id": f"coc_{row.get('id') or len(by_key)}",
                "name": f"Rise of {title}" if row.get("type") == "civ" else title,
                "year": int(yr),
                "dateString": row.get("dates_text") or astro_label(int(yr)),
                "locationName": row.get("region") or "World",
                "coordinates": region_coords,
                "category": "Historical Epoch",
                "description": summ,
                "sources": ["Chronology of Civilizations (CC BY 4.0)"],
            }
            if len(by_key) >= 340:
                break

    merged = sorted(by_key.values(), key=lambda x: int(x.get("year") or 0))
    with open(ev_path, "w", encoding="utf-8") as f:
        json.dump(merged, f, separators=(",", ":"))
    print(f"[Events Done] expanded supplemental-events.json to {len(merged)} events", flush=True)


def expand_global_places() -> None:
    idx_path = PUBLIC_DATA / "ancient-places" / "places-index.json"
    look_path = PUBLIC_DATA / "ancient-places" / "places-lookup.json"
    geo_path = PUBLIC_DATA / "ancient-places" / "places.geojson"
    maj_path = PUBLIC_DATA / "ancient-places" / "places-major.geojson"

    places_idx = json.load(open(idx_path, encoding="utf-8"))
    places_lookup = json.load(open(look_path, encoding="utf-8"))
    places_geo = json.load(open(geo_path, encoding="utf-8"))
    places_maj = json.load(open(maj_path, encoding="utf-8"))

    existing_norm = {norm(p.get("title")) for p in places_idx}
    added_records: list[dict[str, Any]] = []

    # 1. Global UNESCO / Academic ancient places outside core Mediterranean Pleiades concentration
    GLOBAL_ANCIENT_SITES = [
        {"id": "global_caral", "title": "Caral-Supe Sacred City", "placeTypes": ["archaeological-site", "settlement"], "coordinates": [-10.893, -77.520], "minYear": -3000, "maxYear": -1800, "description": "Oldest known urban center in the Americas (Norte Chico / Caral civilization), noted for pyramidal platform mounds, circular sunken plazas, and bone flutes.", "provenance": "UNESCO World Heritage Centre / Shady Solís", "source": "UNESCO World Heritage", "license": "CC BY-SA 3.0"},
        {"id": "global_mohenjo", "title": "Mohenjo-daro", "placeTypes": ["settlement", "archaeological-site"], "coordinates": [27.329, 68.138], "minYear": -2500, "maxYear": -1900, "description": "Major urban metropolis of the Bronze Age Indus Valley Civilization featuring grid streets, brick drainage, the Great Bath, and granary complexes.", "provenance": "UNESCO World Heritage #138", "source": "Archaeological Survey & UNESCO", "license": "CC BY-SA 3.0"},
        {"id": "global_harappa", "title": "Harappa", "placeTypes": ["settlement", "archaeological-site"], "coordinates": [30.629, 72.866], "minYear": -2600, "maxYear": -1900, "description": "Type site of the Harappan / Indus Valley Civilization in Punjab with fortified citadel mounds and Indus script seal impressions.", "provenance": "Harappa Archaeological Research Project", "source": "Academic Excavation Record", "license": "CC BY 4.0"},
        {"id": "global_dholavira", "title": "Dholavira (Kotada Timba)", "placeTypes": ["settlement", "archaeological-site"], "coordinates": [23.886, 70.212], "minYear": -3000, "maxYear": -1500, "description": "Southern Harappan city on Khadir Bet island featuring monumental stepped stone water reservoirs and a ten-character signboard inscription.", "provenance": "UNESCO World Heritage #1645", "source": "UNESCO / ASI", "license": "CC BY-SA 3.0"},
        {"id": "global_yinxu", "title": "Yinxu (Anyang)", "placeTypes": ["archaeological-site", "settlement"], "coordinates": [36.121, 114.324], "minYear": -1300, "maxYear": -1046, "description": "Last royal seat of the Late Shang dynasty; over 100,000 inscribed oracle bones and the intact tomb of Fu Hao were excavated here.", "provenance": "UNESCO World Heritage #1114", "source": "Chinese Academy of Social Sciences", "license": "CC BY-SA 3.0"},
        {"id": "global_sanxingdui", "title": "Sanxingdui", "placeTypes": ["archaeological-site"], "coordinates": [30.992, 104.197], "minYear": -2000, "maxYear": -1100, "description": "Bronze Age Shu culture archaeological site in Sichuan renowned for life-size bronze human masks, jade blades, and ritual pits.", "provenance": "Sichuan Provincial Archaeology", "source": "Academic Archaeological Record", "license": "CC BY 4.0"},
        {"id": "global_kerma", "title": "Kerma (Doukki Gel & Western Deffufa)", "placeTypes": ["archaeological-site", "settlement"], "coordinates": [19.601, 30.410], "minYear": -2500, "maxYear": -1500, "description": "Heart of Upper Nubia’s Kerma Kingdom near the Third Cataract of the Nile, featuring colossal mudbrick Deffufa temples.", "provenance": "Swiss Archaeological Mission at Kerma", "source": "Academic Excavation Record", "license": "CC BY 4.0"},
        {"id": "global_meroe", "title": "Meroë Pyramids & Royal City", "placeTypes": ["archaeological-site", "settlement"], "coordinates": [16.938, 33.748], "minYear": -750, "maxYear": 350, "description": "Southern seat of the Kingdom of Kush along the Nile, famed for steep sandstone royal pyramids and major ancient African iron smelting.", "provenance": "UNESCO World Heritage #1336", "source": "UNESCO World Heritage", "license": "CC BY-SA 3.0"},
        {"id": "global_aksum", "title": "Aksum Stelae Field & Ancient City", "placeTypes": ["settlement", "archaeological-site"], "coordinates": [14.131, 38.719], "minYear": 100, "maxYear": 940, "description": "Heart of the Kingdom of Aksum linking Mediterranean, Red Sea, and Ethiopian highlands trade; renowned for monolithic carved granite stelae.", "provenance": "UNESCO World Heritage #15", "source": "UNESCO World Heritage", "license": "CC BY-SA 3.0"},
        {"id": "global_great_zimbabwe", "title": "Great Zimbabwe Monument", "placeTypes": ["archaeological-site", "fort"], "coordinates": [-20.268, 30.933], "minYear": 1100, "maxYear": 1450, "description": "Dry-stone granite enclosures of the medieval Zimbabwe Kingdom spanning Hill Complex and Great Enclosure (12th–15th centuries CE).", "provenance": "UNESCO World Heritage #364", "source": "UNESCO World Heritage", "license": "CC BY-SA 3.0"},
        {"id": "global_jenne_jeno", "title": "Djenné-Djenno", "placeTypes": ["archaeological-site", "settlement"], "coordinates": [13.890, -4.540], "minYear": -250, "maxYear": 1400, "description": "Among the oldest urbanized settlements in West Africa across the Inland Niger Delta prior to Islamic expansion.", "provenance": "UNESCO World Heritage #116", "source": "McIntosh Archaeological Survey", "license": "CC BY-SA 3.0"},
        {"id": "global_teotihuacan", "title": "Teotihuacan", "placeTypes": ["settlement", "archaeological-site"], "coordinates": [19.692, -98.843], "minYear": -100, "maxYear": 650, "description": "Classic Mesoamerican urban metropolis housing Pyramids of the Sun and Moon along the Avenue of the Dead, peaking over 100,000 inhabitants.", "provenance": "UNESCO World Heritage #414", "source": "INAH / UNESCO", "license": "CC BY-SA 3.0"},
        {"id": "global_tikal", "title": "Tikal (Yax Mutal)", "placeTypes": ["settlement", "archaeological-site"], "coordinates": [17.222, -89.623], "minYear": -400, "maxYear": 900, "description": "Major Classic Lowland Maya city-state in the Petén Basin with soaring limestone pyramid-temples and carved dynastic stelae.", "provenance": "UNESCO World Heritage #64", "source": "UNESCO / FAMSI", "license": "CC BY-SA 3.0"},
        {"id": "global_monte_alban", "title": "Monte Albán", "placeTypes": ["settlement", "archaeological-site"], "coordinates": [17.044, -96.768], "minYear": -500, "maxYear": 850, "description": "Ceremonial and political center of the Zapotec civilization above Oaxaca Valley featuring Danzantes carved reliefs and ballcourts.", "provenance": "UNESCO World Heritage #415", "source": "UNESCO / INAH", "license": "CC BY-SA 3.0"},
        {"id": "global_tiwanaku", "title": "Tiwanaku", "placeTypes": ["archaeological-site", "temple"], "coordinates": [-16.555, -68.673], "minYear": 300, "maxYear": 1000, "description": "High-altitude Altiplano ceremonial center near Lake Titicaca featuring Kalasasaya temple, Gate of the Sun, and raised-field agriculture.", "provenance": "UNESCO World Heritage #567", "source": "UNESCO World Heritage", "license": "CC BY-SA 3.0"},
        {"id": "global_cahokia", "title": "Cahokia Mounds", "placeTypes": ["settlement", "archaeological-site"], "coordinates": [38.655, -90.062], "minYear": 1050, "maxYear": 1350, "description": "Largest Pre-Columbian settlement north of Mexico (Mississippian culture), centered on Monks Mound and astronomical Woodhenge circles.", "provenance": "UNESCO World Heritage #198", "source": "UNESCO World Heritage", "license": "CC BY-SA 3.0"},
        {"id": "global_angkor", "title": "Angkor Archaeological Park", "placeTypes": ["settlement", "temple", "archaeological-site"], "coordinates": [13.412, 103.867], "minYear": 802, "maxYear": 1431, "description": "Expansive hydraulic metropolis of the Khmer Empire encompassing Angkor Wat, Angkor Thom, and vast reservoir barays.", "provenance": "UNESCO World Heritage #668", "source": "APSARA / UNESCO", "license": "CC BY-SA 3.0"},
        {"id": "global_borobudur", "title": "Borobudur Monument", "placeTypes": ["temple", "archaeological-site"], "coordinates": [-7.608, 110.204], "minYear": 760, "maxYear": 830, "description": "Monumental Shailendra Dynasty Buddhist stepped sanctuary in Central Java adorned with over 2,600 narrative stone relief panels.", "provenance": "UNESCO World Heritage #592", "source": "UNESCO World Heritage", "license": "CC BY-SA 3.0"},
        {"id": "global_oceo", "title": "Óc Eo Archaeological Complex", "placeTypes": ["port", "archaeological-site"], "coordinates": [10.252, 105.151], "minYear": 50, "maxYear": 550, "description": "Maritime trading port of the Funan polity in the Mekong Delta where Roman Antoninus Pius coins, Indian seals, and gold jewelry were excavated.", "provenance": "Malleret Archaeological Reports", "source": "Academic Excavation Record", "license": "CC BY 4.0"},
        {"id": "global_gyeongju", "title": "Gyeongju (Seorabeol)", "placeTypes": ["settlement", "archaeological-site"], "coordinates": [35.835, 129.219], "minYear": -57, "maxYear": 935, "description": "Historic capital seat of the Silla Kingdom in southeastern Korea noted for royal tumuli, Cheomseongdae observatory, and Bulguksa.", "provenance": "UNESCO World Heritage #976", "source": "UNESCO World Heritage", "license": "CC BY-SA 3.0"},
        {"id": "global_nan_madol", "title": "Nan Madol Basalt Islets", "placeTypes": ["archaeological-site", "temple"], "coordinates": [6.845, 158.335], "minYear": 1200, "maxYear": 1500, "description": "Ceremonial megalithic archipelago of artificial basalt-log islets off Pohnpei constructed under the Saudeleur Dynasty of Micronesia.", "provenance": "UNESCO World Heritage #1503", "source": "UNESCO World Heritage", "license": "CC BY-SA 3.0"},
        {"id": "global_teouma", "title": "Teouma Lapita Settlement & Cemetery", "placeTypes": ["archaeological-site"], "coordinates": [-17.785, 168.383], "minYear": -1100, "maxYear": -900, "description": "Keystone Lapita cultural complex site in Vanuatu yielding dentate-stamped pottery pivotal to Pacific seafaring expansion.", "provenance": "Bedford & Spriggs Excavations (ANU)", "source": "Australian National University", "license": "CC BY 4.0"},
        {"id": "global_samarkand_afrasiyab", "title": "Afrasiab (Ancient Samarkand / Marakanda)", "placeTypes": ["settlement", "archaeological-site"], "coordinates": [39.669, 66.993], "minYear": -600, "maxYear": 1220, "description": "Sogdian Silk Road metropolis of Transoxiana famed for painted royal ambassador murals and fortified mudbrick ramparts.", "provenance": "UNESCO World Heritage #603", "source": "UNESCO / Uzbek Academy of Sciences", "license": "CC BY-SA 3.0"},
        {"id": "global_merv", "title": "Ancient Merv (Erk Kala & Gyaur Kala)", "placeTypes": ["settlement", "archaeological-site"], "coordinates": [37.662, 62.192], "minYear": -500, "maxYear": 1221, "description": "Major Silk Road oasis city of Margiana spanning Achaemenid, Seleucid, Parthian, Sasanian, and Seljuk imperial strata.", "provenance": "UNESCO World Heritage #886", "source": "International Merv Project", "license": "CC BY-SA 3.0"},
    ]

    for gp in GLOBAL_ANCIENT_SITES:
        if norm(gp["title"]) in existing_norm:
            continue
        existing_norm.add(norm(gp["title"]))
        rec = {
            **gp,
            "altNames": [],
            "locationPrecision": "precise",
            "importance": 42,
            "connections": [],
        }
        added_records.append(rec)

    # 2. Sample up to 120 top named historical Near Eastern sites from Villages-to-Empire dataset
    v_path = EXT_DIR / "villages-to-empire-dataset" / "dataset" / "archaeo_sites.csv"
    if v_path.exists():
        v_count = 0
        with open(v_path, encoding="utf-8", errors="ignore") as f:
            for row in csv.DictReader(f):
                if v_count >= 120:
                    break
                name = (row.get("AncientName") or row.get("Name") or "").strip()
                if not name or len(name) < 4 or re.match(r"^(Elevation|Site|Point|Tell\s*\d+|No\.?\s*\d+)", name, re.I):
                    continue
                if norm(name) in existing_norm:
                    continue
                try:
                    lat = float(row.get("Latitude") or "")
                    lng = float(row.get("Longitude") or "")
                except ValueError:
                    continue
                if not (-90 <= lat <= 90 and -180 <= lng <= 180):
                    continue
                sy = int(float(row["StartDate"])) if (row.get("StartDate") or "").lstrip("-").isdigit() else None
                ey = int(float(row["EndDate"])) if (row.get("EndDate") or "").lstrip("-").isdigit() else None
                existing_norm.add(norm(name))
                pid = f"vte_{len(added_records)}_{re.sub(r'[^a-z0-9]+', '_', name.lower())[:24]}"
                rec = {
                    "id": pid,
                    "title": name,
                    "altNames": [{"name": row["Name"]}] if row.get("AncientName") and row.get("Name") and row["Name"] != name else [],
                    "placeTypes": [norm(row.get("Type")) or "archaeological-site", "settlement"],
                    "coordinates": [round(lat, 5), round(lng, 5)],
                    "locationPrecision": "precise" if row.get("LocQual") == "A" else "rough",
                    "minYear": sy,
                    "maxYear": ey,
                    "description": f"{row.get('Period') or 'Ancient'} {(row.get('Type') or 'archaeological site').lower()} in {row.get('Region') or 'the Near East'} ({row.get('Morphology') or 'surveyed site'}; source: {row.get('Source') or 'Villages-to-Empire'}).",
                    "provenance": f"{row.get('Source') or 'Villages-to-Empire Dataset'} ({row.get('Region') or ''})".strip(),
                    "source": "Villages-to-Empire Archaeological Dataset (University of Turin)",
                    "license": "CC BY 4.0",
                    "importance": 20,
                    "connections": [],
                }
                added_records.append(rec)
                v_count += 1

    for rec in added_records:
        places_idx.append(rec)
        places_lookup[rec["id"]] = rec
        feat = {
            "type": "Feature",
            "properties": {
                "id": rec["id"],
                "title": rec["title"],
                "placeTypes": ",".join(rec["placeTypes"]),
                "minYear": rec.get("minYear"),
                "maxYear": rec.get("maxYear"),
                "locationPrecision": rec["locationPrecision"],
                "importance": rec["importance"],
            },
            "geometry": {"type": "Point", "coordinates": [rec["coordinates"][1], rec["coordinates"][0]]},
        }
        places_geo.setdefault("features", []).append(feat)
        if rec["id"].startswith("global_"):
            places_maj.setdefault("features", []).append(feat)

    with open(idx_path, "w", encoding="utf-8") as f:
        json.dump(places_idx, f, separators=(",", ":"))
    with open(look_path, "w", encoding="utf-8") as f:
        json.dump(places_lookup, f, separators=(",", ":"))
    with open(geo_path, "w", encoding="utf-8") as f:
        json.dump(places_geo, f, separators=(",", ":"))
    with open(maj_path, "w", encoding="utf-8") as f:
        json.dump(places_maj, f, separators=(",", ":"))

    print(f"[Places Done] added {len(added_records)} global & Assyrian sites -> places-index={len(places_idx)}, lookup={len(places_lookup)}", flush=True)


def main() -> None:
    wb, shards = enrich_battles_and_cdb()
    enrich_wars_catalog(wb, shards)
    expand_global_events()
    expand_global_places()


if __name__ == "__main__":
    main()
