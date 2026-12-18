#!/usr/bin/env python3
"""
Phase 2-4 Complete Polity Enrichment Pipeline for Chronicles of Civilization.

Fixes empty Polity overviews and 0 Wars / 0 Battles / 0 Territory descriptions by:
1. Re-fetching missing Wikipedia summaries (via canonical Wikidata sitelinks + Wikipedia
   Action API batch exintro=1 with redirects=1) for every previously failed entry.
2. Computing real Cliopatria territorial growth/contraction trajectories from all 15
   era bundles (`era_01.json` .. `era_15.json`).
3. Cross-linking Wars (`enriched-wars.json`), curated conflicts, and `wikidata-battles.json`
   battle dossiers (`sides[].polityName`) to Cliopatria polities using strict QID,
   alias, and lifespan-bounded matching across Ancient, Classical, Medieval, and Modern eras.
"""

from __future__ import annotations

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

PROJECT_ROOT = Path(__file__).resolve().parent.parent
WORKSPACE_ROOT = PROJECT_ROOT.parent
EXT_DIR = WORKSPACE_ROOT / "external-repos"
PUBLIC_DATA = PROJECT_ROOT / "public" / "data"
CACHE_DIR = EXT_DIR / "polity-enrichment-cache"
CACHE_DIR.mkdir(parents=True, exist_ok=True)

USER_AGENT = "ChroniclesOfCivilization/2.2 (Historical Research Atlas; local cached pipeline)"


def norm(text: str | None) -> str:
    if not text:
        return ""
    s = re.sub(r"\([^)]*\)", "", text.lower())
    s = re.sub(r"[^a-z0-9 ]+", " ", s)
    return " ".join(s.split())


def core_polity_tokens(name: str) -> list[str]:
    n = norm(name)
    stripped = re.sub(
        r"\b(the|empire|kingdom|dynasty|caliphate|sultanate|republic|principality|duchy|khanate|confederation|states?|imperial|first|second|third|great|grand|of|and)\b",
        " ",
        n,
    )
    stripped = " ".join(stripped.split())
    out = [n]
    if stripped and len(stripped) >= 4 and stripped != n:
        out.append(stripped)
    return out


def fetch_json(url: str, retries: int = 4) -> dict[str, Any]:
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(req, timeout=25) as resp:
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


