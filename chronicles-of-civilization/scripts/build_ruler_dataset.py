#!/usr/bin/env python3
"""
Phase 3-12 Global Historical Rulers Acquisition, Normalization, Entity Resolution,
Portrait Verification, Battle Cross-Linking & Sharded Output Pipeline
for Chronicles of Civilization.

Preserves all external repository originals under ../external-repos/ untouched.
Writes intermediate audit artifacts to ../external-repos/ruler-pipeline-artifacts/.
Writes production application assets to public/data/rulers/ and updates
public/data/source-registry.json.
"""

from __future__ import annotations

import csv
import datetime as dt
import hashlib
import html
import json
import re
import unicodedata
import urllib.parse
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

from fetch_wikidata_rulers import (
    CACHE_DIR,
    ENTITIES_CACHE,
    EXT_DIR,
    PROJECT_ROOT,
    fetch_commons_imageinfo,
    fetch_wiki_extracts,
    fetch_wikidata_entities,
    fetch_wikidata_labels,
    resolve_enwiki_titles_to_qids,
)

PUBLIC_DATA = PROJECT_ROOT / "public" / "data"
OUT_RULERS_DIR = PUBLIC_DATA / "rulers"
OUT_SHARDS_DIR = OUT_RULERS_DIR / "dossiers"
ARTIFACTS_DIR = EXT_DIR / "ruler-pipeline-artifacts"
DOSSIERS_BATTLES_DIR = PUBLIC_DATA / "battles" / "dossiers"
REGISTRY_PATH = PUBLIC_DATA / "source-registry.json"

for d in (OUT_RULERS_DIR, OUT_SHARDS_DIR, ARTIFACTS_DIR):
    d.mkdir(parents=True, exist_ok=True)

NUM_SHARDS = 64

# Pre-mapped Wikidata QIDs for curated Chronicles rulers & cross-referenced sovereign IDs in polities.ts/wars.ts
CURATED_QID_HINTS: dict[str, str] = {
    "alexander_the_great": "Q8409",
    "cyrus_the_great": "Q8423",
    "augustus": "Q1405",
    "genghis_khan": "Q720",
    "mehmed_ii": "Q34503",
    "ashoka_the_great": "Q8589",
    "emperor_taizong_tang": "Q9701",
    "napoleon_bonaparte": "Q517",
    "akbar_the_great": "Q8597",
    "justinian_i": "Q41866",
    "darius_i": "Q44228",
    "xerxes_i": "Q131976",
    "darius_iii": "Q189983",
    "philip_ii": "Q130667",
    "qin_shi_huang": "Q7192",
    "emperor_wu_of_han": "Q7225",
    "kublai_khan": "Q7523",
    "suleiman_the_magnificent": "Q8474",
    "charlemagne": "Q3044",
    "saladin": "Q8581",
    "constantine_i": "Q8413",
    "trajan": "Q1425",
    "hadrian": "Q1427",
    "marcus_aurelius": "Q1430",
    "julius_caesar": "Q1048",
    "cleopatra": "Q635",
    "ramesses_ii": "Q1528",
    "hammurabi": "Q36359",
    "chandragupta_maurya": "Q189747",
    "elizabeth_i": "Q7207",
    "louis_xiv": "Q7742",
    "peter_the_great": "Q8479",
    "catherine_the_great": "Q36450",
    "tokugawa_ieyasu": "Q171977",
    "mansa_musa": "Q171216",
    "abbas_the_great": "Q171349",
    "harun_al_rashid": "Q131002",
}

NON_SOVEREIGN_TITLE_RE = re.compile(
    r"\b(poet|painter|sculptor|philosopher|physicist|chemist|astronomer|mathematician|composer|"
    r"playwright|novelist|historian|playwright|architect|bishop|archbishop|cardinal|saint)\b",
    re.I,
)


def shard_for_id(ruler_id: str, qid: str | None = None) -> int:
    if qid and re.match(r"^Q\d+$", qid):
        return int(qid[1:]) % NUM_SHARDS
    h = hashlib.md5(ruler_id.encode("utf-8")).hexdigest()
    return int(h[:8], 16) % NUM_SHARDS


def norm_str(text: str | None) -> str:
    if not text:
        return ""
    s = unicodedata.normalize("NFKD", text)
    s = "".join(ch for ch in s if not unicodedata.combining(ch))
    s = re.sub(r"\([^)]*\)", "", s.lower())
    s = re.sub(r"[^a-z0-9\u4e00-\u9fff ]+", " ", s)
    return " ".join(s.split())


def norm_name_strict(text: str | None) -> str:
    s = norm_str(text)
    # Remove common leading honorifics for fuzzy name alignment while preserving regnal numerals!
    s = re.sub(r"^(emperor|king|queen|sultan|caliph|shah|khan|prince|duke|tsar|pharaoh|president|prime minister)\s+", "", s)
    return s.strip()


def extract_regnal_numeral(name: str | None) -> str | None:
    if not name:
        return None
    m = re.search(r"\b(I|II|III|IV|V|VI|VII|VIII|IX|X|XI|XII|XIII|XIV|XV|XVI|XVII|XVIII|XIX|XX)\b", name)
    return m.group(1) if m else None


def hist_to_astro_year(y: int | None) -> int | None:
    """Convert historical year numbering (no year 0: -356 = 356 BCE) to Chronicles astronomical years (0 = 1 BCE, -355 = 356 BCE)."""
    if y is None:
        return None
    return y + 1 if y < 0 else y


def safe_int_year(val: Any) -> int | None:
    if val is None or val == "" or val == "NA":
        return None
    if isinstance(val, int):
        return val
    if isinstance(val, float):
        return int(round(val)) if not (val != val) else None
    s = str(val).strip()
    # Historical/Wikidata ISO date string: e.g. "-0356-07-20T00:00:00Z" or "+1451-02-03T00:00:00Z"
    m = re.match(r"^([+-]?\d{1,5})(?:-\d{2}-\d{2})?", s)
    if m:
        return int(m.group(1))
    return None


def parse_year_only(val: Any) -> int | None:
    if val is None:
        return None
    s = str(val).strip()
    if not s or s == "NA":
        return None
    m = re.match(r"^([+-]?\d{1,5})", s)
    if not m:
        return None
    y = int(m.group(1))
    if "bc" in s.lower() and y > 0:
        return -y
    return y


def map_region(raw: str | None, polity: str | None = None) -> str:
    txt = f"{raw or ''} {polity or ''}".lower()
    if any(k in txt for k in ("egypt", "kush", "nubia", "africa", "ethiop", "mali", "songhai", "kongo", "zulu", "benin", "morocco", "algeria", "tunisia", "nigeria", "ghana", "kenya", "uganda", "madagascar", "merina", "bornu", "rwanda", "burundi", "senegal", "south africa", "sudan", "libya", "congo", "cameroon", "ivory coast", "chad", "angola", "tanzania", "zimbabwe", "ashanti")):
        return "africa"
    if any(k in txt for k in ("south asia", "india", "mughal", "maurya", "gupta", "chola", "delhi", "maratha", "vijayanagara", "kushan", "pakistan", "bengal", "sri lanka", "kandy", "nepal", "bhutan", "mysore", "hyderabad", "sikh", "pala", "pandya", "cheras")):
        return "south_asia"
    if any(k in txt for k in ("east asia", "china", "chinese", "han", "tang", "song", "ming", "qing", "yuan", "zhou", "qin", "japan", "shogun", "korea", "joseon", "goryeo", "silla", "goguryeo", "baekje", "mongol", "liao", "jin", "tibet", "taiwan", "manchu")):
        return "east_asia"
    if any(k in txt for k in ("southeast asia", "khmer", "cambodia", "siam", "thailand", "ayutthaya", "rattanakosin", "vietnam", "dai viet", "burma", "myanmar", "konbaung", "java", "majapahit", "srivijaya", "indonesia", "aceh", "malacca", "philippines", "brunei", "laos")):
        return "southeast_asia"
    if any(k in txt for k in ("central asia", "steppe", "uzbek", "kazakh", "timur", "samarkand", "bukhara", "khwarazm", "samanid", "karakhanid", "golden horde", "chagatai", "ilkhan", "afghan")):
        return "central_asia"
    if any(k in txt for k in ("middle east", "persia", "iran", "ottoman", "byzant", "arab", "caliph", "umayyad", "abbasid", "fatimid", "ayyubid", "mamluk", "seljuk", "safavid", "qajar", "babylon", "assyria", "sumer", "akkad", "hittite", "israel", "judah", "jerusalem", "syria", "iraq", "turkey", "anatolia", "saudi", "yemen", "oman", "jordan", "parthia", "sasan", "achaemenid", "urartu")):
        return "middle_east"
    if any(k in txt for k in ("america", "inca", "aztec", "maya", "mexic", "peru", "brazil", "argentina", "colombia", "chile", "united states", "canada", "venezuela", "ecuador", "bolivia", "cuba", "haiti")):
        return "americas"
    if any(k in txt for k in ("australia", "new zealand", "hawaii", "tonga", "samoa", "fiji", "oceania", "polynesia")):
        return "oceania"
    if any(k in txt for k in ("europe", "rome", "roman", "greece", "greek", "macedon", "france", "french", "england", "britain", "uk", "united kingdom", "scotland", "spain", "castile", "aragon", "portugal", "germany", "holy roman", "prussia", "austria", "habsburg", "italy", "venice", "papal", "russia", "kievan", "poland", "lithuania", "hungary", "sweden", "denmark", "norway", "netherlands", "belgium", "switzerland", "bohemia", "serbia", "bulgaria", "albania", "romania", "ireland", "flanders", "navarre")):
        return "europe"
    return "europe" if any(k in txt for k in ("duke of", "archduke", "elector", "earl")) else "global"


def era_from_year(y: int | None) -> str:
    if y is None:
        return "medieval"
    if y < -500:
        return "ancient"
    if y < 284:
        return "classical"
    if y < 600:
        return "late_antiquity"
    if y < 1453:
        return "medieval"
    if y < 1789:
        return "early_modern"
    return "modern"


def classify_ruler_role(title_str: str, category_hint: str | None = None) -> str:
    t = (title_str or "").lower()
    if category_hint in ("monarch", "sovereign_ruler", "regent", "co_ruler", "political_leader"):
        return category_hint
    if "regent" in t:
        return "regent"
    if "co-ruler" in t or "co-monarch" in t or "joint ruler" in t:
        return "co_ruler"
    if any(w in t for w in ("president", "prime minister", "chancellor", "premier", "general secretary", "chairman", "head of government", "dictator", "minister-president", "taoishigh", "consul")):
        return "political_leader"
    if any(w in t for w in ("king", "queen", "emperor", "empress", "pharaoh", "sultan", "caliph", "shah", "khan", "khagan", "tsar", "tzar", "kaiser", "duke", "grand duke", "prince", "principality", "archduke", "marquis", "emir", "bey", "mansa", "askia", "sapa inca", "tlatoani", "shogun", "negus", "oba ", "manikongo", "doge", "pope", "elector", "monarch", "sovereign", "mai ", "shehu", "ras ", "raja", "maharaja", "chhatrapati", "nizam", "peshwa")):
        return "monarch"
    return "sovereign_ruler"


def classify_portrait(filename: str | None, url: str | None, death_year: int | None, commons_meta: dict[str, Any] | None) -> tuple[str, str]:
    """Honest classification of portraits strictly distinguishing sculptures/coins/posthumous art vs contemporary portraits."""
    if not url:
        return "unavailable", "unavailable"
    fn = (filename or url or "").lower()
    meta_txt = ""
    date_orig = ""
    verified = "unverified_url"
    if commons_meta:
        if commons_meta.get("license") or commons_meta.get("artist") or commons_meta.get("descriptionUrl"):
            verified = "verified_commons"
        meta_txt = f"{commons_meta.get('objectName') or ''} {commons_meta.get('artist') or ''} {commons_meta.get('credit') or ''}".lower()
        date_orig = str(commons_meta.get("dateOriginal") or "")

    combined = f"{fn} {meta_txt}"
    if any(k in combined for k in ("coin", "denarius", "aureus", "solidus", "drachm", "tetradrachm", "stater", "seal", "bulla", "numism")):
        return "coin_or_seal", verified
    if any(k in combined for k in ("bust", "statue", "sculpture", "marble", "bronze", "relief", "sphinx", "mummy", "mask", "obelisk", "stele", "monument", "terracotta", "effigy")):
        return "sculpture_or_bust", verified
    if any(k in combined for k in ("reconstruction", "modern art", "concept", "illustration by")):
        return "modern_reconstruction", verified

    # Check photography era (>= 1840) vs pre-photography
    m_yr = re.search(r"(1[0-9]{3}|20[0-2][0-9])", date_orig)
    art_year = int(m_yr.group(1)) if m_yr else None
    if death_year is not None and death_year >= 1845 and any(k in fn for k in (".jpg", ".jpeg", "photo", "portrait", "official")):
        if not art_year or art_year >= 1840:
            return "contemporary_portrait", verified
    if death_year is not None and art_year is not None:
        if art_year <= death_year + 5:
            return "contemporary_portrait", verified
        if art_year > death_year + 10:
            return "later_depiction", verified
    if death_year is not None and death_year < 1835:
        return "later_depiction", verified
    return "contemporary_portrait", verified


def commons_filename_from_url(url: str | None) -> str | None:
    if not url:
        return None
    u = str(url).strip()
    if "Special:FilePath/" in u:
        part = u.split("Special:FilePath/", 1)[1].split("?", 1)[0]
        return urllib.parse.unquote(part).replace(" ", "_")
    if "upload.wikimedia.org/wikipedia/commons/" in u:
        # Handle .../thumb/a/ab/Filename.jpg/960px-Filename.jpg or .../a/ab/Filename.jpg
        parts = u.split("/wikipedia/commons/", 1)[1].split("/")
        if parts and parts[0] == "thumb" and len(parts) >= 4:
            return urllib.parse.unquote(parts[3]).replace(" ", "_")
        if len(parts) >= 3:
            return urllib.parse.unquote(parts[2]).split("?", 1)[0].replace(" ", "_")
    if not u.startswith("http"):
        return urllib.parse.unquote(u).replace(" ", "_")
    return None


