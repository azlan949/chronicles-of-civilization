/**
 * Fix Mehmed II identity & duplicate records, Emperor Taizong / Gaozong swap,
 * Archigos -776 sentinel deathYear corruption, Wikipedia disambiguation pages,
 * Genghis Khan / non-English primary biographies for curated rulers,
 * misattributed shared generic portraits, fragmented dynasty buckets,
 * and cross-realm/cross-source exact-person duplicates across rulers-index + 64 shards.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(
  'd:/3rd sem/default word doc/vibe c tests/my first ever project/chronicles-of-civilization-fixed (1)/chronicles-of-civilization'
);
const RULERS_DIR = path.join(ROOT, 'public/data/rulers');
const DOSSIERS_DIR = path.join(RULERS_DIR, 'dossiers');
const CACHE_ENTITIES_DIR = path.resolve(ROOT, '../external-repos/ruler-enrichment-cache/entities');

function stableShardForRulerId(rulerId) {
  const qm = rulerId.match(/^ruler_Q(\d+)$/);
  if (qm) return parseInt(qm[1], 10) % 64;
  let acc = 0;
  for (let i = 0; i < rulerId.length; i += 1) acc += rulerId.charCodeAt(i);
  return acc % 64;
}

function normStr(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function astroToYearString(y) {
  if (y === null || y === undefined) return '?';
  if (y <= 0) return `${Math.abs(y) + 1} BCE`;
  return `${y} CE`;
}

function commonsThumbUrl(filename) {
  if (!filename) return null;
  const fn = decodeURIComponent(String(filename)).replace(/ /g, '_').trim();
  const crypto = require_crypto();
  const md5 = crypto.createHash('md5').update(fn, 'utf8').digest('hex');
  const qfn = encodeURIComponent(fn).replace(/%28/g, '(').replace(/%29/g, ')').replace(/%2C/g, ',');
  const low = fn.toLowerCase();
  const tail = low.endsWith('.svg')
    ? `500px-${qfn}.png`
    : low.endsWith('.tif') || low.endsWith('.tiff')
      ? `500px-${qfn}.jpg`
      : `500px-${qfn}`;
  return `https://upload.wikimedia.org/wikipedia/commons/thumb/${md5[0]}/${md5.slice(0, 2)}/${qfn}/${tail}`;
}
import crypto from 'node:crypto';
function require_crypto() {
  return crypto;
}

async function fetchWikiSummaryAndExtract(title) {
  const slug = encodeURIComponent(title.replace(/ /g, '_'));
  const url = `https://en.wikipedia.org/w/api.php?action=query&prop=extracts|pageimages&exintro=1&explaintext=1&pithumbsize=500&redirects=1&titles=${slug}&format=json`;
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), 8000);
  try {
    const res = await fetch(url, {
      signal: ac.signal,
      headers: { 'User-Agent': 'ChroniclesOfCivilization/1.0 (historical-audit)' },
    });
    clearTimeout(t);
    if (!res.ok) return null;
    const data = await res.json();
    const pages = Object.values(data?.query?.pages || {});
    const pg = pages[0];
    if (!pg || pg.missing) return null;
    return {
      title: pg.title,
      extract: pg.extract || '',
      thumbnail: pg.thumbnail?.source || null,
      wikipediaUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(pg.title.replace(/ /g, '_'))}`,
    };
  } catch {
    clearTimeout(t);
    return null;
  }
}

async function fetchWikiFullPlaintext(title) {
  const slug = encodeURIComponent(title.replace(/ /g, '_'));
  const url = `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&exchars=4500&redirects=1&titles=${slug}&format=json`;
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), 8000);
  try {
    const res = await fetch(url, {
      signal: ac.signal,
      headers: { 'User-Agent': 'ChroniclesOfCivilization/1.0 (historical-audit)' },
    });
    clearTimeout(t);
    if (!res.ok) return null;
    const data = await res.json();
    const pg = Object.values(data?.query?.pages || {})[0];
    if (!pg || pg.missing) return null;
    return {
      title: pg.title,
      extract: pg.extract || '',
      wikipediaUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(pg.title.replace(/ /g, '_'))}`,
    };
  } catch {
    clearTimeout(t);
    return null;
  }
}

function splitSectionsFromExtract(extract) {
  const text = String(extract || '').trim();
  if (!text) return null;
  const parts = text.split(/\n==+\s*([^=]+?)\s*==+\n/);
  const intro = (parts[0] || '').trim();
  let earlyLife = null;
  let riseToPower = null;
  let reign = null;
  let achievements = null;
  let militaryCareer = null;
  let legacy = null;
  for (let i = 1; i + 1 < parts.length; i += 2) {
    const h = parts[i].toLowerCase();
    const body = parts[i + 1].replace(/\n===+\s*[^=]+\s*===+\n/g, '\n').trim();
    if (!body) continue;
    if (!earlyLife && /(early|youth|background|birth|family|origin)/.test(h)) earlyLife = body.slice(0, 1400);
    else if (!riseToPower && /(accession|rise|succession|first reign|youth)/.test(h)) riseToPower = body.slice(0, 1400);
    else if (!militaryCareer && /(conquest|military|campaign|war|constantinople|battle)/.test(h)) militaryCareer = body.slice(0, 1600);
    else if (!achievements && /(patronage|culture|reform|administration|law|building)/.test(h)) achievements = body.slice(0, 1400);
    else if (!legacy && /(legacy|death|historiography|impact)/.test(h)) legacy = body.slice(0, 1400);
    else if (!reign && /(reign|rule|sovereignty|sultanate|empire|policy|second reign)/.test(h)) reign = body.slice(0, 1600);
  }
  return {
    summary: intro,
    earlyLife,
    riseToPower,
    reign,
    achievements,
    militaryCareer,
    legacy,
  };
}

function readEntityFromCache(qid) {
  const fp = path.join(CACHE_ENTITIES_DIR, `${qid}.json`);
  if (!fs.existsSync(fp)) return null;
  try {
    return JSON.parse(fs.readFileSync(fp, 'utf8'));
  } catch {
    return null;
  }
}

function parseWdClaimYear(claim) {
  const t = claim?.mainsnak?.datavalue?.value?.time;
  if (!t) return null;
  const m = String(t).match(/^([+-]?\d{1,5})/);
  return m ? parseInt(m[1], 10) : null;
}

function mergeTwoDossiers(primary, secondary) {
  if (!secondary) return primary;
  const uniqBy = (arr, keyFn) => {
    const out = [];
    const seen = new Set();
    for (const item of arr || []) {
      if (!item) continue;
      const k = keyFn(item);
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(item);
    }
    return out;
  };

  primary.nativeName = Array.from(new Set([...(primary.nativeName || []), ...(secondary.nativeName || [])]));
  primary.alternativeNames = Array.from(
    new Set([...(primary.alternativeNames || []), secondary.name, ...(secondary.alternativeNames || [])].filter(Boolean))
  ).filter((n) => n !== primary.name);
  primary.titles = Array.from(new Set([...(primary.titles || []), ...(secondary.titles || [])].filter(Boolean)));
  primary.cliopatriaPolityIds = Array.from(
    new Set([...(primary.cliopatriaPolityIds || []), ...(secondary.cliopatriaPolityIds || [])].filter(Boolean))
  );
  primary.polityQids = Array.from(new Set([...(primary.polityQids || []), ...(secondary.polityQids || [])].filter(Boolean)));
  primary.sourceIds = Array.from(new Set([...(primary.sourceIds || []), ...(secondary.sourceIds || [])].filter(Boolean)));
  primary.sources = uniqBy([...(primary.sources || []), ...(secondary.sources || [])], (s) => s.id || s.title);
  primary.reigns = uniqBy(
    [...(primary.reigns || []), ...(secondary.reigns || [])],
    (r) => `${normStr(r.polityName)}|${r.startYear}|${r.endYear}|${normStr(r.title)}`
  );
  primary.parents = uniqBy([...(primary.parents || []), ...(secondary.parents || [])], (p) => `${p.relation}:${normStr(p.name)}`);
  primary.predecessors = uniqBy([...(primary.predecessors || []), ...(secondary.predecessors || [])], (p) => normStr(p.name));
  primary.successors = uniqBy([...(primary.successors || []), ...(secondary.successors || [])], (s) => normStr(s.name));
  primary.children = uniqBy([...(primary.children || []), ...(secondary.children || [])], (c) => normStr(c.name));
  primary.spouses = uniqBy([...(primary.spouses || []), ...(secondary.spouses || [])], (s) => normStr(s.name));
  primary.battleIds = Array.from(new Set([...(primary.battleIds || []), ...(secondary.battleIds || [])].filter(Boolean)));
  primary.warIds = Array.from(new Set([...(primary.warIds || []), ...(secondary.warIds || [])].filter(Boolean)));
  primary.battleParticipation = uniqBy(
    [...(primary.battleParticipation || []), ...(secondary.battleParticipation || [])],
    (b) => b.battleId
  );
  primary.victoriesCount = primary.battleParticipation.filter((b) => b.outcomeForRulerSide === 'Victory').length;
  primary.defeatsCount = primary.battleParticipation.filter((b) => b.outcomeForRulerSide === 'Defeat').length;
  primary.otherOutcomeCount = primary.battleParticipation.length - primary.victoriesCount - primary.defeatsCount;
  primary.claims = uniqBy([...(primary.claims || []), ...(secondary.claims || [])], (c) => `${c.attribute}|${c.value}`);
  primary.disputes = Array.from(new Set([...(primary.disputes || []), ...(secondary.disputes || [])].filter(Boolean)));
  primary.majorReforms = Array.from(new Set([...(primary.majorReforms || []), ...(secondary.majorReforms || [])].filter(Boolean)));
  primary.achievements = Array.from(new Set([...(primary.achievements || []), ...(secondary.achievements || [])].filter(Boolean)));
  primary.historicalEvents = Array.from(
    new Set([...(primary.historicalEvents || []), ...(secondary.historicalEvents || [])].filter(Boolean))
  );

  if (!primary.portraitUrl && secondary.portraitUrl) {
    primary.portraitUrl = secondary.portraitUrl;
    primary.portraitType = secondary.portraitType;
    primary.portraitVerification = secondary.portraitVerification;
    if (secondary.portrait) primary.portrait = secondary.portrait;
  }
  if (!primary.wikidataId && secondary.wikidataId) primary.wikidataId = secondary.wikidataId;
  if (!primary.wikipediaUrl && secondary.wikipediaUrl) primary.wikipediaUrl = secondary.wikipediaUrl;
  if (!primary.birthPlace && secondary.birthPlace) primary.birthPlace = secondary.birthPlace;
  if (!primary.deathPlace && secondary.deathPlace) primary.deathPlace = secondary.deathPlace;
  if (primary.birthYear === null || primary.birthYear === undefined) primary.birthYear = secondary.birthYear ?? null;
  if (primary.deathYear === null || primary.deathYear === undefined) primary.deathYear = secondary.deathYear ?? null;
  if (primary.deathYear === -776 || primary.deathYear === -777 || primary.deathYear === 9999) primary.deathYear = null;
  if ((!primary.dynasty || primary.dynasty === 'Osman') && secondary.dynasty) primary.dynasty = secondary.dynasty;
  primary.dynastyIds = Array.from(new Set([...(primary.dynastyIds || []), ...(secondary.dynastyIds || [])].filter(Boolean)));
  primary.notabilityScore = Math.max(primary.notabilityScore || 0, secondary.notabilityScore || 0);
  const pSummary = primary.biography?.summary || '';
  const sSummary = secondary.biography?.summary || '';
  if ((pSummary.length < 80 || /may refer to:/i.test(pSummary)) && sSummary.length > pSummary.length && !/may refer to:/i.test(sSummary)) {
    primary.biography = { ...primary.biography, ...secondary.biography };
    primary.shortSummary = secondary.shortSummary || pSummary;
    primary.hasFullBiography = true;
  }
  return primary;
}

function dossierToSummary(d) {
  let shortSummary = (d.shortSummary || d.biography?.summary || '').split('\n')[0].trim();
  if (shortSummary.length > 175) shortSummary = `${shortSummary.slice(0, 172).replace(/\s+\S*$/, '')}…`;
  return {
    id: d.id,
    shard: d.shard,
    wikidataId: d.wikidataId ?? null,
    name: d.name,
    nativeName: d.nativeName || [],
    alternativeNames: d.alternativeNames || [],
    titles: d.titles || [],
    rulerCategory: d.rulerCategory,
    gender: d.gender ?? null,
    isFemaleSovereign: Boolean(d.isFemaleSovereign),
    polityId: d.polityId,
    polityName: d.polityName,
    polityQids: d.polityQids || [],
    cliopatriaPolityIds: d.cliopatriaPolityIds || [],
    region: d.region,
    era: d.era,
    reignStart: d.reignStart ?? null,
    reignEnd: d.reignEnd ?? null,
    reignDisplay: d.reignDisplay ?? null,
    reignSpans: d.reignSpans && d.reignSpans.length ? d.reignSpans : undefined,
    reignOngoing: Boolean(d.reignOngoing),
    reignApprox: Boolean(d.reignApprox),
    birthYear: d.birthYear ?? null,
    deathYear: d.deathYear ?? null,
    birthApprox: Boolean(d.birthApprox),
    deathApprox: Boolean(d.deathApprox),
    dynasty: d.dynasty ?? null,
    capital: d.capital ?? null,
    portraitUrl: d.portraitUrl ?? null,
    portraitType: d.portraitType || (d.portraitUrl ? 'later_depiction' : 'unavailable'),
    portraitVerification: d.portraitVerification || (d.portraitUrl ? 'verified_commons' : 'unavailable'),
    shortSummary,
    hasFullBiography: Boolean(d.hasFullBiography),
    battleIds: d.battleIds || [],
    warIds: d.warIds || [],
    victoriesCount: d.victoriesCount || 0,
    defeatsCount: d.defeatsCount || 0,
    otherOutcomeCount: d.otherOutcomeCount || 0,
    verificationStatus: d.verificationStatus || 'Supported',
    hasDisputes: Boolean(d.hasDisputes),
    sourceIds: d.sourceIds || [],
    notabilityScore: d.notabilityScore || 10,
  };
}

async function main() {
  console.log('Loading rulers-index + 64 shards...');
  const allDossiers = new Map();
  for (let i = 0; i < 64; i++) {
    const fp = path.join(DOSSIERS_DIR, `shard_${String(i).padStart(2, '0')}.json`);
    const obj = JSON.parse(fs.readFileSync(fp, 'utf8'));
    for (const [id, d] of Object.entries(obj)) {
      allDossiers.set(id, d);
    }
  }
  const idx = JSON.parse(fs.readFileSync(path.join(RULERS_DIR, 'rulers-index.json'), 'utf8'));
  let bcm = JSON.parse(fs.readFileSync(path.join(RULERS_DIR, 'battle-commander-map.json'), 'utf8'));
  let dyn = JSON.parse(fs.readFileSync(path.join(RULERS_DIR, 'dynasties-index.json'), 'utf8'));
  const cov = JSON.parse(fs.readFileSync(path.join(RULERS_DIR, 'coverage-audit.json'), 'utf8'));

  const idRemap = new Map();
  const auditStats = {
    mehmedFix: false,
    taizongFix: false,
    sentinel776Fixed: 0,
    disambigsFixed: 0,
    duplicatesMerged: 0,
    genericPortraitsCleared: 0,
    dynastiesMerged: 0,
  };

  // ------------------------------------------------------------------
  // 1. FIX MEHMED II (merge mehmed_ii + ruler_Q34503; strip Oda Nobunaga Q171411 leak)
  // ------------------------------------------------------------------
  const mCurated = allDossiers.get('mehmed_ii');
  const mReal = allDossiers.get('ruler_Q34503');
  if (mCurated && mReal) {
    // Strip Oda Nobunaga leakage from mCurated before merging with mReal
    mCurated.wikidataId = 'Q34503';
    mCurated.name = 'Mehmed II (Mehmed the Conqueror)';
    mCurated.nativeName = Array.from(new Set([...(mReal.nativeName || []), 'Fatih Sultan Mehmed', 'محمد ثانى', 'II. Mehmed']));
    mCurated.alternativeNames = [
      'Mehmed II',
      'Fatih Sultan Mehmed',
      'Mehmed the Conqueror',
      'el-Fâtih',
      'Mehemmed-i sānī',
    ];
    mCurated.titles = [
      'Seventh Sultan of the Ottoman Empire (1444–1446, 1451–1481)',
      'Kayser-i Rûm (Caesar of Rome)',
      'Fâtih (The Conqueror)',
    ];
    mCurated.dynasty = 'House of Osman';
    mCurated.dynastyIds = ['Q193383'];
    mCurated.birthYear = 1432;
    mCurated.deathYear = 1481;
    mCurated.birthPlace = 'Adrianople (Edirne), Ottoman Empire';
    mCurated.deathPlace = 'Gebze (Hünkâr Çayırı), Ottoman Empire';
    mCurated.capital = 'Edirne / Constantinople (Kostantiniyye)';
    mCurated.reignStart = 1451;
    mCurated.reignEnd = 1481;
    mCurated.reignDisplay = '1444–1446 CE; 1451–1481 CE';
    mCurated.reignSpans = [[1444, 1446], [1451, 1481]];
    mCurated.parents = [
      { name: 'Murad II', qid: 'Q131394', rulerId: 'ruler_Q131394', relation: 'father' },
      { name: 'Hüma Hatun', qid: 'Q4436946', relation: 'mother' },
    ];
    mCurated.predecessors = [{ name: 'Murad II', qid: 'Q131394', rulerId: 'ruler_Q131394' }];
    mCurated.successors = [
      { name: 'Murad II (between reigns, 1446–1451)', qid: 'Q131394', rulerId: 'ruler_Q131394' },
      { name: 'Bayezid II', qid: 'Q174762', rulerId: 'ruler_Q174762' },
    ];
    mCurated.reigns = [
      {
        polityId: 'ottoman_empire',
        polityName: 'Ottoman Empire',
        title: 'First Reign — 7th Sultan of the Ottoman Empire',
        startYear: 1444,
        endYear: 1446,
        ongoing: false,
        approximate: false,
        dynasty: 'House of Osman',
        entryCircumstance: 'Abdication of his father Sultan Murad II in August 1444 following the Peace of Szeged',
        exitCircumstance: 'Murad II returned to the throne in September 1446 amid external crusader pressure and Janissary unrest',
        notes: 'Childhood/youth accession at age 12; governed from Edirne alongside Grand Vizier Çandarlı Halil Pasha.',
      },
      {
        polityId: 'ottoman_empire',
        polityName: 'Ottoman Empire',
        title: 'Second Reign — 7th Sultan of the Ottoman Empire (Fâtih)',
        startYear: 1451,
        endYear: 1481,
        ongoing: false,
        approximate: false,
        dynasty: 'House of Osman',
        entryCircumstance: 'Resumed the throne in February 1451 upon the death of Murad II',
        exitCircumstance: 'Died on 3 May 1481 near Gebze; succeeded by his son Bayezid II',
        notes: 'Conquered Constantinople (29 May 1453), Morea, Serbia, Trebizond, Bosnia, and defeated Aq Qoyunlu Sultan Uzun Hasan at Otlukbeli (1473).',
      },
    ];
    mCurated.portraitUrl = mReal.portraitUrl;
    mCurated.portrait = mReal.portrait;
    mCurated.portraitType = 'contemporary_portrait';
    mCurated.portraitVerification = 'verified_commons';
    mCurated.wikipediaUrl = 'https://en.wikipedia.org/wiki/Mehmed_II';
    mCurated.wikidataUrl = 'https://www.wikidata.org/wiki/Q34503';
    mCurated.cliopatriaPolityIds = Array.from(new Set([...(mCurated.cliopatriaPolityIds || []), ...(mReal.cliopatriaPolityIds || [])]));
    mCurated.battleIds = Array.from(new Set([...(mCurated.battleIds || []), ...(mReal.battleIds || [])]));
    mCurated.warIds = Array.from(new Set([...(mCurated.warIds || []), ...(mReal.warIds || []), 'byzantine_ottoman_wars']));
    mCurated.battleParticipation = mCurated.battleParticipation || [];
    for (const bp of mReal.battleParticipation || []) {
      if (!mCurated.battleParticipation.some((x) => x.battleId === bp.battleId)) {
        mCurated.battleParticipation.push(bp);
      }
    }
    mCurated.victoriesCount = mCurated.battleParticipation.filter((b) => b.outcomeForRulerSide === 'Victory').length;
    mCurated.defeatsCount = mCurated.battleParticipation.filter((b) => b.outcomeForRulerSide === 'Defeat').length;
    mCurated.otherOutcomeCount = mCurated.battleParticipation.length - mCurated.victoriesCount - mCurated.defeatsCount;
    mCurated.spouses = mReal.spouses || [];
    mCurated.children = (mReal.children || []).filter((c) => !/Oda /i.test(c.name));
    mCurated.coRulers = [];
    mCurated.regents = [];

    const mWiki = await fetchWikiFullPlaintext('Mehmed II');
    const sec = mWiki ? splitSectionsFromExtract(mWiki.extract) : null;
    mCurated.biography = {
      summary:
        (sec?.summary && sec.summary.length > 100
          ? sec.summary
          : 'Mehmed II (30 March 1432 – 3 May 1481), commonly known as Mehmed the Conqueror (Ottoman Turkish: فاتح سلطان محمد, Fatih Sultan Mehmed), was the seventh Sultan of the Ottoman Empire. He reigned twice: briefly as a twelve-year-old from August 1444 to September 1446 after his father Murad II abdicated, and again from February 1451 until his death in May 1481.'),
      earlyLife:
        sec?.earlyLife ||
        'Born on 30 March 1432 in Adrianople (Edirne) to Sultan Murad II and Hüma Hatun. Educated at Manisa and Amasya by scholars including Molla Gürani and Akşemseddin in Arabic, Persian, Islamic jurisprudence, mathematics, astronomy, and military history.',
      riseToPower:
        sec?.riseToPower ||
        'Murad II abdicated in favor of his twelve-year-old son Mehmed in August 1444 after treaties with Hungary and Karaman, though Murad returned to lead the Ottoman army at the Battle of Varna (November 1444) and formally resumed the sultanate in 1446. Following Murad II’s death in February 1451, nineteen-year-old Mehmed II ascended the throne for his second reign and immediately prioritized the capture of Constantinople.',
      reign:
        sec?.reign ||
        'Consolidated imperial authority across the Ottoman administration, codified secular and dynastic law (Kanunname), rebuilt Constantinople into a thriving multi-ethnic capital (Kostantiniyye), and strengthened central finances, the Janissary corps, and Ottoman naval power.',
      militaryCareer:
        sec?.militaryCareer ||
        'Captured Constantinople on 29 May 1453 at the age of 21, ending the Byzantine Empire. Subsequently annexed the Despotate of the Morea (1460), Serbia (1459), the Empire of Trebizond (1461), Bosnia (1463), Genoese Caffa in Crimea (1475), and defeated Uzun Hasan of the Aq Qoyunlu at the Battle of Otlukbeli (11 August 1473).',
      achievements:
        sec?.achievements ||
        'Constructed Rumelihisarı, Topkapı Palace, the Fatih Mosque complex (Sahn-ı Seman medreses), and the Grand Bazaar; patronized Italian Renaissance artist Gentile Bellini alongside Ottoman, Persian, and Greek scholars.',
      legacy:
        sec?.legacy ||
        'Died on 3 May 1481 near Gebze while setting out on a new campaign, and was succeeded by his son Bayezid II. Revered as Fâtih ("the Conqueror"), he transformed the Ottoman principality into a transcontinental Mediterranean and Black Sea empire.',
    };
    mCurated.shortSummary = mCurated.biography.summary;
    mCurated.hasFullBiography = true;
    mCurated.verificationStatus = 'Verified';
    mCurated.disputes = [];

    allDossiers.delete('ruler_Q34503');
    idRemap.set('ruler_Q34503', 'mehmed_ii');
    auditStats.mehmedFix = true;
    console.log('Fixed mehmed_ii and merged ruler_Q34503.');

    // Also preserve real Oda Nobunaga as his own Japanese historical record (ruler_Q171411) so Japanese Sengoku battles link properly!
    const nobWiki = await fetchWikiSummaryAndExtract('Oda Nobunaga');
    const nobEnt = readEntityFromCache('Q171411');
    if (nobWiki && nobEnt) {
      const nobSec = splitSectionsFromExtract(nobWiki.extract);
      allDossiers.set('ruler_Q171411', {
        id: 'ruler_Q171411',
        shard: stableShardForRulerId('ruler_Q171411'),
        wikidataId: 'Q171411',
        name: 'Oda Nobunaga',
        nativeName: ['織田信長'],
        alternativeNames: ['Oda Kazusanosuke Saburō Nobunaga'],
        titles: ['Daimyō of Owari', 'Udaijin (Minister of the Right)'],
        rulerCategory: 'sovereign_ruler',
        gender: 'male',
        isFemaleSovereign: false,
        polityId: 'sengoku_japan',
        polityName: 'Sengoku Japan (Oda Domain)',
        polityQids: ['Q1132077'],
        cliopatriaPolityIds: ['clio_sengoku-japan'],
        region: 'east_asia',
        era: 'early_modern',
        reignStart: 1551,
        reignEnd: 1582,
        reignOngoing: false,
        reignApprox: false,
        birthYear: 1534,
        deathYear: 1582,
        dynasty: 'Oda clan',
        dynastyIds: ['Q1132077'],
        capital: 'Azuchi Castle / Kiyosu',
        portraitUrl: commonsThumbUrl('Odanobunaga.jpg') || nobWiki.thumbnail,
        portraitType: 'later_depiction',
        portraitVerification: 'verified_commons',
        portrait: {
          url: commonsThumbUrl('Odanobunaga.jpg') || nobWiki.thumbnail,
          type: 'later_depiction',
          verification: 'verified_commons',
          sourceUrl: 'https://commons.wikimedia.org/wiki/File:Odanobunaga.jpg',
        },
        shortSummary: nobWiki.extract,
        hasFullBiography: true,
        biography: {
          summary: nobWiki.extract,
          earlyLife: nobSec?.earlyLife || null,
          riseToPower: null,
          reign: null,
          achievements: null,
          militaryCareer: null,
          legacy: null,
        },
        parents: [
          { name: 'Oda Nobuhide', qid: 'Q1153962', relation: 'father' },
          { name: 'Dota Gozen', qid: 'Q4207778', relation: 'mother' },
        ],
        predecessors: [{ name: 'Oda Nobuhide', qid: 'Q1153962' }],
        successors: [{ name: 'Toyotomi Hideyoshi', qid: 'Q185950' }],
        reigns: [
          {
            polityName: 'Sengoku Japan (Oda clan)',
            title: 'Head of the Oda clan / Unifier of Central Japan',
            startYear: 1551,
            endYear: 1582,
            dynasty: 'Oda clan',
          },
        ],
        battleIds: [],
        warIds: [],
        battleParticipation: [],
        victoriesCount: 0,
        defeatsCount: 0,
        otherOutcomeCount: 0,
        majorReforms: [],
        achievements: ['Unified central Japan during the Sengoku period'],
        historicalEvents: [],
        claims: [],
        disputes: [],
        sources: [{ id: 'enwiki_nobunaga', title: 'Wikipedia — Oda Nobunaga', url: nobWiki.wikipediaUrl, sourceLevel: 3 }],
        sourceIds: ['wikidata_sparql', 'enwiki'],
        wikipediaUrl: nobWiki.wikipediaUrl,
        wikidataUrl: 'https://www.wikidata.org/wiki/Q171411',
        verificationStatus: 'Supported',
        notabilityScore: 95,
      });
    }
  }

  // Standardize & link all Ottoman Mehmed I..VI and Murad II / Bayezid II accurately
  const ottomanStandard = [
    {
      id: 'ruler_Q168769',
      wikiTitle: 'Mehmed I',
      pred: [{ name: 'Bayezid I', qid: 'Q128358', rulerId: 'ruler_Q128358' }],
      succ: [{ name: 'Murad II', qid: 'Q131394', rulerId: 'ruler_Q131394' }],
      dynasty: 'House of Osman',
    },
    {
      id: 'ruler_Q171465',
      wikiTitle: 'Mehmed III',
      pred: [{ name: 'Murad III', qid: 'Q159934', rulerId: 'ruler_Q159934' }],
      succ: [{ name: 'Ahmed I', qid: 'Q114749', rulerId: 'ruler_Q114749' }],
      dynasty: 'House of Osman',
    },
    {
      id: 'ruler_Q170514',
      wikiTitle: 'Mehmed IV',
      pred: [{ name: 'Ibrahim', qid: 'Q168776', rulerId: 'ruler_Q168776' }],
      succ: [{ name: 'Suleiman II', qid: 'Q172061', rulerId: 'ruler_Q172061' }],
      dynasty: 'House of Osman',
    },
    {
      id: 'ruler_Q151494',
      wikiTitle: 'Mehmed V',
      pred: [{ name: 'Abdul Hamid II', qid: 'Q174798', rulerId: 'ruler_Q174798' }],
      succ: [{ name: 'Mehmed VI', qid: 'Q162543', rulerId: 'ruler_Q162543' }],
      dynasty: 'House of Osman',
    },
    {
      id: 'ruler_Q162543',
      wikiTitle: 'Mehmed VI',
      pred: [{ name: 'Mehmed V', qid: 'Q151494', rulerId: 'ruler_Q151494' }],
      succ: [{ name: 'Sultanate Abolished (Abdulmejid II as Caliph)', qid: 'Q199633', rulerId: 'ruler_Q199633' }],
      dynasty: 'House of Osman',
    },
  ];
  for (const os of ottomanStandard) {
    const d = allDossiers.get(os.id);
    if (!d) continue;
    d.dynasty = os.dynasty;
    d.dynastyIds = ['Q193383'];
    if (!d.predecessors?.length) d.predecessors = os.pred;
    if (!d.successors?.length) d.successors = os.succ;
  }
  const muradII = allDossiers.get('ruler_Q131394');
  if (muradII) {
    muradII.dynasty = 'House of Osman';
    muradII.dynastyIds = ['Q193383'];
    if (!muradII.predecessors?.length) muradII.predecessors = [{ name: 'Mehmed I', qid: 'Q168769', rulerId: 'ruler_Q168769' }];
    if (!muradII.successors?.length) muradII.successors = [{ name: 'Mehmed II', qid: 'Q34503', rulerId: 'mehmed_ii' }];
  }
  const bayezidII = allDossiers.get('ruler_Q174762');
  if (bayezidII) {
    bayezidII.dynasty = 'House of Osman';
    bayezidII.dynastyIds = ['Q193383'];
    if (!bayezidII.predecessors?.length) bayezidII.predecessors = [{ name: 'Mehmed II', qid: 'Q34503', rulerId: 'mehmed_ii' }];
    if (!bayezidII.successors?.length) bayezidII.successors = [{ name: 'Selim I', qid: 'Q161872', rulerId: 'ruler_Q161872' }];
  }

  // ------------------------------------------------------------------
  // 2. FIX EMPEROR TAIZONG OF TANG (Q9703 Gaozong -> Q9701 Taizong + restore Gaozong Q9703)
  // ------------------------------------------------------------------
  const tzCurated = allDossiers.get('emperor_taizong_tang');
  const tzReal = allDossiers.get('ruler_Q9701');
  if (tzCurated && tzReal) {
    tzCurated.wikidataId = 'Q9701';
    tzCurated.name = 'Emperor Taizong of Tang (Li Shimin)';
    tzCurated.nativeName = ['唐太宗', '李世民'];
    tzCurated.alternativeNames = ['Li Shimin', 'Emperor Taizong of Tang', 'Tian Kehan (Heavenly Khagan)'];
    tzCurated.titles = ['Second Emperor of the Tang Dynasty (626–649)', 'Heavenly Khagan'];
    tzCurated.reignStart = 626;
    tzCurated.reignEnd = 649;
    tzCurated.birthYear = 598;
    tzCurated.deathYear = 649;
    tzCurated.parents = tzReal.parents || [{ name: 'Emperor Gaozu of Tang', qid: 'Q9700', rulerId: 'ruler_Q9700', relation: 'father' }];
    tzCurated.predecessors = [{ name: 'Emperor Gaozu of Tang', qid: 'Q9700', rulerId: 'ruler_Q9700' }];
    tzCurated.successors = [{ name: 'Emperor Gaozong of Tang', qid: 'Q9703', rulerId: 'ruler_Q9703' }];
    tzCurated.reigns = tzReal.reigns || [
      { polityId: 'tang_dynasty', polityName: 'Tang Dynasty', title: 'Emperor of the Tang Dynasty', startYear: 626, endYear: 649, dynasty: 'Tang Dynasty' },
    ];
    tzCurated.portraitUrl = tzReal.portraitUrl;
    tzCurated.portrait = tzReal.portrait;
    tzCurated.portraitType = 'later_depiction';
    tzCurated.portraitVerification = 'verified_commons';
    tzCurated.wikipediaUrl = 'https://en.wikipedia.org/wiki/Emperor_Taizong_of_Tang';
    tzCurated.wikidataUrl = 'https://www.wikidata.org/wiki/Q9701';
    const tzWiki = await fetchWikiSummaryAndExtract('Emperor Taizong of Tang');
    if (tzWiki?.extract) {
      tzCurated.biography = {
        ...tzCurated.biography,
        summary: tzWiki.extract,
        legacy:
          'Celebrated throughout Chinese historiography for the Zhenguan Era (627–649) of institutional stability, legal codification, religious tolerance, and expansion across the Silk Road.',
      };
      tzCurated.shortSummary = tzWiki.extract;
    }
    allDossiers.delete('ruler_Q9701');
    idRemap.set('ruler_Q9701', 'emperor_taizong_tang');
    auditStats.taizongFix = true;

    // Also restore Emperor Gaozong of Tang (Q9703) as his own distinct record!
    const gzWiki = await fetchWikiSummaryAndExtract('Emperor Gaozong of Tang');
    if (gzWiki?.extract && !allDossiers.has('ruler_Q9703')) {
      allDossiers.set('ruler_Q9703', {
        id: 'ruler_Q9703',
        shard: stableShardForRulerId('ruler_Q9703'),
        wikidataId: 'Q9703',
        name: 'Emperor Gaozong of Tang',
        nativeName: ['唐高宗', '李治'],
        alternativeNames: ['Li Zhi'],
        titles: ['Third Emperor of the Tang Dynasty (649–683)'],
        rulerCategory: 'monarch',
        gender: 'male',
        isFemaleSovereign: false,
        polityId: 'tang_dynasty',
        polityName: 'Tang Dynasty',
        polityQids: [],
        cliopatriaPolityIds: ['clio_tang-dynasty'],
        region: 'east_asia',
        era: 'medieval',
        reignStart: 649,
        reignEnd: 683,
        birthYear: 628,
        deathYear: 683,
        dynasty: 'Tang Dynasty',
        dynastyIds: ['Q28482172'],
        capital: "Chang'an",
        portraitUrl: gzWiki.thumbnail,
        portraitType: gzWiki.thumbnail ? 'later_depiction' : 'unavailable',
        portraitVerification: gzWiki.thumbnail ? 'verified_commons' : 'unavailable',
        portrait: {
          url: gzWiki.thumbnail,
          type: gzWiki.thumbnail ? 'later_depiction' : 'unavailable',
          verification: gzWiki.thumbnail ? 'verified_commons' : 'unavailable',
        },
        shortSummary: gzWiki.extract,
        hasFullBiography: true,
        biography: { summary: gzWiki.extract },
        parents: [
          { name: 'Emperor Taizong of Tang', qid: 'Q9701', rulerId: 'emperor_taizong_tang', relation: 'father' },
          { name: 'Empress Zhangsun', qid: 'Q1152149', relation: 'mother' },
        ],
        predecessors: [{ name: 'Emperor Taizong of Tang', qid: 'Q9701', rulerId: 'emperor_taizong_tang' }],
        successors: [{ name: 'Emperor Zhongzong of Tang', qid: 'Q9705', rulerId: 'ruler_Q9705' }],
        reigns: [{ polityId: 'tang_dynasty', polityName: 'Tang Dynasty', title: 'Emperor of China', startYear: 649, endYear: 683, dynasty: 'Tang Dynasty' }],
        battleIds: [],
        warIds: [],
        battleParticipation: [],
        victoriesCount: 0,
        defeatsCount: 0,
        otherOutcomeCount: 0,
        majorReforms: [],
        achievements: [],
        historicalEvents: [],
        claims: [],
        disputes: [],
        sources: [{ id: 'enwiki_gaozong', title: 'Wikipedia — Emperor Gaozong of Tang', url: gzWiki.wikipediaUrl, sourceLevel: 3 }],
        sourceIds: ['wikidata_sparql', 'enwiki'],
        wikipediaUrl: gzWiki.wikipediaUrl,
        wikidataUrl: 'https://www.wikidata.org/wiki/Q9703',
        verificationStatus: 'Supported',
        notabilityScore: 80,
      });
    }
    console.log('Fixed emperor_taizong_tang (Q9701) and separated Gaozong (Q9703).');
  }

  // ------------------------------------------------------------------
  // 3. FIX GENGHIS KHAN CHINESE-ONLY BIO SUMMARY + SULEIMAN II WRONG ALIAS
  // ------------------------------------------------------------------
  const gk = allDossiers.get('genghis_khan');
  if (gk) {
    const gkWiki = await fetchWikiSummaryAndExtract('Genghis Khan');
    if (gkWiki?.extract) {
      gk.biography = {
        ...gk.biography,
        summary: gkWiki.extract,
        legacy:
          'Founded the Mongol Empire in 1206, unified nomadic steppe confederations under the Yassa legal code, established the Yam transcontinental relay system, guaranteed religious freedom, and reshaped the geopolitical map of Eurasia.',
      };
      gk.shortSummary = gkWiki.extract;
      gk.hasFullBiography = true;
    }
  }
  const sulII = allDossiers.get('ruler_Q172061');
  if (sulII) {
    sulII.alternativeNames = (sulII.alternativeNames || []).filter((a) => !/qanuni/i.test(a));
    sulII.dynasty = 'House of Osman';
    sulII.dynastyIds = ['Q193383'];
    const sulWiki = await fetchWikiSummaryAndExtract('Suleiman II of the Ottoman Empire');
    if (sulWiki?.extract) {
      sulII.biography = { ...sulII.biography, summary: sulWiki.extract };
      sulII.shortSummary = sulWiki.extract;
      sulII.wikipediaUrl = sulWiki.wikipediaUrl;
    }
  }
  const ibrahimReal = allDossiers.get('ruler_Q168776');
  if (ibrahimReal) {
    ibrahimReal.dynasty = 'House of Osman';
    ibrahimReal.dynastyIds = ['Q193383'];
  }

  // ------------------------------------------------------------------
  // 4. FIX WIKIPEDIA DISAMBIGUATION ENTRIES & MERGE DISAMBIG DUPLICATES
  // ------------------------------------------------------------------
  const disambigMergeMap = {
    ruler_Q2364427: 'ruler_Q172061', // Suleiman II disambig -> real Suleiman II
    ruler_Q397817: 'ruler_Q168776',  // Ibrahim disambig -> real Sultan Ibrahim
    ruler_Q110392121: 'ruler_Q679788', // Manuel Pardo Peru
    ruler_Q3187589: 'ruler_Q439980', // Juan Bosch
    ruler_Q112659088: 'ruler_Q470924', // Eduardo Santos
    ruler_Q11775891: 'ruler_Q41838', // Michael V disambig -> Michael V Kalaphates
  };
  for (const [badId, targetId] of Object.entries(disambigMergeMap)) {
    const b = allDossiers.get(badId);
    const t = allDossiers.get(targetId);
    if (b && t) {
      mergeTwoDossiers(t, b);
      allDossiers.delete(badId);
      idRemap.set(badId, targetId);
      auditStats.disambigsFixed++;
    }
  }
  // Remove completely null Sabinianus Q111910479 disambiguation stub
  if (allDossiers.has('ruler_Q111910479')) {
    allDossiers.delete('ruler_Q111910479');
    auditStats.disambigsFixed++;
  }
  const disambigTitleReplacements = {
    ruler_Q343645: 'Nezahualcoyotl (tlatoani)',
    ruler_Q6098433: 'Ivar Lykke (politician)',
    ruler_Q360353: 'Bjarni Benediktsson (born 1908)',
    ruler_Q31734536: 'Muhammad Habibur Rahman',
  };
  for (const [rid, wTitle] of Object.entries(disambigTitleReplacements)) {
    const d = allDossiers.get(rid);
    if (!d) continue;
    const wk = await fetchWikiSummaryAndExtract(wTitle);
    if (wk?.extract && !/may refer to:/i.test(wk.extract)) {
      d.biography = { ...d.biography, summary: wk.extract };
      d.shortSummary = wk.extract;
      d.wikipediaUrl = wk.wikipediaUrl;
      auditStats.disambigsFixed++;
    }
  }

  // ------------------------------------------------------------------
  // 5. FIX SENTINEL deathYear = -776 / -777 / 9999 (879 Archigos living leaders!)
  // ------------------------------------------------------------------
  for (const d of allDossiers.values()) {
    if (d.deathYear === -776 || d.deathYear === -777 || d.deathYear === -999 || d.deathYear === 9999) {
      d.deathYear = null;
      auditStats.sentinel776Fixed++;
    }
  }

  // ------------------------------------------------------------------
  // 6. GLOBAL SAFE DEDUPLICATION (Elizabeth II 7x, De Gaulle, Lula, Anne, Sheshi, Somare, etc.)
  // ------------------------------------------------------------------
  const countryCodeToName = {
    TUR: 'turkey',
    PRK: 'north korea',
    ISR: 'israel',
    AFG: 'afghanistan',
    PAK: 'pakistan',
    IND: 'india',
    PNG: 'papua new guinea',
    BUL: 'bulgaria',
    RUM: 'romania',
    GHA: 'ghana',
    PER: 'peru',
    DOM: 'dominican republic',
    LES: 'lesotho',
    DEN: 'denmark',
    PHI: 'philippines',
    MAW: 'malawi',
    ZAM: 'zambia',
    BFO: 'burkina faso',
    ZAF: 'south africa',
    GBR: 'united kingdom',
    UK: 'united kingdom',
  };
  const normPolity = (p) => {
    const up = String(p || '').trim().toUpperCase();
    if (countryCodeToName[up]) return countryCodeToName[up];
    return normStr(p);
  };

  // Explicit verified cross-realm / identical sovereign clusters + automatic matcher
  const groupsByKey = new Map();
  for (const d of allDossiers.values()) {
    // Include parenthetical regnal cognomen ONLY gently; keep Roman numerals intact!
    const baseName = normStr(d.name);
    if (!baseName || baseName.length < 4) continue;
    if (!groupsByKey.has(baseName)) groupsByKey.set(baseName, []);
    groupsByKey.get(baseName).push(d);
  }

  for (const [bname, group] of groupsByKey.entries()) {
    if (group.length < 2) continue;
    // Sort: curated (non ruler_) -> has wikidataId -> higher notability
    group.sort((a, b) => {
      const ac = a.id.startsWith('ruler_') ? 1 : 0;
      const bc = b.id.startsWith('ruler_') ? 1 : 0;
      if (ac !== bc) return ac - bc;
      const aq = a.wikidataId ? 0 : 1;
      const bq = b.wikidataId ? 0 : 1;
      if (aq !== bq) return aq - bq;
      return (b.notabilityScore || 0) - (a.notabilityScore || 0);
    });

    const mergedTargets = [];
    for (const cand of group) {
      let target = null;
      for (const rep of mergedTargets) {
        // Strict birthYear/deathYear conflict guard (NEVER merge distinct people with conflicting years!)
        if (rep.birthYear !== null && cand.birthYear !== null && Math.abs(rep.birthYear - cand.birthYear) > 2) continue;
        if (rep.deathYear !== null && cand.deathYear !== null && Math.abs(rep.deathYear - cand.deathYear) > 2) continue;
        const birthMatch = rep.birthYear !== null && cand.birthYear !== null && Math.abs(rep.birthYear - cand.birthYear) <= 1;
        const deathMatch = rep.deathYear !== null && cand.deathYear !== null && Math.abs(rep.deathYear - cand.deathYear) <= 1;
        const reignOverlap =
          rep.reignStart !== null &&
          cand.reignStart !== null &&
          Math.max(rep.reignStart, cand.reignStart) <= Math.min(rep.reignEnd ?? rep.reignStart, cand.reignEnd ?? cand.reignStart) + 2;
        const sameEraModern = (rep.reignStart ?? 0) >= 1880 && (cand.reignStart ?? 0) >= 1880 && Math.abs((rep.reignStart ?? 0) - (cand.reignStart ?? 0)) <= 35;
        const samePol = normPolity(rep.polityName) && normPolity(rep.polityName) === normPolity(cand.polityName);
        const personalUnion =
          bname === 'elizabeth ii' ||
          bname === 'charles iii' ||
          bname === 'george vi' ||
          bname === 'edward vii' ||
          bname === 'anne' ||
          (bname === 'philip ii' && rep.reignStart === 1598 && cand.reignStart === 1598) ||
          (bname === 'puyi' && (rep.reignStart === 1908 || cand.reignStart === 1908));

        if (birthMatch || deathMatch || personalUnion || (sameEraModern && samePol && !cand.wikidataId) || (reignOverlap && samePol && !cand.wikidataId)) {
          target = rep;
          break;
        }
      }
      if (target && cand.id !== target.id) {
        mergeTwoDossiers(target, cand);
        allDossiers.delete(cand.id);
        idRemap.set(cand.id, target.id);
        auditStats.duplicatesMerged++;
      } else {
        mergedTargets.push(cand);
      }
    }
  }

  // Recompute reignStart/reignEnd/reignDisplay/reignSpans cleanly for multi-spell rulers
  for (const d of allDossiers.values()) {
    if (d.id === 'mehmed_ii') continue; // Already curated cleanly above
    const spans = [];
    for (const rg of d.reigns || []) {
      if (rg.startYear === null || rg.startYear === undefined) continue;
      const e = rg.endYear ?? rg.startYear;
      if (!spans.some(([s, prevE]) => Math.abs(s - rg.startYear) <= 1 && Math.abs(prevE - e) <= 1)) {
        spans.push([rg.startYear, e]);
      }
    }
    if (spans.length > 1) {
      spans.sort((a, b) => a[0] - b[0]);
      // Check if there are genuinely disjoint spells separated by >1 year (like non-consecutive presidents)
      const disjoint = [];
      for (const [s, e] of spans) {
        if (!disjoint.length || s > disjoint[disjoint.length - 1][1] + 1) {
          disjoint.push([s, e]);
        } else {
          disjoint[disjoint.length - 1][1] = Math.max(disjoint[disjoint.length - 1][1], e);
        }
      }
      if (disjoint.length > 1 && disjoint.length <= 4) {
        d.reignSpans = disjoint;
        d.reignDisplay = disjoint
          .map(([s, e]) => `${astroToYearString(s)}–${astroToYearString(e)}`)
          .join('; ');
      }
    }
  }

  // ------------------------------------------------------------------
  // 7. CLEAN MISATTRIBUTED SHARED GENERIC PORTRAITS (Charts/Maps/Flags/Wrong King Coins)
  // ------------------------------------------------------------------
  const genericBadSubstrings = [
    'Ahom_insignia_plain.svg',
    'Suebic_Rulers.svg',
    'Royal_Standard_of_Cambodia',
    'Coat_of_Arms_of_the_beys_of_Tunis',
    'Map_of_ancient_Epirus',
    'Ireland_early_peoples_and_politics.gif',
    'Vishnu_image_inside_cave_number_3_in_Badami',
    'Ajanta_Padmapani',
    'Lomas_Rishi_entrance',
  ];
  for (const d of allDossiers.values()) {
    const u = d.portraitUrl || '';
    if (!u) continue;
    const isGeneric = genericBadSubstrings.some((g) => u.includes(g));
    const isWrongChandragupta = u.includes('ChandraguptaIIOnHorse') && d.wikidataId !== 'Q844536';
    if (isGeneric || isWrongChandragupta) {
      d.portraitUrl = null;
      d.portraitType = 'unavailable';
      d.portraitVerification = 'unavailable';
      if (d.portrait) {
        d.portrait.url = null;
        d.portrait.type = 'unavailable';
        d.portrait.verification = 'unavailable';
      }
      auditStats.genericPortraitsCleared++;
    }
  }

  // ------------------------------------------------------------------
  // 8. REBUILD DYNASTIES-INDEX (merge House of Osman + Ottoman Q193383 + QID-duplicate dynasties)
  // ------------------------------------------------------------------
  for (const dy of dyn) {
    dy.rulerIds = Array.from(new Set(dy.rulerIds.map((rid) => idRemap.get(rid) || rid))).filter((rid) => allDossiers.has(rid));
    if (dy.id === 'dyn_house_of_osman') {
      dy.wikidataId = 'Q193383';
    }
  }
  const osmanGroupIds = new Set(['dyn_house_of_osman', 'dyn_ottoman_dynasty', 'dyn_osman']);
  const osmanMain = dyn.find((x) => x.id === 'dyn_house_of_osman') || {
    id: 'dyn_house_of_osman',
    name: 'House of Osman',
    wikidataId: 'Q193383',
    regions: ['middle_east', 'europe'],
    polityNames: ['Ottoman Empire'],
    startYear: 1299,
    endYear: 1922,
    rulerCount: 0,
    rulerIds: [],
  };
  for (const dy of dyn) {
    if (osmanGroupIds.has(dy.id) && dy.id !== 'dyn_house_of_osman') {
      osmanMain.rulerIds = Array.from(new Set([...osmanMain.rulerIds, ...dy.rulerIds]));
      osmanMain.startYear = Math.min(osmanMain.startYear ?? 1299, dy.startYear ?? 1299);
      osmanMain.endYear = Math.max(osmanMain.endYear ?? 1922, dy.endYear ?? 1922);
      auditStats.dynastiesMerged++;
    }
  }
  osmanMain.rulerCount = osmanMain.rulerIds.length;
  dyn = dyn.filter((x) => !osmanGroupIds.has(x.id) || x.id === 'dyn_house_of_osman');
  if (!dyn.includes(osmanMain)) dyn.unshift(osmanMain);

  // Also merge remaining dynasties sharing identical wikidataId
  const dynByQid = new Map();
  const unifiedDyn = [];
  for (const dy of dyn) {
    if (!dy.wikidataId) {
      dy.rulerCount = dy.rulerIds.length;
      if (dy.rulerCount > 0) unifiedDyn.push(dy);
      continue;
    }
    if (!dynByQid.has(dy.wikidataId)) {
      dynByQid.set(dy.wikidataId, dy);
      unifiedDyn.push(dy);
    } else {
      const target = dynByQid.get(dy.wikidataId);
      if (dy.name.startsWith('House of ') && !target.name.startsWith('House of ')) target.name = dy.name;
      target.rulerIds = Array.from(new Set([...target.rulerIds, ...dy.rulerIds]));
      target.regions = Array.from(new Set([...(target.regions || []), ...(dy.regions || [])]));
      if (dy.startYear !== null && (target.startYear === null || dy.startYear < target.startYear)) target.startYear = dy.startYear;
      if (dy.endYear !== null && (target.endYear === null || dy.endYear > target.endYear)) target.endYear = dy.endYear;
      target.rulerCount = target.rulerIds.length;
      auditStats.dynastiesMerged++;
    }
  }
  for (const dy of unifiedDyn) dy.rulerCount = dy.rulerIds.length;
  unifiedDyn.sort((a, b) => b.rulerCount - a.rulerCount);

  // ------------------------------------------------------------------
  // 9. REMAP BATTLE-COMMANDER-MAP & CROSS-LINKS IN DOSSIERS
  // ------------------------------------------------------------------
  for (const [, cmds] of Object.entries(bcm)) {
    if (!Array.isArray(cmds)) continue;
    const seenRids = new Set();
    const cleaned = [];
    for (const c of cmds) {
      if (c.rulerId && idRemap.has(c.rulerId)) {
        c.rulerId = idRemap.get(c.rulerId);
        const target = allDossiers.get(c.rulerId);
        if (target) c.rulerName = target.name;
      }
      if (c.rulerId === 'mehmed_ii') c.rulerName = 'Mehmed II (Mehmed the Conqueror)';
      const k = c.rulerId || c.commanderName;
      if (!seenRids.has(k)) {
        seenRids.add(k);
        cleaned.push(c);
      }
    }
    cmds.length = 0;
    cmds.push(...cleaned);
  }

  for (const d of allDossiers.values()) {
    for (const listKey of ['parents', 'predecessors', 'successors', 'spouses', 'children']) {
      if (!Array.isArray(d[listKey])) continue;
      for (const rel of d[listKey]) {
        if (rel.rulerId && idRemap.has(rel.rulerId)) rel.rulerId = idRemap.get(rel.rulerId);
      }
    }
  }

  // ------------------------------------------------------------------
  // 10. REBALANCE SHARDS CLEANLY & WRITE OUTPUT FILES
  // ------------------------------------------------------------------
  const newShards = Array.from({ length: 64 }, () => ({}));
  for (const d of allDossiers.values()) {
    const s = stableShardForRulerId(d.id);
    d.shard = s;
    newShards[s][d.id] = d;
  }
  for (let i = 0; i < 64; i++) {
    const fp = path.join(DOSSIERS_DIR, `shard_${String(i).padStart(2, '0')}.json`);
    fs.writeFileSync(fp, JSON.stringify(newShards[i]), 'utf8');
  }

  const priorityOrder = new Set([
    'alexander_the_great',
    'cyrus_the_great',
    'augustus',
    'genghis_khan',
    'mehmed_ii',
    'ashoka_the_great',
    'emperor_taizong_tang',
    'napoleon_bonaparte',
    'akbar_the_great',
    'justinian_i',
  ]);
  const newIdx = Array.from(allDossiers.values())
    .map(dossierToSummary)
    .sort((a, b) => {
      const ap = priorityOrder.has(a.id) ? 0 : 1;
      const bp = priorityOrder.has(b.id) ? 0 : 1;
      if (ap !== bp) return ap - bp;
      const an = b.notabilityScore - a.notabilityScore;
      if (an !== 0) return an;
      return (a.reignStart ?? a.birthYear ?? 9999) - (b.reignStart ?? b.birthYear ?? 9999);
    });

  fs.writeFileSync(path.join(RULERS_DIR, 'rulers-index.json'), JSON.stringify(newIdx), 'utf8');
  fs.writeFileSync(path.join(RULERS_DIR, 'dynasties-index.json'), JSON.stringify(unifiedDyn), 'utf8');
  fs.writeFileSync(path.join(RULERS_DIR, 'battle-commander-map.json'), JSON.stringify(bcm), 'utf8');

  cov.generatedAt = new Date().toISOString();
  cov.uniqueRulerRecordsImported = newIdx.length;
  cov.duplicateRecordsResolved = (cov.duplicateRecordsResolved || 0) + auditStats.duplicatesMerged + auditStats.disambigsFixed;
  cov.withPortraits = newIdx.filter((r) => Boolean(r.portraitUrl)).length;
  cov.withDocumentedReignDates = newIdx.filter((r) => r.reignStart !== null).length;
  fs.writeFileSync(path.join(RULERS_DIR, 'coverage-audit.json'), JSON.stringify(cov, null, 2), 'utf8');

  console.log('DONE Audit & Repair Summary:', {
    beforeCount: idx.length,
    afterCount: newIdx.length,
    ...auditStats,
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
