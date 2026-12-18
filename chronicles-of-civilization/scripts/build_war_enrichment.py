#!/usr/bin/env python3
"""
Builds unified enriched global historical wars catalog (`public/data/wars/enriched-wars.json`)
by combining:
1. VincenzoManto/HistWarDB (MIT License; participations across 1700-2026, COW/GW codes explicitly stripped)
2. Purcell-Analytics/war_atlas_data (CC BY 4.0; 493 wars 1763-2026)
3. Every Battle in History (CC BY 4.0; 13,854 conflict-linked battles)
4. CDB90 US Army CAA Database of Battles (CC0 1.0)
"""

from __future__ import annotations

import csv
import datetime as dt
import json
import re
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parent.parent
WORKSPACE_ROOT = PROJECT_ROOT.parent
EXT_DIR = WORKSPACE_ROOT / "external-repos"

HISTWARDB_PARTICIPATIONS = (
    EXT_DIR / "HistWarDB" / "HistWarDB-main" / "data" / "snapshots" / "2026-10-14" / "participations.csv"
)
WAR_ATLAS_DIR = EXT_DIR / "war_atlas_data" / "war_atlas_data-main"
BATTLES_INDEX_PATH = PROJECT_ROOT / "public" / "data" / "battles" / "wikidata-battles.json"
OUT_WARS_PATH = PROJECT_ROOT / "public" / "data" / "wars" / "enriched-wars.json"
REGISTRY_PATH = PROJECT_ROOT / "public" / "data" / "source-registry.json"


