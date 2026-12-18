#!/usr/bin/env python3
"""Supplementary cached SPARQL harvest for verified global sovereign position QIDs."""

import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

from fetch_wikidata_rulers import CACHE_DIR, HEADERS, SPARQL_CACHE, http_get_json, run_sparql

EXTRA_POS_QIDS = [
    ("mesopotamia", "middle_east", "Q28132899"),   # King of Babylon
    ("mesopotamia", "middle_east", "Q28124026"),   # King of Assyria
    ("mesopotamia", "middle_east", "Q65074230"),   # King of Sumer and Akkad
    ("mesopotamia", "middle_east", "Q14488671"),   # King of Urartu
    ("mesopotamia", "middle_east", "Q19643"),      # Queen regnant (global female sovereigns)
    ("africa", "africa", "Q10962705"),             # Emperor of Ethiopia
    ("americas", "americas", "Q165948"),           # Sapa Inca
    ("americas", "americas", "Q750183"),           # Huey tlatoani
    ("americas", "americas", "Q16104362"),         # tlatoani
    ("middle_east", "middle_east", "Q48896564"),   # Mamluk sultan
    ("europe", "europe", "Q12370489"),             # Tsar of All Russia
    ("south_asia", "south_asia", "Q19843957"),     # Mughal / Indian sovereign check
]

sparql_file = CACHE_DIR / "sparql_rulers_merged.json"
collected = json.loads(sparql_file.read_text(encoding="utf-8")) if sparql_file.exists() else {}

for label_group, region_hint, pq in EXTRA_POS_QIDS:
    sitelink_filter = "FILTER(?sitelinks >= 4)" if pq == "Q19643" else ""
    q = f"""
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
    rows = run_sparql(f"supp_{pq}", q)
    added = 0
    for b in rows:
        uri = (b.get("person") or {}).get("value", "")
        qid = uri.rsplit("/", 1)[-1]
        if not re.match(r"^Q\d+$", qid):
            continue
        if qid not in collected:
            added += 1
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
            "regionHints": [],
            "positions": [],
        })
        if region_hint not in rec["regionHints"]:
            rec["regionHints"].append(region_hint)
        rec["positions"].append({
            "positionQid": pq,
            "start": (b.get("start") or {}).get("value"),
            "end": (b.get("end") or {}).get("value"),
            "polityLabel": (b.get("polityLabel") or {}).get("value"),
        })
    print(f"supp_{pq} ({label_group}): rows={len(rows)} new_qids={added}", flush=True)

# Also harvest well-linked ancient monarchs by occupation P106 = wd:Q116 with birth/death <= 600 CE
q_ancient = """
SELECT DISTINCT ?person ?personLabel ?personDescription ?sitelinks ?birth ?death ?img ?gender ?dynastyLabel ?countryLabel ?article WHERE {
  ?person wdt:P31 wd:Q5 ;
          wdt:P106 wd:Q116 ;
          wdt:P570 ?death ;
          wikibase:sitelinks ?sitelinks .
  FILTER(?death < "0650-01-01T00:00:00Z"^^xsd:dateTime && ?sitelinks >= 12)
  OPTIONAL { ?person wdt:P569 ?birth . }
  OPTIONAL { ?person wdt:P18 ?img . }
  OPTIONAL { ?person wdt:P21 ?gender . }
  OPTIONAL { ?person wdt:P53 ?dynasty . }
  OPTIONAL { ?person wdt:P27 ?country . }
  OPTIONAL { ?article schema:about ?person ; schema:isPartOf <https://en.wikipedia.org/> . }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en,zh,ar,fa,fr,es,de,ja,ko". }
}
LIMIT 900
"""
rows_anc = run_sparql("ancient_monarchs_p106", q_ancient)
added_anc = 0
for b in rows_anc:
    uri = (b.get("person") or {}).get("value", "")
    qid = uri.rsplit("/", 1)[-1]
    if not re.match(r"^Q\d+$", qid):
        continue
    if qid not in collected:
        added_anc += 1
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
        "regionHints": [],
        "positions": [],
    })
    if b.get("countryLabel"):
        rec["positions"].append({
            "positionQid": "P106_Q116",
            "polityLabel": b["countryLabel"].get("value"),
        })
print(f"ancient_monarchs_p106: rows={len(rows_anc)} new_qids={added_anc}", flush=True)

sparql_file.write_text(json.dumps(collected, ensure_ascii=False), encoding="utf-8")
print(f"Updated SPARQL merged QIDs: {len(collected)}")