def batch_resolve_missing_wiki_and_sitelinks(
    cliop: list[dict[str, Any]],
    dossiers: dict[str, Any],
) -> tuple[dict[str, Any], dict[str, str]]:
    wiki_cache_path = CACHE_DIR / "wiki_polity_summaries.json"
    wiki_cache: dict[str, Any] = (
        json.load(open(wiki_cache_path, encoding="utf-8")) if wiki_cache_path.exists() else {}
    )
    wd_cache_path = CACHE_DIR / "wikidata_polities.json"
    wd_cache: dict[str, Any] = (
        json.load(open(wd_cache_path, encoding="utf-8")) if wd_cache_path.exists() else {}
    )

    missing_items = [
        c for c in cliop
        if not dossiers.get(c["id"], {}).get("extract")
    ]
    print(f"[Step 1] Polities needing narrative enrichment: {len(missing_items)}", flush=True)

    # 1a. Resolve current enwiki titles from Wikidata for items marked missing or lacking title
    need_sitelink_qids = [
        c["wikidataId"]
        for c in missing_items
        if c.get("wikidataId")
        and not wd_cache.get(c["wikidataId"], {}).get("enwiki")
    ]
    qid_to_enwiki: dict[str, str] = {}
    for q, info in wd_cache.items():
        if isinstance(info, dict) and info.get("enwiki"):
            qid_to_enwiki[q] = info["enwiki"]

    if need_sitelink_qids:
        print(f"  Resolving {len(need_sitelink_qids)} Wikidata enwiki sitelinks...", flush=True)
        for i in range(0, len(need_sitelink_qids), 50):
            chunk = need_sitelink_qids[i : i + 50]
            url = (
                "https://www.wikidata.org/w/api.php?action=wbgetentities"
                f"&ids={urllib.parse.quote('|'.join(chunk))}"
                "&props=sitelinks|descriptions&sitefilter=enwiki&languages=en&format=json"
            )
            ents = (fetch_json(url).get("entities") or {})
            for q, ent in ents.items():
                sl = ((ent.get("sitelinks") or {}).get("enwiki") or {}).get("title")
                desc = ((ent.get("descriptions") or {}).get("en") or {}).get("value")
                wd_cache.setdefault(q, {})
                if sl:
                    wd_cache[q]["enwiki"] = sl
                    qid_to_enwiki[q] = sl
                if desc and not wd_cache[q].get("description"):
                    wd_cache[q]["description"] = desc
            time.sleep(0.15)
        with open(wd_cache_path, "w", encoding="utf-8") as f:
            json.dump(wd_cache, f)

    # 1b. Gather titles to fetch via Wikipedia Action API exintro=1 in batches of 20
    titles_to_fetch: list[str] = []
    seen_t: set[str] = set()
    for c in missing_items:
        for t in (qid_to_enwiki.get(c.get("wikidataId") or ""), c.get("wikipedia"), c.get("name")):
            if not t:
                continue
            cached = wiki_cache.get(t)
            if isinstance(cached, dict) and cached.get("extract"):
                continue
            if t not in seen_t:
                seen_t.add(t)
                titles_to_fetch.append(t)

    print(f"  Batch-fetching {len(titles_to_fetch)} Wikipedia intro extracts...", flush=True)
    batches = [titles_to_fetch[i : i + 20] for i in range(0, len(titles_to_fetch), 20)]
    for b_idx, batch in enumerate(batches, 1):
        url = (
            "https://en.wikipedia.org/w/api.php?action=query"
            f"&titles={urllib.parse.quote('|'.join(batch))}"
            "&prop=extracts|description|info&exintro=1&explaintext=1&redirects=1&inprop=url"
            "&format=json&formatversion=2"
        )
        data = fetch_json(url, retries=3)
        qobj = data.get("query") or {}
        norm_map: dict[str, str] = {}
        for nm in qobj.get("normalized") or []:
            norm_map[nm["to"]] = nm["from"]
        redir_map: dict[str, list[str]] = defaultdict(list)
        for rd in qobj.get("redirects") or []:
            src = norm_map.get(rd["from"], rd["from"])
            redir_map[rd["to"]].append(src)

        for pg in qobj.get("pages") or []:
            if pg.get("missing"):
                continue
            extract = (pg.get("extract") or "").strip()
            if not extract:
                continue
            final_title = pg.get("title") or ""
            entry = {
                "title": final_title,
                "summary": (pg.get("description") or "").strip(),
                "extract": extract[:1150],
                "wikipediaUrl": pg.get("fullurl")
                or f"https://en.wikipedia.org/wiki/{urllib.parse.quote(final_title.replace(' ', '_'))}",
            }
            keys_for_pg = [final_title, norm_map.get(final_title, ""), *redir_map.get(final_title, [])]
            for k in keys_for_pg:
                if k:
                    wiki_cache[k] = entry

        if b_idx % 10 == 0 or b_idx == len(batches):
            with open(wiki_cache_path, "w", encoding="utf-8") as f:
                json.dump(wiki_cache, f)
            print(f"    Wikipedia batch {b_idx}/{len(batches)}", flush=True)
        time.sleep(0.15)

    return wiki_cache, qid_to_enwiki