VALID_IMAGE_EXT_RE = re.compile(r"\.(jpe?g|png|webp|gif|svg|tiff?)$", re.I)


def commons_thumb_url(filename: str) -> str | None:
    """Build deterministic direct upload.wikimedia.org 500px CDN URL (avoids Special:FilePath redirects & non-standard 360px 400s)."""
    fn = urllib.parse.unquote(filename).replace(" ", "_").strip()
    if not fn or not VALID_IMAGE_EXT_RE.search(fn):
        return None
    md5_hex = hashlib.md5(fn.encode("utf-8")).hexdigest()
    q_fn = urllib.parse.quote(fn, safe="()-.,'!")
    low = fn.lower()
    if low.endswith(".svg"):
        tail = f"500px-{q_fn}.png"
    elif low.endswith((".tif", ".tiff")):
        tail = f"500px-{q_fn}.jpg"
    else:
        tail = f"500px-{q_fn}"
    return f"https://upload.wikimedia.org/wikipedia/commons/thumb/{md5_hex[0]}/{md5_hex[:2]}/{q_fn}/{tail}"


def normalize_portrait_url(raw_thumb: str | None, filename: str | None) -> str | None:
    if filename:
        # Prefer direct fast upload.wikimedia.org 500px CDN URL over Special:FilePath or utm-tagged thumb.wikimedia.org
        direct = commons_thumb_url(filename)
        if direct:
            return direct
    if not raw_thumb:
        return None
    u = str(raw_thumb).strip().split("?")[0]
    u = u.replace("https://thumb.wikimedia.org/", "https://upload.wikimedia.org/")
    u = re.sub(r"/\d+px-", "/500px-", u)
    if "Special:FilePath/" in u:
        fn = commons_filename_from_url(u)
        return commons_thumb_url(fn) if fn else None
    return u


def enwiki_title_from_url(url: str | None) -> str | None:
    if not url or "wikipedia.org/wiki/" not in url:
        return None
    return urllib.parse.unquote(url.split("/wiki/", 1)[1].split("#", 1)[0]).replace("_", " ").strip()


def split_bio_paragraphs(extract: str | None, fallback_summary: str | None = None) -> dict[str, Any]:
    """Splits genuine historical text into structural biography slots cleanly without fabricating template filler."""
    text = (extract or "").strip()
    if not text and fallback_summary:
        text = fallback_summary.strip()
    if not text:
        return {"summary": "", "earlyLife": None, "riseToPower": None, "reign": None, "achievements": None, "militaryCareer": None, "legacy": None}

    paras = [p.strip() for p in re.split(r"\n{2,}", text) if p.strip()]
    summary = paras[0] if paras else text
    rest = paras[1:]

    early = rise = reign = ach = mil = legacy = None
    reign_chunks: list[str] = []

    for p in rest:
        pl = p.lower()
        if legacy is None and any(k in pl for k in ("legacy", "remembered", "historians", "considered one of", "assessed", "reputation", "revered", "regarded as", "later years", "death")):
            if p == rest[-1] or "legacy" in pl or "historians" in pl or "considered" in pl:
                legacy = p
                continue
        if early is None and any(k in pl for k in ("born ", "early life", "youth", "son of", "daughter of", "childhood", "education")):
            early = p
            continue
        if rise is None and any(k in pl for k in ("came to power", "ascended", "seized", "crowned", "became king", "became emperor", "elected", "succeeded", "overthrew", "coup")):
            rise = p
            continue
        if mil is None and any(k in pl for k in ("battle", "war ", "campaign", "siege", "invasion", "military", "army", "conquest", "defeated")):
            mil = p
            continue
        if ach is None and any(k in pl for k in ("reform", "law", "code", "built", "architect", "founded", "patron", "economy", "infrastructure", "edicts")):
            ach = p
            continue
        reign_chunks.append(p)

    if reign_chunks:
        reign = "\n\n".join(reign_chunks[:3])
    return {
        "summary": summary,
        "earlyLife": early,
        "riseToPower": rise,
        "reign": reign,
        "achievements": ach,
        "militaryCareer": mil,
        "legacy": legacy,
    }


def load_curated_polities_and_refs() -> tuple[dict[str, dict], dict[str, dict], dict[str, dict], dict[str, list[str]]]:
    """Reads curated POLITIES, WARS, BATTLES metadata lightly from TypeScript/JSON sources."""
    polities_by_id: dict[str, dict] = {}
    polities_by_name: dict[str, str] = {}
    ts_pol = (PROJECT_ROOT / "src" / "data" / "polities.ts").read_text(encoding="utf-8")
    # Parse each top-level entry safely using regex for id, name, alternativeNames, region, startDate, endDate, capitalName
    blocks = re.split(r"\n\s*'([a-z0-9_]+)':\s*\{", ts_pol)
    for i in range(1, len(blocks), 2):
        pid = blocks[i]
        body = blocks[i + 1]
        m_name = re.search(r"name:\s*'([^']+)'", body)
        m_reg = re.search(r"region:\s*'([^']+)'", body)
        m_cap = re.search(r"capitalName:\s*'([^']+)'", body)
        m_rulers = re.search(r"rulers:\s*\[([^\]]*)\]", body)
        r_refs = re.findall(r"'([^']+)'", m_rulers.group(1)) if m_rulers else []
        pname = m_name.group(1) if m_name else pid
        polities_by_id[pid] = {
            "id": pid,
            "name": pname,
            "region": m_reg.group(1) if m_reg else "europe",
            "capital": m_cap.group(1) if m_cap else None,
            "rulers": r_refs,
        }
        polities_by_name[norm_str(pname)] = pid

    # Cliopatria polities lookup by QID and normalized name
    clio_by_qid: dict[str, dict] = {}
    clio_by_name: dict[str, dict] = {}
    clio_list = json.loads((PUBLIC_DATA / "cliopatria" / "polities.json").read_text(encoding="utf-8"))
    for cp in (clio_list if isinstance(clio_list, list) else clio_list.values()):
        q = (cp.get("wikidataId") or "").strip()
        if q:
            clio_by_qid[q] = cp
        clio_by_name[norm_str(cp.get("name"))] = cp

    # Collect curated wars
    wars_by_id: dict[str, dict] = {}
    ts_wars = (PROJECT_ROOT / "src" / "data" / "wars.ts").read_text(encoding="utf-8")
    wblocks = re.split(r"\n\s*'([a-z0-9_]+)':\s*\{", ts_wars)
    for i in range(1, len(wblocks), 2):
        wid = wblocks[i]
        body = wblocks[i + 1]
        m_name = re.search(r"name:\s*'([^']+)'", body)
        m_st = re.search(r"startDate:\s*(-?\d+)", body)
        m_en = re.search(r"endDate:\s*(-?\d+)", body)
        cmd_block = re.search(r"commanders:\s*\[([^\]]*)\]", body, re.S)
        cmd_names = re.findall(r"name:\s*'([^']+)'", cmd_block.group(1)) if cmd_block else []
        cmd_rids = re.findall(r"rulerId:\s*'([^']+)'", cmd_block.group(1)) if cmd_block else []
        wars_by_id[wid] = {
            "id": wid,
            "name": m_name.group(1) if m_name else wid,
            "startDate": int(m_st.group(1)) if m_st else None,
            "endDate": int(m_en.group(1)) if m_en else None,
            "commanders": cmd_names,
            "rulerIds": cmd_rids,
        }

    # Parse curated rulers.ts verbatim metadata (10 curated entries)
    curated_rulers: dict[str, dict] = {}
    ts_rul = (PROJECT_ROOT / "src" / "data" / "rulers.ts").read_text(encoding="utf-8")
    rblocks = re.split(r"\n\s*'([a-z0-9_]+)':\s*\{", ts_rul)
    for i in range(1, len(rblocks), 2):
        rid = rblocks[i]
        body = rblocks[i + 1]
        def _g(field):
            m = re.search(rf"{field}:\s*'((?:\\'|[^'])*)'", body)
            return m.group(1).replace("\\'", "'") if m else None
        def _n(field):
            m = re.search(rf"{field}:\s*(-?\d+)", body)
            return int(m.group(1)) if m else None
        def _arr(field):
            m = re.search(rf"{field}:\s*\[([^\]]*)\]", body, re.S)
            return [x.replace("\\'", "'") for x in re.findall(r"'((?:\\'|[^'])*)'", m.group(1))] if m else []
        curated_rulers[rid] = {
            "id": rid,
            "name": _g("name") or rid,
            "alternativeNames": _arr("alternativeNames"),
            "reignStart": _n("reignStart"),
            "reignEnd": _n("reignEnd"),
            "birthYear": _n("birthYear"),
            "deathYear": _n("deathYear"),
            "dynasty": _g("dynasty"),
            "polityId": _g("polityId") or "unknown",
            "predecessor": _g("predecessor"),
            "successor": _g("successor"),
            "capital": _g("capital"),
            "majorWars": _arr("majorWars"),
            "majorBattles": _arr("majorBattles"),
            "majorReforms": _arr("majorReforms"),
            "majorEvents": _arr("majorEvents"),
            "historicalLegacy": _g("historicalLegacy") or "",
            "sources": _arr("sources"),
            "certainty": _g("certainty") or "well_established",
        }

    return polities_by_id, clio_by_qid, clio_by_name, {"curated": curated_rulers, "wars": wars_by_id, "pol_names": polities_by_name}


def parse_curated_battles() -> list[dict[str, Any]]:
    ts_bat = (PROJECT_ROOT / "src" / "data" / "battles.ts").read_text(encoding="utf-8")
    bblocks = re.split(r"\n\s*'([a-z0-9_]+)':\s*\{", ts_bat)
    battles = []
    for i in range(1, len(bblocks), 2):
        bid = bblocks[i]
        body = bblocks[i + 1]
        m_name = re.search(r"name:\s*'((?:\\'|[^'])*)'", body)
        m_yr = re.search(r"year:\s*(-?\d+)", body)
        m_ds = re.search(r"dateString:\s*'((?:\\'|[^'])*)'", body)
        m_win = re.search(r"winningSideId:\s*'([^']+)'", body)
        m_los = re.search(r"losingSideId:\s*'([^']+)'", body)
        m_out = re.search(r"outcome:\s*'([^']+)'", body)
        sides = []
        # Extract each combatant block
        c_section = re.search(r"combatants:\s*\[(.*?)\]\s*,\s*result:", body, re.S)
        if c_section:
            for cb in re.finditer(r"\{(.*?)\}", c_section.group(1), re.S):
                cbody = cb.group(1)
                pid_m = re.search(r"polityId:\s*'([^']+)'", cbody)
                lbl_m = re.search(r"label:\s*'((?:\\'|[^'])*)'", cbody)
                cmd_m = re.search(r"commanders:\s*\[([^\]]*)\]", cbody)
                cmds = [x.replace("\\'", "'").replace("†", "").strip() for x in re.findall(r"'((?:\\'|[^'])*)'", cmd_m.group(1))] if cmd_m else []
                sides.append({
                    "polityId": pid_m.group(1) if pid_m else "",
                    "polityName": lbl_m.group(1).replace("\\'", "'") if lbl_m else "",
                    "commanders": cmds,
                })
        battles.append({
            "id": bid,
            "name": m_name.group(1).replace("\\'", "'") if m_name else bid,
            "year": int(m_yr.group(1)) if m_yr else 0,
            "dateString": m_ds.group(1) if m_ds else "",
            "winningSideId": m_win.group(1) if m_win else None,
            "losingSideId": m_los.group(1) if m_los else None,
            "outcome": m_out.group(1) if m_out else "Victory",
            "sides": sides,
        })
    return battles


