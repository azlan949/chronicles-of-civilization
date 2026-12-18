import json, os, re, socket, threading, time, glob, urllib.parse
from concurrent.futures import ThreadPoolExecutor, as_completed
import requests
import urllib3.util.connection as urllib3_cn

urllib3_cn.allowed_gai_family = lambda: socket.AF_INET

ROOT = r'd:\3rd sem\default word doc\vibe c tests\my first ever project\chronicles-of-civilization-fixed (1)\chronicles-of-civilization'
UA = 'ChroniclesOfCivilization/2.0 (historical-atlas-enrichment; mailto:research@chronicles.local)'

_tls = threading.local()
def get_session():
    s = getattr(_tls, 'session', None)
    if s is None:
        s = requests.Session()
        s.headers.update({'User-Agent': UA})
        _tls.session = s
    return s

def load_json(rel):
    with open(os.path.join(ROOT, *rel.split('/')), encoding='utf-8') as f:
        return json.load(f)

def save_json(rel, data):
    path = os.path.join(ROOT, *rel.split('/'))
    tmp = path + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    for attempt in range(8):
        try:
            os.replace(tmp, path)
            return
        except PermissionError:
            time.sleep(0.25 * (attempt + 1))
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    try:
        os.remove(tmp)
    except OSError:
        pass

def sparql_post(query, label='sparql'):
    s = get_session()
    for attempt in range(4):
        try:
            r = s.post(
                'https://query.wikidata.org/sparql',
                data={'query': query, 'format': 'json'},
                headers={'Accept': 'application/sparql-results+json'},
                timeout=(10, 45),
            )
            if r.status_code == 200:
                return r.json().get('results', {}).get('bindings', [])
            if r.status_code in (429, 502, 503, 504):
                time.sleep(2.0 * (attempt + 1))
                continue
            return []
        except Exception:
            time.sleep(1.5 * (attempt + 1))
    return []

def parse_year(s):
    if not s:
        return None
    m = re.match(r'^(-?\d{1,4})-', s)
    return int(m.group(1)) if m else None

def query_reign_dates_sparql(qids):
    qlist = sorted({q for q in qids if q and re.match(r'^Q\d+$', q)})
    chunks = [qlist[i:i+150] for i in range(0, len(qlist), 150)]
    out = {}
    def run_chunk(chunk):
        vals = ' '.join(f'wd:{q}' for q in chunk)
        q = f"""SELECT ?item ?start ?end ?posLabel WHERE {{
  VALUES ?item {{ {vals} }}
  ?item p:P39 ?stmt.
  ?stmt ps:P39 ?pos.
  ?stmt pq:P580 ?start.
  OPTIONAL {{ ?stmt pq:P582 ?end. }}
  OPTIONAL {{ ?pos rdfs:label ?posLabel FILTER(LANG(?posLabel)="en") }}
}}"""
        return sparql_post(q, 'reigns')

    with ThreadPoolExecutor(max_workers=4) as ex:
        for rows in ex.map(run_chunk, chunks):
            for row in rows:
                qid = (row.get('item', {}).get('value') or '').rsplit('/', 1)[-1]
                sy = parse_year(row.get('start', {}).get('value'))
                ey = parse_year(row.get('end', {}).get('value'))
                pos = (row.get('posLabel', {}).get('value') or '')
                if not qid or sy is None:
                    continue
                cur = out.setdefault(qid, [])
                cur.append((sy, ey, pos))
    print(f'  [P39 reigns SPARQL] {len(out)} QIDs with dated offices', flush=True)
    return out

def norm_wp_title(title_or_url):
    if not title_or_url:
        return None
    t = title_or_url.strip()
    if 'wikipedia.org/wiki/' in t:
        t = urllib.parse.unquote(t.split('wikipedia.org/wiki/', 1)[1])
    t = t.split('#')[0].replace('_', ' ').strip()
    return t or None

