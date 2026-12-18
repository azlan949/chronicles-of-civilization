#!/usr/bin/env python3
"""
Shared historical battle outcome classification, side normalization, and multi-source
verification logic used across battle enrichment scripts.
"""

from __future__ import annotations

import html
import re
import unicodedata
from typing import Any

# Canonical curated polity ID mapping (lowercased clean name -> curated ID in src/data/polities.ts)
CURATED_POLITY_ID_MAP: dict[str, str] = {
    "ottoman empire": "ottoman_empire",
    "macedon": "macedon",
    "macedonia": "macedon",
    "macedonian empire": "macedon",
    "achaemenid empire": "achaemenid",
    "achaemenid": "achaemenid",
    "byzantine empire": "byzantine_empire",
    "eastern roman empire": "byzantine_empire",
    "roman republic": "roman_republic",
    "roman empire": "roman_empire",
    "mongol empire": "mongol_empire",
    "abbasid caliphate": "abbasid_caliphate",
    "tang dynasty": "tang_dynasty",
    "song dynasty": "song_dynasty",
    "qing dynasty": "qing_dynasty",
    "ming dynasty": "ming_dynasty",
    "han dynasty": "han_dynasty",
    "british empire": "british_empire",
    "united kingdom": "united_kingdom",
    "great britain": "british_empire",
    "first french empire": "napoleonic_france",
    "french empire": "napoleonic_france",
    "french third republic": "french_third_republic",
    "russian empire": "russian_empire",
    "soviet union": "soviet_union",
    "ussr": "soviet_union",
    "russian federation": "russian_federation",
    "russia": "russian_federation",
    "nazi germany": "nazi_germany",
    "german empire": "german_empire",
    "united states": "united_states",
    "united states of america": "united_states",
    "empire of japan": "empire_of_japan",
    "mamluk sultanate": "mamluk_sultanate",
    "kingdom of hungary": "kingdom_of_hungary",
    "paurava kingdom": "paurava_kingdom",
    "ukraine": "ukraine",
    "republic of iraq": "republic_of_iraq",
    "mughal empire": "mughal_empire",
    "maurya empire": "maurya_empire",
    "safavid iran": "safavid_empire",
    "safavid empire": "safavid_empire",
    "aq qoyunlu": "aq_qoyunlu",
    "ak koyunlu": "aq_qoyunlu",
    "first islamic state": "first_islamic_state",
    "muslims of medina": "first_islamic_state",
    "quraysh": "quraysh",
    "rashidun caliphate": "rashidun_caliphate",
    "umayyad caliphate": "umayyad_caliphate",
    "spain": "spanish_empire",
    "spanish empire": "spanish_empire",
    "portugal": "portuguese_empire",
    "portuguese empire": "portuguese_empire",
}