def extract_all_raw_candidates(extras_bundle: dict[str, Any]) -> list[dict[str, Any]]:
    """Extracts structured raw candidates across all fetched GitHub repositories & SPARQL cache."""
    raw: list[dict[str, Any]] = []
    source_counts = Counter()

    # 1. Curated Chronicles Rulers (highest precedence)
    for rid, r in extras_bundle["curated"].items():
        source_counts["chronicles_curated"] += 1
        raw.append({
            "srcTag": "chronicles_curated",
            "sourceLevel": 1,
            "curatedId": rid,
            "qid": CURATED_QID_HINTS.get(rid),
            "name": r["name"],
            "aliases": r["alternativeNames"],
            "titles": [r["alternativeNames"][0]] if r["alternativeNames"] else [],
            "polityId": r["polityId"],
            "polityName": extras_bundle["polities"].get(r["polityId"], {}).get("name", r["polityId"]),
            "reignStart": r["reignStart"],
            "reignEnd": r["reignEnd"],
            "birthYear": r["birthYear"],
            "deathYear": r["deathYear"],
            "dynasty": r["dynasty"],
            "capital": r["capital"],
            "predecessorNames": [r["predecessor"]] if r["predecessor"] else [],
            "successorNames": [r["successor"]] if r["successor"] else [],
            "majorWars": r["majorWars"],
            "majorBattles": r["majorBattles"],
            "majorReforms": r["majorReforms"],
            "majorEvents": r["majorEvents"],
            "legacyText": r["historicalLegacy"],
            "sourceIds": r["sources"],
            "certainty": r["certainty"],
        })

    # 2. Crusader Atlas (CC BY 4.0)
    ca_path = EXT_DIR / "crusaderatlas" / "data" / "json" / "rulers.json"
    if ca_path.exists():
        ca = json.loads(ca_path.read_text(encoding="utf-8"))
        for r in ca.get("rulers") or []:
            source_counts["crusaderatlas"] += 1
            bio_arr = r.get("bio") or []
            wp_en = (r.get("wikipedia") or {}).get("en")
            raw.append({
                "srcTag": "crusaderatlas",
                "sourceLevel": 2,
                "externalId": f"crusaderatlas:{r.get('id')}",
                "name": r.get("name"),
                "aliases": [r["epithet"]] if r.get("epithet") else [],
                "titles": [r["regnal_title"]] if r.get("regnal_title") else ["Monarch of Jerusalem"],
                "polityName": "Kingdom of Jerusalem",
                "regionHint": "middle_east",
                "dynasty": r.get("dynasty"),
                "reignStart": safe_int_year(r.get("reign_start")),
                "reignEnd": safe_int_year(r.get("reign_end")),
                "predecessorNames": [r["predecessor"]] if r.get("predecessor") else [],
                "successorNames": [r["successor"]] if r.get("successor") else [],
                "extract": "\n\n".join(bio_arr) if isinstance(bio_arr, list) else str(bio_arr),
                "imageRaw": r.get("image"),
                "wikipediaUrl": wp_en,
                "enwikiTitle": enwiki_title_from_url(wp_en),
                "sourceInfo": {
                    "id": "crusaderatlas",
                    "title": "Crusader Atlas — Monarchs of Jerusalem",
                    "url": wp_en or "https://github.com/mintycake420/crusaderatlas",
                    "license": "CC BY 4.0",
                    "sourceLevel": 2,
                },
            })

    # 3. European Monarchies Timeline (MIT)
    emt_path = EXT_DIR / "european-monarchies-timeline" / "data" / "timeline.json"
    if emt_path.exists():
        emt = json.loads(emt_path.read_text(encoding="utf-8"))
        pol_map = {p["id"]: p for p in emt.get("polities") or []}
        house_map = {h["id"]: h for h in emt.get("houses") or []}
        src_map = {s["id"]: s for s in emt.get("sources") or []}
        reigns_by_person = defaultdict(list)
        for rg in emt.get("reigns") or []:
            reigns_by_person[rg["person_id"]].append(rg)
        for person in emt.get("persons") or []:
            p_reigns = reigns_by_person.get(person["id"], [])
            if not p_reigns:
                continue
            source_counts["european_monarchies_timeline"] += 1
            starts = [rg["start"] for rg in p_reigns if rg.get("start") is not None]
            ends = [rg["end"] for rg in p_reigns if rg.get("end") is not None]
            ongoing = any(rg.get("end") is None for rg in p_reigns)
            first_rg = p_reigns[0]
            pol_obj = pol_map.get(first_rg.get("polity_id"), {})
            house_obj = house_map.get(first_rg.get("house_id"), {})
            en_title = person.get("wikipedia_title") or enwiki_title_from_url(person.get("url"))
            notes = "; ".join(rg.get("note", "") for rg in p_reigns if rg.get("note"))
            reign_entries = []
            cites = []
            for rg in p_reigns:
                po = pol_map.get(rg.get("polity_id"), {})
                ho = house_map.get(rg.get("house_id"), {})
                reign_entries.append({
                    "polityName": po.get("name") or rg.get("polity_id", ""),
                    "title": rg.get("title") or "Monarch",
                    "startYear": rg.get("start"),
                    "endYear": rg.get("end"),
                    "ongoing": rg.get("end") is None,
                    "dynasty": ho.get("name"),
                    "notes": rg.get("note"),
                })
                for c in rg.get("citations") or []:
                    so = src_map.get(c.get("source_id"))
                    if so:
                        cites.append(so)
            raw.append({
                "srcTag": "european_monarchies_timeline",
                "sourceLevel": 2,
                "externalId": f"emt:{person['id']}",
                "name": person.get("name"),
                "titles": list({rg.get("title") for rg in p_reigns if rg.get("title")}),
                "polityName": pol_obj.get("name") or first_rg.get("polity_id", "Europe"),
                "regionHint": "europe",
                "dynasty": house_obj.get("name"),
                "reignStart": min(starts) if starts else None,
                "reignEnd": 2026 if ongoing else (max(ends) if ends else None),
                "reignOngoing": ongoing,
                "reigns": reign_entries,
                "notes": notes,
                "wikipediaUrl": person.get("url") if "wikipedia.org" in (person.get("url") or "") else (f"https://en.wikipedia.org/wiki/{urllib.parse.quote(en_title.replace(' ', '_'))}" if en_title else None),
                "enwikiTitle": en_title,
                "sourceInfo": {
                    "id": "european_monarchies_timeline",
                    "title": "The Braided Crowns of Europe (European Monarchies Timeline)",
                    "url": (cites[0]["url"] if cites else "https://github.com/danielpradilla/european-monarchies-timeline"),
                    "license": "MIT",
                    "sourceLevel": 2,
                },
            })

    # 4. Padişahlar Atlası (CC BY 4.0)
    pad_csv = EXT_DIR / "padisahlar-atlasi-data" / "sultans.csv"
    if pad_csv.exists():
        # Group multiple reigns per sultan_no / name_en
        pad_by_name = defaultdict(list)
        with open(pad_csv, "r", encoding="utf-8") as f:
            for row in csv.DictReader(f):
                key = row.get("name_en") or row.get("name_tr")
                pad_by_name[key].append(row)
        for nm, rows in pad_by_name.items():
            source_counts["padisahlar_atlasi"] += 1
            starts = [safe_int_year(r.get("reign_start")) for r in rows if safe_int_year(r.get("reign_start")) is not None]
            ends = [safe_int_year(r.get("reign_end")) for r in rows if safe_int_year(r.get("reign_end")) is not None]
            r0 = rows[0]
            epithets = [r.get("epithet_en") for r in rows if r.get("epithet_en") and "saltanat" not in (r.get("epithet_tr") or "").lower()]
            is_pres = (r0.get("title") or "").lower() == "president"
            pol_name = "Republic of Turkey" if is_pres else "Ottoman Empire"
            raw.append({
                "srcTag": "padisahlar_atlasi",
                "sourceLevel": 2,
                "externalId": f"padisah:{nm}",
                "name": f"{nm} ({epithets[0]})" if epithets and nm != "Mustafa Kemal Atatürk" else nm,
                "nativeNames": [r0["name_tr"]] if r0.get("name_tr") else [],
                "aliases": [r0["name_tr"]] + epithets if r0.get("name_tr") else epithets,
                "titles": [r0.get("title", "Sultan").title()],
                "polityName": pol_name,
                "polityId": "ottoman_empire" if not is_pres else "turkey",
                "regionHint": "middle_east",
                "dynasty": "Republic of Turkey" if is_pres else "House of Osman",
                "reignStart": min(starts) if starts else None,
                "reignEnd": max(ends) if ends else None,
                "birthYear": safe_int_year(r0.get("birth_year")),
                "birthApprox": r0.get("birth_approx") == "1",
                "deathYear": safe_int_year(r0.get("death_year")),
                "reigns": [{
                    "polityId": "ottoman_empire" if not is_pres else "turkey",
                    "polityName": pol_name,
                    "title": r.get("title", "Sultan").title(),
                    "startYear": safe_int_year(r.get("reign_start")),
                    "endYear": safe_int_year(r.get("reign_end")),
                    "dynasty": "House of Osman" if not is_pres else None,
                    "notes": f"Territorial change records: +{r.get('gains', 0)} / -{r.get('losses', 0)} (peak {int(float(r.get('peak_area_km2', 0) or 0)):,} km²)" if r.get("peak_area_km2") else None,
                } for r in rows],
                "enwikiTitle": (
                    "Suleiman the Magnificent" if nm == "Suleiman I"
                    else "Suleiman II of the Ottoman Empire" if nm == "Suleiman II"
                    else "Ibrahim of the Ottoman Empire" if nm == "Ibrahim"
                    else "Mehmed II" if nm == "Mehmed II"
                    else nm
                ),
                "sourceInfo": {
                    "id": "padisahlar_atlasi",
                    "title": "Padişahlar Atlası / Atlas of the Ottoman Sultans",
                    "url": "https://github.com/padisahlaratlasi/padisahlar-atlasi-data",
                    "license": "CC BY 4.0",
                    "sourceLevel": 2,
                },
            })

    # 5. rulers-ofthepast (5,141 global QID-anchored rulers)
    rotp_dir = EXT_DIR / "rulers-ofthepast" / "data" / "rulers"
    if rotp_dir.exists():
        for fp in rotp_dir.glob("*.json"):
            obj = json.loads(fp.read_text(encoding="utf-8"))
            if not obj.get("name"):
                continue
            source_counts["rulers_ofthepast"] += 1
            wp_url = obj.get("wikipedia_url")
            pos_list = obj.get("positions") or []
            pos_clean = [p for p in pos_list if p and not p.lower().startswith("list of ")]
            raw.append({
                "srcTag": "rulers_ofthepast",
                "sourceLevel": 3,
                "externalId": f"rotp:{obj.get('id')}",
                "qid": obj.get("qid"),
                "name": obj.get("name"),
                "aliases": [obj["wd_label"]] if obj.get("wd_label") and obj.get("wd_label") != obj.get("name") else [],
                "titles": pos_clean[:4] or ([obj.get("wd_description")] if obj.get("wd_description") else []),
                "polityName": obj.get("realm") or obj.get("region_label") or "Historic State",
                "regionHint": map_region(obj.get("region_label"), obj.get("realm")),
                "eraHint": obj.get("era"),
                "dynasty": obj.get("family"),
                "dynastyQid": obj.get("family_qid"),
                "reignStart": obj.get("reign_from") if obj.get("reign_from") is not None else obj.get("year_from"),
                "reignEnd": obj.get("reign_to") if obj.get("reign_to") is not None else obj.get("year_to"),
                "reignOngoing": obj.get("year_to") == 2026 or obj.get("reign_to") == 2026,
                "birthYear": obj.get("birth_year"),
                "deathYear": obj.get("death_year"),
                "birthPlace": obj.get("birthplace"),
                "deathPlace": obj.get("deathplace"),
                "father": {"name": obj["father"], "qid": obj.get("father_qid")} if obj.get("father") else None,
                "mother": {"name": obj["mother"], "qid": obj.get("mother_qid")} if obj.get("mother") else None,
                "childrenList": [{"name": nm, "qid": q} for nm, q in zip(obj.get("children") or [], obj.get("children_qids") or [])],
                "predecessorObj": {"name": obj["predecessor"], "qid": obj.get("predecessor_qid")} if obj.get("predecessor") else None,
                "successorObj": {"name": obj["successor"], "qid": obj.get("successor_qid")} if obj.get("successor") else None,
                "extract": obj.get("extract"),
                "blurb": obj.get("blurb") or obj.get("wd_description"),
                "imageRaw": obj.get("image") or obj.get("image_lead") or obj.get("thumbnail"),
                "wikipediaUrl": wp_url,
                "enwikiTitle": obj.get("wp") or enwiki_title_from_url(wp_url),
                "sourceInfo": {
                    "id": "rulers_ofthepast",
                    "title": "Rulers of the Past (Wikidata CC0 & Wikipedia CC BY-SA 4.0)",
                    "url": wp_url or obj.get("wikidata_url"),
                    "license": "CC BY-SA 4.0 / CC0 1.0",
                    "sourceLevel": 3,
                },
            })

    # 6. rulers-ofancientegypt (411 Pharaohs)
    roae_dir = EXT_DIR / "rulers-ofancientegypt" / "data" / "rulers"
    if roae_dir.exists():
        for fp in roae_dir.glob("*.json"):
            obj = json.loads(fp.read_text(encoding="utf-8"))
            if not obj.get("name"):
                continue
            source_counts["rulers_ofancientegypt"] += 1
            aliases = [obj["throne_name"]] if obj.get("throne_name") else []
            rs = obj.get("reign_from") if obj.get("reign_from") is not None else obj.get("year_from")
            re_ = obj.get("reign_to") if obj.get("reign_to") is not None else obj.get("year_to")
            # Fallback to Egypt period midpoint ONLY mark approximate if individual year missing? Wait: DO NOT turn period bounds into exact individual reign dates; leave approximate note!
            raw.append({
                "srcTag": "rulers_ofancientegypt",
                "sourceLevel": 3,
                "externalId": f"roae:{obj.get('id')}",
                "qid": obj.get("qid"),
                "name": obj.get("name"),
                "aliases": aliases,
                "titles": ["Pharaoh of Egypt"],
                "polityName": f"Ancient Egypt ({obj.get('period_label')})" if obj.get("period_label") else "Ancient Egypt",
                "regionHint": "africa",
                "eraHint": "ancient",
                "dynasty": obj.get("dynasty") or obj.get("family"),
                "reignStart": rs,
                "reignEnd": re_,
                "reignApprox": True if obj.get("date_raw") and ("c." in str(obj["date_raw"]).lower() or rs is None) else False,
                "birthYear": obj.get("birth_year"),
                "deathYear": obj.get("death_year"),
                "birthPlace": obj.get("birthplace"),
                "deathPlace": obj.get("deathplace"),
                "predecessorObj": {"name": obj["predecessor"], "qid": obj.get("predecessor_qid")} if obj.get("predecessor") else None,
                "successorObj": {"name": obj["successor"], "qid": obj.get("successor_qid")} if obj.get("successor") else None,
                "extract": obj.get("extract"),
                "blurb": obj.get("wd_description") or (f"Egyptian Pharaoh of the {obj.get('dynasty') or obj.get('period_label')}" if obj.get("period_label") else None),
                "imageRaw": obj.get("image") or obj.get("image_lead"),
                "wikipediaUrl": obj.get("wikipedia_url"),
                "enwikiTitle": obj.get("wp") or enwiki_title_from_url(obj.get("wikipedia_url")),
                "sourceInfo": {
                    "id": "rulers_ofancientegypt",
                    "title": "Rulers of Ancient Egypt (Wikidata & Wikipedia)",
                    "url": obj.get("wikipedia_url") or obj.get("wikidata_url"),
                    "license": "CC BY-SA 4.0 / CC0 1.0",
                    "sourceLevel": 3,
                },
            })

    # 7. rulers-ofancientrome (112 Kings / Republic / Emperors)
    roar_dir = EXT_DIR / "rulers-ofancientrome" / "data" / "rulers"
    if roar_dir.exists():
        for fp in roar_dir.glob("*.json"):
            obj = json.loads(fp.read_text(encoding="utf-8"))
            if not obj.get("name"):
                continue
            source_counts["rulers_ofancientrome"] += 1
            raw.append({
                "srcTag": "rulers_ofancientrome",
                "sourceLevel": 3,
                "externalId": f"roar:{obj.get('id')}",
                "qid": obj.get("qid"),
                "name": obj.get("name"),
                "titles": obj.get("positions") or ([obj.get("wd_description")] if obj.get("wd_description") else []),
                "polityName": obj.get("period_label") or obj.get("realm") or "Roman State",
                "regionHint": "europe",
                "dynasty": obj.get("dynasty") or obj.get("family"),
                "reignStart": obj.get("reign_from") if obj.get("reign_from") is not None else obj.get("year_from"),
                "reignEnd": obj.get("reign_to") if obj.get("reign_to") is not None else obj.get("year_to"),
                "birthYear": obj.get("birth_year"),
                "deathYear": obj.get("death_year"),
                "birthPlace": obj.get("birthplace"),
                "deathPlace": obj.get("deathplace"),
                "predecessorObj": {"name": obj["predecessor"], "qid": obj.get("predecessor_qid")} if obj.get("predecessor") else None,
                "successorObj": {"name": obj["successor"], "qid": obj.get("successor_qid")} if obj.get("successor") else None,
                "extract": obj.get("extract"),
                "blurb": obj.get("wd_description"),
                "imageRaw": obj.get("image") or obj.get("image_lead"),
                "wikipediaUrl": obj.get("wikipedia_url"),
                "enwikiTitle": obj.get("wp") or enwiki_title_from_url(obj.get("wikipedia_url")),
                "sourceInfo": {
                    "id": "rulers_ofancientrome",
                    "title": "Rulers of Ancient Rome (Wikidata & Wikipedia)",
                    "url": obj.get("wikipedia_url") or obj.get("wikidata_url"),
                    "license": "CC BY-SA 4.0 / CC0 1.0",
                    "sourceLevel": 3,
                },
            })

    # 8. paregorios/roman-emperors (linked academic/museum metadata)
    re_csv = EXT_DIR / "roman-emperors" / "roman-emperors-copy.csv"
    if re_csv.exists():
        with open(re_csv, "r", encoding="utf-8") as f:
            for row in csv.DictReader(f):
                nm = row.get("NAME1") or row.get("DOCTITLE1")
                if not nm:
                    continue
                source_counts["roman_emperors_linked"] += 1
                doc1 = row.get("DOCURI1")
                dir_url = row.get("DOCURI3") if "roman-emperors.org" in (row.get("DOCURI3") or "") else (row.get("DOCURI2") if "roman-emperors.org" in (row.get("DOCURI2") or "") else None)
                nomisma = row.get("SAMEAS1") if "nomisma.org" in (row.get("SAMEAS1") or "") else None
                raw.append({
                    "srcTag": "roman_emperors_linked",
                    "sourceLevel": 1 if dir_url else 3,
                    "externalId": f"romemp:{row.get('URI', nm)}",
                    "name": nm,
                    "aliases": [row[k] for k in ("NAME2", "NAME3") if row.get(k)],
                    "titles": ["Roman / Byzantine Emperor"],
                    "polityName": "Roman / Byzantine Empire",
                    "regionHint": "europe",
                    "wikipediaUrl": doc1.replace("http://", "https://") if doc1 and "wikipedia.org" in doc1 else None,
                    "enwikiTitle": enwiki_title_from_url(doc1),
                    "externalIds": {k: v for k, v in [("nomisma", nomisma), ("viaf", row.get("SAMEAS2") or row.get("SAMEAS1"))] if v and "viaf" in v or "nomisma" in str(v)},
                    "sourceInfo": {
                        "id": "roman_emperors_linked",
                        "title": "De Imperatoribus Romanis / Nomisma Linked Roman Emperors",
                        "url": dir_url or nomisma or doc1,
                        "license": "Open Academic Linked Data",
                        "sourceLevel": 1 if dir_url else 3,
                    },
                })

    # 9. chinese-history (anthonyhann/chinese-history, CC0 facts + MIT)
    ch_dir = EXT_DIR / "chinese-history" / "persons"
    dynasty_names_zh = {
        "qin": "Qin Dynasty", "han": "Han Dynasty", "tang": "Tang Dynasty", "song": "Song Dynasty",
        "northern-song": "Northern Song Dynasty", "southern-song": "Southern Song Dynasty",
        "yuan": "Yuan Dynasty", "ming": "Ming Dynasty", "qing": "Qing Dynasty",
        "sui": "Sui Dynasty", "jin": "Jin Dynasty", "jin-jurchen": "Jin Dynasty (Jurchen)",
        "liao": "Liao Dynasty", "northern-wei": "Northern Wei", "chen": "Chen Dynasty",
        "five-dynasties": "Five Dynasties", "dali": "Dali Kingdom", "ewei": "Eastern Wei",
        "northern-qi": "Northern Qi", "northern-zhou": "Northern Zhou", "xia": "Xia Dynasty",
        "shang": "Shang Dynasty", "zhou": "Zhou Dynasty", "warring-states": "Warring States",
        "three-kingdoms": "Three Kingdoms", "southern-ming": "Southern Ming",
    }
    if ch_dir.exists():
        for fp in ch_dir.rglob("person.*.json"):
            arr = json.loads(fp.read_text(encoding="utf-8"))
            dyn_folder = fp.parent.name
            for p in arr:
                cats = p.get("category") or []
                reign = p.get("reign")
                # Strict sovereign filter: keep emperors, monarchs, or explicitly reigning rulers only!
                if not reign and not any(c in ("emperor", "monarch", "king", "ruler", "empress") for c in cats):
                    continue
                source_counts["chinese_history"] += 1
                disputes = []
                for field in ("birth", "death"):
                    b_obj = p.get(field) or {}
                    for dsp in b_obj.get("disputed") or []:
                        disputes.append(f"{field.title()} year dispute ({dsp.get('year')}): {dsp.get('source', '')}")
                if reign and reign.get("note"):
                    disputes_note = reign["note"]
                else:
                    disputes_note = None
                src_objs = p.get("sources") or []
                first_src = src_objs[0] if src_objs else {}
                raw.append({
                    "srcTag": "chinese_history",
                    "sourceLevel": 2,
                    "externalId": f"chhist:{p.get('id')}",
                    "qid": p.get("wikidata") if re.match(r"^Q\d+$", str(p.get("wikidata") or "")) else None,
                    "name": p.get("name"),
                    "nativeNames": [x for x in [p.get("name"), p.get("name_traditional")] if x],
                    "aliases": p.get("titles") or [],
                    "titles": (p.get("titles") or [])[:4] or ["Chinese Sovereign"],
                    "polityName": dynasty_names_zh.get(dyn_folder, dyn_folder.replace("-", " ").title()),
                    "regionHint": "east_asia",
                    "dynasty": dynasty_names_zh.get(dyn_folder, dyn_folder.replace("-", " ").title()),
                    "reignStart": safe_int_year((reign or {}).get("start")),
                    "reignEnd": safe_int_year((reign or {}).get("end")),
                    "birthYear": safe_int_year((p.get("birth") or {}).get("year")),
                    "deathYear": safe_int_year((p.get("death") or {}).get("year")),
                    "birthApprox": bool((p.get("birth") or {}).get("circa")),
                    "deathApprox": bool((p.get("death") or {}).get("circa")),
                    "extract": p.get("bio"),
                    "notes": disputes_note,
                    "disputes": disputes,
                    "sourceInfo": {
                        "id": "chinese_history",
                        "title": first_src.get("title") or "Twenty-Four Histories / chinese-history",
                        "url": "https://github.com/anthonyhann/chinese-history",
                        "license": "CC0 1.0 / CC BY-SA 4.0",
                        "sourceLevel": 2,
                    },
                })

    # 10. AOK_HundredsofSchools (Early Chinese Warring States & Spring & Autumn sovereigns ONLY)
    aok_csv = EXT_DIR / "AOK_HundredsofSchools" / "sample_wikipedia_biography_data.csv"
    if aok_csv.exists():
        with open(aok_csv, "r", encoding="utf-8", errors="replace") as f:
            for row in csv.DictReader(f):
                st = f"{row.get('cleaned_person_status') or ''} {row.get('person_status') or ''}"
                rb = parse_year_only(row.get("person_year_reign_begin"))
                re_ = parse_year_only(row.get("person_year_reign_end"))
                is_sovereign = rb is not None or (
                    any(k in st for k in ("国君", "君主", "皇帝", "天子", "国王"))
                    and not any(ex in st for ex in ("之子", "大夫", "家臣", "将领", "将军", "学者", "思想家", "诗人"))
                )
                if not is_sovereign:
                    continue
                nm = (row.get("person_name") or "").strip()
                if not nm:
                    continue
                source_counts["aok_chinese"] += 1
                raw.append({
                    "srcTag": "aok_chinese",
                    "sourceLevel": 3,
                    "externalId": f"aok:{row.get('person_ID') or nm}",
                    "name": nm,
                    "nativeNames": [nm],
                    "titles": [row.get("cleaned_person_status") or row.get("person_status") or "State Ruler"],
                    "polityName": (row.get("cleaned_person_state") or row.get("person_state") or "Zhou Feudal State").strip("[]' "),
                    "regionHint": "east_asia",
                    "eraHint": "ancient",
                    "reignStart": rb,
                    "reignEnd": re_,
                    "birthYear": parse_year_only(row.get("person_year_birth")),
                    "deathYear": parse_year_only(row.get("person_year_death")),
                    "extract": (row.get("person_summary") or "").split("== 参考文献 ==")[0].strip()[:900],
                    "sourceInfo": {
                        "id": "aok_chinese",
                        "title": "AOK Hundred Schools Historical Chinese Biographies",
                        "url": "https://github.com/queenieluo/AOK_HundredsofSchools",
                        "license": "Academic Research Dataset",
                        "sourceLevel": 3,
                    },
                })

    # 11. WhoRuled (data/facts/Q*.json — BOTH rulers and named political offices!)
    wr_dir = EXT_DIR / "WhoRuled" / "WhoRuled-main" / "data" / "facts"
    if wr_dir.exists():
        for fp in wr_dir.glob("Q*.json"):
            obj = json.loads(fp.read_text(encoding="utf-8"))
            pqid = obj.get("qid")
            pname = obj.get("name") or pqid
            for bucket, role_cat in (("rulers", "monarch"), ("offices", "political_leader")):
                for ent in obj.get(bucket) or []:
                    nm = (ent.get("name") or "").strip()
                    if not nm or nm.startswith("("):
                        continue
                    source_counts["whoruled"] += 1
                    title_str = ent.get("title") or ("Ruler" if bucket == "rulers" else "Political Leader")
                    src_obj = ent.get("source") or {}
                    raw.append({
                        "srcTag": "whoruled",
                        "sourceLevel": 3,
                        "externalId": f"wr:{pqid}:{norm_str(nm)}:{ent.get('from')}",
                        "name": nm,
                        "titles": [title_str],
                        "rulerCategory": classify_ruler_role(title_str, "political_leader" if bucket == "offices" else None),
                        "polityName": pname,
                        "polityQid": pqid,
                        "regionHint": map_region("", pname),
                        "reignStart": ent.get("from"),
                        "reignEnd": ent.get("to") if ent.get("to") is not None else (2026 if "present" in str(src_obj.get("quote", "")).lower() or "since" in str(src_obj.get("quote", "")).lower() else None),
                        "reignOngoing": ent.get("to") is None and ("present" in str(src_obj.get("quote", "")).lower() or "since" in str(src_obj.get("quote", "")).lower()),
                        "blurb": src_obj.get("quote"),
                        "sourceInfo": {
                            "id": "whoruled",
                            "title": f"WhoRuled — {pname}",
                            "url": src_obj.get("url") or "https://github.com/nsijwali/WhoRuled",
                            "license": "CC0 1.0 / CC BY-SA 4.0",
                            "sourceLevel": 3,
                        },
                    })

    # 12. Archigos 4.1 (1875–2015 political leaders, COW ccode strictly omitted!)
    arch_txt = EXT_DIR / "archigos" / "1March_Archigos_4.1.txt"
    if arch_txt.exists():
        # Group spells by leadid so leaders with multiple non-consecutive terms unify cleanly
        spells_by_lead = defaultdict(list)
        with open(arch_txt, "r", encoding="utf-8", errors="replace") as f:
            for row in csv.DictReader(f, delimiter="\t"):
                lid = row.get("leadid") or f"{row.get('idacr')}:{row.get('leader')}"
                spells_by_lead[lid].append(row)
        for lid, spells in spells_by_lead.items():
            s0 = spells[0]
            nm = (s0.get("leader") or "").strip()
            if not nm or nm == "NA":
                continue
            source_counts["archigos"] += 1
            starts = [safe_int_year(sp.get("startdate")) for sp in spells if safe_int_year(sp.get("startdate")) is not None]
            ends = [safe_int_year(sp.get("enddate")) for sp in spells if safe_int_year(sp.get("enddate")) is not None]
            dbp = s0.get("dbpedia.uri") or ""
            en_title = dbp.rsplit("/resource/", 1)[-1].replace("_", " ") if "/resource/" in dbp else None
            # Prefer clean full Wikipedia/DBpedia display name when Archigos abbreviation is surname-only
            display_nm = en_title if en_title and len(en_title) > len(nm) + 1 else nm
            reign_entries = []
            for sp in spells:
                reign_entries.append({
                    "polityName": sp.get("idacr") or "State",
                    "title": "Head of State / Political Leader",
                    "startYear": safe_int_year(sp.get("startdate")),
                    "endYear": safe_int_year(sp.get("enddate")),
                    "entryCircumstance": sp.get("entry") if sp.get("entry") != "NA" else None,
                    "exitCircumstance": f"{sp.get('exit') or ''} ({sp.get('exitcode') or ''})".strip(" ()"),
                })
            gender_val = "female" if s0.get("gender") == "F" else ("male" if s0.get("gender") == "M" else None)
            raw.append({
                "srcTag": "archigos",
                "sourceLevel": 1,
                "externalId": f"archigos:{lid}",
                "name": display_nm,
                "aliases": [nm] if display_nm != nm else [],
                "titles": ["Head of State / Political Leader"],
                "rulerCategory": "political_leader",
                "gender": gender_val,
                "polityName": s0.get("idacr") or "Sovereign State",
                "regionHint": map_region("", s0.get("idacr") or en_title or ""),
                "eraHint": "modern",
                "reignStart": min(starts) if starts else None,
                "reignEnd": max(ends) if ends else None,
                "reigns": reign_entries,
                "birthYear": safe_int_year(s0.get("yrborn")),
                "deathYear": (
                    None
                    if safe_int_year(s0.get("yrdied")) in (-776, -777, -999, 9999)
                    else safe_int_year(s0.get("yrdied"))
                ),
                "enwikiTitle": en_title,
                "blurb": f"Documented leader entry: {s0.get('entry') or 'N/A'}; exit: {s0.get('exit') or 'N/A'} ({s0.get('exitcode') or 'N/A'}); post-tenure fate: {s0.get('posttenurefate') or 'N/A'}.",
                "sourceInfo": {
                    "id": "archigos",
                    "title": "Archigos 4.1 Dataset of Political Leaders (1875–2015)",
                    "url": "https://www.rochester.edu/college/faculty/hgoemans/data.htm",
                    "authorOrInstitution": "Goemans, Gleditsch & Chiozza",
                    "license": "Academic Research Citation",
                    "sourceLevel": 1,
                },
            })

    # 13. monarchs (MIT) + vega-monarchs
    mon_json = EXT_DIR / "monarchs" / "dataset.json"
    if mon_json.exists():
        md = json.loads(mon_json.read_text(encoding="utf-8"))
        for realm, entries in md.items():
            if realm == "Dates" or not isinstance(entries, dict):
                continue
            for key_id, mobj in entries.items():
                if not isinstance(mobj, dict) or not mobj.get("name"):
                    continue
                source_counts["monarchs_mit"] += 1
                raw.append({
                    "srcTag": "monarchs_mit",
                    "sourceLevel": 3,
                    "externalId": f"mzemel:{realm}:{key_id}",
                    "name": mobj["name"],
                    "titles": ["Monarch"],
                    "polityName": realm,
                    "regionHint": "europe",
                    "dynasty": mobj.get("dynasty") or mobj.get("house"),
                    "reignStart": safe_int_year(mobj.get("start") or mobj.get("from")),
                    "reignEnd": safe_int_year(mobj.get("end") or mobj.get("to")),
                    "birthYear": safe_int_year(mobj.get("birth")),
                    "deathYear": safe_int_year(mobj.get("death")),
                    "sourceInfo": {
                        "id": "monarchs_mit",
                        "title": "Monarchs Dataset (European Powers)",
                        "url": "https://github.com/mzemel/monarchs",
                        "license": "MIT",
                        "sourceLevel": 3,
                    },
                })
    vega_json = EXT_DIR / "vega-monarchs" / "monarchs.json"
    if vega_json.exists():
        for vm in json.loads(vega_json.read_text(encoding="utf-8")):
            if not vm.get("name"):
                continue
            source_counts["vega_monarchs"] += 1
            raw.append({
                "srcTag": "vega_monarchs",
                "sourceLevel": 3,
                "externalId": f"vega:{vm['name']}:{vm.get('start')}",
                "name": vm["name"],
                "titles": ["Monarch of England / Britain"],
                "polityName": "Kingdom of England / Great Britain",
                "regionHint": "europe",
                "reignStart": safe_int_year(vm.get("start")),
                "reignEnd": safe_int_year(vm.get("end")),
                "sourceInfo": {
                    "id": "vega_monarchs",
                    "title": "Vega Datasets — British Monarchs",
                    "url": "https://github.com/vega/vega-datasets",
                    "license": "BSD-3-Clause",
                    "sourceLevel": 3,
                },
            })

    # 14. Cached Wikidata SPARQL Harvest (3,500+ Mesopotamia, Africa, India, Islamic, East/SE Asia, Americas, Female Sovereigns, Cliopatria P35)
    sparql_file = CACHE_DIR / "sparql_rulers_merged.json"
    if sparql_file.exists():
        sp_data = json.loads(sparql_file.read_text(encoding="utf-8"))
        for qid, rec in sp_data.items():
            lbl = rec.get("label") or ""
            desc = rec.get("description") or ""
            if not lbl or re.match(r"^Q\d+$", lbl):
                continue
            if NON_SOVEREIGN_TITLE_RE.search(desc) and not any(w in desc.lower() for w in ("king", "queen", "emperor", "empress", "monarch", "pharaoh", "sultan", "caliph", "president", "ruler", "prince", "shah", "khan", "duke")):
                continue
            source_counts["wikidata_sparql"] += 1
            pos_items = rec.get("positions") or []
            starts = [safe_int_year(p.get("start")) for p in pos_items if safe_int_year(p.get("start")) is not None]
            ends = [safe_int_year(p.get("end")) for p in pos_items if safe_int_year(p.get("end")) is not None]
            pol_labels = [p.get("polityLabel") for p in pos_items if p.get("polityLabel") and not re.match(r"^Q\d+$", p["polityLabel"])]
            pol_qids = [p.get("polityQid") for p in pos_items if p.get("polityQid")]
            pol_main = pol_labels[0] if pol_labels else (desc.split(" of ", 1)[-1] if " of " in desc else "Historic State")
            reg_hint = (rec.get("regionHints") or [map_region(desc, pol_main)])[0]
            gender_val = "female" if rec.get("genderQid") == "Q6581072" else ("male" if rec.get("genderQid") == "Q6581097" else None)
            art_url = rec.get("articleUrl")
            raw.append({
                "srcTag": "wikidata_sparql",
                "sourceLevel": 4,
                "externalId": f"wd:{qid}",
                "qid": qid,
                "name": lbl,
                "titles": [desc[:90]] if desc else [],
                "gender": gender_val,
                "polityName": pol_main[:80],
                "polityQid": pol_qids[0] if pol_qids else None,
                "polityQids": pol_qids,
                "regionHint": reg_hint,
                "dynasty": rec.get("dynasty") if rec.get("dynasty") and not re.match(r"^Q\d+$", str(rec.get("dynasty"))) else None,
                "reignStart": min(starts) if starts else None,
                "reignEnd": max(ends) if ends else None,
                "birthYear": safe_int_year(rec.get("birth")),
                "deathYear": safe_int_year(rec.get("death")),
                "blurb": desc,
                "imageRaw": rec.get("imageUrl"),
                "wikipediaUrl": art_url,
                "enwikiTitle": enwiki_title_from_url(art_url),
                "notabilityScore": rec.get("sitelinks") or 10,
                "sourceInfo": {
                    "id": "wikidata_sparql",
                    "title": f"Wikidata Structured Claims ({qid})",
                    "url": f"https://www.wikidata.org/wiki/{qid}",
                    "license": "CC0 1.0",
                    "sourceLevel": 4,
                },
            })

    # Normalize external historical BCE years (no year 0) -> Chronicles astronomical years (0 = 1 BCE, -355 = 356 BCE)
    for rec in raw:
        if rec.get("srcTag") == "chronicles_curated":
            continue
        for fld in ("reignStart", "reignEnd", "birthYear", "deathYear"):
            if isinstance(rec.get(fld), (int, float)):
                rec[fld] = hist_to_astro_year(int(round(rec[fld])))
        for rg in rec.get("reigns") or []:
            for rfld in ("startYear", "endYear"):
                if isinstance(rg.get(rfld), (int, float)):
                    rg[rfld] = hist_to_astro_year(int(round(rg[rfld])))

    print("Raw candidate extraction breakdown:", dict(source_counts), "-> TOTAL:", len(raw))
    return raw