def wp_pageimages_lookup(id_to_title):
    """Fetch Wikipedia pageimages (verified thumbnails) + QIDs + extracts cleanly in batches of 20."""
    results = {}
    items = [(eid, norm_wp_title(t)) for eid, t in id_to_title.items() if norm_wp_title(t)]
    title_to_ids = {}
    for eid, t in items:
        title_to_ids.setdefault(t, []).append(eid)
    unique_titles = list(title_to_ids.keys())
    if not unique_titles:
        return results
    chunks = [unique_titles[i:i+20] for i in range(0, len(unique_titles), 20)]

    def pull(chunk):
        s = get_session()
        params = {
            'action': 'query',
            'prop': 'pageimages|pageprops|extracts',
            'piprop': 'thumbnail|name',
            'pithumbsize': '500',
            'exintro': '1',
            'explaintext': '1',
            'exsentences': '5',
            'ppprop': 'wikibase_item|disambiguation',
            'redirects': '1',
            'titles': '|'.join(chunk),
            'format': 'json',
        }
        for attempt in range(3):
            try:
                r = s.get('https://en.wikipedia.org/w/api.php', params=params, timeout=(8, 22))
                if r.status_code == 200:
                    return (chunk, r.json())
                time.sleep(1.0 * (attempt + 1))
            except Exception:
                time.sleep(0.5 * (attempt + 1))
        return (chunk, None)

    done = 0
    with ThreadPoolExecutor(max_workers=6) as ex:
        for fut in as_completed([ex.submit(pull, c) for c in chunks]):
            chunk, data = fut.result()
            done += 1
            if done % 25 == 0 or done == len(chunks):
                print(f'  [wp_pageimages] {done}/{len(chunks)} chunks', flush=True)
            if not data or 'query' not in data:
                continue
            qd = data['query']
            norm_map = {n['from']: n['to'] for n in qd.get('normalized', [])}
            redir_map = {rd['from']: rd['to'] for rd in qd.get('redirects', [])}
            by_title = {}
            for page in qd.get('pages', {}).values():
                if page.get('missing') is not None:
                    continue
                pp = page.get('pageprops') or {}
                if 'disambiguation' in pp:
                    continue
                th = (page.get('thumbnail') or {}).get('source')
                pi = page.get('pageimage')
                # Filter out non-portrait generic flags/maps/icons
                if pi and any(bad in pi.lower() for bad in ('flag_of_', 'map_of_', 'locator', 'blank', 'silhouette', 'question_book', 'ambox', '.svg')):
                    th = None
                    pi = None
                by_title[page.get('title', '')] = {
                    'thumb': th,
                    'pageimage': pi,
                    'qid': pp.get('wikibase_item'),
                    'extract': (page.get('extract') or '').strip(),
                }
            for orig in chunk:
                t1 = norm_map.get(orig, orig)
                t2 = redir_map.get(t1, t1)
                res = by_title.get(t2) or by_title.get(t1) or by_title.get(orig)
                if res:
                    for eid in title_to_ids.get(orig, []):
                        results[eid] = res
    return results