def compute_cliopatria_territory_histories() -> dict[str, dict[str, Any]]:
    bdir = PUBLIC_DATA / "cliopatria" / "bundles"
    snapshots_by_id: dict[str, list[tuple[int, int, float]]] = defaultdict(list)
    seen_snap: dict[str, set[tuple[int, int]]] = defaultdict(set)

    for bf in sorted(bdir.glob("era_*.json")):
        fc = json.load(open(bf, encoding="utf-8"))
        for feat in fc.get("features") or []:
            p = feat.get("properties") or {}
            pid = p.get("polityId") or p.get("id")
            if not pid:
                continue
            fy = p.get("fromYear")
            ty = p.get("toYear")
            area = float(p.get("areaKm2") or 0)
            if fy is None or ty is None:
                continue
            pair = (int(fy), int(ty))
            if pair not in seen_snap[pid]:
                seen_snap[pid].add(pair)
                snapshots_by_id[pid].append((int(fy), int(ty), round(area)))

    out: dict[str, dict[str, Any]] = {}
    for pid, rows in snapshots_by_id.items():
        rows.sort(key=lambda x: (x[0], x[1]))
        peak = max(rows, key=lambda x: x[2])
        # Sample up to 8 chronological milestones
        if len(rows) <= 8:
            sampled = rows
        else:
            step = (len(rows) - 1) / 7.0
            idxs = sorted({round(i * step) for i in range(8)})
            sampled = [rows[i] for i in idxs]
        out[pid] = {
            "snapshotCount": len(rows),
            "initialYear": rows[0][0],
            "initialAreaKm2": rows[0][2],
            "peakYear": peak[0],
            "peakAreaKm2": peak[2],
            "finalYear": rows[-1][1],
            "finalAreaKm2": rows[-1][2],
            "timeline": [
                {"fromYear": fy, "toYear": ty, "areaKm2": ar} for fy, ty, ar in sampled
            ],
        }
    return out


def astro_label(y: int) -> str:
    return f"{abs(y) + 1} BCE" if y <= 0 else f"{y} CE"