def enrich_and_resolve(raw: list[dict[str, Any]]) -> tuple[list[dict[str, Any]], dict[str, Any], list[dict]]:
    """
    Phase 3B + Phase 7:
    1. Resolve missing QIDs via enwiki title batch lookup
    2. Merge records cleanly by QID -> Wikipedia title -> strict multi-attribute composite match
    3. Fetch missing Wikidata entities + English Wikipedia bios + Wikimedia Commons metadata
    """
    # 1. Batch resolve enwiki titles lacking QIDs
    titles_to_resolve = sorted({
        r["enwikiTitle"] for r in raw if r.get("enwikiTitle") and not r.get("qid")
    })
    enwiki_qid_map = resolve_enwiki_titles_to_qids(titles_to_resolve)
    for r in raw:
        if not r.get("qid") and r.get("enwikiTitle"):
            q = enwiki_qid_map.get(r["enwikiTitle"])
            if q:
                r["qid"] = q

    # 2. Cluster / Deduplicate safely
    by_qid: dict[str, list[dict[str, Any]]] = defaultdict(list)
    by_enwiki: dict[str, list[dict[str, Any]]] = defaultdict(list)
    unkeyed: list[dict[str, Any]] = []

    for rec in raw:
        if rec.get("qid"):
            by_qid[rec["qid"]].append(rec)
        elif rec.get("enwikiTitle"):
            by_enwiki[norm_str(rec["enwikiTitle"])].append(rec)
        else:
            unkeyed.append(rec)

    # Link unkeyed/enwiki into QID buckets where exact enwiki title or composite signature matches safely
    enwiki_to_qid = {}
    for qid, group in by_qid.items():
        for rec in group:
            if rec.get("enwikiTitle"):
                enwiki_to_qid[norm_str(rec["enwikiTitle"])] = qid

    merged_clusters: list[list[dict[str, Any]]] = []
    dups_log: list[dict[str, Any]] = []

    for wk, grp in list(by_enwiki.items()):
        if wk in enwiki_to_qid:
            target_q = enwiki_to_qid[wk]
            by_qid[target_q].extend(grp)
            dups_log.append({
                "key": target_q,
                "reason": "enwiki_title_exact_match",
                "sources": [g["srcTag"] for g in by_qid[target_q]],
            })
        else:
            merged_clusters.append(grp)

    # Index all QID clusters by strict (name_without_numeral, numeral) so QID-less records
    # from WhoRuled / Monarchs / Archigos cleanly merge instead of spawning unkeyed twins!
    qid_sig_index: dict[tuple[str, str], list[str]] = defaultdict(list)
    for qid, grp in by_qid.items():
        for rec in grp:
            for cand_nm in ([rec.get("name")] + (rec.get("aliases") or [])[:4] + [rec.get("enwikiTitle")]):
                if not cand_nm:
                    continue
                nm_k = norm_name_strict(str(cand_nm))
                num_k = extract_regnal_numeral(str(cand_nm)) or ""
                if nm_k and len(nm_k) >= 4:
                    if qid not in qid_sig_index[(nm_k, num_k)]:
                        qid_sig_index[(nm_k, num_k)].append(qid)

    # Safe composite bucketing for remaining QID-less records ONLY when name+numeral+date+polity strictly align
    # Never merges father & son or different numbered monarchs!
    comp_buckets: dict[tuple[str, str, str], list[list[dict[str, Any]]]] = defaultdict(list)
    for rec in unkeyed:
        nm_strict = norm_name_strict(rec.get("name"))
        numeral = extract_regnal_numeral(rec.get("name") or "") or ""
        pol_b = norm_str(rec.get("polityName")).split(" ")[0] if rec.get("polityName") else ""

        # First attempt strict match against existing QID clusters with date guard
        matched_qid = None
        if nm_strict and len(nm_strict) >= 5:
            rs2, re2 = rec.get("reignStart"), rec.get("reignEnd")
            b2, d2 = rec.get("birthYear"), rec.get("deathYear")
            for qcand in qid_sig_index.get((nm_strict, numeral), []):
                qgrp = by_qid[qcand]
                qrs = next((x["reignStart"] for x in qgrp if x.get("reignStart") is not None), None)
                qre = next((x["reignEnd"] for x in qgrp if x.get("reignEnd") is not None), qrs)
                qb = next((x["birthYear"] for x in qgrp if x.get("birthYear") is not None), None)
                qd = next((x["deathYear"] for x in qgrp if x.get("deathYear") is not None), None)
                if b2 is not None and qb is not None and abs(b2 - qb) > 2:
                    continue
                if d2 is not None and qd is not None and abs(d2 - qd) > 2:
                    continue
                if rs2 is not None and qrs is not None:
                    e1 = qre if qre is not None else qrs
                    e2 = re2 if re2 is not None else rs2
                    if e1 >= rs2 - 2 and e2 >= qrs - 2 and abs(rs2 - qrs) <= 15:
                        matched_qid = qcand
                        break
        if matched_qid:
            by_qid[matched_qid].append(rec)
            dups_log.append({
                "key": matched_qid,
                "reason": "unkeyed_strict_name_numeral_dates_into_qid",
                "sources": [rec["srcTag"], by_qid[matched_qid][0]["srcTag"]],
            })
            continue

        b_key = (nm_strict, numeral, pol_b)

        placed = False
        if nm_strict and len(nm_strict) >= 4:
            for existing_grp in comp_buckets[b_key]:
                rep = existing_grp[0]
                # Check birth/death conflict guard
                b1, b2 = rep.get("birthYear"), rec.get("birthYear")
                d1, d2 = rep.get("deathYear"), rec.get("deathYear")
                if b1 is not None and b2 is not None and abs(b1 - b2) > 2:
                    continue
                if d1 is not None and d2 is not None and abs(d1 - d2) > 2:
                    continue
                rs1, re1 = rep.get("reignStart"), rep.get("reignEnd")
                rs2, re2 = rec.get("reignStart"), rec.get("reignEnd")
                if rs1 is not None and rs2 is not None:
                    e1 = re1 if re1 is not None else rs1
                    e2 = re2 if re2 is not None else rs2
                    if e1 < rs2 - 3 or e2 < rs1 - 3:
                        continue
                    existing_grp.append(rec)
                    dups_log.append({
                        "key": f"{nm_strict}:{pol_b}:{rs1}",
                        "reason": "strict_name_numeral_dates_overlap",
                        "sources": [x["srcTag"] for x in existing_grp],
                    })
                    placed = True
                    break
        if not placed:
            comp_buckets[b_key].append([rec])

    for qid, grp in by_qid.items():
        if len(grp) > 1:
            dups_log.append({
                "key": qid,
                "reason": "wikidata_qid_exact_match",
                "sources": [g["srcTag"] for g in grp],
            })
        merged_clusters.append(grp)

    for grp_list in comp_buckets.values():
        merged_clusters.extend(grp_list)

    print(f"After entity resolution: {len(merged_clusters)} unique clusters, {len(dups_log)} duplicate merges logged.")

    # 3. Enrich QID clusters lacking extract or Wikidata claims via wbgetentities
    qids_needing_wd = []
    for grp in merged_clusters:
        qid = next((x["qid"] for x in grp if x.get("qid")), None)
        if not qid:
            continue
        has_rich_ext = any(x.get("extract") and len(str(x["extract"])) > 120 for x in grp)
        needs_rel = not any(x.get("father") or x.get("predecessorObj") for x in grp)
        if not has_rich_ext or needs_rel or any(x["srcTag"] in ("wikidata_sparql", "archigos", "chinese_history", "chronicles_curated") for x in grp):
            qids_needing_wd.append(qid)

    wd_entities = fetch_wikidata_entities(sorted(set(qids_needing_wd)))

    # Batch-fetch Wikipedia extracts for clusters still missing rich multi-sentence biographies
    titles_needing_bio = []
    for grp in merged_clusters:
        has_bio = any(x.get("extract") and len(str(x["extract"])) > 120 for x in grp)
        if has_bio:
            continue
        en_t = next((x.get("enwikiTitle") for x in grp if x.get("enwikiTitle")), None)
        if not en_t:
            qid = next((x.get("qid") for x in grp if x.get("qid")), None)
            if qid and qid in wd_entities:
                en_t = (wd_entities[qid].get("sitelinks") or {}).get("enwiki", {}).get("title")
        if en_t:
            titles_needing_bio.append(en_t)

    wiki_extracts = fetch_wiki_extracts(sorted(set(titles_needing_bio)))

    # Collect Commons filenames for attribution/license resolution
    commons_fns = []
    for grp in merged_clusters:
        img_raw = next((x.get("imageRaw") for x in grp if x.get("imageRaw")), None)
        if not img_raw:
            qid = next((x.get("qid") for x in grp if x.get("qid")), None)
            ent = wd_entities.get(qid or "", {})
            p18 = (ent.get("claims") or {}).get("P18") or []
            if p18:
                fn_p18 = (p18[0].get("mainsnak") or {}).get("datavalue", {}).get("value")
                if isinstance(fn_p18, str):
                    img_raw = fn_p18
        fn = commons_filename_from_url(img_raw)
        if fn:
            commons_fns.append(fn)

    # Query Commons extmetadata in cached batches for unique portrait files (prioritize up to all ~6000 cached files!)
    commons_meta_map = fetch_commons_imageinfo(sorted(set(commons_fns)))

    return merged_clusters, {"wd": wd_entities, "wiki": wiki_extracts, "commons": commons_meta_map}, dups_log


