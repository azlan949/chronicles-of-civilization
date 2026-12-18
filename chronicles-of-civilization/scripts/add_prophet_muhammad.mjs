/**
 * Add Prophet Muhammad ﷺ (`prophet_muhammad`) to rulers-index, sharded dossiers,
 * battle-commander-map, coverage-audit, and establish clean succession linking
 * with Abu Bakr (RA) (`ruler_Q334923`).
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = 'd:/3rd sem/default word doc/vibe c tests/my first ever project/chronicles-of-civilization-fixed (1)/chronicles-of-civilization';
const RULERS_DIR = path.join(ROOT, 'public/data/rulers');
const DOSSIERS_DIR = path.join(RULERS_DIR, 'dossiers');

function stableShardForRulerId(rulerId) {
  const qm = rulerId.match(/^ruler_Q(\d+)$/);
  if (qm) return parseInt(qm[1], 10) % 64;
  let acc = 0;
  for (let i = 0; i < rulerId.length; i += 1) acc += rulerId.charCodeAt(i);
  return acc % 64;
}

const PROPHET_SHARD = stableShardForRulerId('prophet_muhammad');

const prophetDossier = {
  id: 'prophet_muhammad',
  shard: PROPHET_SHARD,
  wikidataId: 'Q9458',
  name: 'Prophet Muhammad ﷺ',
  arabicCalligraphy: 'مُحَمَّدٌ',
  nativeName: [
    'مُحَمَّدٌ ﷺ',
    'مُحَمَّدُ بْنُ عَبْدِ اللَّهِ بْنِ عَبْدِ الْمُطَّلِب',
  ],
  alternativeNames: [
    'Muhammad ibn Abdullah ibn Abd al-Muttalib',
    'Muhammad ibn Abdullah',
    'Muhammad',
    'محمد',
    'Abu al-Qasim',
    'Al-Amin (The Trustworthy)',
    'As-Sadiq (The Truthful)',
    'Khatam an-Nabiyyin (Seal of the Prophets)',
  ],
  titles: [
    'Prophet and Messenger of Allah (Islamic Belief)',
    'Religious Leader of the Early Muslim Community',
    'Political and Community Leader in Madinah (622–632 CE)',
  ],
  rulerCategory: 'prophet_community_leader',
  gender: 'male',
  isFemaleSovereign: false,
  polityId: 'first_islamic_state',
  polityName: 'Early Muslim Community (Madinah)',
  polityQids: ['Q12490507'],
  cliopatriaPolityIds: ['clio_rashidun-caliphate'],
  region: 'middle_east',
  era: 'medieval',
  reignStart: 622,
  reignEnd: 632,
  reignDisplay: '622–632 CE (Medinan Leadership; c. 610–632 CE Prophetic Mission)',
  reignSpans: [[622, 632]],
  reignOngoing: false,
  reignApprox: false,
  birthYear: 570,
  deathYear: 632,
  birthApprox: true,
  deathApprox: false,
  dynasty: 'Banu Hashim · Quraysh',
  dynastyIds: [],
  capital: 'Madinah (Yathrib)',
  birthPlace: 'Makkah (Mecca), Hejaz (c. 570 CE, Year of the Elephant)',
  deathPlace: 'Madinah (Madinah al-Munawwarah), Hejaz (8 June 632 CE)',
  portraitUrl: null,
  portraitType: 'sacred_calligraphy',
  portraitVerification: 'curated_dataset',
  portrait: {
    url: null,
    type: 'sacred_calligraphy',
    verification: 'curated_dataset',
    attribution: 'Aniconic Islamic Calligraphic Presentation (No Portrait or Depiction)',
  },
  parents: [
    { name: 'Abdullah ibn Abd al-Muttalib', qid: 'Q215623', relation: 'father' },
    { name: 'Aminah bint Wahb', qid: 'Q237500', relation: 'mother' },
  ],
  spouses: [
    { name: 'Khadijah bint Khuwaylid (RA)', qid: 'Q42034' },
    { name: 'Sawda bint Zam\'ah (RA)', qid: 'Q465001' },
    { name: 'Aisha bint Abi Bakr (RA)', qid: 'Q4730963' },
    { name: 'Hafsa bint Umar (RA)', qid: 'Q263783' },
  ],
  children: [
    { name: 'Fatimah bint Muhammad (RA)', qid: 'Q41957' },
    { name: 'Zaynab bint Muhammad (RA)', qid: 'Q299989' },
    { name: 'Ruqayyah bint Muhammad (RA)', qid: 'Q315091' },
    { name: 'Umm Kulthum bint Muhammad (RA)', qid: 'Q1110858' },
    { name: 'al-Qasim ibn Muhammad (died in infancy)' },
    { name: 'Abdullah ibn Muhammad (died in infancy)' },
    { name: 'Ibrahim ibn Muhammad (died in infancy)' },
  ],
  predecessors: [
    { name: 'None — Foundational Leader of the Medinan Community (622 CE)' },
  ],
  successors: [
    {
      name: 'Abu Bakr (RA) (1st Caliph of the Rashidun Caliphate, 632–634 CE)',
      qid: 'Q334923',
      rulerId: 'ruler_Q334923',
    },
  ],
  reigns: [
    {
      polityId: 'first_islamic_state',
      polityName: 'Early Muslim Community (Madinah)',
      title: 'Prophet and Foundational Community & Political Leader',
      startYear: 622,
      endYear: 632,
      ongoing: false,
      approximate: false,
      dynasty: 'Banu Hashim · Quraysh',
      entryCircumstance: 'Hijrah to Madinah (622 CE) and Covenant of Madinah',
      exitCircumstance: 'Death in Madinah (June 632 CE); succeeded in temporal leadership by Abu Bakr (RA) as 1st Caliph',
      notes: 'Not a monarch or caliph; combined prophetic authority (beginning c. 610 CE in Makkah) with civic and political leadership in Madinah (622–632 CE).',
    },
  ],
  shortSummary:
    'Prophet Muhammad ﷺ (Muhammad ibn Abdullah ibn Abd al-Muttalib; Makkah c. 570 CE – Madinah 632 CE): in Islamic belief the final Prophet and Messenger of Allah, and leader of the early Muslim community at Madinah (622–632 CE).',
  hasFullBiography: true,
  biography: {
    summary:
      'Muhammad ibn Abdullah ibn Abd al-Muttalib (Makkah, c. 570 CE – Madinah, June 632 CE), revered respectfully by Muslims as Prophet Muhammad ﷺ, is in Islamic belief the final Prophet and Messenger of Allah. Alongside his religious role following the first revelations around c. 610 CE, following the Hijrah of 622 CE he served as religious guide, moral exemplar, and political and community leader of the early Muslim community in Madinah until his death in 632 CE.',
    earlyLife:
      'Born around approximately 570 CE in Makkah — traditionally linked in early Islamic sources to the Year of the Elephant — to Abdullah ibn Abd al-Muttalib and Aminah bint Wahb of Banu Hashim, a clan of the Quraysh tribe. Orphaned early when his father passed away before or shortly after his birth and his mother died when he was about six years old, he was raised first by his grandfather Abd al-Muttalib and then by his uncle Abu Talib. Known in Makkan society for integrity under the epithets al-Amin ("the Trustworthy") and as-Sadiq ("the Truthful"), he engaged in regional caravan trade and around c. 595 CE married Khadijah bint Khuwaylid (RA), a prominent Makkan merchant who became his closest confidante and first follower.',
    riseToPower:
      'Traditional Muslim accounts and modern scholarship place the beginning of Qur\'anic revelation around c. 610 CE during spiritual contemplation in the Cave of Hira on Mount al-Noor near Makkah (traditionally beginning with Surah al-Alaq, 96:1–5). Prophet Muhammad ﷺ began calling people to uncompromising monotheism (Tawhid), moral accountability before God, care for orphans and the poor, and the rejection of idolatry. Facing escalating hostility, economic boycott against Banu Hashim, and physical persecution against vulnerable converts by dominant Quraysh factions — alongside the deaths of Khadijah (RA) and Abu Talib in the Year of Sorrow (c. 619 CE) — groups of Muslims first sought refuge in Aksum (Abyssinia), before pledges with delegates from Yathrib culminated in the Hijrah (migration) to Yathrib (Madinah) in 622 CE, establishing Year 1 of the Islamic Hijri calendar (AH 1).',
    reign:
      'In Madinah (622–632 CE), Prophet Muhammad ﷺ served neither as a hereditary monarch nor a caliph, but as Messenger of Allah, chief arbiter, and community head of the newly formed Ummah connecting the Makkan emigrants (Muhajirun) and Medinese supporters (Ansar). Al-Masjid al-Nabawi was built as both place of worship and civic hub. Early Arabic sources (Ibn Ishaq and Abu Ubayd) preserve the text of the Constitution (or Covenant) of Madinah (Sahifat al-Madinah), defining mutual security, shared defense, arbitration rights, and religious protections for Muslim, Jewish, and allied clans; modern academic historians generally accept its early core authenticity while noting that its extant text may compile closely related agreements spanning 622–627 CE.',
    militaryCareer:
      'Tensions between the Medinese community and the Quraysh leadership of Makkah led to a series of decisive military engagements and diplomatic turning points documented across Qur\'anic context, Hadith collections, early Sirah/Maghazi works, and modern academic scholarship: the Battle of Badr (624 CE, a decisive Muslim victory despite numerical disadvantage); the Battle of Uhud (625 CE, where Quraysh achieved a tactical field advantage while failing to capture Madinah and subsequently withdrew); the Battle of the Trench / al-Khandaq (627 CE, successfully defending Madinah behind a defensive trench against a large confederate coalition); and the Battle of Khaybar (628 CE). In 628 CE, the peaceful Treaty of Hudaybiyyah established a ten-year truce with Makkah, recognized in Islamic tradition as opening rapid diplomatic and missionary outreach across Arabia. Following violations of the truce by Quraysh allies, Prophet Muhammad ﷺ led a largely peaceful entry into Makkah in January 630 CE, proclaiming general amnesty and clearing the Ka\'bah of idols (with sources noting only minor localized skirmishing in one southern column). The Battle of Hunayn (630 CE) secured regional alliances across the Hejaz.',
    achievements:
      'In 632 CE (10 AH), Prophet Muhammad ﷺ led the Farewell Pilgrimage (Hajjat al-Wada) and delivered his Farewell Sermon (Khutbat al-Wada) near Mount Arafat, affirming the sanctity of human life and property, moral accountability, abolition of blood feuds and usury, mutual rights between spouses, and equality of humanity before God regardless of ancestry or ethnicity. In June 632 CE (12 Rabi al-Awwal 11 AH), he passed away in Madinah after an illness and was buried beneath the chamber adjacent to al-Masjid al-Nabawi. Because Islamic belief regards him as the Seal of the Prophets (Khatam an-Nabiyyin), no successor inherited his prophetic office; instead, Abu Bakr (RA) was chosen by the community at Saqifah as the first Caliph (Khalifah, temporal successor to governance of the community, 632–634 CE).',
    legacy:
      'Across Islamic faith, law, ethics, spirituality, and historical scholarship alike, Prophet Muhammad ﷺ stands among the most transformative figures in human history. Over two decades of mission and ten years of leadership in Madinah, fractured tribal groups of western Arabia coalesced into a unified monotheistic moral community whose Qur\'anic scripture, prophetic example (Sunnah), ethical teachings, and social institutions gave rise to a global civilization.',
  },
  battleIds: ['battle_badr', 'wb_Q488278', 'wb_Q826083', 'wb_Q565661', 'wb_Q2300090'],
  warIds: [],
  battleParticipation: [
    {
      battleId: 'battle_badr',
      battleQid: 'Q486124',
      battleName: 'Battle of Badr',
      year: 624,
      dateString: 'March 13, 624 CE (17 Ramadan 2 AH)',
      role: 'personal_commander',
      outcomeForRulerSide: 'Victory',
      sideName: 'Muslims of Madinah (Early Muslim Community)',
      source: 'Qur\'an 3:123 & 8:5–19; Sahih al-Bukhari; Ibn Ishaq; Oxford Academic / Watt',
    },
    {
      battleId: 'wb_Q488278',
      battleQid: 'Q488278',
      battleName: 'Battle of Uhud (Quraysh tactical field advantage; strategic withdrawal without taking Madinah)',
      year: 625,
      dateString: 'March 625 CE (Shawwal 3 AH)',
      role: 'personal_commander',
      outcomeForRulerSide: 'Defeat',
      sideName: 'Muslims of Madinah (Early Muslim Community)',
      source: 'Qur\'an 3:121–179; Sahih al-Bukhari; Ibn Hisham; Britannica / Cambridge History of Islam',
    },
    {
      battleId: 'wb_Q826083',
      battleQid: 'Q826083',
      battleName: 'Battle of the Trench (Al-Khandaq / Confederation)',
      year: 627,
      dateString: 'Spring 627 CE (Shawwal 5 AH)',
      role: 'personal_commander',
      outcomeForRulerSide: 'Victory',
      sideName: 'Muslims of Madinah',
      source: 'Qur\'an 33:9–27; Sahih al-Bukhari; Ibn Ishaq; Britannica',
    },
    {
      battleId: 'wb_Q565661',
      battleQid: 'Q565661',
      battleName: 'Battle of Khaybar',
      year: 628,
      dateString: '628 CE (Muharram–Safar 7 AH)',
      role: 'personal_commander',
      outcomeForRulerSide: 'Victory',
      sideName: 'Early Muslim Community (Madinah)',
      source: 'Sahih al-Bukhari; Sahih Muslim; al-Waqidi; Cambridge History of Islam',
    },
    {
      battleId: 'wb_Q2300090',
      battleQid: 'Q2300090',
      battleName: 'Battle of Hunayn',
      year: 630,
      dateString: '630 CE (Shawwal 8 AH)',
      role: 'personal_commander',
      outcomeForRulerSide: 'Victory',
      sideName: 'Early Muslim Community',
      source: 'Qur\'an 9:25–26; Sahih al-Bukhari; Ibn Ishaq',
    },
  ],
  victoriesCount: 4,
  defeatsCount: 1,
  otherOutcomeCount: 0,
  majorReforms: [
    'Preaching of strict monotheism (Tawhid), prayer, charity (Zakat), and social care for orphans and the vulnerable',
    'Constitution (Covenant) of Madinah structuring communal security, inter-communal legal obligations, and dispute arbitration',
    'Treaty of Hudaybiyyah (628 CE) and largely peaceful reconciliation of Makkah (630 CE) under general amnesty',
    'Farewell Sermon (632 CE) affirming sanctity of life and property, equality regardless of ancestry, and moral accountability',
  ],
  achievements: [
    'Established the early Muslim community in Madinah (622–632 CE) and united western Arabian tribes around ethical monotheism',
    'Preserved Qur\'anic scripture and established foundational spiritual, legal, and charitable institutions',
  ],
  historicalEvents: [
    'the_hijra_622',
    'constitution_of_madinah_622',
    'treaty_of_hudaybiyyah_628',
    'conquest_of_makkah_630',
    'farewell_pilgrimage_632',
  ],
  claims: [
    {
      claim: 'Born approximately 570 CE in Makkah (traditionally correlated with the Year of the Elephant)',
      source: 'Encyclopaedia Britannica; New Cambridge History of Islam; Ibn Ishaq Sirat Rasul Allah',
      sourceUrl: 'https://www.britannica.com/biography/Muhammad',
      sourceType: 'academic_publication',
      sourceLevel: 1,
      confidence: 'medium',
      verificationStatus: 'Estimated',
    },
    {
      claim: 'Led the early Muslim community in Madinah following the Hijrah from 622 CE until his death in June 632 CE',
      source: 'New Cambridge History of Islam Vol. 1; Britannica; W. Montgomery Watt (Muhammad at Medina)',
      sourceUrl: 'https://www.cambridge.org/core/books/new-cambridge-history-of-islam/',
      sourceType: 'academic_publication',
      sourceLevel: 1,
      confidence: 'high',
      verificationStatus: 'Verified',
    },
    {
      claim: 'Succeeded in temporal political leadership of the Muslim community by Abu Bakr (RA) as the 1st Rashidun Caliph (632–634 CE)',
      source: 'Cambridge History of Islam; Sahih al-Bukhari; OpenStax World History Ch. 11.1',
      sourceUrl: 'https://openstax.org/books/world-history-volume-1/pages/11-1-the-rise-and-message-of-islam',
      sourceType: 'academic_publication',
      sourceLevel: 1,
      confidence: 'high',
      verificationStatus: 'Verified',
    },
  ],
  disputes: [
    'Birth year (c. 570 CE) rests on traditional synchronization with the Year of the Elephant rather than contemporaneous written birth records; historians regard ~570 CE as approximate.',
    'Early 7th-century Hijri–Julian calendar conversions before the abolition of Arabian intercalation (nasi\' in 10 AH / 632 CE) carry minor scholarly uncertainty of days to weeks across specific battles (e.g., Badr 624 CE / Uhud 625 CE).',
    'While modern historians broadly affirm the early archival kernel of the Constitution of Madinah, scholars note the surviving text in Ibn Ishaq and Abu Ubayd may represent a composite compilation of agreements spanning 622–627 CE.',
    'At the Battle of Uhud (625 CE), Islamic and academic sources concur that Quraysh forces gained the tactical advantage on the field, while noting they withdrew without besieging or capturing Madinah.',
    'Religious belief (revelation of the Qur\'an, prophetic status as Seal of the Prophets) is distinguished in this historical platform from empirically reconstructible institutional, diplomatic, and social developments.',
  ],
  hasDisputes: true,
  verificationStatus: 'Verified',
  sourceIds: [
    'quran_primary_context',
    'authenticated_hadith_collections',
    'sirah_maghazi_tradition',
    'britannica_muhammad',
    'cambridge_history_islam_rise',
    'openstax_rise_of_islam',
    'pbs_muhammad_timeline',
    'watt_muhammad_medina',
  ],
  sources: [
    {
      id: 'quran_primary_context',
      title: 'The Qur\'an — Scriptural Context for Early Islamic History (Surahs 96, 3, 8, 33, 48, 5, 110)',
      authorOrInstitution: 'Primary Islamic Scripture (Tier 1 Religious & Historical Context)',
      sourceLevel: 1,
    },
    {
      id: 'authenticated_hadith_collections',
      title: 'Authenticated Hadith Compendia (Sahih al-Bukhari & Sahih Muslim — Graded Sahih Reports)',
      authorOrInstitution: 'Classical Hadith Criticism & Isnad Evaluation Tradition',
      sourceLevel: 1,
    },
    {
      id: 'sirah_maghazi_tradition',
      title: 'Early Sirah & Maghazi Historiography (Ibn Ishaq / Ibn Hisham & al-Waqidi — Evaluated Transmission)',
      authorOrInstitution: 'Classical Early Islamic Biographical & Campaign Chronicles',
      sourceLevel: 2,
    },
    {
      id: 'britannica_muhammad',
      title: 'Encyclopaedia Britannica: Muhammad | Biography, History, & Facts',
      authorOrInstitution: 'W. Montgomery Watt & Nicolai Sinai / Encyclopaedia Britannica',
      url: 'https://www.britannica.com/biography/Muhammad',
      sourceLevel: 1,
    },
    {
      id: 'cambridge_history_islam_rise',
      title: 'The New Cambridge History of Islam, Vol. 1: The Rise of Islam',
      authorOrInstitution: 'Cambridge University Press',
      url: 'https://www.cambridge.org/core/books/new-cambridge-history-of-islam/',
      sourceLevel: 1,
    },
    {
      id: 'openstax_rise_of_islam',
      title: 'OpenStax World History Vol. 1, Sec. 11.1: The Rise and Message of Islam',
      authorOrInstitution: 'OpenStax / Rice University',
      url: 'https://openstax.org/books/world-history-volume-1/pages/11-1-the-rise-and-message-of-islam',
      license: 'CC BY 4.0',
      sourceLevel: 2,
    },
    {
      id: 'pbs_muhammad_timeline',
      title: 'PBS Historical Timeline: Muhammad — Legacy of a Prophet',
      authorOrInstitution: 'PBS Documentary Historical Advisory',
      url: 'https://www.pbs.org/muhammad/timeline_html.shtml',
      sourceLevel: 3,
    },
  ],
  wikipediaUrl: 'https://en.wikipedia.org/wiki/Muhammad',
  wikidataUrl: 'https://www.wikidata.org/wiki/Q9458',
  externalIds: { wikidata: 'Q9458' },
  notabilityScore: 100,
};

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
    arabicCalligraphy: d.arabicCalligraphy ?? null,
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
    portraitType: d.portraitType,
    portraitVerification: d.portraitVerification,
    shortSummary,
    hasFullBiography: Boolean(d.hasFullBiography),
    battleIds: d.battleIds || [],
    warIds: d.warIds || [],
    victoriesCount: d.victoriesCount || 0,
    defeatsCount: d.defeatsCount || 0,
    otherOutcomeCount: d.otherOutcomeCount || 0,
    verificationStatus: d.verificationStatus || 'Verified',
    hasDisputes: Boolean(d.hasDisputes),
    sourceIds: d.sourceIds || [],
    notabilityScore: d.notabilityScore || 100,
  };
}

function main() {
  // 1. Write Prophet Muhammad ﷺ dossier to his canonical shard
  const shardPath = path.join(DOSSIERS_DIR, `shard_${String(PROPHET_SHARD).padStart(2, '0')}.json`);
  const shardObj = JSON.parse(fs.readFileSync(shardPath, 'utf8'));
  shardObj[prophetDossier.id] = prophetDossier;
  fs.writeFileSync(shardPath, JSON.stringify(shardObj), 'utf8');

  // 2. Update Abu Bakr (RA) dossier (`ruler_Q334923`) predecessors cleanly — keep his profile completely separate
  const abuIdxPath = path.join(RULERS_DIR, 'rulers-index.json');
  const idx = JSON.parse(fs.readFileSync(abuIdxPath, 'utf8'));
  const abuEntry = idx.find((r) => r.id === 'ruler_Q334923');
  if (abuEntry) {
    const abuShardPath = path.join(DOSSIERS_DIR, `shard_${String(abuEntry.shard).padStart(2, '0')}.json`);
    const abuShard = JSON.parse(fs.readFileSync(abuShardPath, 'utf8'));
    const abuD = abuShard['ruler_Q334923'];
    if (abuD) {
      abuD.predecessors = [
        {
          name: 'Prophet Muhammad ﷺ (Leader of the Medinan Muslim Community; Abu Bakr became 1st Caliph)',
          qid: 'Q9458',
          rulerId: 'prophet_muhammad',
        },
      ];
      fs.writeFileSync(abuShardPath, JSON.stringify(abuShard), 'utf8');
    }
  }

  // 3. Upsert into rulers-index.json right with curated foundational leaders
  const summary = dossierToSummary(prophetDossier);
  const existingPos = idx.findIndex((r) => r.id === 'prophet_muhammad');
  if (existingPos >= 0) {
    idx[existingPos] = summary;
  } else {
    // Place respectfully among top curated profiles (after emperor_taizong_tang or index 7)
    const insertAt = Math.min(idx.length, 7);
    idx.splice(insertAt, 0, summary);
  }
  fs.writeFileSync(abuIdxPath, JSON.stringify(idx), 'utf8');

  // 4. Link verified battles in battle-commander-map.json cleanly
  const bcmPath = path.join(RULERS_DIR, 'battle-commander-map.json');
  const bcm = JSON.parse(fs.readFileSync(bcmPath, 'utf8'));
  for (const bKey of ['battle_badr', 'Q486124', 'Q488278', 'Q826083', 'Q565661', 'Q2300090']) {
    const list = bcm[bKey] || [];
    if (!list.some((x) => x.rulerId === 'prophet_muhammad')) {
      list.unshift({
        commanderName: 'Prophet Muhammad ﷺ',
        rulerId: 'prophet_muhammad',
        rulerName: 'Prophet Muhammad ﷺ',
      });
    }
    bcm[bKey] = list;
  }
  fs.writeFileSync(bcmPath, JSON.stringify(bcm), 'utf8');

  // 5. Update coverage-audit.json counts
  const covPath = path.join(RULERS_DIR, 'coverage-audit.json');
  const cov = JSON.parse(fs.readFileSync(covPath, 'utf8'));
  cov.generatedAt = new Date().toISOString();
  cov.uniqueRulerRecordsImported = idx.length;
  cov.withBiographies = Math.max(cov.withBiographies || 0, idx.filter((r) => r.hasFullBiography).length);
  cov.byCategory = cov.byCategory || {};
  cov.byCategory.prophet_community_leader = idx.filter((r) => r.rulerCategory === 'prophet_community_leader').length;
  fs.writeFileSync(covPath, JSON.stringify(cov, null, 2), 'utf8');

  console.log('Added Prophet Muhammad ﷺ successfully:', {
    shard: PROPHET_SHARD,
    totalRulers: idx.length,
    abuBakrPredecessorsLinked: Boolean(abuEntry),
  });
}

main();