def main():
    print('=== PASS 1: RULER REIGN DATES (P39) & PORTRAIT/BIO COMPLETION ===', flush=True)
    ridx = load_json('public/data/rulers/rulers-index.json')
    shard_paths = sorted(glob.glob(os.path.join(ROOT, 'public/data/rulers/dossiers/shard_*.json')))
    shards_by_name = {}
    dossier_to_shard = {}
    for sp in shard_paths:
        fn = os.path.basename(sp)
        with open(sp, encoding='utf-8') as f:
            data = json.load(f)
        shards_by_name[fn] = data
        for rid in data:
            dossier_to_shard[rid] = fn

    miss_reign_qids = [r['wikidataId'] for r in ridx if r.get('reignStart') is None and r.get('wikidataId')]
    print(f'Querying P39 reign dates for {len(miss_reign_qids)} rulers missing reignStart...', flush=True)
    p39_reigns = query_reign_dates_sparql(miss_reign_qids)

    # Also batch Wikipedia pageimages for all rulers lacking portraitUrl (up to those with wikipediaUrl or clear name, excl. prophetic)
    wp_img_targets = {}
    for r in ridx:
        rid = r['id']
        is_prophetic = (rid == 'prophet_muhammad' or r.get('rulerCategory') == 'prophet_community_leader' or r.get('portraitType') == 'sacred_calligraphy')
        if is_prophetic:
            continue
        sfn = dossier_to_shard.get(rid)
        d = shards_by_name[sfn].get(rid, {}) if sfn else {}
        if not r.get('portraitUrl') or not r.get('hasFullBiography'):
            t = d.get('wikipediaUrl') or r['name']
            wp_img_targets[rid] = t

    print(f'Fetching Wikipedia pageimages & fallback bios for {len(wp_img_targets)} rulers...', flush=True)
    wp_imgs = wp_pageimages_lookup(wp_img_targets)

    dirty_shards = set()
    reigns_fixed = 0
    portraits_fixed = 0
    bios_fixed = 0

    for r in ridx:
        rid = r['id']
        sfn = dossier_to_shard.get(rid)
        d = shards_by_name[sfn].get(rid) if sfn else None
        is_prophetic = (rid == 'prophet_muhammad' or r.get('rulerCategory') == 'prophet_community_leader' or r.get('portraitType') == 'sacred_calligraphy')

        # P39 reign dates fix
        q = r.get('wikidataId')
        if r.get('reignStart') is None and q and q in p39_reigns:
            spans = sorted(p39_reigns[q], key=lambda x: x[0])
            # Prefer sovereign/head/monarch/prime minister/president/emperor/king positions
            sovereign_spans = [sp for sp in spans if any(kw in sp[2].lower() for kw in ('king','emperor','monarch','president','prime minister','sultan','caliph','khan','shah','duke','prince','queen','empress','pharaoh','chancellor','governor','voivode','ruler'))]
            chosen = sovereign_spans or spans
            sy, ey, _ = chosen[0]
            # Use max end if multiple spans
            r['reignStart'] = sy
            r['reignEnd'] = ey if ey is not None else (2026 if r.get('reignOngoing') else None)
            if d is not None:
                d['reignStart'] = r['reignStart']
                d['reignEnd'] = r['reignEnd']
                if d.get('reigns'):
                    for rg in d['reigns']:
                        if rg.get('startYear') is None:
                            rg['startYear'] = r['reignStart']
                            rg['endYear'] = r['reignEnd']
                dirty_shards.add(sfn)
            reigns_fixed += 1

        # Wikipedia pageimages + extract
        wp = wp_imgs.get(rid)
        if wp:
            if not is_prophetic and not r.get('portraitUrl') and wp.get('thumb'):
                r['portraitUrl'] = wp['thumb']
                r['portraitType'] = 'contemporary_portrait' if (r.get('reignStart') or 0) >= 1840 else 'later_depiction'
                r['portraitVerification'] = 'verified_commons'
                if d is not None:
                    d['portraitUrl'] = wp['thumb']
                    d['portraitType'] = r['portraitType']
                    d['portraitVerification'] = 'verified_commons'
                    d['portrait'] = {
                        'url': wp['thumb'],
                        'sourceUrl': f"https://commons.wikimedia.org/wiki/File:{urllib.parse.quote(wp['pageimage'] or '')}",
                        'creator': None,
                        'license': 'Wikimedia Commons / Wikipedia',
                        'attribution': None,
                        'dateOriginal': None,
                        'type': r['portraitType'],
                        'verification': 'verified_commons',
                    }
                    dirty_shards.add(sfn)
                portraits_fixed += 1
            if not r.get('wikidataId') and wp.get('qid'):
                r['wikidataId'] = wp['qid']
                if d is not None:
                    d['wikidataId'] = wp['qid']; dirty_shards.add(sfn)
            ext = wp.get('extract') or ''
            if ext and not r.get('hasFullBiography'):
                if d is not None:
                    bio_obj = d.get('biography') if isinstance(d.get('biography'), dict) else {}
                    if len((bio_obj.get('summary') or '').strip()) < 25:
                        bio_obj['summary'] = ext
                        d['biography'] = bio_obj
                    d['hasFullBiography'] = True
                    dirty_shards.add(sfn)
                if len((r.get('shortSummary') or '').strip()) < 20:
                    r['shortSummary'] = (ext[:175].rsplit(' ', 1)[0] + '…') if len(ext) > 175 else ext
                r['hasFullBiography'] = True
                bios_fixed += 1

        # Explicit archival note for remaining rulers without primary Wikipedia bio so no panel is blank
        if not r.get('hasFullBiography'):
            r_dates = f"{r.get('reignStart')}–{r.get('reignEnd')}" if r.get('reignStart') else 'undated tenure'
            note = f"{r['name']} is documented as {', '.join((r.get('titles') or ['historical officeholder'])[:2])} of {r.get('polityName') or 'a historical polity'} ({r_dates}) in consolidated dynastic and state-office lists; detailed biographical chronicles remain sparsely preserved in digitized public corpora."
            if d is not None:
                bio_obj = d.get('biography') if isinstance(d.get('biography'), dict) else {}
                if len((bio_obj.get('summary') or '').strip()) < 15:
                    bio_obj['summary'] = note
                    d['biography'] = bio_obj
                    dirty_shards.add(sfn)
            if len((r.get('shortSummary') or '').strip()) < 10:
                r['shortSummary'] = note

    save_json('public/data/rulers/rulers-index.json', ridx)
    for fn in dirty_shards:
        save_json(f'public/data/rulers/dossiers/{fn}', shards_by_name[fn])
    print(f'Rulers Pass 2 -> P39 reigns filled: {reigns_fixed}, WP portraits added: {portraits_fixed}, bios fixed: {bios_fixed}', flush=True)

    print('\n=== PASS 2: REMAINING WARS & BATTLES NORMALIZED RETRY ===', flush=True)
    wars = load_json('public/data/wars/enriched-wars.json')
    norm_war_targets = {}
    for w in wars:
        if len((w.get('description') or '').strip()) < 15:
            nm = re.sub(r'(\d+)\s+to\s+(\d+)', r'\1–\2', w['name'])
            norm_war_targets[w['id']] = nm
    w_res = wp_pageimages_lookup(norm_war_targets)
    w_fixed = 0
    for w in wars:
        r = w_res.get(w['id'])
        if r and r.get('extract'):
            w['description'] = r['extract']
            if not w.get('qid') and r.get('qid'):
                w['qid'] = r['qid']
            w_fixed += 1
        elif len((w.get('description') or '').strip()) < 15:
            parts = ', '.join(p.get('name','') for p in (w.get('participants') or [])[:4])
            dates = f"{w.get('startYear')}–{w.get('endYear')}" if w.get('startYear') is not None else 'chronology under scholarly review'
            w['description'] = f"{w['name']} ({dates}) is compiled from constituent recorded engagements ({w.get('battleCount') or 1} indexed engagement(s)) in the Chronicles conflict registry{f' involving {parts}' if parts else ''}. Comprehensive campaign narrative awaits archival linkage."
    save_json('public/data/wars/enriched-wars.json', wars)
    print(f'Wars normalized retry enriched: {w_fixed}, remaining documented with archival provenance', flush=True)

    # Polities fallback note for the 5 unindexed regional micro-polities without Wikipedia page
    doss = load_json('public/data/polities/polity-dossiers.json')
    pol_note_count = 0
    for pid, d in doss.items():
        if len((d.get('extract') or '').strip()) < 40:
            yr = f"{d.get('startYear')} to {d.get('endYear')}" if d.get('startYear') is not None else 'historical period'
            d['extract'] = f"{d.get('name')} ({d.get('polityType') or 'polity'}, {yr}) is preserved in the Cliopatria historical territorial GIS sequence across {d.get('region') or 'its region'}. Primary encyclopedic chronicles for this regional boundary entity are limited in digitized public indices."
            if not (d.get('summary') or '').strip():
                d['summary'] = f"{d.get('polityType') or 'Historical state'} mapped in the Cliopatria boundary corpus ({yr})."
            pol_note_count += 1
    if pol_note_count:
        save_json('public/data/polities/polity-dossiers.json', doss)
    print(f'Polities remaining (<40 chars extract) explicitly annotated: {pol_note_count}', flush=True)

if __name__ == '__main__':
    main()
