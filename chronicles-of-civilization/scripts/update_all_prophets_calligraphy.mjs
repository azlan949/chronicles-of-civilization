#!/usr/bin/env node
/**
 * Removes portraits/visual depictions for ALL Prophets across the entire Ruler database
 * and installs respectful Arabic calligraphy identifiers across rulers-index, dossiers,
 * battle links, and coverage audit without altering non-prophet historical rulers.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RULERS_DIR = path.join(ROOT, 'public', 'data', 'rulers');
const INDEX_PATH = path.join(RULERS_DIR, 'rulers-index.json');
const AUDIT_PATH = path.join(RULERS_DIR, 'coverage-audit.json');

const PROPHET_UPDATES = {
  prophet_muhammad: {
    arabicCalligraphy: 'مُحَمَّدٌ',
    arabicHonorific: 'ﷺ',
    rulerCategory: 'prophet_community_leader',
    portraitType: 'sacred_calligraphy',
    portraitUrl: null,
  },
  ruler_Q41370: {
    name: 'Prophet Dawud (David) عليه السلام',
    nativeName: ['دَاوُودُ عليه السلام', 'دָּוִד (Dāwīḏ)'],
    alternativeNames: [
      'David',
      'King David',
      'Prophet Dawud',
      'Dawud',
      'Dawood',
      'David of Israel',
      'داوود',
      'نبي الله داوود',
    ],
    titles: [
      'Prophet (Islamic, Jewish & Christian Traditions)',
      'King of Israel and Judah',
      'Founder of Jerusalem Royal Seat (Tradition)',
    ],
    rulerCategory: 'prophet_community_leader',
    portraitUrl: null,
    portraitType: 'sacred_calligraphy',
    portraitVerification: 'sacred_aniconic',
    arabicCalligraphy: 'دَاوُودُ',
    arabicHonorific: 'عليه السلام',
    reignDisplay: 'c. 1010 – 970 BCE (Traditional Biblical Chronology)',
    reignApprox: true,
    shortSummary:
      'Second king of the United Monarchy of Israel and Judah in Biblical tradition (c. 1010–970 BCE) and revered in Islam as Prophet Dawud (عليه السلام). Established Jerusalem as royal capital; attested epigraphically in the 9th-century BCE Tel Dan Stele ("House of David"), though exact territorial extent remains debated in modern archaeology.',
    predecessors: [{ name: 'Saul (Talut) — First King of Israel (Traditional Account)' }],
    successors: [
      {
        name: 'Prophet Sulayman (Solomon) عليه السلام',
        qid: 'Q37085',
        rulerId: 'ruler_Q37085',
      },
    ],
    biographySummaryClean:
      'David (Hebrew: דָּוִד, Arabic: دَاوُودُ عَلَيْهِ السَّلَامُ) is remembered across Biblical, Jewish, Christian, and Islamic traditions as both a righteous king of Israel and a divinely inspired prophet. Traditionally dated to c. 1010–970 BCE, he united the tribes of Judah and Israel and established Jerusalem as the political and spiritual center of the kingdom. In Islamic scripture (the Qur\'an), Prophet Dawud عليه السلام is honored as recipient of the Zabur (Psalms), noted for wisdom, justice, devotion, and courage. Modern historians and archaeologists cite the 9th-century BCE Tel Dan Stele ("House of David", bytdwd) as the earliest extra-biblical attestation of his dynasty, while noting ongoing scholarly debate over the archaeological scale of the 10th-century BCE United Monarchy.',
    biographyLegacy:
      'Foundational figure of the Davidic dynasty remembered across Judaism, Christianity, and Islam for prophetic devotion, sacred poetry/Psalms (Zabur), and the establishment of Jerusalem as a royal and religious center.',
  },
  ruler_Q37085: {
    name: 'Prophet Sulayman (Solomon) عليه السلام',
    nativeName: ['سُلَيْمَانُ عليه السلام', 'שְׁלֹמֹה (Šəlōmō)'],
    alternativeNames: [
      'Solomon',
      'King Solomon',
      'Prophet Sulayman',
      'Sulayman',
      'Sulaiman',
      'Jedidiah',
      'سليمان',
      'نبي الله سليمان',
    ],
    titles: [
      'Prophet (Islamic, Jewish & Christian Traditions)',
      'King of United Israel and Judah',
      'Builder of the First Temple in Jerusalem (Tradition)',
    ],
    rulerCategory: 'prophet_community_leader',
    portraitUrl: null,
    portraitType: 'sacred_calligraphy',
    portraitVerification: 'sacred_aniconic',
    arabicCalligraphy: 'سُلَيْمَانُ',
    arabicHonorific: 'عليه السلام',
    reignDisplay: 'c. 970 – 931 BCE (Traditional Biblical Chronology)',
    reignApprox: true,
    shortSummary:
      'Son and successor of Prophet Dawud (David) عليه السلام as king of the United Monarchy of Israel (c. 970–931 BCE), and revered in Islam as Prophet Sulayman (عليه السلام). Renowned in scriptural and historical traditions for wisdom, justice, regional diplomacy, and construction of the First Temple in Jerusalem; archaeological scale remains actively researched.',
    predecessors: [
      {
        name: 'Prophet Dawud (David) عليه السلام',
        qid: 'Q41370',
        rulerId: 'ruler_Q41370',
      },
    ],
    successors: [{ name: 'Rehoboam (Kingdom partitioned into Israel & Judah, Q211663)' }],
    biographySummaryClean:
      'Solomon (Hebrew: שְׁלֹמֹה, Arabic: سُلَيْمَانُ عَلَيْهِ السَّلَامُ) succeeded his father Prophet Dawud (David) عليه السلام in ancient Israel, traditionally dated c. 970–931 BCE. According to Biblical accounts (1 Kings), he organized twelve administrative districts, forged regional diplomatic and Red Sea commercial ties (including Ezion-geber), and oversaw construction of the First Temple in Jerusalem; after his death, tensions over taxation split the realm under Rehoboam into northern Israel and southern Judah. In the Qur\'an and Islamic tradition (Surahs al-Anbiya, an-Naml, Saba, Sad), Prophet Sulayman عليه السلام is celebrated for extraordinary wisdom, discernment in judgment, gratitude to God, and righteousness. Modern scholarship treats his kingdom as historically plausible while distinguishing scriptural narratives and later Hellenistic legends from verified Iron Age IIA archaeological evidence.',
    biographyLegacy:
      'Celebrated across Islamic, Jewish, and Christian heritage as the archetype of wise rulership, just governance, and devotion, as well as the traditional builder of the First Temple in Jerusalem.',
  },
};

const indexData = JSON.parse(fs.readFileSync(INDEX_PATH, 'utf8'));
for (const entry of indexData) {
  const upd = PROPHET_UPDATES[entry.id];
  if (!upd) continue;
  if (upd.name) entry.name = upd.name;
  if (upd.nativeName) entry.nativeName = upd.nativeName;
  if (upd.alternativeNames) entry.alternativeNames = upd.alternativeNames;
  if (upd.titles) entry.titles = upd.titles;
  if (upd.rulerCategory) entry.rulerCategory = upd.rulerCategory;
  if (upd.reignDisplay) entry.reignDisplay = upd.reignDisplay;
  if (upd.reignApprox !== undefined) entry.reignApprox = upd.reignApprox;
  if (upd.shortSummary) entry.shortSummary = upd.shortSummary;
  entry.portraitUrl = null;
  entry.portraitType = 'sacred_calligraphy';
  entry.portraitVerification = 'sacred_aniconic';
  entry.arabicCalligraphy = upd.arabicCalligraphy;
  entry.arabicHonorific = upd.arabicHonorific;
  entry.verificationStatus = 'Verified';
}

fs.writeFileSync(INDEX_PATH, JSON.stringify(indexData));

// Update respective shards strictly removing any portrait URL / sub-object
for (const [id, upd] of Object.entries(PROPHET_UPDATES)) {
  const idxEntry = indexData.find((r) => r.id === id);
  if (!idxEntry) continue;
  const shardPath = path.join(RULERS_DIR, 'dossiers', `shard_${String(idxEntry.shard).padStart(2, '0')}.json`);
  const shard = JSON.parse(fs.readFileSync(shardPath, 'utf8'));
  const doc = shard[id];
  if (!doc) continue;
  if (upd.name) doc.name = upd.name;
  if (upd.nativeName) doc.nativeName = upd.nativeName;
  if (upd.alternativeNames) doc.alternativeNames = upd.alternativeNames;
  if (upd.titles) doc.titles = upd.titles;
  if (upd.rulerCategory) doc.rulerCategory = upd.rulerCategory;
  if (upd.reignDisplay) doc.reignDisplay = upd.reignDisplay;
  if (upd.reignApprox !== undefined) doc.reignApprox = upd.reignApprox;
  if (upd.shortSummary) doc.shortSummary = upd.shortSummary;
  if (upd.predecessors) doc.predecessors = upd.predecessors;
  if (upd.successors) doc.successors = upd.successors;
  if (upd.biographySummaryClean && doc.biography) {
    doc.biography.summary = upd.biographySummaryClean;
    doc.biography.legacy = upd.biographyLegacy;
  }
  doc.portraitUrl = null;
  doc.portraitType = 'sacred_calligraphy';
  doc.portraitVerification = 'sacred_aniconic';
  doc.arabicCalligraphy = upd.arabicCalligraphy;
  doc.arabicHonorific = upd.arabicHonorific;
  doc.verificationStatus = 'Verified';
  doc.portrait = {
    url: null,
    type: 'sacred_calligraphy',
    verification: 'sacred_aniconic',
    attribution: `Respectful Arabic calligraphy (${upd.arabicCalligraphy} ${upd.arabicHonorific}); no figural depiction or portrait used.`,
  };
  shard[id] = doc;
  fs.writeFileSync(shardPath, JSON.stringify(shard));
}

// Recompute exact audit counts & verify ZERO prophets retain portraitUrl anywhere
const prophetViolations = [];
const shardFiles = fs.readdirSync(path.join(RULERS_DIR, 'dossiers'));
for (const sf of shardFiles) {
  const s = JSON.parse(fs.readFileSync(path.join(RULERS_DIR, 'dossiers', sf), 'utf8'));
  for (const r of Object.values(s)) {
    const isProph =
      r.rulerCategory === 'prophet_community_leader' ||
      r.portraitType === 'sacred_calligraphy' ||
      (r.titles || []).some((t) => /\bprophet\b/i.test(t));
    if (isProph && (r.portraitUrl || r.portrait?.url)) {
      prophetViolations.push(`${r.id} (${r.name})`);
    }
  }
}

if (fs.existsSync(AUDIT_PATH)) {
  const audit = JSON.parse(fs.readFileSync(AUDIT_PATH, 'utf8'));
  audit.withPortraits = indexData.filter((r) => Boolean(r.portraitUrl)).length;
  audit.byCategory = {};
  for (const r of indexData) {
    audit.byCategory[r.rulerCategory] = (audit.byCategory[r.rulerCategory] || 0) + 1;
  }
  fs.writeFileSync(AUDIT_PATH, JSON.stringify(audit, null, 2));
}

console.log('PROPHETS CALLIGRAPHY UPDATE COMPLETE:', {
  updatedIds: Object.keys(PROPHET_UPDATES),
  remainingViolations: prophetViolations,
  withPortraitsCount: indexData.filter((r) => Boolean(r.portraitUrl)).length,
});
if (prophetViolations.length > 0) {
  process.exit(1);
}