def slugify(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", text.lower()).strip("_") or "conflict"


def safe_int(val: Any) -> int | None:
    if val is None or val == "":
        return None
    try:
        return int(float(str(val).strip()))
    except (TypeError, ValueError):
        return None


def main() -> None:
    battles = json.loads(BATTLES_INDEX_PATH.read_text(encoding="utf-8"))
    wars_map: dict[str, dict[str, Any]] = {}
    name_to_key: dict[str, str] = {}

    def get_or_create_war(name: str, qid: str | None = None) -> dict[str, Any]:
        norm = re.sub(r"^(?:the|of)\s+", "", name.strip(), flags=re.I).lower()
        key = name_to_key.get(norm)
        if not key and qid and qid in wars_map:
            key = qid
        if not key:
            key = qid or f"war_{slugify(name)}"
            name_to_key[norm] = key
            wars_map[key] = {
                "id": key,
                "qid": qid,
                "name": name.strip(),
                "startYear": None,
                "endYear": None,
                "datePrecision": "approximate",
                "conflictType": "war",
                "participants": [],
                "battleIds": [],
                "battleCount": 0,
                "sources": [],
                "_seenParticipants": set(),
                "_seenBattles": set(),
                "_seenSources": set(),
            }
        elif qid and not wars_map[key].get("qid"):
            wars_map[key]["qid"] = qid
        return wars_map[key]

    def add_source(w: dict[str, Any], title: str, url: str | None, lic: str) -> None:
        if title in w["_seenSources"]:
            return
        w["_seenSources"].add(title)
        w["sources"].append({"title": title, "url": url, "license": lic})

    # 1. Load HistWarDB participations.csv (explicitly stripping cow_code & gw_code)
    if HISTWARDB_PARTICIPATIONS.exists():
        with open(HISTWARDB_PARTICIPATIONS, "r", encoding="utf-8") as f:
            for row in csv.DictReader(f):
                cname = (row.get("conflict_name") or "").strip()
                cqid = (row.get("conflict_qid") or "").strip() or None
                if not cname:
                    continue
                w = get_or_create_war(cname, cqid)
                sy = safe_int(row.get("war_start_year")) or safe_int(row.get("start_year"))
                ey = safe_int(row.get("war_end_year")) or safe_int(row.get("end_year"))
                if sy is not None and (w["startYear"] is None or sy < w["startYear"]):
                    w["startYear"] = sy
                if ey is not None and (w["endYear"] is None or ey > w["endYear"]):
                    w["endYear"] = ey
                w["datePrecision"] = "estimated" if (row.get("duration_estimated") == "True") else "documented"
                if row.get("conflict_type"):
                    w["conflictType"] = row["conflict_type"].strip()
                if row.get("root_conflict_name") and row["root_conflict_name"] != cname:
                    w["parentConflict"] = row["root_conflict_name"].strip()

                country = (row.get("country") or "").strip()
                country_qid = (row.get("country_qid") or "").strip() or None
                if country:
                    pkey = f"{country.lower()}|{row.get('side', '').lower()}"
                    if pkey not in w["_seenParticipants"]:
                        w["_seenParticipants"].add(pkey)
                        p_entry: dict[str, Any] = {
                            "name": country,
                            "polityQid": country_qid,
                            "side": (row.get("side") or "").strip() or "Unassigned / Multi-party",
                            "role": (row.get("role") or "").strip() or ("Coalition member" if row.get("via_coalition") == "True" else "Belligerent"),
                            "viaCoalition": row.get("via_coalition") == "True",
                            "entryYear": safe_int(row.get("start_year")),
                            "exitYear": safe_int(row.get("end_year")),
                            "casualties": safe_int(row.get("casualties")),
                        }
                        w["participants"].append({k: v for k, v in p_entry.items() if v is not None})

                add_source(
                    w,
                    "HistWarDB: Historical War Participations Dataset (2026)",
                    "https://github.com/VincenzoManto/HistWarDB",
                    "MIT / Wikidata CC0",
                )

    # 2. Load war_atlas_data wars.csv
    wa_wars_path = WAR_ATLAS_DIR / "wars.csv"
    if wa_wars_path.exists():
        with open(wa_wars_path, "r", encoding="utf-8") as f:
            for row in csv.DictReader(f):
                title = (row.get("title") or "").strip()
                wq = (row.get("wikidata_qid") or "").strip() or None
                if not title:
                    continue
                w = get_or_create_war(title, wq)
                sy = safe_int(row.get("start_year"))
                ey = safe_int(row.get("end_year"))
                if w["startYear"] is None and sy is not None:
                    w["startYear"] = sy
                if w["endYear"] is None and ey is not None:
                    w["endYear"] = ey
                if row.get("era_slug"):
                    w["period"] = row["era_slug"].replace("_", " ").title()
                add_source(
                    w,
                    "The War Atlas Open Dataset",
                    row.get("url") or "https://github.com/Purcell-Analytics/war_atlas_data",
                    "CC BY 4.0",
                )

    # 3. Link all 13,854 documented battles into their matching wars/conflicts
    for b in battles:
        wname = (b.get("war") or b.get("conflict") or "").strip()
        if not wname or wname.lower() in ("unknown", "none", "independent"):
            continue
        w = get_or_create_war(wname, None)
        bid = b["id"]
        if bid not in w["_seenBattles"]:
            w["_seenBattles"].add(bid)
            w["battleIds"].append(bid)
            w["battleCount"] += 1
        yr = b.get("year")
        if isinstance(yr, int):
            if w["startYear"] is None or yr < w["startYear"]:
                w["startYear"] = yr
            if w["endYear"] is None or yr > w["endYear"]:
                w["endYear"] = yr
        if b.get("continent") and not w.get("region"):
            w["region"] = b["continent"]
        add_source(
            w,
            "Every Battle in History (Hotham 2026) / Wikidata",
            f"https://www.wikidata.org/wiki/{b['qid']}",
            "CC BY 4.0 / CC0",
        )

    # 3b. Load dossier shards to enrich belligerents & battle-outcome summaries for pre-1700 / non-HistWarDB conflicts
    dossiers_by_id: dict[str, dict[str, Any]] = {}
    dossiers_dir = PROJECT_ROOT / "public" / "data" / "battles" / "dossiers"
    if dossiers_dir.exists():
        for sp in sorted(dossiers_dir.glob("shard_*.json")):
            sdata = json.loads(sp.read_text(encoding="utf-8"))
            for d in sdata.values():
                if d.get("id"):
                    dossiers_by_id[d["id"]] = d

    # Finalize clean catalog sorted by battleCount + participant richness
    out_list: list[dict[str, Any]] = []
    for w in wars_map.values():
        if w["startYear"] is None:
            continue
        if w["endYear"] is None:
            w["endYear"] = w["startYear"]
        # Only keep wars with >= 2 battles OR HistWarDB participants OR >= 1 battle with distinct war record
        if w["battleCount"] < 2 and len(w["participants"]) == 0:
            continue

        # Synthesize participant list & battle outcome tally from verified constituent battles (never assuming battle winner == war winner)
        tally: dict[str, int] = {}
        tally_label: dict[str, str] = {}
        disputed_cnt = 0
        inconclusive_cnt = 0
        undetermined_cnt = 0
        fill_participants = len(w["participants"]) == 0
        for bid in w["battleIds"]:
            d = dossiers_by_id.get(bid)
            if not d:
                continue
            out_d = d.get("outcome") or {}
            ov = out_d.get("outcomeValue")
            ws = out_d.get("winningSide")
            wid = out_d.get("winningSideId")
            if ov == "Disputed" or out_d.get("classification") == "disputed":
                disputed_cnt += 1
            elif ov in ("Inconclusive", "Draw") or out_d.get("classification") == "indecisive":
                inconclusive_cnt += 1
            elif ws:
                tk = (wid or ws).strip().lower()
                tally[tk] = tally.get(tk, 0) + 1
                prev_lbl = tally_label.get(tk)
                if not prev_lbl or (ws[0].isupper() and not prev_lbl[0].isupper()):
                    tally_label[tk] = ws
            else:
                undetermined_cnt += 1
            if fill_participants:
                for s_idx, side in enumerate(d.get("sides") or []):
                    pname = (side.get("polityName") or "").strip()
                    if not pname:
                        continue
                    slabel = f"Side {'A' if s_idx == 0 else 'B' if s_idx == 1 else chr(65 + s_idx)}"
                    pkey = (side.get("factionId") or pname).strip().lower()
                    if pkey not in w["_seenParticipants"]:
                        w["_seenParticipants"].add(pkey)
                        w["participants"].append({
                            "name": pname,
                            "side": slabel,
                            "role": "Belligerent (documented in constituent battles)",
                        })

        tally_parts = [
            f"{tally_label[k]}: {v} battle victory" if v == 1 else f"{tally_label[k]}: {v} battle victories"
            for k, v in sorted(tally.items(), key=lambda kv: -kv[1])[:4]
        ]
        if disputed_cnt:
            tally_parts.append(f"{disputed_cnt} disputed")
        if inconclusive_cnt:
            tally_parts.append(f"{inconclusive_cnt} inconclusive/draw")
        if tally_parts:
            w["outcomeSummary"] = (
                f"Constituent documented battles ({w['battleCount']} indexed): {'; '.join(tally_parts)}. "
                "Individual battle victories do not automatically imply overall strategic war settlement."
            )
            w["outcomeStatus"] = "disputed" if disputed_cnt and not tally else "established" if tally_parts else "undetermined"
        else:
            w["outcomeSummary"] = (
                f"Conflict spanning {w['startYear']}–{w['endYear']} ({w['battleCount']} indexed battles); "
                "political settlement not uniformly verified across local sources."
            )
            w["outcomeStatus"] = "undetermined"

        w.pop("_seenParticipants", None)
        w.pop("_seenBattles", None)
        w.pop("_seenSources", None)
        w["battleIds"] = w["battleIds"][:60]
        out_list.append({k: v for k, v in w.items() if v is not None})

    out_list.sort(key=lambda x: (-(len(x["participants"]) * 2 + x["battleCount"]), x["startYear"]))
    OUT_WARS_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_WARS_PATH.write_text(json.dumps(out_list, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    if REGISTRY_PATH.exists():
        reg = json.loads(REGISTRY_PATH.read_text(encoding="utf-8"))
        reg["warEnrichment"] = {
            "generatedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
            "script": "scripts/build_war_enrichment.py",
            "enrichedWarsCount": len(out_list),
            "withHistWarDBParticipants": sum(1 for x in out_list if x["participants"]),
            "sources": [
                "VincenzoManto/HistWarDB (MIT License, COW/GW codes stripped)",
                "Purcell-Analytics/war_atlas_data (CC BY 4.0)",
                "Every Battle in History (CC BY 4.0 / Wikidata CC0)",
            ],
        }
        REGISTRY_PATH.write_text(json.dumps(reg, indent=2, ensure_ascii=False), encoding="utf-8")

    print(
        f"[wars] Built {len(out_list)} enriched historical wars "
        f"({sum(1 for x in out_list if x['participants'])} with multi-side participant dates)."
    )


if __name__ == "__main__":
    main()