def main() -> None:
    cliop = json.load(open(PUBLIC_DATA / "cliopatria" / "polities.json", encoding="utf-8"))
    dossiers = json.load(open(PUBLIC_DATA / "polities" / "polity-dossiers.json", encoding="utf-8"))
    profiles_by_name = json.load(
        open(PUBLIC_DATA / "polities" / "polity-profiles-by-name.json", encoding="utf-8")
    )
    enriched_wars = json.load(open(PUBLIC_DATA / "wars" / "enriched-wars.json", encoding="utf-8"))
    wb_battles = json.load(open(PUBLIC_DATA / "battles" / "wikidata-battles.json", encoding="utf-8"))

    # Load all battle dossiers sides so Ancient/Medieval wars & battles match Cliopatria polities!
    battle_sides_by_qid: dict[str, list[str]] = {}
    bd_dir = PUBLIC_DATA / "battles" / "dossiers"
    if bd_dir.exists():
        for sp in bd_dir.glob("shard_*.json"):
            sd = json.load(open(sp, encoding="utf-8"))
            for qid, bd in sd.items():
                side_names = []
                for s in bd.get("sides") or []:
                    if s.get("polityName"):
                        side_names.append(norm(s["polityName"]))
                    for a in s.get("allies") or []:
                        side_names.append(norm(a))
                if side_names:
                    battle_sides_by_qid[qid] = [x for x in side_names if len(x) >= 4]

    # 1. Batch resolve missing Wikipedia summaries & Wikidata sitelinks
    wiki_cache, qid_to_enwiki = batch_resolve_missing_wiki_and_sitelinks(cliop, dossiers)
    wd_cache = json.load(open(CACHE_DIR / "wikidata_polities.json", encoding="utf-8"))

    # Optional Chinese History dynasties metadata
    ch_dyn_by_name: dict[str, dict[str, Any]] = {}
    ch_path = EXT_DIR / "chinese-history" / "dynasties" / "dynasties.json"
    if ch_path.exists():
        for d in json.load(open(ch_path, encoding="utf-8")):
            nk = norm(d.get("name"))
            if nk:
                ch_dyn_by_name[nk] = d

    # 2. Cliopatria territorial evolution snapshots
    print("[Step 2] Computing Cliopatria territorial histories across era bundles...", flush=True)
    terr_hist = compute_cliopatria_territory_histories()

    # 3. Build lifespan-indexed Wars and Battles lookup
    war_by_id = {w["id"]: w for w in enriched_wars}
    wars_by_qid_or_token: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for w in enriched_wars:
        sy = w.get("startYear")
        ey = w.get("endYear") or sy
        for p in w.get("participants") or []:
            pq = p.get("polityQid")
            if pq:
                wars_by_qid_or_token[f"Q:{pq}"].append((w, p.get("side")))
            pname = norm(p.get("name"))
            if pname and len(pname) >= 4:
                wars_by_qid_or_token[f"N:{pname}"].append((w, p.get("side")))

    # Pre-index battles (sorted by notability sitelinks) against side tokens
    battles_sorted = sorted(wb_battles, key=lambda b: -(b.get("sitelinks") or 0))
    battles_by_side_token: dict[str, list[dict[str, Any]]] = defaultdict(list)
    war_name_lookup: dict[str, dict[str, Any]] = {norm(w["name"]): w for w in enriched_wars if w.get("name")}
    for b in battles_sorted:
        tokens: set[str] = set()
        for fld in ("winningSide", "defeatedSide"):
            v = norm(b.get(fld))
            if v and len(v) >= 4:
                tokens.add(v)
        for sv in battle_sides_by_qid.get(b.get("qid") or "", []):
            tokens.add(sv)
        for t in tokens:
            battles_by_side_token[t].append(b)

    # Alias bridge for classical/ancient/imperial entities
    POLITY_ALIASES: dict[str, list[str]] = {
        "roman empire": ["roman empire", "ancient rome", "rome", "principate"],
        "roman republic": ["roman republic", "rome", "ancient rome"],
        "eastern roman empire": ["byzantine empire", "eastern roman empire", "byzantium"],
        "byzantine empire": ["byzantine empire", "eastern roman empire", "byzantium"],
        "achaemenid empire": ["achaemenid empire", "achaemenid persia", "persian empire", "persia"],
        "sasanian empire": ["sasanian empire", "sassanid empire", "sassanids", "persian empire"],
        "parthian empire": ["parthian empire", "parthia"],
        "macedonian empire": ["macedon", "macedonia", "kingdom of macedonia", "empire of alexander the great"],
        "abbasid caliphate": ["abbasid caliphate", "abbasids"],
        "umayyad caliphate": ["umayyad caliphate", "umayyads"],
        "rashidun caliphate": ["rashidun caliphate", "muslims of medina", "rashidun army"],
        "ottoman empire": ["ottoman empire", "sublime porte", "turkey"],
        "tang dynasty": ["tang dynasty", "tang china"],
        "han dynasty": ["han dynasty", "han china"],
        "ming dynasty": ["ming dynasty", "ming china"],
        "qing dynasty": ["qing dynasty", "qing empire", "china"],
        "song dynasty": ["song dynasty", "song china"],
        "maurya empire": ["maurya empire", "mauryan empire"],
        "mughal empire": ["mughal empire", "mughals"],
        "mongol empire": ["mongol empire", "mongols"],
        "aztec empire": ["aztec empire", "aztecs", "mexica", "triple alliance"],
        "inca empire": ["inca empire", "incas", "tawantinsuyu"],
        "kingdom of israel": ["kingdom of israel", "ancient israel", "israel"],
        "united states of america": ["united states", "united states of america"],
        "british empire": ["british empire", "united kingdom", "great britain"],
        "kingdom of great britain": ["great britain", "kingdom of great britain"],
        "kingdom of england": ["kingdom of england", "england"],
        "kingdom of france": ["kingdom of france", "france"],
        "first french empire": ["first french empire", "france", "french empire"],
    }

    updated_extracts = 0
    updated_wars = 0
    updated_battles = 0

    for c in cliop:
        cid = c["id"]
        d = dossiers.get(cid)
        if not d:
            continue
        qid = c.get("wikidataId") or ""
        wtitle = qid_to_enwiki.get(qid) or c.get("wikipedia") or c["name"]
        nk_name = norm(c["name"])
        sy = int(d.get("startYear") if d.get("startYear") is not None else c["startYear"])
        ey = int(d.get("endYear") if d.get("endYear") is not None else c["endYear"])

        # Update missing extract/summary cleanly
        if not d.get("extract"):
            cand = (
                wiki_cache.get(qid_to_enwiki.get(qid, ""))
                or wiki_cache.get(c.get("wikipedia") or "")
                or wiki_cache.get(c["name"])
            )
            if isinstance(cand, dict) and cand.get("extract"):
                d["extract"] = cand["extract"]
                if not d.get("summary") and cand.get("summary"):
                    d["summary"] = cand["summary"]
                if cand.get("wikipediaUrl"):
                    d["wikipediaUrl"] = cand["wikipediaUrl"]
                updated_extracts += 1
                if nk_name and nk_name not in profiles_by_name:
                    profiles_by_name[nk_name] = {
                        "title": c["name"],
                        "summary": d.get("summary") or "",
                        "extract": d["extract"],
                        "wikipediaUrl": d.get("wikipediaUrl"),
                        "source": "Wikipedia Action API Summary (CC BY-SA 4.0)",
                    }
            elif nk_name in ch_dyn_by_name and ch_dyn_by_name[nk_name].get("note"):
                d["extract"] = ch_dyn_by_name[nk_name]["note"]
                updated_extracts += 1
            elif wd_cache.get(qid, {}).get("description"):
                desc = wd_cache[qid]["description"]
                d["summary"] = desc
                d["extract"] = (
                    f"{c['name']} ({astro_label(sy)} – {astro_label(ey)}) is documented in Wikidata ({qid}) as: {desc}."
                )
                updated_extracts += 1

        # Attach real Cliopatria territorial trajectory
        if cid in terr_hist:
            th = terr_hist[cid]
            d["territoryHistory"] = {
                **th,
                "narrative": (
                    f"Across {th['snapshotCount']} Cliopatria spatial snapshots from {astro_label(th['initialYear'])} "
                    f"to {astro_label(th['finalYear'])}, mapped territory measured approximately "
                    f"{th['initialAreaKm2']:,} km² initially and reached a recorded maximum extent of "
                    f"{th['peakAreaKm2']:,} km² around {astro_label(th['peakYear'])}."
                ),
            }

        # Build strict search tokens for matching wars & battles within [sy - 15, ey + 15]
        search_terms = set(POLITY_ALIASES.get(nk_name, []))
        search_terms.add(nk_name)
        if c.get("wikipedia"):
            search_terms.add(norm(c["wikipedia"]))
        for ct in core_polity_tokens(c["name"]):
            if len(ct) >= 5:
                search_terms.add(ct)

        matched_wars: dict[str, dict[str, Any]] = {
            w["id"]: w for w in (d.get("linkedWars") or []) if w.get("id")
        }
        if qid:
            for w, side in wars_by_qid_or_token.get(f"Q:{qid}", []):
                wsy = w.get("startYear")
                wey = w.get("endYear") or wsy
                if wsy is not None and (wsy > ey + 20 or (wey is not None and wey < sy - 20)):
                    continue
                if w["id"] not in matched_wars:
                    matched_wars[w["id"]] = {
                        "id": w["id"],
                        "name": w["name"],
                        "startYear": wsy,
                        "endYear": wey,
                        "side": side,
                    }

        for term in search_terms:
            if len(term) < 4:
                continue
            for w, side in wars_by_qid_or_token.get(f"N:{term}", []):
                wsy = w.get("startYear")
                wey = w.get("endYear") or wsy
                if wsy is not None and (wsy > ey + 15 or (wey is not None and wey < sy - 15)):
                    continue
                if w["id"] not in matched_wars:
                    matched_wars[w["id"]] = {
                        "id": w["id"],
                        "name": w["name"],
                        "startYear": wsy,
                        "endYear": wey,
                        "side": side,
                    }

        # Match key battles within the polity's historical lifespan and link them + parent wars!
        matched_battles: list[dict[str, Any]] = []
        seen_bids: set[str] = set()
        for term in search_terms:
            if len(term) < 4:
                continue
            for b in battles_by_side_token.get(term, []):
                byr = b.get("year")
                if byr is None or byr < sy - 10 or byr > ey + 10:
                    continue
                if b["id"] in seen_bids:
                    continue
                seen_bids.add(b["id"])
                matched_battles.append(
                    {
                        "id": b["id"],
                        "qid": b.get("qid"),
                        "name": b["name"],
                        "year": byr,
                        "location": b.get("location") or b.get("country"),
                        "outcomeSummary": b.get("outcomeSummary"),
                    }
                )
                wname = norm(b.get("war") or b.get("conflict"))
                if wname and wname in war_name_lookup:
                    w = war_name_lookup[wname]
                    wsy = w.get("startYear")
                    wey = w.get("endYear") or wsy
                    if w["id"] not in matched_wars and (wsy is None or (wsy <= ey + 20 and (wey is None or wey >= sy - 20))):
                        matched_wars[w["id"]] = {
                            "id": w["id"],
                            "name": w["name"],
                            "startYear": wsy,
                            "endYear": wey,
                            "side": None,
                        }
                if len(matched_battles) >= 24:
                    break

        if matched_wars:
            sorted_wars = sorted(matched_wars.values(), key=lambda x: x.get("startYear") or 9999)[:20]
            if len(sorted_wars) > len(d.get("linkedWars") or []):
                updated_wars += 1
            d["linkedWars"] = sorted_wars
        if matched_battles:
            matched_battles.sort(key=lambda x: x.get("year") or 9999)
            d["linkedBattles"] = matched_battles[:20]
            updated_battles += 1

        # Recompute honest completenessLevel
        score = sum(
            [
                2 if d.get("extract") else 0,
                1 if d.get("capitals") else 0,
                1 if (d.get("government") or d.get("religions") or d.get("languages")) else 0,
                1 if (d.get("precededBy") or d.get("succeededBy")) else 0,
                1 if (d.get("linkedWars") or d.get("linkedBattles")) else 0,
            ]
        )
        d["completenessLevel"] = (
            "Well Documented"
            if score >= 4
            else "Partially Documented"
            if score >= 2
            else "Limited Historical Records"
        )

    with open(PUBLIC_DATA / "polities" / "polity-dossiers.json", "w", encoding="utf-8") as f:
        json.dump(dossiers, f, separators=(",", ":"))
    with open(PUBLIC_DATA / "polities" / "polity-profiles-by-name.json", "w", encoding="utf-8") as f:
        json.dump(profiles_by_name, f, separators=(",", ":"))

    # Update registry stats
    reg_path = PUBLIC_DATA / "source-registry.json"
    if reg_path.exists():
        reg = json.load(open(reg_path, encoding="utf-8"))
        reg["polityEnrichment"] = {
            "generatedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
            "script": "scripts/enrich_complete_polities.py",
            "totalPolities": len(dossiers),
            "withExtract": sum(1 for d in dossiers.values() if d.get("extract")),
            "withWars": sum(1 for d in dossiers.values() if d.get("linkedWars")),
            "withBattles": sum(1 for d in dossiers.values() if d.get("linkedBattles")),
            "withTerritoryHistory": sum(1 for d in dossiers.values() if d.get("territoryHistory")),
            "wellDocumented": sum(1 for d in dossiers.values() if d.get("completenessLevel") == "Well Documented"),
            "partiallyDocumented": sum(1 for d in dossiers.values() if d.get("completenessLevel") == "Partially Documented"),
            "limitedRecords": sum(1 for d in dossiers.values() if d.get("completenessLevel") == "Limited Historical Records"),
        }
        with open(reg_path, "w", encoding="utf-8") as f:
            json.dump(reg, f, indent=2)

    print(
        f"[Complete Polity Enrichment Done] updatedExtracts={updated_extracts}, "
        f"updatedWars={updated_wars}, updatedBattles={updated_battles}, "
        f"withExtract={sum(1 for d in dossiers.values() if d.get('extract'))}/{len(dossiers)}, "
        f"withWars={sum(1 for d in dossiers.values() if d.get('linkedWars'))}, "
        f"withBattles={sum(1 for d in dossiers.values() if d.get('linkedBattles'))}",
        flush=True,
    )


if __name__ == "__main__":
    main()