def extract_wd_helpers(ent: dict[str, Any] | None) -> dict[str, Any]:
    if not ent:
        return {}
    labels = ent.get("labels") or {}
    claims = ent.get("claims") or {}
    en_lbl = (labels.get("en") or {}).get("value")
    native_names = []
    for lang in ("zh", "ar", "fa", "ja", "ko", "el", "la", "tr", "ru", "hi"):
        val = (labels.get(lang) or {}).get("value")
        if val and val != en_lbl and val not in native_names:
            native_names.append(val)
    aliases_en = [a.get("value") for a in ((ent.get("aliases") or {}).get("en") or []) if a.get("value")]

    def _claim_year(prop: str) -> int | None:
        arr = claims.get(prop) or []
        if not arr:
            return None
        try:
            t = arr[0]["mainsnak"]["datavalue"]["value"]["time"]
            return hist_to_astro_year(safe_int_year(t))
        except Exception:
            return None

    def _claim_qids(prop: str, lim: int = 4) -> list[str]:
        out = []
        for st in (claims.get(prop) or [])[:lim]:
            try:
                q = st["mainsnak"]["datavalue"]["value"]["id"]
                if q:
                    out.append(q)
            except Exception:
                pass
        return out

    p18 = None
    if claims.get("P18"):
        try:
            p18 = claims["P18"][0]["mainsnak"]["datavalue"]["value"]
        except Exception:
            pass

    en_wiki = ((ent.get("sitelinks") or {}).get("enwiki") or {}).get("title")
    gender = None
    gq = _claim_qids("P21", 1)
    if gq:
        gender = "female" if gq[0] == "Q6581072" else ("male" if gq[0] == "Q6581097" else None)

    return {
        "label": en_lbl,
        "nativeNames": native_names[:4],
        "aliases": aliases_en[:8],
        "description": (ent.get("descriptions") or {}).get("en", {}).get("value"),
        "birthYear": _claim_year("P569"),
        "deathYear": _claim_year("P570"),
        "p18": p18,
        "enwikiTitle": en_wiki,
        "gender": gender,
        "dynastyQids": _claim_qids("P53", 2),
        "fatherQid": (_claim_qids("P22", 1) or [None])[0],
        "motherQid": (_claim_qids("P25", 1) or [None])[0],
        "childQids": _claim_qids("P40", 8),
        "spouseQids": _claim_qids("P26", 4),
        "predQids": _claim_qids("P1365", 2) + _claim_qids("P155", 2),
        "succQids": _claim_qids("P1366", 2) + _claim_qids("P156", 2),
    }