# Disjoint demonym / historical alias sets (never mix rival states in the same set)
SYNONYM_GROUPS: list[set[str]] = [
    {"first islamic state", "muslim", "muslims", "medina", "medinese", "muhajirun", "ansar", "islamic", "rashidun"},
    {"quraysh", "qurayshi", "meccan", "meccans"},
    {"ottoman empire", "ottoman", "ottomans", "sublime porte", "turkish", "turks"},
    {"aq qoyunlu", "ak koyunlu", "white sheep", "bayandur", "uzun hasan"},
    {"qara qoyunlu", "kara koyunlu", "black sheep"},
    {"safavid", "safavids", "safavid iran", "safavid order", "qizilbash"},
    {"persia", "persian", "persians", "achaemenid", "parthian", "sasanian", "sassanian", "sassanid", "qajar", "pahlavi", "iran", "iranian"},
    {"united states", "united states of america", "u.s.", "us", "usa", "american", "americans", "continental army"},
    {"confederate states", "confederate", "confederates", "csa"},
    {"united kingdom", "great britain", "british empire", "british", "britain", "england", "english", "uk", "royal navy", "anglo"},
    {"france", "french", "first french republic", "first french empire", "french empire", "french third republic", "french fourth republic", "kingdom of france", "july monarchy"},
    {"free france", "free french", "gaullist"},
    {"vichy", "vichy france"},
    {"germany", "german", "german empire", "nazi germany", "weimar", "prussia", "prussian", "wehrmacht"},
    {"russia", "russian", "russian empire", "russian tsardom", "tsardom of russia", "muscovite", "muscovy", "russian federation"},
    {"soviet union", "soviet", "soviets", "ussr", "red army"},
    {"ukraine", "ukrainian", "ukrainians"},
    {"spain", "spanish", "spanish empire", "kingdom of spain", "castile", "castilian", "aragon", "aragonese"},
    {"portugal", "portuguese"},
    {"netherlands", "dutch republic", "dutch", "united provinces"},
    {"belgium", "belgian"},
    {"italy", "italian", "kingdom of italy", "sardinia", "piedmont", "piedmontese", "savoy"},
    {"venice", "venetian", "republic of venice"},
    {"genoa", "genoese"},
    {"two sicilies", "neapolitan", "kingdom of naples", "naples"},
    {"red shirts", "garibaldine", "garibaldi"},
    {"austria", "austrian", "austrian empire", "habsburg", "austro-hungarian", "austro"},
    {"holy roman empire", "hre"},
    {"hungary", "hungarian", "hungarians", "kingdom of hungary"},
    {"poland", "polish", "second polish republic"},
    {"lithuania", "lithuanian", "grand duchy of lithuania"},
    {"polish-lithuanian", "polish-lithuanian commonwealth"},
    {"sweden", "swedish", "swedish empire"},
    {"denmark", "danish", "denmark-norway", "dano"},
    {"norway", "norwegian", "norwegians"},
    {"finland", "finnish", "finns"},
    {"greece", "greek", "hellenic", "kingdom of greece"},
    {"athens", "athenian", "athenians"},
    {"sparta", "spartan", "spartans"},
    {"thebes", "theban", "thebans"},
    {"byzantine empire", "byzantine", "byzantines", "eastern roman"},
    {"roman republic", "roman empire", "west roman empire", "western roman empire", "roman", "romans", "rome"},
    {"macedon", "macedonia", "macedonian", "macedonians"},
    {"carthage", "carthaginian", "carthaginians", "punic"},
    {"china", "chinese"},
    {"qin", "state of qin", "qin dynasty"},
    {"zhao", "state of zhao"},
    {"han", "han dynasty"},
    {"tang", "tang dynasty"},
    {"song", "song dynasty"},
    {"ming", "ming dynasty"},
    {"qing", "qing dynasty"},
    {"yuan", "yuan dynasty"},
    {"taiping", "taiping heavenly kingdom"},
    {"national revolutionary army", "kuomintang", "kmt", "roc"},
    {"japan", "japanese", "empire of japan", "imperial japanese"},
    {"south korea", "south korean", "roka", "first republic of korea"},
    {"north korea", "north korean", "kpa"},
    {"vietnam", "vietnamese", "viet minh", "pavN"},
    {"india", "indian", "british raj"},
    {"mughal", "mughals", "mughal empire"},
    {"maratha", "marathas", "maratha empire"},
    {"sikh", "sikhs", "sikh empire"},
    {"pakistan", "pakistani"},
    {"afghanistan", "afghan", "afghans"},
    {"afghan mujahideen", "mujahideen", "hezb-e islami"},
    {"taliban"},
    {"iraq", "iraqi", "ba'athist iraq"},
    {"babylon", "babylonian", "neo-babylonian"},
    {"syria", "syrian", "syrian arab republic"},
    {"egypt", "egyptian", "egyptians"},
    {"mamluk", "mamluks", "mamluk sultanate"},
    {"fatimid", "fatimids", "fatimid caliphate"},
    {"ayyubid", "ayyubids", "saladin"},
    {"zengid", "zengids"},
    {"algeria", "algerian", "deylik of algiers", "ottoman algeria", "algiers", "fln", "aln"},
    {"tunisia", "tunisian", "beylik of tunis", "tunis"},
    {"morocco", "moroccan", "sultanate of morocco"},
    {"crusaders", "crusader", "crusader states"},
    {"normans", "norman"},
    {"franks", "frankish", "salian franks", "carolingian"},
    {"mongol empire", "mongol", "mongols"},
    {"timurid", "timurids", "timurid empire"},
    {"mexico", "mexican", "centralist republic of mexico", "mexican insurgents"},
    {"texas", "texan", "texian", "republic of texas"},
    {"canada", "canadian", "province of canada", "dominion of canada"},
    {"australia", "australian"},
    {"philippines", "philippine", "filipino", "katipunan"},
    {"israel", "israeli", "idf", "israel defense forces"},
    {"hamas", "al-qassam"},
    {"kurdistan", "kurdish", "kurds", "peshmerga", "ypg", "sdf", "pkk"},
    {"isis", "isil", "islamic state", "daesh"},
    {"united nations", "un", "unprofor"},
    {"scotland", "scottish", "scots"},
    {"ireland", "irish", "united irishmen"},
    {"provisional government"},
    {"anti-treaty ira", "anti-treaty"},
    {"serbia", "serbian", "serbs"},
    {"yugoslavia", "yugoslav"},
    {"bulgaria", "bulgarian", "bulgarians"},
    {"romania", "romanian", "romanians"},
    {"croatia", "croatian"},
    {"ethiopia", "ethiopian", "pdre", "derg"},
    {"eprdf", "ethiopian people's revolutionary democratic front"},
    {"anti-gaddafi", "anti_gaddafi", "ntc", "national transitional council"},
    {"gaddafi", "gaddafi loyalists", "libyan arab jamahiriya"},
    {"houthi", "houthis"},
    {"government of yemen", "yemeni"},
    {"turkmen", "turkmens", "turkmenistan", "akhal teke"},
    {"seljuk", "seljuks", "seljuk empire"},
    {"tibet", "tibetan"},
    {"cuman", "cumans"},
    {"sioux", "lakota", "dakota"},
    {"cheyenne", "northern cheyenne"},
    {"peru", "peruvian"},
    {"peru-bolivian", "peru–bolivian"},
    {"bolivia", "bolivian"},
    {"chile", "chilean"},
    {"argentina", "argentine"},
    {"brazil", "brazilian"},
    {"chechnya", "chechen", "ichkeria"},
    {"georgia", "georgian"},
    {"armenia", "armenian"},
    {"azerbaijan", "azerbaijani"},
    {"switzerland", "swiss", "swiss confederacy"},
    {"samogitia", "samogitians"},
    {"aquitaine", "aquitanian"},
    {"lancaster", "lancastrian"},
    {"york", "yorkist"},
    {"williamite", "williamites"},
    {"jacobite", "jacobites"},
    {"theodosius", "theodosian", "eastern roman empire"},
    {"nationalist spain", "nationalists", "nationalist"},
    {"spanish republic", "republicans"},
    {"oda", "oda clan"},
    {"akechi", "akechi clan"},
    {"brandenburg-prussia", "brandenburg", "brandenburgian"},
    {"milan", "milanese", "lordship of milan", "duchy of milan"},
    {"numidia", "numidian"},
    {"corsica", "corsican", "corsican republic"},
    {"house of saud", "saudi"},
    {"north carolina", "north carolinian"},
    {"paraguay", "paraguayan"},
    {"guatemala", "guatemalan"},
    {"el salvador", "salvadoran"},
    {"south africa", "south african", "union of south africa"},
    {"epirus", "epiru", "epiruote", "epiruot", "epiruite", "epirote"},
    {"adal sultanate", "adalite"},
    {"restoration army", "restorationist"},
    {"grand alliance", "league of augsburg"},
]

