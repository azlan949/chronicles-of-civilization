#!/usr/bin/env python3
"""
Step 6 Pipeline: Complete Missing & Thin Ruler Biographies Across All 64 Shards
- Enriches all rulers missing biography sections (361) or with short/thin summaries (383)
- Resolves missing enwiki titles via Wikidata QID sitelinks + local rulers-ofancientegypt /
  rulers-ofancientrome / WhoRuled archives + Wikipedia Action API batch exintro=1
- Never touches prophet portraits (enforces sacred_calligraphy for prophets).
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
RULERS_DIR = PROJECT_ROOT / "public" / "data" / "rulers"
DOSSIERS_DIR = RULERS_DIR / "dossiers"
INDEX_PATH = RULERS_DIR / "rulers-index.json"
AUDIT_PATH = RULERS_DIR / "coverage-audit.json"
CACHE_DIR = EXT_DIR / "ruler-enrichment-cache"
CACHE_DIR.mkdir(parents=True, exist_ok=True)

USER_AGENT = "ChroniclesOfCivilization/2.2 (Historical Research Atlas; local cached pipeline)"
PROPHET_IDS = {"prophet_muhammad", "ruler_Q41370", "ruler_Q37085"}


def norm(s: str | None) -> str:
    if not s:
        return ""
    s = re.sub(r"\([^)]*\)", "", s.lower())
    return " ".join(re.sub(r"[^a-z0-9 ]+", " ", s).split())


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
                time.sleep(1.2 * (attempt + 1))
                continue
            return {}
    return {}


def main() -> None:
    idx = json.load(open(INDEX_PATH, encoding="utf-8"))
    idx_by_id = {r["id"]: r for r in idx}

    # 1. Load Ancient Egypt & Ancient Rome structured ruler JSONs as local primary sources
    local_summaries: dict[str, dict[str, Any]] = {}
    for folder in ("rulers-ofancientegypt", "rulers-ofancientrome"):
        rdir = EXT_DIR / folder / "data" / "rulers"
        if rdir.exists():
            for jf in rdir.glob("*.json"):
                try:
                    d = json.load(open(jf, encoding="utf-8"))
                except Exception:
                    continue
                nm = norm(d.get("name"))
                bio = d.get("summary") or d.get("bio") or d.get("biography") or d.get("description") or ""
                if nm and bio:
                    local_summaries[nm] = {
                        "extract": str(bio)[:1200],
                        "url": d.get("wikipedia") or d.get("url"),
                        "source": folder,
                    }

    # 2. Scan all 64 dossier shards for missing / thin biographies
    shard_paths = sorted(DOSSIERS_DIR.glob("shard_*.json"))
    shards: dict[Path, dict[str, Any]] = {
        sp: json.load(open(sp, encoding="utf-8")) for sp in shard_paths
    }

    targets: list[tuple[Path, str, dict[str, Any]]] = []
    for sp, sd in shards.items():
        for rid, doc in sd.items():
            if rid in PROPHET_IDS:
                continue
            bio = doc.get("biography") or {}
            has_rich = any(v and len(str(v).strip()) > 20 for v in bio.values())
            if not has_rich or len(doc.get("shortSummary") or "") < 80:
                targets.append((sp, rid, doc))

    print(f"[Rulers Enrich] Found {len(targets)} missing/thin ruler biographies across 64 shards", flush=True)

    # 3. Resolve missing Wikipedia sitelinks via Wikidata for targets lacking wikipediaUrl
    wd_sitelinks_path = CACHE_DIR / "missing_bio_sitelinks.json"
    wd_sl: dict[str, Any] = json.load(open(wd_sitelinks_path, encoding="utf-8")) if wd_sitelinks_path.exists() else {}
    need_qids = [
        doc["wikidataId"]
        for _, _, doc in targets
        if doc.get("wikidataId") and not doc.get("wikipediaUrl") and doc["wikidataId"] not in wd_sl
    ]
    if need_qids:
        print(f"  Resolving {len(need_qids)} Wikidata sitelinks/descriptions...", flush=True)
        for i in range(0, len(need_qids), 50):
            chunk = need_qids[i : i + 50]
            url = (
                "https://www.wikidata.org/w/api.php?action=wbgetentities"
                f"&ids={urllib.parse.quote('|'.join(chunk))}"
                "&props=sitelinks|descriptions&sitefilter=enwiki&languages=en&format=json"
            )
            ents = (fetch_json(url).get("entities") or {})
            for q, ent in ents.items():
                sl = ((ent.get("sitelinks") or {}).get("enwiki") or {}).get("title")
                desc = ((ent.get("descriptions") or {}).get("en") or {}).get("value")
                wd_sl[q] = {"enwiki": sl, "desc": desc}
            time.sleep(0.14)
        with open(wd_sitelinks_path, "w", encoding="utf-8") as f:
            json.dump(wd_sl, f)

    # Map known curated monarch titles when QID is absent (e.g. England/Spain/Denmark series)
    def guess_wiki_title(doc: dict[str, Any]) -> str | None:
        wurl = doc.get("wikipediaUrl") or ""
        if "/wiki/" in wurl:
            return urllib.parse.unquote(wurl.split("/wiki/", 1)[1]).replace("_", " ")
        qid = doc.get("wikidataId")
        if qid and wd_sl.get(qid, {}).get("enwiki"):
            return wd_sl[qid]["enwiki"]
        pol = (doc.get("polityName") or "").strip()
        nm = (doc.get("name") or "").strip()
        if nm and pol and pol.lower() not in ("historic state", "historical state"):
            if "england" in pol.lower():
                return f"{nm}, King of England" if nm in ("Stephen", "John") else f"{nm} of England"
            if "scotland" in pol.lower():
                return f"{nm} of Scotland"
            if "france" in pol.lower():
                return f"{nm} of France"
            if "spain" in pol.lower() or "castile" in pol.lower():
                return f"{nm} of Castile" if "castile" in pol.lower() else f"{nm} of Spain"
        return nm if len(nm.split()) >= 2 else None

    wiki_cache_path = CACHE_DIR / "missing_bio_wiki.json"
    wiki_cache: dict[str, Any] = json.load(open(wiki_cache_path, encoding="utf-8")) if wiki_cache_path.exists() else {}

    title_for_rid: dict[str, str] = {}
    need_titles: list[str] = []
    for _, rid, doc in targets:
        t = guess_wiki_title(doc)
        if t:
            title_for_rid[rid] = t
            if not isinstance(wiki_cache.get(t), dict):
                need_titles.append(t)

    need_titles = list(dict.fromkeys(need_titles))
    if need_titles:
        print(f"  Batch-fetching {len(need_titles)} Wikipedia biographies (batches of 20)...", flush=True)
        batches = [need_titles[i : i + 20] for i in range(0, len(need_titles), 20)]
        for bi, batch in enumerate(batches, 1):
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
                    "extract": (pg.get("extract") or "").strip()[:1200],
                    "url": pg.get("fullurl") or f"https://en.wikipedia.org/wiki/{urllib.parse.quote(ft.replace(' ', '_'))}",
                }
                for k in (ft, norm_map.get(ft, ""), *redir_map.get(ft, [])):
                    if k:
                        wiki_cache[k] = entry
            for t in batch:
                wiki_cache.setdefault(t, {"missing": True})
            if bi % 10 == 0 or bi == len(batches):
                with open(wiki_cache_path, "w", encoding="utf-8") as f:
                    json.dump(wiki_cache, f)
                print(f"    Ruler bio batch {bi}/{len(batches)}", flush=True)
            time.sleep(0.14)

    enriched_count = 0
    for sp, rid, doc in targets:
        loc = local_summaries.get(norm(doc.get("name")))
        t = title_for_rid.get(rid) or ""
        wk = wiki_cache.get(t) if isinstance(wiki_cache.get(t), dict) else None
        if wk and wk.get("missing"):
            wk = None
        qid = doc.get("wikidataId")
        wddesc = (wd_sl.get(qid) or {}).get("desc") if qid else None

        ext_text = (loc or {}).get("extract") or (wk or {}).get("extract") or ""
        if not ext_text and wddesc and len(wddesc) > 15:
            ext_text = f"{doc['name']} — {wddesc}."
        if not ext_text:
            continue

        bio = doc.setdefault("biography", {})
        if not bio.get("summary") or len(str(bio.get("summary"))) < len(ext_text):
            bio["summary"] = ext_text
        if wk and wk.get("url") and not doc.get("wikipediaUrl"):
            doc["wikipediaUrl"] = wk["url"]
        doc["shortSummary"] = ext_text[:280].rsplit(" ", 1)[0] + ("..." if len(ext_text) > 280 else "")
        doc["hasFullBiography"] = True

        # Ensure source reference is recorded
        if wk and wk.get("url") and not any("Wikipedia" in (s.get("title") or "") for s in (doc.get("sources") or [])):
            doc.setdefault("sources", []).append(
                {
                    "id": "wikipedia_rest",
                    "title": f"Wikipedia — {wk.get('title') or doc['name']}",
                    "url": wk["url"],
                    "license": "CC BY-SA 4.0",
                    "sourceLevel": 3,
                }
            )

        if rid in idx_by_id:
            idx_by_id[rid]["shortSummary"] = doc["shortSummary"]
            idx_by_id[rid]["hasFullBiography"] = True
        enriched_count += 1

    # Write shards & index & audit cleanly
    for sp, sd in shards.items():
        with open(sp, "w", encoding="utf-8") as f:
            json.dump(sd, f, separators=(",", ":"))
    with open(INDEX_PATH, "w", encoding="utf-8") as f:
        json.dump(idx, f, separators=(",", ":"))

    if AUDIT_PATH.exists():
        audit = json.load(open(AUDIT_PATH, encoding="utf-8"))
        remaining_no_bio = sum(
            1
            for sd in shards.values()
            for r in sd.values()
            if not any(v and len(str(v).strip()) > 20 for v in (r.get("biography") or {}).values())
        )
        audit["generatedAt"] = dt.datetime.now(dt.timezone.utc).isoformat()
        audit["withFullBiography"] = len(idx) - remaining_no_bio
        audit["remainingWithoutBiography"] = remaining_no_bio
        with open(AUDIT_PATH, "w", encoding="utf-8") as f:
            json.dump(audit, f, indent=2)

    print(f"[Rulers Enrich Complete] enriched={enriched_count}/{len(targets)}", flush=True)


if __name__ == "__main__":
    main()