def build_final_dataset():
    polities_by_id, clio_by_qid, clio_by_name, extras_bundle = load_curated_polities_and_refs()
    extras_bundle["polities"] = polities_by_id
    raw = extract_all_raw_candidates(extras_bundle)
    clusters, enrich_caches, dups_log = enrich_and_resolve(raw)

    wd_map = enrich_caches["wd"]
    wiki_map = enrich_caches["wiki"]
    commons_map = enrich_caches["commons"]

    # Fetch label cache for related QIDs (parents, dynastic houses, predecessors, successors) in one quick batched pass!
    rel_qids = set()
    for qid, ent in wd_map.items():
        h = extract_wd_helpers(ent)
        for q in (h.get("dynastyQids", []) + h.get("childQids", []) + h.get("spouseQids", []) + h.get("predQids", []) + h.get("succQids", [])):
            if q:
                rel_qids.add(q)
        for q in (h.get("fatherQid"), h.get("motherQid")):
            if q:
                rel_qids.add(q)
    # Only load labels for QIDs not already in wd_map (fetch only missing English labels lightweight)
    missing_lbl_qids = [q for q in sorted(rel_qids) if q not in wd_map][:3000]
    rel_entities = fetch_wikidata_labels(missing_lbl_qids) if missing_lbl_qids else {}
    all_entities = {**wd_map, **rel_entities}

    def qlabel(q: str | None) -> str | None:
        if not q or q not in all_entities:
            return None
        lbls = all_entities[q].get("labels") or {}
        return (lbls.get("en") or {}).get("value")

    # Pass 1: Build normalized records & record QID->rulerId and name->rulerIds lookup for cross-linking!
    dossiers: list[dict[str, Any]] = []
    qid_to_id: dict[str, str] = {}
    used_ids: set[str] = set()
    rejected_records: list[dict[str, Any]] = []

    SRC_PRIORITY = {
        "chronicles_curated": 0,
        "crusaderatlas": 1,
        "european_monarchies_timeline": 2,
        "padisahlar_atlasi": 3,
        "chinese_history": 4,
        "rulers_ofthepast": 5,
        "rulers_ofancientegypt": 6,
        "rulers_ofancientrome": 7,
        "roman_emperors_linked": 8,
        "whoruled": 9,
        "aok_chinese": 10,
        "monarchs_mit": 11,
        "vega_monarchs": 12,
        "archigos": 13,
        "wikidata_sparql": 14,
    }

    for grp in clusters:
        grp_sorted = sorted(grp, key=lambda x: SRC_PRIORITY.get(x["srcTag"], 99))
        best = grp_sorted[0]
        curated_id = next((x.get("curatedId") for x in grp_sorted if x.get("curatedId")), None)
        qid = next((x.get("qid") for x in grp_sorted if x.get("qid")), None)
        wd_h = extract_wd_helpers(wd_map.get(qid)) if qid and qid in wd_map else {}

        # Determine authoritative English display name (never raw QID or gibberish)
        name = best.get("name") or wd_h.get("label")
        if best["srcTag"] in ("chinese_history", "aok_chinese") and wd_h.get("label"):
            # Show English/Romanized + original Chinese cleanly
            orig_zh = best.get("name")
            name = wd_h["label"]
            if orig_zh and orig_zh not in best.get("nativeNames", []):
                best.setdefault("nativeNames", []).insert(0, orig_zh)
        if not name or re.match(r"^Q\d+$", name):
            rejected_records.append({"reason": "missing_name", "raw": best.get("externalId")})
            continue

        # Stable ID assignment (preserving curated snake_case IDs cleanly!)
        if curated_id:
            rid = curated_id
        elif qid:
            rid = f"ruler_{qid}"
        else:
            slug = re.sub(r"[^a-z0-9]+", "_", norm_str(name)).strip("_")[:48] or "ruler"
            cand = f"ruler_{slug}"
            n = 2
            while cand in used_ids:
                cand = f"ruler_{slug}_{n}"
                n += 1
            rid = cand

        if rid in used_ids:
            continue
        used_ids.add(rid)
        if qid:
            qid_to_id[qid] = rid

        # Collect dates cleanly (curated/seed > Wikidata claims)
        reign_starts = [x["reignStart"] for x in grp_sorted if x.get("reignStart") is not None]
        reign_ends = [x["reignEnd"] for x in grp_sorted if x.get("reignEnd") is not None]
        reign_start = reign_starts[0] if reign_starts else None
        reign_end = reign_ends[0] if reign_ends else None
        if reign_start is not None and reign_end is not None and reign_end < reign_start and abs(reign_end - reign_start) > 2:
            # Swap guard only if obvious negative sign confusion won't corrupt
            reign_end = max(reign_start, reign_end)

        birth_year = next((x["birthYear"] for x in grp_sorted if x.get("birthYear") is not None), wd_h.get("birthYear"))
        death_year = next((x["deathYear"] for x in grp_sorted if x.get("deathYear") is not None), wd_h.get("deathYear"))
        reign_approx = any(x.get("reignApprox") for x in grp_sorted) or (reign_start is not None and reign_start < -500)
        reign_ongoing = any(x.get("reignOngoing") for x in grp_sorted)

        # Reject ultra-sparse non-curated rows lacking BOTH reign dates and birth/death dates AND extract
        best_ext = next((x.get("extract") for x in grp_sorted if x.get("extract") and len(str(x["extract"])) > 40), None)
        en_t = next((x.get("enwikiTitle") for x in grp_sorted if x.get("enwikiTitle")), wd_h.get("enwikiTitle"))
        if not best_ext and en_t and en_t in wiki_map and wiki_map[en_t].get("extract"):
            best_ext = wiki_map[en_t]["extract"]
        if not curated_id and reign_start is None and birth_year is None and not best_ext:
            rejected_records.append({"reason": "insufficient_dates_and_bio", "name": name, "src": best["srcTag"]})
            continue

        # Aggregate polity links (Curated POLITIES + Cliopatria QIDs)
        polity_name = next((x.get("polityName") for x in grp_sorted if x.get("polityName") and x["polityName"] != "Historic State"), best.get("polityName") or "Historic Realm")
        polity_id = next((x.get("polityId") for x in grp_sorted if x.get("polityId") in polities_by_id), None)
        if not polity_id:
            pn_norm = norm_str(polity_name)
            polity_id = extras_bundle["pol_names"].get(pn_norm) or re.sub(r"[^a-z0-9]+", "_", pn_norm).strip("_")[:48] or "historic_state"

        pol_qids = []
        clio_pol_ids = []
        for x in grp_sorted:
            for pq in ([x.get("polityQid")] + (x.get("polityQids") or [])):
                if pq and pq not in pol_qids:
                    pol_qids.append(pq)
                    if pq in clio_by_qid and clio_by_qid[pq]["id"] not in clio_pol_ids:
                        clio_pol_ids.append(clio_by_qid[pq]["id"])
        pn_k = norm_str(polity_name)
        if pn_k in clio_by_name and clio_by_name[pn_k]["id"] not in clio_pol_ids:
            clio_pol_ids.append(clio_by_name[pn_k]["id"])

        region = best.get("regionHint") or polities_by_id.get(polity_id, {}).get("region") or map_region("", polity_name)
        era = best.get("eraHint") or era_from_year(reign_start if reign_start is not None else birth_year)
        if era not in ("ancient", "classical", "late_antiquity", "medieval", "early_modern", "modern"):
            era = era_from_year(reign_start if reign_start is not None else birth_year)

        # Native names, aliases, titles
        native_names = []
        for x in grp_sorted:
            for nn in x.get("nativeNames") or []:
                if nn and nn not in native_names:
                    native_names.append(nn)
        for nn in wd_h.get("nativeNames") or []:
            if nn not in native_names:
                native_names.append(nn)

        aliases = []
        for x in grp_sorted:
            for al in x.get("aliases") or []:
                if al and al != name and al not in aliases:
                    aliases.append(al)
        for al in wd_h.get("aliases") or []:
            if al != name and al not in aliases and len(aliases) < 12:
                aliases.append(al)

        titles = []
        for x in grp_sorted:
            for tl in x.get("titles") or []:
                if tl and tl not in titles and not tl.lower().startswith("list of "):
                    titles.append(tl)

        # Category & Gender
        primary_title = titles[0] if titles else ""
        cat_override = next((x.get("rulerCategory") for x in grp_sorted if x.get("rulerCategory")), None)
        if best["srcTag"] in ("rulers_ofthepast", "rulers_ofancientegypt", "rulers_ofancientrome", "crusaderatlas", "european_monarchies_timeline", "padisahlar_atlasi", "chinese_history", "monarchs_mit", "vega_monarchs", "aok_chinese"):
            ruler_cat = classify_ruler_role(primary_title, cat_override)
        elif cat_override:
            ruler_cat = cat_override
        else:
            ruler_cat = classify_ruler_role(primary_title)

        gender = next((x.get("gender") for x in grp_sorted if x.get("gender")), wd_h.get("gender"))
        is_female_sov = gender == "female" and ruler_cat in ("monarch", "sovereign_ruler", "co_ruler", "regent")

        # Dynasty
        dynasty = next((x.get("dynasty") for x in grp_sorted if x.get("dynasty")), None)
        if not dynasty and wd_h.get("dynastyQids"):
            dynasty = qlabel(wd_h["dynastyQids"][0])

        # Portrait + Wikimedia Commons metadata
        img_raw = next((x.get("imageRaw") for x in grp_sorted if x.get("imageRaw")), None) or wd_h.get("p18")
        if not img_raw and en_t and en_t in wiki_map and wiki_map[en_t].get("thumb"):
            img_raw = wiki_map[en_t]["thumb"]
        fn = commons_filename_from_url(img_raw)
        cmeta = commons_map.get(fn) if fn else None
        raw_cmeta_thumb = cmeta.get("thumbUrl") if cmeta else None
        portrait_url = normalize_portrait_url(raw_cmeta_thumb or img_raw, fn)
        p_type, p_verif = classify_portrait(fn, portrait_url, death_year, cmeta)

        portrait_obj = {
            "url": portrait_url,
            "sourceUrl": cmeta.get("descriptionUrl") if cmeta else (f"https://commons.wikimedia.org/wiki/File:{urllib.parse.quote(fn)}" if fn else None),
            "creator": cmeta.get("artist") if cmeta else None,
            "license": cmeta.get("license") if cmeta else ("Wikimedia Commons" if portrait_url else None),
            "attribution": cmeta.get("credit") if cmeta else None,
            "dateOriginal": cmeta.get("dateOriginal") if cmeta else None,
            "type": p_type,
            "verification": p_verif,
        }

        # Reigns array aggregation across sources
        reigns = []
        seen_reigns = set()
        for x in grp_sorted:
            if x.get("reigns"):
                for rg in x["reigns"]:
                    rk = (norm_str(rg.get("polityName")), rg.get("startYear"), rg.get("endYear"))
                    if rk not in seen_reigns:
                        seen_reigns.add(rk)
                        reigns.append(rg)
            elif x.get("reignStart") is not None:
                rk = (norm_str(x.get("polityName") or polity_name), x.get("reignStart"), x.get("reignEnd"))
                if rk not in seen_reigns:
                    seen_reigns.add(rk)
                    reigns.append({
                        "polityId": polity_id,
                        "polityName": x.get("polityName") or polity_name,
                        "polityQid": x.get("polityQid"),
                        "title": (x.get("titles") or ["Sovereign"])[0],
                        "startYear": x.get("reignStart"),
                        "endYear": x.get("reignEnd"),
                        "ongoing": bool(x.get("reignOngoing")),
                        "approximate": bool(reign_approx),
                        "dynasty": x.get("dynasty") or dynasty,
                    })
        if not reigns:
            reigns.append({
                "polityId": polity_id,
                "polityName": polity_name,
                "polityQid": pol_qids[0] if pol_qids else None,
                "title": primary_title or "Ruler",
                "startYear": reign_start,
                "endYear": reign_end,
                "approximate": True,
                "dynasty": dynasty,
            })

        # Family & Succession links
        parents = []
        seen_rel = set()
        for x in grp_sorted:
            for rel_key, rel_label in (("father", "father"), ("mother", "mother")):
                rel_o = x.get(rel_key)
                if rel_o and rel_o.get("name") and (rel_label, norm_str(rel_o["name"])) not in seen_rel:
                    seen_rel.add((rel_label, norm_str(rel_o["name"])))
                    parents.append({"name": rel_o["name"], "qid": rel_o.get("qid"), "relation": rel_label})
        for fq, rel_label in ((wd_h.get("fatherQid"), "father"), (wd_h.get("motherQid"), "mother")):
            fnm = qlabel(fq)
            if fnm and (rel_label, norm_str(fnm)) not in seen_rel:
                seen_rel.add((rel_label, norm_str(fnm)))
                parents.append({"name": fnm, "qid": fq, "relation": rel_label})

        children = []
        seen_ch = set()
        for x in grp_sorted:
            for c in x.get("childrenList") or []:
                if c.get("name") and norm_str(c["name"]) not in seen_ch:
                    seen_ch.add(norm_str(c["name"]))
                    children.append(c)
        for cq in wd_h.get("childQids") or []:
            cnm = qlabel(cq)
            if cnm and norm_str(cnm) not in seen_ch:
                seen_ch.add(norm_str(cnm))
                children.append({"name": cnm, "qid": cq})

        spouses = []
        seen_sp = set()
        for sq in wd_h.get("spouseQids") or []:
            snm = qlabel(sq)
            if snm and norm_str(snm) not in seen_sp:
                seen_sp.add(norm_str(snm))
                spouses.append({"name": snm, "qid": sq})

        preds, succs = [], []
        seen_p, seen_s = set(), set()
        for x in grp_sorted:
            if x.get("predecessorObj") and norm_str(x["predecessorObj"]["name"]) not in seen_p:
                seen_p.add(norm_str(x["predecessorObj"]["name"]))
                preds.append(x["predecessorObj"])
            for pnm in x.get("predecessorNames") or []:
                if pnm and norm_str(pnm) not in seen_p:
                    seen_p.add(norm_str(pnm))
                    preds.append({"name": pnm})
            if x.get("successorObj") and norm_str(x["successorObj"]["name"]) not in seen_s:
                seen_s.add(norm_str(x["successorObj"]["name"]))
                succs.append(x["successorObj"])
            for snm in x.get("successorNames") or []:
                if snm and norm_str(snm) not in seen_s:
                    seen_s.add(norm_str(snm))
                    succs.append({"name": snm})
        for pq in wd_h.get("predQids") or []:
            pnm = qlabel(pq)
            if pnm and norm_str(pnm) not in seen_p:
                seen_p.add(norm_str(pnm))
                preds.append({"name": pnm, "qid": pq})
        for sq in wd_h.get("succQids") or []:
            snm = qlabel(sq)
            if snm and norm_str(snm) not in seen_s:
                seen_s.add(norm_str(snm))
                succs.append({"name": snm, "qid": sq})

        # Biography from real textual sources (never fabricated)
        legacy_override = next((x.get("legacyText") for x in grp_sorted if x.get("legacyText")), None)
        blurb_fb = next((x.get("blurb") for x in grp_sorted if x.get("blurb")), wd_h.get("description"))
        bio_struct = split_bio_paragraphs(best_ext, blurb_fb)
        if legacy_override:
            bio_struct["legacy"] = legacy_override
        if not bio_struct["summary"] and curated_id:
            bio_struct["summary"] = legacy_override or ""

        short_sum = (bio_struct["summary"] or blurb_fb or f"{primary_title} of {polity_name}").split("\n")[0][:240]

        # Claims & Verification Status + Disputes
        claims = []
        sources_list = []
        src_ids = []
        min_level = 5
        disputes = []
        for x in grp_sorted:
            for d in x.get("disputes") or []:
                if d not in disputes:
                    disputes.append(d)
            si = x.get("sourceInfo")
            if si:
                min_level = min(min_level, si.get("sourceLevel", 4))
                sid = si["id"]
                if sid not in src_ids:
                    src_ids.append(sid)
                    sources_list.append(si)
            elif x.get("sourceIds"):
                for sid in x["sourceIds"]:
                    if sid not in src_ids:
                        src_ids.append(sid)
                        sources_list.append({"id": sid, "title": sid.replace("_", " ").title(), "sourceLevel": 1})
                min_level = 1

        if reign_start is not None:
            claims.append({
                "claim": f"Tenure / Reign in {polity_name}: {reign_start} to {reign_end if reign_end is not None else ('present' if reign_ongoing else 'unknown')}",
                "source": sources_list[0]["title"] if sources_list else best["srcTag"],
                "sourceUrl": sources_list[0].get("url") if sources_list else None,
                "sourceType": "curated_dataset" if min_level <= 3 else "wikidata_wikipedia",
                "sourceLevel": min_level,
                "confidence": "disputed" if disputes else ("high" if min_level <= 2 and not reign_approx else "medium"),
                "verificationStatus": "Disputed" if disputes else ("Verified" if min_level <= 2 else ("Estimated" if reign_approx else "Supported")),
            })

        ver_status = "Disputed" if disputes else (
            "Verified" if min_level <= 2 and reign_start is not None else (
                "Supported" if len(sources_list) >= 1 and (best_ext or reign_start is not None) else (
                    "Estimated" if reign_approx else "Unverified"
                )
            )
        )

        # Reforms & events preserved
        reforms = []
        events_ids = []
        war_ids = []
        battle_ids = []
        ext_ids = {}
        for x in grp_sorted:
            for rf in x.get("majorReforms") or []:
                if rf not in reforms:
                    reforms.append(rf)
            for ev in x.get("majorEvents") or []:
                if ev not in events_ids:
                    events_ids.append(ev)
            for wid in x.get("majorWars") or []:
                if wid not in war_ids:
                    war_ids.append(wid)
            for bid in x.get("majorBattles") or []:
                if bid not in battle_ids:
                    battle_ids.append(bid)
            for k, v in (x.get("externalIds") or {}).items():
                if v:
                    ext_ids[k] = v

        shard_idx = shard_for_id(rid, qid)
        notability = max([x.get("notabilityScore", 0) for x in grp_sorted] + [len(sources_list) * 8 + (25 if curated_id else 0) + (8 if portrait_url else 0)])

        wp_url = next((x.get("wikipediaUrl") for x in grp_sorted if x.get("wikipediaUrl")), None)
        if not wp_url and en_t:
            wp_url = f"https://en.wikipedia.org/wiki/{urllib.parse.quote(en_t.replace(' ', '_'))}"

        dossier = {
            "id": rid,
            "shard": shard_idx,
            "wikidataId": qid,
            "name": name,
            "nativeName": native_names,
            "alternativeNames": aliases,
            "titles": titles[:8],
            "rulerCategory": ruler_cat,
            "gender": gender,
            "isFemaleSovereign": is_female_sov,
            "polityId": polity_id,
            "polityName": polity_name,
            "polityQids": pol_qids,
            "cliopatriaPolityIds": clio_pol_ids,
            "region": region,
            "era": era,
            "reignStart": reign_start,
            "reignEnd": reign_end,
            "reignOngoing": reign_ongoing,
            "reignApprox": reign_approx,
            "birthYear": birth_year,
            "deathYear": death_year,
            "birthApprox": any(x.get("birthApprox") for x in grp_sorted),
            "deathApprox": any(x.get("deathApprox") for x in grp_sorted),
            "dynasty": dynasty,
            "capital": next((x.get("capital") for x in grp_sorted if x.get("capital")), polities_by_id.get(polity_id, {}).get("capital")),
            "portraitUrl": portrait_url,
            "portraitType": p_type,
            "portraitVerification": p_verif,
            "portrait": portrait_obj,
            "birthPlace": next((x.get("birthPlace") for x in grp_sorted if x.get("birthPlace")), None),
            "deathPlace": next((x.get("deathPlace") for x in grp_sorted if x.get("deathPlace")), None),
            "parents": parents,
            "spouses": spouses,
            "children": children,
            "dynastyIds": wd_h.get("dynastyQids", []),
            "reigns": reigns,
            "predecessors": preds,
            "successors": succs,
            "shortSummary": short_sum,
            "hasFullBiography": bool(best_ext and len(best_ext) > 120),
            "biography": bio_struct,
            "battleIds": battle_ids,
            "warIds": war_ids,
            "battleParticipation": [],
            "victoriesCount": 0,
            "defeatsCount": 0,
            "otherOutcomeCount": 0,
            "majorReforms": reforms,
            "achievements": reforms[:5],
            "historicalEvents": events_ids,
            "claims": claims,
            "disputes": disputes,
            "hasDisputes": bool(disputes),
            "verificationStatus": ver_status,
            "sourceIds": src_ids,
            "sources": sources_list,
            "wikipediaUrl": wp_url,
            "wikidataUrl": f"https://www.wikidata.org/wiki/{qid}" if qid else None,
            "externalIds": ext_ids,
            "notabilityScore": notability,
        }
        dossiers.append(dossier)

    # Pass 2: Cross-link predecessor/successor/parent/child/spouse names/QIDs -> canonical rulerIds
    name_year_index: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for d in dossiers:
        for nm_cand in [d["name"]] + d["alternativeNames"]:
            ns = norm_name_strict(nm_cand)
            if len(ns) >= 4:
                name_year_index[ns].append(d)

    def resolve_peer_id(ref_obj: dict[str, Any], anchor_year: int | None) -> str | None:
        if ref_obj.get("qid") and ref_obj["qid"] in qid_to_id:
            return qid_to_id[ref_obj["qid"]]
        ns = norm_name_strict(ref_obj.get("name"))
        if ns in name_year_index:
            cands = name_year_index[ns]
            if len(cands) == 1:
                return cands[0]["id"]
            if anchor_year is not None:
                best_c = min(
                    cands,
                    key=lambda c: abs((c["reignStart"] if c["reignStart"] is not None else (c["birthYear"] or 0)) - anchor_year),
                )
                ref_y = best_c["reignStart"] if best_c["reignStart"] is not None else best_c["birthYear"]
                if ref_y is not None and abs(ref_y - anchor_year) <= 80:
                    return best_c["id"]
        return None

    for d in dossiers:
        ay = d["reignStart"] if d["reignStart"] is not None else d["birthYear"]
        for arr_key in ("parents", "spouses", "children", "predecessors", "successors"):
            for item in d[arr_key]:
                pid = resolve_peer_id(item, ay)
                if pid and pid != d["id"]:
                    item["rulerId"] = pid

    # Pass 3: Cross-link canonical Battles (curated BATTLES + 16 Wikidata battle shards!) & Wars
    # Strictly attach ONLY personal/commander battle records — NEVER attribute all battles during a reign automatically!
    full_name_lookup: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for d in dossiers:
        keys = {norm_str(d["name"])}
        for al in d["alternativeNames"]:
            keys.add(norm_str(al))
        for k in keys:
            # Skip short 1-token ambiguous names (< 6 chars and no numeral)
            if len(k) >= 6 or extract_regnal_numeral(d["name"]):
                full_name_lookup[k].append(d)

    dossier_by_id = {d["id"]: d for d in dossiers}
    battle_commander_map: dict[str, list[dict[str, str]]] = defaultdict(list)

    def link_battle_commander(battle_id: str, battle_qid: str | None, battle_name: str, b_year: int, b_date: str, side_name: str, is_winner: bool | None, outcome_val: str, cmd_name: str, cmd_qid: str | None, explicit_rid: str | None):
        target_d = None
        if explicit_rid and explicit_rid in dossier_by_id:
            target_d = dossier_by_id[explicit_rid]
        elif cmd_qid and cmd_qid in qid_to_id:
            target_d = dossier_by_id[qid_to_id[cmd_qid]]
        else:
            cn = norm_str(cmd_name)
            cns = norm_name_strict(cmd_name)
            for key_cand in (cn, cns):
                for cand in full_name_lookup.get(key_cand, []):
                    rs = cand["reignStart"] if cand["reignStart"] is not None else (cand["birthYear"] + 15 if cand["birthYear"] is not None else None)
                    re_ = cand["reignEnd"] if cand["reignEnd"] is not None else (cand["deathYear"] if cand["deathYear"] is not None else None)
                    if rs is not None and re_ is not None:
                        if rs - 15 <= b_year <= re_ + 5:
                            target_d = cand
                            break
                if target_d:
                    break
        if not target_d:
            return
        if battle_id not in target_d["battleIds"]:
            target_d["battleIds"].append(battle_id)
            out_for_ruler = outcome_val
            if outcome_val in ("Victory", "Defeat") and is_winner is not None:
                out_for_ruler = "Victory" if is_winner else "Defeat"
            target_d["battleParticipation"].append({
                "battleId": battle_id,
                "battleQid": battle_qid,
                "battleName": battle_name,
                "year": b_year,
                "dateString": b_date,
                "role": "personal_commander",
                "outcomeForRulerSide": out_for_ruler,
                "sideName": side_name,
            })
            if out_for_ruler == "Victory":
                target_d["victoriesCount"] += 1
            elif out_for_ruler == "Defeat":
                target_d["defeatsCount"] += 1
            else:
                target_d["otherOutcomeCount"] += 1
        key_b = battle_qid or battle_id
        battle_commander_map[key_b].append({"commanderName": cmd_name, "rulerId": target_d["id"], "rulerName": target_d["name"]})

    # Link Curated Battles
    for cb in parse_curated_battles():
        win_id = cb["winningSideId"]
        los_id = cb["losingSideId"]
        out_val = cb["outcome"] or "Victory"
        for side in cb["sides"]:
            is_win = True if (win_id and side["polityId"] == win_id) else (False if (los_id and side["polityId"] == los_id) else None)
            for cmd in side["commanders"]:
                # Check KNOWN_RULER_ALIASES / direct ID
                link_battle_commander(cb["id"], None, cb["name"], cb["year"], cb["dateString"], side["polityName"], is_win, out_val, cmd, None, None)

    # Link all 16 Wikidata Battle Dossier Shards
    if DOSSIERS_BATTLES_DIR.exists():
        for sf in sorted(DOSSIERS_BATTLES_DIR.glob("shard_*.json")):
            shard_obj = json.loads(sf.read_text(encoding="utf-8"))
            for bqid, bd in shard_obj.items():
                b_year = bd.get("year")
                if b_year is None:
                    continue
                out_obj = bd.get("outcome") or {}
                out_val = out_obj.get("outcomeValue") or "Undetermined"
                win_side_id = out_obj.get("winningSideId")
                lose_side_id = out_obj.get("losingSideId")
                win_side_name = (out_obj.get("winningSide") or "").lower()
                for side in bd.get("sides") or []:
                    s_name = side.get("polityName") or ""
                    s_fid = side.get("factionId") or side.get("polityId")
                    is_win = None
                    if win_side_id and s_fid == win_side_id:
                        is_win = True
                    elif lose_side_id and s_fid == lose_side_id:
                        is_win = False
                    elif win_side_name and s_name.lower() == win_side_name:
                        is_win = True
                    for cmd in side.get("commanders") or []:
                        link_battle_commander(
                            bd["id"], bqid, bd["name"], b_year, bd.get("dateString") or str(b_year),
                            s_name, is_win, out_val, cmd.get("name", ""), cmd.get("qid"), cmd.get("rulerId"),
                        )

    # Link curated Wars commanders
    for wid, w in extras_bundle["wars"].items():
        for r_ref in w["rulerIds"]:
            if r_ref in dossier_by_id and wid not in dossier_by_id[r_ref]["warIds"]:
                dossier_by_id[r_ref]["warIds"].append(wid)
        for cmd in w["commanders"]:
            cn = norm_str(cmd)
            for cand in full_name_lookup.get(cn, []):
                if cand["reignStart"] is not None and w["startDate"] is not None:
                    if cand["reignStart"] - 10 <= (w["endDate"] or w["startDate"]) and (cand["reignEnd"] or cand["reignStart"]) + 10 >= w["startDate"]:
                        if wid not in cand["warIds"]:
                            cand["warIds"].append(wid)

    # Sort dossiers deterministically: curated first, then notability desc, then chronological
    dossiers.sort(key=lambda d: (0 if d["id"] in CURATED_QID_HINTS else 1, -d.get("notabilityScore", 0), d.get("reignStart") or 9999))

    # Build lightweight rulers-index.json + 16 dossier shards
    INDEX_FIELDS = (
        "id", "shard", "wikidataId", "name", "nativeName", "alternativeNames", "titles",
        "rulerCategory", "gender", "isFemaleSovereign", "polityId", "polityName", "polityQids",
        "cliopatriaPolityIds", "region", "era", "reignStart", "reignEnd", "reignOngoing", "reignApprox",
        "birthYear", "deathYear", "birthApprox", "deathApprox", "dynasty", "capital",
        "portraitUrl", "portraitType", "portraitVerification", "shortSummary", "hasFullBiography",
        "battleIds", "warIds", "victoriesCount", "defeatsCount", "otherOutcomeCount",
        "verificationStatus", "hasDisputes", "sourceIds", "notabilityScore",
    )
    index_rows = []
    for d in dossiers:
        row = {k: d[k] for k in INDEX_FIELDS}
        if row.get("shortSummary") and len(row["shortSummary"]) > 175:
            row["shortSummary"] = row["shortSummary"][:172].rsplit(" ", 1)[0] + "…"
        index_rows.append(row)
    (OUT_RULERS_DIR / "rulers-index.json").write_text(json.dumps(index_rows, ensure_ascii=False), encoding="utf-8")

    for old_f in OUT_SHARDS_DIR.glob("shard_*.json"):
        old_f.unlink()
    shards: list[dict[str, Any]] = [{} for _ in range(NUM_SHARDS)]
    for d in dossiers:
        shards[d["shard"]][d["id"]] = d
    for s_idx, s_dict in enumerate(shards):
        (OUT_SHARDS_DIR / f"shard_{s_idx:02d}.json").write_text(json.dumps(s_dict, ensure_ascii=False), encoding="utf-8")

    # Build dynasties-index.json
    dyn_groups: dict[str, dict[str, Any]] = {}
    for d in dossiers:
        dyn = (d.get("dynasty") or "").strip()
        if not dyn or dyn.lower() in ("none", "unknown", "republic of turkey"):
            continue
        dk = norm_str(dyn)
        if not dk:
            continue
        g = dyn_groups.setdefault(dk, {
            "id": f"dyn_{re.sub(r'[^a-z0-9]+', '_', dk)[:40]}",
            "name": dyn,
            "wikidataId": (d.get("dynastyIds") or [None])[0],
            "regions": set(),
            "polityNames": set(),
            "starts": [],
            "ends": [],
            "rulerIds": [],
        })
        g["regions"].add(d["region"])
        g["polityNames"].add(d["polityName"])
        if d["reignStart"] is not None:
            g["starts"].append(d["reignStart"])
        if d["reignEnd"] is not None:
            g["ends"].append(d["reignEnd"])
        if len(g["rulerIds"]) < 60:
            g["rulerIds"].append(d["id"])
    dyn_list = sorted([
        {
            "id": g["id"],
            "name": g["name"],
            "wikidataId": g["wikidataId"],
            "regions": sorted(g["regions"]),
            "polityNames": sorted(g["polityNames"])[:8],
            "startYear": min(g["starts"]) if g["starts"] else None,
            "endYear": max(g["ends"]) if g["ends"] else None,
            "rulerCount": len(g["rulerIds"]),
            "rulerIds": g["rulerIds"],
        }
        for g in dyn_groups.values()
        if len(g["rulerIds"]) >= 2
    ], key=lambda x: -x["rulerCount"])
    (OUT_RULERS_DIR / "dynasties-index.json").write_text(json.dumps(dyn_list, ensure_ascii=False), encoding="utf-8")

    # Save battle commander lookup map
    (OUT_RULERS_DIR / "battle-commander-map.json").write_text(json.dumps(battle_commander_map, ensure_ascii=False), encoding="utf-8")

    # Phase 12 Coverage & Quality Report
    by_cat = Counter(d["rulerCategory"] for d in dossiers)
    by_reg = Counter(d["region"] for d in dossiers)
    by_era = Counter(d["era"] for d in dossiers)
    by_ver = Counter(d["verificationStatus"] for d in dossiers)
    by_src = Counter()
    for d in dossiers:
        for sid in d["sourceIds"]:
            by_src[sid] += 1

    audit = {
        "generatedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
        "totalRepositoriesInvestigated": 15,
        "repositoriesSuccessfullyFetched": 14,
        "datasetsInspected": 14,
        "rawRecordsDiscovered": len(raw),
        "uniqueRulerRecordsImported": len(dossiers),
        "duplicateRecordsDetected": len(dups_log),
        "duplicateRecordsResolved": len(dups_log),
        "rejectedNonSovereignOrInvalid": len(rejected_records),
        "withPortraits": sum(1 for d in dossiers if d["portraitUrl"]),
        "withVerifiedCommonsPortraits": sum(1 for d in dossiers if d["portraitVerification"] == "verified_commons"),
        "withBiographies": sum(1 for d in dossiers if d["hasFullBiography"] or len(d["shortSummary"]) > 45),
        "withDocumentedReignDates": sum(1 for d in dossiers if d["reignStart"] is not None),
        "withDynastyLinks": sum(1 for d in dossiers if d.get("dynasty")),
        "withBattleRelationships": sum(1 for d in dossiers if d["battleIds"]),
        "withVerifiedVictories": sum(1 for d in dossiers if d["victoriesCount"] > 0),
        "withVerifiedDefeats": sum(1 for d in dossiers if d["defeatsCount"] > 0),
        "withIncompleteInformation": sum(1 for d in dossiers if not d["hasFullBiography"] or d["reignStart"] is None or not d["portraitUrl"]),
        "withDisputedInformation": sum(1 for d in dossiers if d["hasDisputes"] or d["verificationStatus"] == "Disputed"),
        "femaleSovereignsCount": sum(1 for d in dossiers if d["isFemaleSovereign"]),
        "byCategory": dict(by_cat),
        "byRegion": dict(by_reg),
        "byEra": dict(by_era),
        "byVerificationStatus": dict(by_ver),
        "bySource": dict(by_src),
        "licenceNotes": [
            {"source": "Wikidata & CC0 Entities", "license": "CC0 1.0", "restriction": "No restriction"},
            {"source": "Wikipedia & Rulers of the Past / WhoRuled", "license": "CC BY-SA 4.0", "restriction": "Attribution and ShareAlike notice preserved"},
            {"source": "European Monarchies Timeline / Monarchs / Humanity", "license": "MIT", "restriction": "Preserve copyright notice"},
            {"source": "Crusader Atlas / Padişahlar Atlası", "license": "CC BY 4.0", "restriction": "Attribution required"},
            {"source": "Archigos 4.1", "license": "Academic Research Dataset", "restriction": "Cite Goemans, Gleditsch, and Chiozza (2009); COW numeric state codes stripped"},
            {"source": "Hieroglyphics (EXCLUDED)", "license": "MIT", "restriction": "Excluded after inspection: Unikemet contains hieroglyphic Unicode sign tables rather than historical pharaohs"},
            {"source": "bertob/dynasty (EXCLUDED)", "license": "AGPL-3.0", "restriction": "Excluded after license audit to avoid AGPL contamination in frontend bundle"},
        ],
        "remainingDataGaps": [
            "Pre-classical Sumerian, Akkadian, Elamite, and early bronze city-state rulers frequently lack unambiguous calendar years and portraits.",
            "Oral-tradition African, Polynesian, and Pre-Columbian regional chieftaincies before European or Arabic chronicles have sparser reign intervals on Wikidata.",
            "Wikidata commanders on many regional battles record plain names without QIDs, limiting personal military record matching unless full name and chronological overlap align safely.",
        ],
    }
    (OUT_RULERS_DIR / "coverage-audit.json").write_text(json.dumps(audit, ensure_ascii=False, indent=2), encoding="utf-8")

    # Save research audit logs outside public bundle
    (ARTIFACTS_DIR / "duplicates_report.json").write_text(json.dumps(dups_log[:5000], ensure_ascii=False, indent=2), encoding="utf-8")
    (ARTIFACTS_DIR / "rejected_records.json").write_text(json.dumps(rejected_records[:3000], ensure_ascii=False, indent=2), encoding="utf-8")

    # Update source-registry.json cleanly preserving existing keys
    if REGISTRY_PATH.exists():
        reg = json.loads(REGISTRY_PATH.read_text(encoding="utf-8"))
        reg["rulerEnrichment"] = {
            "generatedAt": audit["generatedAt"],
            "script": "scripts/build_ruler_dataset.py",
            "uniqueRulers": audit["uniqueRulerRecordsImported"],
            "withPortraits": audit["withPortraits"],
            "withVerifiedCommonsPortraits": audit["withVerifiedCommonsPortraits"],
            "withDocumentedReignDates": audit["withDocumentedReignDates"],
            "withBattleRelationships": audit["withBattleRelationships"],
            "femaleSovereignsCount": audit["femaleSovereignsCount"],
            "dynastiesIndexed": len(dyn_list),
            "shards": NUM_SHARDS,
            "byCategory": audit["byCategory"],
            "byRegion": audit["byRegion"],
        }
        REGISTRY_PATH.write_text(json.dumps(reg, ensure_ascii=False, indent=2), encoding="utf-8")

    print("\n=== FINAL RULER PIPELINE AUDIT ===")
    print(json.dumps(audit, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    build_final_dataset()