TERM_TO_GROUP_WORDS: dict[str, set[str]] = {}
for _grp in SYNONYM_GROUPS:
    for _term in _grp:
        TERM_TO_GROUP_WORDS.setdefault(_term, set()).update(_grp)

GENERIC_STOPWORDS = {
    "kingdom", "empire", "republic", "dynasty", "sultanate", "caliphate", "emirate",
    "principality", "duchy", "grand", "state", "states", "united", "forces", "army",
    "navy", "allied", "allies", "coalition", "liberation", "front", "peoples", "people",
    "democratic", "free", "royal", "imperial", "holy", "great", "first", "second",
    "third", "north", "south", "east", "west", "eastern", "western", "northern",
    "southern", "central", "late", "early", "new", "old", "upper", "lower", "former",
    "modern", "anti", "pro", "rebel", "rebels", "insurgents", "militia", "regiment",
    "corps", "division", "brigade", "fleet", "league", "confederacy", "confederation",
    "union", "alliance", "group", "faction", "organization", "party", "movement",
    "guard", "guards", "crown", "council", "troops", "garrison", "residents", "bands",
    "band", "tribe", "tribes", "city", "cities", "war", "battle", "expedition",
    "campaign", "order", "under", "armed", "regular", "volunteers", "local", "the",
    "and", "for", "with", "of",
}

WW_ALLIED_ROOTS = {
    "united states", "united kingdom", "british", "france", "french", "soviet",
    "russia", "canada", "australia", "poland", "china", "united nations", "belgium",
    "netherlands", "greece", "new zealand", "india", "brazil", "yugoslavia",
    "south africa", "free france",
}
WW_AXIS_CENTRAL_ROOTS = {
    "nazi germany", "germany", "german empire", "empire of japan", "japan",
    "kingdom of italy", "italy", "austria-hungary", "ottoman empire", "bulgaria",
    "hungary", "romania", "vichy",
}


def fold_ascii(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFKD", s) if not unicodedata.combining(c))


def make_faction_id(polity_name: str, side_idx: int | None = None, existing_ids: set[str] | None = None) -> str:
    cleaned = fold_ascii(polity_name).strip().lower()
    cleaned_no_paren = re.sub(r"\([^)]*\)", "", cleaned).strip()
    if cleaned in CURATED_POLITY_ID_MAP:
        base = CURATED_POLITY_ID_MAP[cleaned]
    elif cleaned_no_paren in CURATED_POLITY_ID_MAP:
        base = CURATED_POLITY_ID_MAP[cleaned_no_paren]
    else:
        base = re.sub(r"[^a-z0-9]+", "_", cleaned_no_paren or cleaned).strip("_") or f"faction_{side_idx or 1}"
    if existing_ids is not None and base in existing_ids:
        return f"{base}_side_{side_idx or 2}"
    return base


def split_template_args(inner: str) -> list[str]:
    """Splits MediaWiki {{...}} template arguments without splitting inside [[...|...]]."""
    parts: list[str] = []
    buf: list[str] = []
    bdepth = 0
    for ch_i, ch in enumerate(inner):
        two = inner[ch_i : ch_i + 2]
        if two == "[[":
            bdepth += 1
        elif two == "]]":
            bdepth = max(0, bdepth - 1)
        if ch == "|" and bdepth == 0:
            parts.append("".join(buf))
            buf = []
        else:
            buf.append(ch)
    parts.append("".join(buf))
    return parts


_RE_COMMENT = re.compile(r"<!--.*?-->", re.S)
_RE_REF_SELF = re.compile(r"<ref[^>]*/>", re.I)
_RE_REF_PAIR = re.compile(r"<ref[^>]*>.*?</ref>", re.S | re.I)
_RE_BR = re.compile(r"<br\s*/?>", re.I)
_RE_HR = re.compile(r"<hr\s*/?>", re.I)
_RE_HTML_TAG = re.compile(r"</?(?:small|sup|sub|span|div|center|b|strong|i|em|u|p|li|ul|ol)[^>]*>", re.I)
_RE_TMPL_INNER = re.compile(r"\{\{([^{}]+)\}\}")
_RE_TABLE = re.compile(r"\{\|.*?\|\}", re.S)
_RE_TMPL_REM = re.compile(r"\{\{.*?\}\}", re.S)
_RE_FILE_LINK = re.compile(r"\[\[(?:File|Image|Category):[^\]]+\]\]", re.I)
_RE_PIPE_LINK = re.compile(r"\[\[[^|\]]+\|([^\]]+)\]\]")
_RE_PLAIN_LINK = re.compile(r"\[\[([^\]]+)\]\]")
_RE_EXT_HINT = re.compile(r"\.(?:svg|png|jpe?g|gif|webp)\b", re.I)
_RE_IMG_PREFIX = re.compile(
    r"(?:Flag|Banner|Emblem|Coat|Seal|Standard|Arms|Naval_Ensign|War_flag)[^\n|{}\[\]<>]{0,70}\.(?:svg|png|jpe?g|gif|webp)\b",
    re.I,
)
_RE_IMG_FILE = re.compile(r"\b[A-Za-z0-9_'’(),-]{1,80}\.(?:svg|png|jpe?g|gif|webp)\b", re.I)
_RE_EXT_URL_LBL = re.compile(r"\[https?://\S+\s+([^\]]+)\]")
_RE_EXT_URL_BARE = re.compile(r"\[https?://\S+\]")
_RE_QUOTES = re.compile(r"'{2,5}")
_RE_LINK_BR = re.compile(r"\[\[[^\]\n]{1,180}\]\]")


def replace_common_templates_v2(text: str) -> str:
    """Unwraps MediaWiki templates and infobox markup cleanly without dropping [[...|...]] entries."""
    if not text:
        return ""
    if "<!--" in text:
        text = _RE_COMMENT.sub("", text)
    if "<" in text:
        if "<ref" in text.lower():
            text = _RE_REF_SELF.sub("", text)
            text = _RE_REF_PAIR.sub("", text)
        if "[[" in text and "<br" in text.lower():
            text = _RE_LINK_BR.sub(lambda m: _RE_BR.sub(" ", m.group(0)), text)
        text = _RE_BR.sub("\n", text)
        text = _RE_HR.sub("\n", text)
        text = _RE_HTML_TAG.sub("", text)

    LIST_TEMPLATES = {
        "ubl", "ublist", "ubli", "unbulleted list", "plainlist", "plain list",
        "flatlist", "hlist", "tree list", "collapsible list", "bulleted list",
        "bulletedlist", "bulletlist", "blist", "ordered list", "flowlist", "cslist",
    }
    END_LIST_TEMPLATES = {"end", "endplainlist", "tree list/end", "tree list end"}
    DROP_TEMPLATES = {
        "efn", "sfn", "sfnp", "sfnb", "refn", "harv", "harvnb", "harvp",
        "citation needed", "cn", "rp", "failed verification", "verify source",
        "better source needed", "page needed", "dead link", "clarify",
        "flagicon", "flag icon", "flagicon image", "flagdeco", "flagd",
        "symbol", "coat of arms", "legend", "legend-line", "main",
        "see also", "further", "short description", "pp-semi",
        "use dmy dates", "use mdy dates", "coord", "commons category", "okina",
    }
    FLAG_ENTITY_TEMPLATES = {
        "flag", "flagu", "flagcountry", "flag country", "navy", "army",
        "air force", "marines", "coast guard",
        "hungarian revolution of 1848 participant", "american civil war participant",
    }

    if "{{" in text:
        for _ in range(8):
            changed = False

            def _repl(m: re.Match[str]) -> str:
                nonlocal changed
                changed = True
                inner = m.group(1)
                parts = [p.strip() for p in split_template_args(inner)]
                tname_clean = re.sub(r"\s+", " ", parts[0].lower().strip())
                if tname_clean in DROP_TEMPLATES or tname_clean in END_LIST_TEMPLATES:
                    return ""
                if tname_clean in ("*", "bull", "bullet", "paragraph break"):
                    return "\n"
                if tname_clean == "!":
                    return " "
                if tname_clean in ("ndash", "mdash"):
                    return "–"
                if tname_clean in ("snd", "spnd"):
                    return " – "
                if tname_clean in ("kia", "wia", "pow", "mia", "executed", "surrendered", "doa"):
                    return f"({tname_clean.upper()})"
                if tname_clean in ("circa", "c."):
                    return f"c. {parts[1]}" if len(parts) > 1 else "c."
                if tname_clean in ("slink", "section link"):
                    args = [x for x in parts[1:] if x and "=" not in x]
                    return args[-1] if args else ""
                if tname_clean in FLAG_ENTITY_TEMPLATES:
                    kv: dict[str, str] = {}
                    pos: list[str] = []
                    for p in parts[1:]:
                        if "=" in p and re.match(r"^[a-z0-9_-]+\s*=", p, re.I):
                            k, v = p.split("=", 1)
                            kv[k.strip().lower()] = v.strip()
                        elif p:
                            pos.append(p)
                    chosen = kv.get("name") or (pos[0] if pos else "")
                    return "" if re.search(r"\.(?:svg|png|jpe?g|gif|webp)$", chosen, re.I) else chosen
                if tname_clean in LIST_TEMPLATES:
                    vals: list[str] = []
                    title_val: str | None = None
                    for x in parts[1:]:
                        if not x:
                            continue
                        if "=" in x and re.match(r"^[a-z0-9_-]+\s*=", x, re.I):
                            k, v = x.split("=", 1)
                            kl = k.strip().lower()
                            if kl in ("title", "header", "list"):
                                if v.strip():
                                    title_val = v.strip()
                                continue
                            if kl in ("alt", "style", "titlestyle", "liststyle", "bodystyle"):
                                continue
                            if kl.isdigit() and v.strip():
                                vals.append(v.strip())
                            continue
                        vals.append(x)
                    if title_val:
                        vals.insert(0, title_val)
                    return ("\n" + "\n".join(vals)) if vals else ""
                if tname_clean in ("nowrap", "nobr", "small", "lang", "transl", "ill", "sortname", "abbr"):
                    vals = [x for x in parts[1:] if not re.match(r"^[a-z0-9_-]+\s*=", x, re.I)]
                    if tname_clean == "lang" and len(vals) >= 2:
                        return vals[1]
                    if tname_clean == "sortname" and len(vals) >= 2:
                        return f"{vals[0]} {vals[1]}"
                    return vals[0] if vals else ""
                if tname_clean in ("convert", "cvt"):
                    return " ".join(parts[1:3]) if len(parts) >= 3 else ""
                if tname_clean in ("start date", "end date", "birth date", "death date"):
                    nums = [x for x in parts[1:4] if re.match(r"^\d+$", x)]
                    return "-".join(nums)
                vals = [x for x in parts[1:] if not re.match(r"^[a-z0-9_-]+\s*=", x, re.I) and len(x) < 80]
                vals = [v for v in vals if not re.search(r"\.(?:svg|png|jpe?g|gif|webp)$", v, re.I)]
                return vals[0] if vals else ""

            new_text = _RE_TMPL_INNER.sub(_repl, text)
            text = new_text
            if not changed:
                break

    if "{|" in text:
        text = _RE_TABLE.sub("", text)
    if "{{" in text:
        text = _RE_TMPL_REM.sub("", text)
    if "[[" in text:
        text = _RE_FILE_LINK.sub("", text)
        text = _RE_PIPE_LINK.sub(r"\1", text)
        text = _RE_PLAIN_LINK.sub(r"\1", text)
    if _RE_EXT_HINT.search(text):
        text = _RE_IMG_PREFIX.sub("", text)
        text = _RE_IMG_FILE.sub("", text)
    if "http" in text:
        text = _RE_EXT_URL_LBL.sub(r"\1", text)
        text = _RE_EXT_URL_BARE.sub("", text)
    if "''" in text:
        text = _RE_QUOTES.sub("", text)
    return html.unescape(text)


def clean_side_line(line: str) -> str:
    s = re.sub(r"^[\*\•\-:\s]+", "", line).strip()
    s = re.sub(r"^(?:title|header|state|belligerents?|combatants?)\s*=\s*", "", s, flags=re.I)
    s = re.sub(r'^"[^"]+"\s+', "", s)
    if s.endswith(":"):
        # Handle inline coalition prefix like "Grand Alliance: * Kingdom of England" -> split?
        if len(s) <= 3:
            return ""
        s = s[:-1].strip()
    # Handle "Coalition Name:* Member" inline syntax
    if ":*" in s:
        s = s.replace(":*", " — ").strip()
    s = re.sub(r"\s+", " ", s).strip()
    m_dup = re.match(r"^(.{3,}?)\s+\1$", s, re.I)
    if m_dup:
        s = m_dup.group(1)
    if s.lower() in ("disputed", "unknown", "see also", "various", "other", "allies", "government", "n/a", "none"):
        return ""
    return s


def _extract_name_keywords(names: list[str]) -> tuple[list[str], set[str]]:
    exact_phrases: list[str] = []
    kws: set[str] = set()
    for nm in names:
        nf = fold_ascii(nm).lower()
        nf = re.sub(r"['’]s\b", "", nf)
        nf_mod = re.sub(r"anti[\s\-]+([a-z0-9]+)", r"anti_\1", nf)
        full_alpha = re.sub(r"\([^)]*\)", "", nf_mod).strip()
        full_alpha = re.sub(r"\s+", " ", full_alpha)
        if len(full_alpha) >= 4:
            exact_phrases.append(full_alpha)
            kws.add(full_alpha)
        words = [w for w in re.split(r"[\s\-–/().,'’]+", nf_mod) if w]
        # Prefer longest n-gram match in synonym table before unigram so "North Korea" never imports "South Korea"
        for idx, w in enumerate(words):
            matched_multi = False
            if idx + 2 < len(words):
                tri = f"{w} {words[idx+1]} {words[idx+2]}"
                if tri in TERM_TO_GROUP_WORDS:
                    kws.update(TERM_TO_GROUP_WORDS[tri])
                    matched_multi = True
            if not matched_multi and idx + 1 < len(words):
                bi = f"{w} {words[idx+1]}"
                if bi in TERM_TO_GROUP_WORDS:
                    kws.update(TERM_TO_GROUP_WORDS[bi])
                    matched_multi = True
            if not matched_multi:
                # Only use unigram lookup if not adjacent to "north"/"south"/"free"/"vichy" disambiguators
                prev_w = words[idx - 1] if idx > 0 else ""
                if prev_w not in ("north", "south", "free", "vichy", "west", "east", "anti"):
                    if w in TERM_TO_GROUP_WORDS:
                        kws.update(TERM_TO_GROUP_WORDS[w])
        if len(words) >= 3:
            acr = "".join(
                w[0]
                for w in words
                if w not in ("of", "the", "and", "in", "for", "on", "wal", "al")
                and not w.startswith("al-")
            )
            if len(acr) >= 2:
                kws.add(acr)
        for w in words:
            if w in GENERIC_STOPWORDS:
                continue
            if len(w) >= 3 or w in ("us", "uk", "un", "wu"):
                kws.add(w)
                if w.endswith("s") and len(w) > 3:
                    kws.add(w[:-1])
                if w.endswith("ia"):
                    kws.add(w[:-1] + "an")
                    kws.add(w[:-2] + "ians")
                elif w.endswith("land"):
                    kws.add(w[:-4] + "ish")
                elif w.endswith(("ay", "ey", "oy")) and len(w) > 4:
                    kws.add(w + "an")
                elif w.endswith("a") and len(w) > 4:
                    kws.add(w + "n")
                    kws.add(w[:-1] + "an")
                elif w.endswith("y") and len(w) > 4:
                    kws.add(w[:-1] + "ian")
                elif len(w) >= 4:
                    kws.add(w + "i")
                    kws.add(w + "an")
                    kws.add(w + "ese")
                    kws.add(w + "ian")
    exact_phrases.sort(key=len, reverse=True)
    return exact_phrases, kws


def _match_in_kw_bank(clause: str, side_kw_bank: list[tuple[dict[str, Any], tuple[list[str], set[str]]]]) -> list[dict[str, Any]]:
    cl = fold_ascii(clause).lower()
    cl_clean = re.sub(r"anti[\s\-]+([a-z0-9]+)", r"anti_\1", re.sub(r"['’]s\b", "", cl))
    best_len = 0
    exact_hits: list[dict[str, Any]] = []
    for side_obj, (phrases, _) in side_kw_bank:
        for ph in phrases:
            if re.search(rf"(?<!\w){re.escape(ph)}(?!\w)", cl_clean):
                if len(ph) > best_len:
                    best_len = len(ph)
                    exact_hits = [side_obj]
                elif len(ph) == best_len and side_obj not in exact_hits:
                    exact_hits.append(side_obj)
                break
    if len(exact_hits) == 1:
        return exact_hits

    toks_raw = [t for t in re.split(r"[\s,;:.!?()/\"“”\-–]+", cl_clean) if t]
    tok_forms: set[str] = {cl_clean.strip()}
    for i, t in enumerate(toks_raw):
        base = t
        tok_forms.add(base)
        if base.endswith("s") and len(base) > 3:
            tok_forms.add(base[:-1])
        if base.endswith("es") and len(base) > 4:
            tok_forms.add(base[:-2])
        if i + 1 < len(toks_raw):
            tok_forms.add(f"{base} {toks_raw[i+1]}")
        if i + 2 < len(toks_raw):
            tok_forms.add(f"{base} {toks_raw[i+1]} {toks_raw[i+2]}")

    matched: list[dict[str, Any]] = []
    for side_obj, (_, kws) in side_kw_bank:
        if any(kw in tok_forms for kw in kws if len(kw) >= 2):
            matched.append(side_obj)
    return matched


def match_sides_two_tier(clause: str, sides: list[dict[str, Any]]) -> list[dict[str, Any]]:
    # Tier 1: match strictly against PRIMARY polityName of each side (prevents ally overlap like "Numidian rebels" beating "Numidia")
    primary_bank = [
        (s, _extract_name_keywords([s.get("polityName") or ""]))
        for s in sides
    ]
    hits1 = _match_in_kw_bank(clause, primary_bank)
    if len(hits1) == 1:
        return hits1

    # Tier 2: fallback to allies + commanders
    full_bank = [
        (
            s,
            _extract_name_keywords(
                [s.get("polityName") or ""]
                + (s.get("allies") or [])
                + [c.get("name") or "" for c in (s.get("commanders") or [])]
            ),
        )
        for s in sides
    ]
    hits2 = _match_in_kw_bank(clause, full_bank)
    return hits2


def classify_battle_outcome(
    battle_id: str,
    raw_res: str,
    sides: list[dict[str, Any]],
    wd_win_names: list[str] | None = None,
    cdb_sides: list[dict[str, Any]] | None = None,
    sources: list[dict[str, Any]] | None = None,
    year: int = 0,
) -> dict[str, Any]:
    """
    Produces a structured, faction-ID-backed BattleOutcome object with multi-source
    cross-validation and explicit Disputed / Undetermined / Draw / Inconclusive handling.
    """
    unwrapped = replace_common_templates_v2(raw_res or "")
    rlines: list[str] = []
    for line in unwrapped.splitlines():
        c = re.sub(r"^[\*\•\-:\s]+", "", line).strip()
        c = re.sub(r"\s+", " ", c).strip()
        if c and c not in ("?", "Unknown"):
            rlines.append(c)

    if not rlines:
        if wd_win_names:
            rlines = [f"{', '.join(wd_win_names)} victory"]
        elif cdb_sides:
            cw = [cs.get("actors") or cs.get("nam") for cs in cdb_sides if cs.get("outcome") == "1"]
            if len(cw) == 1 and cw[0]:
                rlines = [f"{cw[0]} victory (CDB90 USACAA)"]
            elif any(cs.get("outcome") == "0" for cs in cdb_sides):
                rlines = ["Inconclusive / Drawn (CDB90 USACAA)"]

    side_a_id = sides[0].get("factionId") if len(sides) >= 1 else None
    side_b_id = sides[1].get("factionId") if len(sides) >= 2 else None
    side_ids = [s.get("factionId") for s in sides if s.get("factionId")]

    has_verified_ref = bool(
        sources and any(s.get("verificationLevel") == "verified" and "wikidata" not in (s.get("title") or "").lower() for s in sources)
    )
    has_cdb = bool(cdb_sides)
    has_wd_win = bool(wd_win_names)

    def _finalize(
        result_str: str,
        classification: str,
        outcome_val: str,
        win_side_obj: dict[str, Any] | None = None,
        lose_side_name: str | None = None,
        lose_side_id: str | None = None,
        disputed_notes: str | None = None,
        perspective_notes: str | None = None,
    ) -> dict[str, Any]:
        if outcome_val == "Disputed":
            ver_status = "disputed"
            conf = "disputed"
        elif outcome_val == "Undetermined":
            ver_status = "unverified"
            conf = "unverified"
        elif has_cdb or (has_wd_win and has_verified_ref) or (sources and len([s for s in sources if s.get("verificationLevel") == "verified"]) >= 2):
            ver_status = "verified"
            conf = "high" if win_side_obj or outcome_val in ("Draw", "Inconclusive") else "medium"
        elif has_verified_ref:
            ver_status = "corroborated"
            conf = "medium" if win_side_obj else "low"
        else:
            ver_status = "single_source"
            conf = "medium" if win_side_obj else "low"

        out: dict[str, Any] = {
            "battleId": battle_id,
            "result": result_str,
            "classification": classification,
            "outcomeValue": outcome_val,
            "outcomeConfidence": conf,
            "verificationStatus": ver_status,
        }
        if side_a_id:
            out["sideAId"] = side_a_id
        if side_b_id:
            out["sideBId"] = side_b_id
        if side_ids:
            out["sideIds"] = side_ids
        if win_side_obj:
            out["winningSide"] = win_side_obj["polityName"]
            if win_side_obj.get("factionId"):
                out["winningSideId"] = win_side_obj["factionId"]
            if not lose_side_name:
                others = [s for s in sides if s.get("factionId") != win_side_obj.get("factionId")]
                if others:
                    lose_side_name = ", ".join(s["polityName"] for s in others)
                    lose_side_id = others[0].get("factionId") if len(others) == 1 else None
        if lose_side_name:
            out["defeatedSide"] = lose_side_name
        if lose_side_id:
            out["losingSideId"] = lose_side_id
        if disputed_notes:
            out["disputedNotes"] = disputed_notes
        if perspective_notes:
            out["perspectiveNotes"] = perspective_notes
        return out

    if not rlines:
        return _finalize("Outcome not reliably documented", "unknown", "Undetermined")

    full_res = "; ".join(rlines[:4])
    headline = rlines[0]
    hlow = fold_ascii(headline).lower()
    flow = fold_ascii(full_res).lower()

    if any(p in hlow for p in ("not stated in historical sources", "outcome not", "undetermined", "unknown", "no consensus")) or re.match(r"^see\b", hlow):
        return _finalize(full_res, "unknown", "Undetermined")

    if any(w in flow for w in ("disputed", "contested", "debated", "both sides claim", "claimed by both", "disagreed")):
        return _finalize(
            full_res,
            "disputed",
            "Disputed",
            disputed_notes=f"Historical accounts report competing or debated claims: {full_res}",
        )

    if re.search(r"\b(?:draw|drawn battle|stalemate|deadlock|status quo ante bellum|tie)\b", hlow):
        return _finalize(full_res, "indecisive", "Draw")

    if re.search(r"\b(?:inconclusive|indecisive|undecided)\b", hlow):
        return _finalize(full_res, "indecisive", "Inconclusive")

    m_tac = re.search(r"tactical\s+(.+?)\s+(?:victory|success)", flow)
    m_str = re.search(r"strategic\s+(.+?)\s+(?:victory|success)", flow)
    if m_tac and m_str and len(sides) >= 2:
        w1 = match_sides_two_tier(m_tac.group(1), sides)
        w2 = match_sides_two_tier(m_str.group(1), sides)
        if w1 and w2 and w1[0].get("factionId") != w2[0].get("factionId"):
            return _finalize(
                full_res,
                "indecisive",
                "Inconclusive",
                disputed_notes=f"Split outcome across tactical and strategic dimensions: {full_res}",
            )

    if ("1st battle" in flow and "2nd battle" in flow) or ("first phase" in flow and "second phase" in flow):
        if len(sides) >= 2:
            sub_ids = set()
            for rl in rlines[:3]:
                mv = re.search(r":\s*(.+?)\s+victory", fold_ascii(rl).lower())
                if mv:
                    for h in match_sides_two_tier(mv.group(1), sides):
                        if h.get("factionId"):
                            sub_ids.add(h["factionId"])
            if len(sub_ids) >= 2:
                return _finalize(
                    full_res,
                    "indecisive",
                    "Inconclusive",
                    disputed_notes=f"Multi-phase engagement with opposing outcomes across phases: {full_res}",
                )

    cls = "decisive" if "decisive" in hlow else "victory"
    unique_names = {s["polityName"].lower() for s in sides}
    distinct_sides = len(unique_names) == len(sides)

    def _try_extract(clause: str) -> tuple[dict[str, Any] | None, str | None, str | None]:
        cl = fold_ascii(clause).lower()
        if len(sides) < 2:
            return None, None, None

        m_over = re.search(r"^(.+?)\s+(?:victory|triumph|success)\s+(?:over|against)\s+(.+)$", cl)
        if m_over:
            mw = match_sides_two_tier(m_over.group(1), sides)
            ml = match_sides_two_tier(m_over.group(2), sides)
            if len(mw) == 1:
                if len(ml) == 1 and ml[0].get("factionId") != mw[0].get("factionId"):
                    return mw[0], ml[0]["polityName"], ml[0].get("factionId")
                return mw[0], None, None

        m_vic = re.match(r"^(.+?)\s+(?:victory|victories|triumph|success|wins?\b)", cl)
        if m_vic and not re.search(r"\b(?:fail|fails|failed)\b", cl):
            pre = m_vic.group(1)
            mw = match_sides_two_tier(pre, sides)
            if len(mw) == 1:
                return mw[0], None, None
            if "allied" in pre and (1914 <= year <= 1923 or 1939 <= year <= 1946):
                a_sides = [s for s in sides if any(r in s["polityName"].lower() for r in WW_ALLIED_ROOTS)]
                x_sides = [s for s in sides if any(r in s["polityName"].lower() for r in WW_AXIS_CENTRAL_ROOTS)]
                if len(a_sides) == 1 and len(x_sides) >= 1 and a_sides[0] not in x_sides:
                    return a_sides[0], ", ".join(s["polityName"] for s in x_sides), x_sides[0].get("factionId") if len(x_sides) == 1 else None
            if any(k in pre for k in ("central powers", "axis")) and (1914 <= year <= 1946):
                a_sides = [s for s in sides if any(r in s["polityName"].lower() for r in WW_ALLIED_ROOTS)]
                x_sides = [s for s in sides if any(r in s["polityName"].lower() for r in WW_AXIS_CENTRAL_ROOTS)]
                if len(x_sides) == 1 and len(a_sides) >= 1 and x_sides[0] not in a_sides:
                    return x_sides[0], ", ".join(s["polityName"] for s in a_sides), a_sides[0].get("factionId") if len(a_sides) == 1 else None

        m_for = re.match(
            r"^(?:decisive\s+|tactical\s+|strategic\s+)?(?:victory|triumph|survival)\s+(?:of|for)\s+(?:the\s+)?(.+?)(?:\s+over\s+(.+))?$",
            cl,
        )
        if m_for:
            mw = match_sides_two_tier(m_for.group(1), sides)
            if len(mw) == 1:
                return mw[0], None, None

        lose_part = None
        m_fail = re.match(
            r"^(?:entire\s+)?(.+?)\s+(?:defeated|defeat\b|routed|surrenders?|surrendered|capitulates?|capitulated|fails?\s+to|failed\s+to|withdrew|retreat\b|retreated|evacuated|expelled|driven\s+(?:back|out)|repelled|repulsed|annihilated|destroyed|killed|invasion\s+repelled|offensive\s+(?:stopped|halted|repelled|failed))",
            cl,
        )
        if m_fail:
            lose_part = m_fail.group(1)
        else:
            m_fall = re.match(
                r"^(?:defeat|collapse|fall|rout|destruction|annihilation|surrender|capitulation|repulse|expulsion|end)\s+(?:of|for)\s+(?:the\s+)?(.+)$",
                cl,
            )
            if m_fall:
                lose_part = m_fall.group(1)
        if lose_part:
            ml = match_sides_two_tier(lose_part, sides)
            if len(ml) == 1 and len(sides) == 2 and distinct_sides:
                others = [s for s in sides if s.get("factionId") != ml[0].get("factionId")]
                if len(others) == 1:
                    return others[0], ml[0]["polityName"], ml[0].get("factionId")

        m_by = re.search(r"(?:captured|seized|occupied|taken|held|won|defended)\s+by\s+(.+)$", cl)
        if m_by:
            mw = match_sides_two_tier(m_by.group(1), sides)
            if len(mw) == 1:
                return mw[0], None, None

        m_act = re.match(
            r"^(.+?)\s+(?:repelled|repulsed|defeats?|defeated|captures?|captured|seizes?|seized|relieves?|relieved|breaks?|broke)\s+(.+)$",
            cl,
        )
        if m_act:
            mw = match_sides_two_tier(m_act.group(1), sides)
            if len(mw) == 1:
                return mw[0], None, None
        return None, None, None

    win_obj = None
    lose_name = None
    lose_id = None

    for clause in rlines[:3]:
        w_cand, l_nm, l_id = _try_extract(clause)
        if w_cand:
            win_obj, lose_name, lose_id = w_cand, l_nm, l_id
            break
        if ";" in clause:
            for sub in clause.split(";"):
                w_cand, l_nm, l_id = _try_extract(sub.strip())
                if w_cand:
                    win_obj, lose_name, lose_id = w_cand, l_nm, l_id
                    break
        if win_obj:
            break

    # Cross-check Wikidata P1346 winners if needed
    if not win_obj and wd_win_names and len(sides) >= 2:
        mw = match_sides_two_tier(" ".join(wd_win_names), sides)
        if len(mw) == 1:
            win_obj = mw[0]

    # Fallback to CDB90 numeric winner (`1` vs `-1`) ONLY when primary text did not establish a victor
    # and CDB90 records two distinct opposing actor labels (avoids HERO duplicate-actor typos & sub-campaign overrides)
    if not win_obj and cdb_sides and len(sides) >= 2:
        actor_set = {(cs.get("actors") or cs.get("nam") or "").strip().lower() for cs in cdb_sides} - {""}
        if len(actor_set) >= 2:
            cw = [cs.get("actors") or cs.get("nam") for cs in cdb_sides if cs.get("outcome") == "1"]
            if len(cw) == 1 and cw[0]:
                cmw = match_sides_two_tier(cw[0], sides)
                if len(cmw) == 1:
                    win_obj = cmw[0]

    if not win_obj:
        if any(k in hlow for k in ("ceasefire", "truce", "treaty", "armistice", "peace", "compromise")) and not any(
            v in hlow for v in ("victory", "triumph", "won", "defeated")
        ):
            return _finalize(full_res, "indecisive", "Inconclusive")
        if "ongoing" in hlow:
            return _finalize(full_res, "unknown", "Undetermined")
        if any(k in hlow for k in ("victory", "triumph", "win", "success")):
            return _finalize(full_res, cls, "Victory")
        return _finalize(full_res, "unknown", "Undetermined")

    persp = f"Outcome reflects {win_obj['polityName']} victory; " + (
        "sources note disproportionate losses (Pyrrhic)." if "pyrrhic" in flow else "established across historical summary records."
    )
    return _finalize(
        full_res,
        cls,
        "Victory",
        win_side_obj=win_obj,
        lose_side_name=lose_name,
        lose_side_id=lose_id,
        perspective_notes=persp if "pyrrhic" in flow else None,
    )
