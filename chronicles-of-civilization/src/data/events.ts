import { HistoricalEvent } from '../types';

export const EVENTS: Record<string, HistoricalEvent> = {
  'fall_of_constantinople': {
    id: 'fall_of_constantinople',
    name: 'Fall of Constantinople',
    year: 1453,
    dateString: 'May 29, 1453 CE',
    locationName: 'Constantinople (Istanbul, Turkey)',
    coordinates: [41.008, 28.978],
    participants: ['Mehmed II', 'Constantine XI Palaiologos', 'Giovanni Giustiniani'],
    polityIds: ['ottoman_empire', 'byzantine_empire'],
    rulerIds: ['mehmed_ii'],
    description: 'Ottoman forces commanded by Sultan Mehmed II conquered Constantinople after a 53-day siege, culminating in the death of the last Roman emperor and the collapse of the Eastern Roman Empire.',
    historicalSignificance: 'Formally brought an end to over 1,500 years of the Roman imperial lineage. The flight of Greek scholars to Renaissance Italy stimulated the study of classical humanities, and the closing of traditional Levantine trade routes accelerated European oceanic exploration.',
    category: 'political',
    relatedWarIds: ['byzantine_ottoman_wars'],
    sourceIds: ['oxford_byzantine_dict', 'chalcraft_middle_east', 'cambridge_medieval_hist']
  },

  'the_hijra_622': {
    id: 'the_hijra_622',
    name: 'The Hijra (Migration to Medina)',
    year: 622,
    dateString: 'September 622 CE (Rabi al-Awwal 1 AH)',
    locationName: 'Makkah to Yathrib (Madinah), Arabian Peninsula',
    coordinates: [24.467, 39.611],
    participants: ['Prophet Muhammad ﷺ', 'Abu Bakr (RA)', 'Early Muslim Emigrants (Muhajirun)', 'Medinese Hosts (Ansar)'],
    rulerIds: ['prophet_muhammad', 'ruler_Q334923'],
    polityIds: ['first_islamic_state', 'rashidun_caliphate'],
    description: 'The migration of Prophet Muhammad ﷺ, accompanied by Abu Bakr (RA) and early Muslims, from Makkah to Yathrib (renamed Madinah) following sustained Quraysh persecution; dated as Year 1 of the Islamic Hijri calendar (AH 1).',
    historicalSignificance: 'Marked the transition of the early Muslim community from a persecuted religious minority in Makkah into an organized moral, religious, and political community (Ummah) in Madinah.',
    category: 'religious',
    sourceIds: ['quran_primary_context', 'sirah_maghazi_tradition', 'cambridge_history_islam_rise', 'britannica_muhammad']
  },

  'constitution_of_madinah_622': {
    id: 'constitution_of_madinah_622',
    name: 'Constitution (Covenant) of Madinah',
    year: 622,
    dateString: 'c. 622 CE (Early Medinan Period)',
    locationName: 'Madinah (Yathrib), Hejaz',
    coordinates: [24.4672, 39.6111],
    participants: ['Prophet Muhammad ﷺ', 'Muhajirun', 'Aws and Khazraj (Ansar)', 'Jewish and Allied Clans of Madinah'],
    rulerIds: ['prophet_muhammad'],
    polityIds: ['first_islamic_state'],
    description: 'Early covenant (Sahifat al-Madinah) preserved in Ibn Ishaq and Abu Ubayd regulating mutual security, legal responsibility, religious freedom for Jewish signatory tribes, and arbitration of disputes in Madinah.',
    historicalSignificance: 'Formally articulated civic and mutual-defense obligations uniting diverse clans under communal arbitration; modern historians note the surviving document may reflect an initial 622 CE compact supplemented by closely related clauses.',
    category: 'political',
    sourceIds: ['sirah_maghazi_tradition', 'watt_muhammad_medina', 'cambridge_history_islam_rise']
  },

  'treaty_of_hudaybiyyah_628': {
    id: 'treaty_of_hudaybiyyah_628',
    name: 'Treaty of Hudaybiyyah',
    year: 628,
    dateString: 'March 628 CE (Dhu al-Qi\'dah 6 AH)',
    locationName: 'Al-Hudaybiyyah, near Makkah, Hejaz',
    coordinates: [21.441, 39.609],
    participants: ['Prophet Muhammad ﷺ', 'Suhayl ibn Amr (Quraysh)', 'Early Muslim Community'],
    rulerIds: ['prophet_muhammad'],
    polityIds: ['first_islamic_state'],
    description: 'A ten-year truce negotiated peacefully between Prophet Muhammad ﷺ and Quraysh emissaries at Hudaybiyyah when Muslims approached Makkah in pilgrim attire, deferring pilgrimage to the following year in exchange for security and freedom of tribal alignment.',
    historicalSignificance: 'Recognized Madinah diplomatically on equal terms with Quraysh; in Qur\'anic tradition (Surah al-Fath, 48:1) and early Islamic history, the peace enabled rapid expansion of Muslim outreach across Arabia prior to 630 CE.',
    category: 'political',
    sourceIds: ['quran_primary_context', 'authenticated_hadith_collections', 'sirah_maghazi_tradition', 'britannica_muhammad']
  },

  'conquest_of_makkah_630': {
    id: 'conquest_of_makkah_630',
    name: 'Conquest of Makkah (Fath Makkah)',
    year: 630,
    dateString: 'January 630 CE (Ramadan 8 AH)',
    locationName: 'Makkah (Mecca), Hejaz',
    coordinates: [21.4225, 39.8262],
    participants: ['Prophet Muhammad ﷺ', 'Abu Bakr (RA)', 'Early Muslim Community', 'Quraysh of Makkah'],
    rulerIds: ['prophet_muhammad'],
    polityIds: ['first_islamic_state'],
    description: 'Following the breakdown of the Treaty of Hudaybiyyah, Prophet Muhammad ﷺ entered Makkah with Muslim forces with minimal bloodshed, granted general amnesty to most inhabitants, and cleared the Ka\'bah of idols, dedicating it solely to monotheistic worship.',
    historicalSignificance: 'Reconciled the Quraysh leadership with Madinah, anchored Makkah as the spiritual focal point of Islam, and opened the way for delegations across the Arabian Peninsula; historical sources preserve reports of only brief localized skirmishing in one southern sector.',
    category: 'religious',
    sourceIds: ['quran_primary_context', 'authenticated_hadith_collections', 'cambridge_history_islam_rise', 'openstax_rise_of_islam']
  },

  'farewell_pilgrimage_632': {
    id: 'farewell_pilgrimage_632',
    name: 'Farewell Pilgrimage & Final Sermon (Hajjat al-Wada)',
    year: 632,
    dateString: 'March 632 CE (Dhu al-Hijjah 10 AH)',
    locationName: 'Mount Arafat & Mina, Makkah',
    coordinates: [21.3549, 39.9841],
    participants: ['Prophet Muhammad ﷺ', 'Early Muslim Pilgrims'],
    rulerIds: ['prophet_muhammad'],
    polityIds: ['first_islamic_state'],
    description: 'Prophet Muhammad\'s ﷺ final pilgrimage to Makkah, during which he delivered the Farewell Sermon (Khutbat al-Wada) at Arafat emphasizing the sanctity of life and property, reciprocal family obligations, abolition of blood feuds and usury, and equality of believers irrespective of lineage.',
    historicalSignificance: 'Delivered three months before his passing in Madinah in June 632 CE; remembered in Islamic tradition alongside Surah al-Ma\'idah (5:3) as the culmination of his prophetic mission.',
    category: 'religious',
    sourceIds: ['quran_primary_context', 'authenticated_hadith_collections', 'pbs_muhammad_timeline', 'britannica_muhammad']
  },

  'deposition_romulus_476': {
    id: 'deposition_romulus_476',
    name: 'Deposition of Romulus Augustulus',
    year: 476,
    dateString: 'September 4, 476 CE',
    locationName: 'Ravenna, Italy',
    coordinates: [44.418, 12.204],
    participants: ['Romulus Augustulus', 'Odoacer (Magister Militum)'],
    polityIds: ['roman_empire'],
    description: 'Germanic foederati chieftain Flavius Odoacer deposed the teenage Western Roman Emperor Romulus Augustulus at Ravenna and sent the imperial regalia to Emperor Zeno in Constantinople, establishing himself as King of Italy.',
    historicalSignificance: 'Conventionally recognized by Western historians since Edward Gibbon as the watershed event marking the collapse of the Western Roman Empire and the transition from Late Antiquity to the Early Middle Ages in Western Europe.',
    category: 'political',
    sourceIds: ['cambridge_ancient_hist', 'cambridge_medieval_hist']
  },

  'cyrus_cylinder_539': {
    id: 'cyrus_cylinder_539',
    name: 'Cyrus Cylinder Proclamation & Return of Exiles',
    year: -538, // 539 BCE
    dateString: '539 BCE',
    locationName: 'Babylon (near modern Hillah, Iraq)',
    coordinates: [32.536, 44.421],
    participants: ['Cyrus the Great', 'Nabonidus'],
    polityIds: ['achaemenid'],
    rulerIds: ['cyrus_the_great'],
    description: 'Following the peaceful capture of Babylon in 539 BCE, Cyrus the Great inscribed a clay cylinder declaring the restoration of confiscated religious cults, sanctuary rebuilding, and repatriation of displaced populations, notably allowing the Jewish exiles to return to Judah.',
    historicalSignificance: 'Regarded as an unprecedented declaration of multi-ethnic religious tolerance and enlightened imperial governance in antiquity, contrasting sharply with the mass deportations practiced by Assyrian and Babylonian predecessors.',
    category: 'treaty',
    sourceIds: ['cambridge_ancient_hist', 'britannica_academic']
  },

  'opening_silk_road': {
    id: 'opening_silk_road',
    name: 'Han Opening of the Silk Road',
    year: -129, // 130 BCE
    dateString: 'c. 130 BCE',
    locationName: 'Chang\'an through the Hexi Corridor to Fergana',
    coordinates: [34.265, 108.954],
    participants: ['Zhang Qian', 'Emperor Wu of Han'],
    polityIds: ['han_dynasty'],
    description: 'Emperor Wu dispatched envoy Zhang Qian across Central Asia to forge alliances against the nomadic Xiongnu. Though captured for a decade, Zhang Qian returned with detailed geographical reports of Dayuan (Fergana), Greco-Bactria, and Parthia.',
    historicalSignificance: 'Established the formalized overland Silk Road trade network, initiating regular caravans carrying Chinese silk, lacquer, and iron west, in exchange for Fergana horses ("Heavenly Horses"), glassware, alfalfa, and grapes.',
    category: 'economic',
    sourceIds: ['sima_qian_shiji', 'seshat_cliopatria']
  },

  'kurultai_1206': {
    id: 'kurultai_1206',
    name: 'Great Kurultai on the Onon River',
    year: 1206,
    dateString: 'Spring 1206 CE',
    locationName: 'Onon River, Mongolia',
    coordinates: [48.70, 111.00],
    participants: ['Temüjin Borjigin', 'Mongol & Steppe Tribal Chiefs'],
    polityIds: ['mongol_empire'],
    rulerIds: ['genghis_khan'],
    description: 'Following decades of bloody steppe warfare, Temüjin unified the Mongols, Tatars, Kereits, Merkits, and Naimans. A grand assembly (Kurultai) formally acclaimed him as Genghis Khan ("Universal Ruler") under the Nine-Tailed White Banner.',
    historicalSignificance: 'Forged a unified nomadic nation governed by the Yassa legal code, unleashing half a century of expansion that formed the largest contiguous land empire in human history.',
    category: 'political',
    relatedWarIds: ['mongol_conquests'],
    sourceIds: ['secret_history_mongols', 'seshat_cliopatria']
  },

  'gutenberg_printing_press': {
    id: 'gutenberg_printing_press',
    name: 'Invention of Movable Metal Type Printing Press',
    year: 1450,
    dateString: 'c. 1440–1450 CE',
    locationName: 'Mainz, Holy Roman Empire (modern Germany)',
    coordinates: [49.992, 8.247],
    participants: ['Johannes Gutenberg', 'Johann Fust'],
    polityIds: ['holy_roman_empire'],
    description: 'Johannes Gutenberg perfected a system combining movable cast metal alloy type, oil-based ink, and an adapted agricultural screw-press, publishing the famous 42-line Gutenberg Bible around 1455.',
    historicalSignificance: 'Democratized literacy and knowledge distribution throughout Europe, accelerating the Renaissance, the Protestant Reformation, and the Scientific Revolution by reducing book reproduction time by orders of magnitude.',
    category: 'scientific',
    sourceIds: ['britannica_academic']
  },

  'an_lushan_rebellion': {
    id: 'an_lushan_rebellion',
    name: 'An Lushan Rebellion',
    year: 755,
    dateString: 'December 755 – February 763 CE',
    locationName: 'Fanyang (Beijing), Luoyang, and Chang\'an, China',
    coordinates: [34.683, 112.453],
    participants: ['An Lushan', 'Emperor Xuanzong of Tang', 'Guo Ziyi', 'Shi Siming'],
    polityIds: ['tang_dynasty'],
    description: 'Sogdian-Turkic military governor (Jiedushi) An Lushan rebelled with 150,000 frontier veterans, capturing the dual capitals of Luoyang and Chang\'an and proclaiming the rival Yan Dynasty.',
    historicalSignificance: 'Catastrophic eight-year civil war that devastated central China. The imperial census dropped precipitously, and the Tang state was permanently decentralized into autonomous warlord-led regions.',
    category: 'political',
    sourceIds: ['seshat_cliopatria', 'britannica_academic']
  },

  'american_declaration_independence': {
    id: 'american_declaration_independence',
    name: 'Adoption of the Declaration of Independence',
    year: 1776,
    dateString: 'July 4, 1776 CE',
    locationName: 'Philadelphia, Pennsylvania',
    coordinates: [39.948, -75.150],
    participants: ['Thomas Jefferson', 'John Adams', 'Benjamin Franklin', 'Continental Congress'],
    polityIds: ['british_empire', 'united_states'],
    description: 'The Second Continental Congress unanimously adopted the Declaration of Independence, written by Thomas Jefferson, announcing that the Thirteen American Colonies were sovereign independent states separated from the British Crown.',
    historicalSignificance: 'Articulated the Enlightenment philosophy of unalienable natural rights (life, liberty, and the pursuit of happiness) and government by the consent of the governed, sparking the modern Atlantic Age of Revolutions.',
    category: 'political',
    sourceIds: ['britannica_academic']
  },

  'ashoka_kalinga_edicts': {
    id: 'ashoka_kalinga_edicts',
    name: 'Ashoka\'s Kalinga Edicts',
    year: -259,
    dateString: 'c. 260 BCE',
    locationName: 'Dhauli, Kalinga (modern Odisha, India)',
    coordinates: [20.193, 85.839],
    participants: ['Ashoka', 'Kalinga officials and residents'],
    polityIds: ['maurya_empire'],
    description: 'After the Mauryan conquest of Kalinga, Ashoka issued special inscriptions at Dhauli addressing local officials and setting out policies of humane administration and dhamma.',
    historicalSignificance: 'The Kalinga inscriptions offer rare evidence of Mauryan imperial governance and Ashoka\'s attempt to frame rule around restraint, welfare, and moral conduct after a devastating conquest.',
    category: 'political',
    sourceIds: ['britannica_academic', 'seshat_cliopatria']
  },

  'han_dynasty_founded_202_bce': {
    id: 'han_dynasty_founded_202_bce',
    name: 'Founding of the Han Dynasty',
    year: -201,
    dateString: '202 BCE',
    locationName: 'Dingtao, China',
    coordinates: [35.071, 115.572],
    participants: ['Liu Bang (Emperor Gaozu)', 'Xiang Yu'],
    polityIds: ['han_dynasty'],
    description: 'After defeating Xiang Yu in the Chu-Han contention, Liu Bang established the Han dynasty and took the imperial title as Emperor Gaozu.',
    historicalSignificance: 'The Han state consolidated imperial institutions that shaped Chinese government, identity, trade, and culture for centuries.',
    category: 'political',
    sourceIds: ['sima_qian_shiji', 'cambridge_ancient_hist']
  },

  'colosseum_inaugurated_80': {
    id: 'colosseum_inaugurated_80',
    name: 'Inauguration of the Colosseum',
    year: 80,
    dateString: '80 CE',
    locationName: 'Rome, Italy',
    coordinates: [41.890, 12.492],
    participants: ['Emperor Titus', 'Roman public'],
    polityIds: ['roman_empire'],
    description: 'Emperor Titus inaugurated the Flavian Amphitheatre with a series of public spectacles after construction begun under Vespasian.',
    historicalSignificance: 'The building became one of Rome\'s most recognizable public monuments and a lasting example of Roman engineering and imperial patronage.',
    category: 'cultural',
    sourceIds: ['cambridge_ancient_hist', 'britannica_academic']
  },

  'antonine_constitution_212': {
    id: 'antonine_constitution_212',
    name: 'Constitutio Antoniniana',
    year: 212,
    dateString: '212 CE',
    locationName: 'Roman Empire (promulgation site uncertain)',
    participants: ['Caracalla'],
    polityIds: ['roman_empire'],
    description: 'Emperor Caracalla issued an edict extending Roman citizenship to nearly all free inhabitants of the empire, with some legal exceptions.',
    historicalSignificance: 'The measure greatly expanded the citizen body and changed the legal relationship between Rome and the diverse populations under imperial rule.',
    category: 'political',
    sourceIds: ['cambridge_ancient_hist', 'britannica_academic']
  },

  'constantinople_dedicated_330': {
    id: 'constantinople_dedicated_330',
    name: 'Dedication of Constantinople',
    year: 330,
    dateString: 'May 11, 330 CE',
    locationName: 'Constantinople (modern Istanbul, Turkey)',
    coordinates: [41.008, 28.978],
    participants: ['Constantine I'],
    polityIds: ['roman_empire'],
    description: 'Constantine formally dedicated the expanded city of Byzantium as Constantinople, establishing a new imperial center on the Bosporus.',
    historicalSignificance: 'The city became the political heart of the eastern Roman Empire and remained a major center of power and exchange for more than a millennium.',
    category: 'political',
    sourceIds: ['cambridge_ancient_hist', 'cambridge_medieval_hist']
  },

  'abbasid_revolution_750': {
    id: 'abbasid_revolution_750',
    name: 'Abbasid Revolution',
    year: 750,
    dateString: '750 CE',
    locationName: 'Great Zab River, near Mosul, Iraq',
    coordinates: [36.39, 43.11],
    participants: ['Abbasid forces', 'Marwan II', 'Abu Muslim'],
    polityIds: ['abbasid_caliphate'],
    description: 'Abbasid forces defeated the Umayyad caliph Marwan II at the Battle of the Great Zab, completing a revolution that had gathered support across the caliphate.',
    historicalSignificance: 'The victory ended Umayyad rule in the central caliphate and began Abbasid government, whose early capital shifted to Baghdad.',
    category: 'political',
    sourceIds: ['cambridge_medieval_hist', 'britannica_academic']
  },

  'baghdad_founded_762': {
    id: 'baghdad_founded_762',
    name: 'Foundation of Baghdad',
    year: 762,
    dateString: '762 CE',
    locationName: 'Baghdad, Iraq',
    coordinates: [33.315, 44.366],
    participants: ['Caliph al-Mansur'],
    polityIds: ['abbasid_caliphate'],
    description: 'The Abbasid caliph al-Mansur began building a new round city on the Tigris, which became the dynasty\'s principal capital.',
    historicalSignificance: 'Baghdad grew into a major center of government, scholarship, commerce, and translation linking regions across Afro-Eurasia.',
    category: 'political',
    sourceIds: ['cambridge_medieval_hist', 'britannica_academic']
  },

  'baghdad_captured_1258': {
    id: 'baghdad_captured_1258',
    name: 'Mongol Capture of Baghdad',
    year: 1258,
    dateString: 'February 1258 CE',
    locationName: 'Baghdad, Iraq',
    coordinates: [33.315, 44.366],
    participants: ['Hulagu Khan', 'Caliph al-Musta\'sim', 'Baghdad residents'],
    polityIds: ['mongol_empire', 'abbasid_caliphate'],
    description: 'After a siege, Mongol forces under Hulagu captured Baghdad and killed the Abbasid caliph al-Musta\'sim.',
    historicalSignificance: 'The conquest ended the Abbasid caliphate\'s political rule in Baghdad and caused extensive destruction and loss of life; accounts of the scale vary.',
    category: 'conquest',
    sourceIds: ['cambridge_medieval_hist', 'britannica_academic']
  },

  'yuan_dynasty_proclaimed_1271': {
    id: 'yuan_dynasty_proclaimed_1271',
    name: 'Proclamation of the Yuan Dynasty',
    year: 1271,
    dateString: '1271 CE',
    locationName: 'Dadu (modern Beijing, China)',
    coordinates: [39.904, 116.407],
    participants: ['Kublai Khan'],
    polityIds: ['mongol_empire'],
    description: 'Kublai Khan adopted the dynastic name Great Yuan as he established a Chinese-style imperial government based in northern China.',
    historicalSignificance: 'The proclamation marked a major political transformation of Mongol rule in East Asia, while the wider Mongol domains continued to fragment into separate khanates.',
    category: 'political',
    sourceIds: ['cambridge_medieval_hist', 'britannica_academic']
  },

  'aztec_triple_alliance_1428': {
    id: 'aztec_triple_alliance_1428',
    name: 'Formation of the Aztec Triple Alliance',
    year: 1428,
    dateString: '1428 CE',
    locationName: 'Tenochtitlan (modern Mexico City, Mexico)',
    coordinates: [19.433, -99.133],
    participants: ['Tenochtitlan', 'Texcoco', 'Tlacopan', 'Itzcoatl', 'Nezahualcoyotl'],
    polityIds: ['aztec_empire'],
    description: 'Tenochtitlan, Texcoco, and Tlacopan formed an alliance after the defeat of Azcapotzalco, creating the political framework for Mexica-led expansion in central Mexico.',
    historicalSignificance: 'The alliance became the foundation of the empire encountered by Spanish forces nearly a century later.',
    category: 'political',
    sourceIds: ['britannica_academic', 'seshat_cliopatria']
  },

  'fall_tenochtitlan_1521': {
    id: 'fall_tenochtitlan_1521',
    name: 'Fall of Tenochtitlan',
    year: 1521,
    dateString: 'August 13, 1521 CE',
    locationName: 'Tenochtitlan (modern Mexico City, Mexico)',
    coordinates: [19.433, -99.133],
    participants: ['Cuauhtemoc', 'Hernan Cortes', 'Mexica defenders', 'Tlaxcalan allies of Spain'],
    polityIds: ['aztec_empire'],
    description: 'After a months-long siege involving Spanish forces and Indigenous allies, Tenochtitlan surrendered to the coalition led by Hernan Cortes.',
    historicalSignificance: 'The city\'s fall destroyed the central Mexica imperial government and accelerated Spanish colonial rule in central Mexico.',
    category: 'conquest',
    sourceIds: ['britannica_academic']
  },

  'first_battle_panipat_1526': {
    id: 'first_battle_panipat_1526',
    name: 'First Battle of Panipat',
    year: 1526,
    dateString: 'April 21, 1526 CE',
    locationName: 'Panipat, northern India',
    coordinates: [29.391, 76.963],
    participants: ['Babur', 'Ibrahim Lodi'],
    polityIds: ['mughal_empire'],
    description: 'Babur defeated the army of the Delhi Sultan Ibrahim Lodi at Panipat, using field artillery and disciplined formations.',
    historicalSignificance: 'The victory opened the way for Mughal rule in northern India, though the new dynasty still had to secure its position through further campaigns.',
    category: 'conquest',
    sourceIds: ['britannica_academic', 'seshat_cliopatria']
  },

  'spanish_entry_cusco_1533': {
    id: 'spanish_entry_cusco_1533',
    name: 'Spanish Entry into Cusco',
    year: 1533,
    dateString: 'November 1533 CE',
    locationName: 'Cusco, Peru',
    coordinates: [-13.532, -71.968],
    participants: ['Francisco Pizarro', 'Manco Inca', 'Inca nobles'],
    polityIds: ['inca_empire'],
    description: 'Spanish forces led by Francisco Pizarro entered Cusco amid the aftermath of the Inca succession conflict and the capture of Atahualpa.',
    historicalSignificance: 'The occupation of the imperial capital weakened Inca central authority, although organized resistance continued for decades.',
    category: 'conquest',
    sourceIds: ['britannica_academic']
  },

  'ibadat_khana_debates_1575': {
    id: 'ibadat_khana_debates_1575',
    name: 'Opening of the Ibadat Khana Debates',
    year: 1575,
    dateString: '1575 CE',
    locationName: 'Fatehpur Sikri, India',
    coordinates: [27.094, 77.668],
    participants: ['Akbar', 'Muslim scholars', 'Hindu, Jain, and other religious thinkers'],
    polityIds: ['mughal_empire'],
    description: 'Akbar established the Ibadat Khana at his new capital, initially hosting Muslim scholars and later inviting representatives of other religious traditions to debate.',
    historicalSignificance: 'The discussions reflected Akbar\'s experiments with imperial inclusion and helped shape his court\'s distinctive approach to religious pluralism.',
    category: 'religious',
    sourceIds: ['britannica_academic']
  },

  'battle_plassey_1757': {
    id: 'battle_plassey_1757',
    name: 'Battle of Plassey',
    year: 1757,
    dateString: 'June 23, 1757 CE',
    locationName: 'Plassey, Bengal (modern West Bengal, India)',
    coordinates: [23.802, 88.251],
    participants: ['Robert Clive', 'Siraj ud-Daulah', 'Mir Jafar'],
    polityIds: ['british_empire', 'mughal_empire'],
    description: 'The British East India Company army under Robert Clive defeated the forces of Bengal\'s Nawab Siraj ud-Daulah, aided by the defection of Mir Jafar.',
    historicalSignificance: 'The outcome gave the Company decisive political influence in Bengal and helped launch its territorial expansion in India.',
    category: 'political',
    sourceIds: ['britannica_academic']
  },

  'coup_of_18_brumaire_1799': {
    id: 'coup_of_18_brumaire_1799',
    name: 'Coup of 18 Brumaire',
    year: 1799,
    dateString: 'November 9-10, 1799 CE',
    locationName: 'Paris, France',
    coordinates: [48.857, 2.352],
    participants: ['Napoleon Bonaparte', 'Emmanuel-Joseph Sieyes', 'French Directory'],
    polityIds: ['napoleonic_france'],
    rulerIds: ['napoleon_bonaparte'],
    description: 'Napoleon Bonaparte and his allies overthrew the French Directory and established the Consulate, with Napoleon as First Consul.',
    historicalSignificance: 'The coup ended the Directory and concentrated executive power, setting the stage for Napoleon\'s later imperial rule and European wars.',
    category: 'political',
    sourceIds: ['britannica_academic']
  },

  'congress_of_vienna_1814': {
    id: 'congress_of_vienna_1814',
    name: 'Congress of Vienna',
    year: 1814,
    dateString: 'September 1814-June 1815 CE',
    locationName: 'Vienna, Austrian Empire (modern Austria)',
    coordinates: [48.208, 16.374],
    participants: ['Klemens von Metternich', 'Robert Stewart, Viscount Castlereagh', 'Charles-Maurice de Talleyrand'],
    polityIds: ['british_empire', 'napoleonic_france'],
    description: 'European powers negotiated a post-Napoleonic settlement, redrawing borders and restoring dynasties after the French Revolutionary and Napoleonic Wars.',
    historicalSignificance: 'The settlement sought a balance of power and helped shape European diplomacy for decades, though it did not prevent later nationalist and liberal revolutions.',
    category: 'treaty',
    sourceIds: ['britannica_academic']
  },

  'slavery_abolition_act_1833': {
    id: 'slavery_abolition_act_1833',
    name: 'British Slavery Abolition Act',
    year: 1833,
    dateString: '1833 CE (effective from August 1834)',
    locationName: 'London, United Kingdom',
    coordinates: [51.507, -0.128],
    participants: ['British Parliament', 'Abolitionist movement', 'Enslaved people in British colonies'],
    polityIds: ['british_empire'],
    description: 'Parliament passed the Slavery Abolition Act, ending slavery in most British colonies from 1834 while imposing an apprenticeship system that continued until 1838.',
    historicalSignificance: 'The act formally ended legal slavery across most of the British Empire, following decades of resistance by enslaved people and campaigning by abolitionists.',
    category: 'political',
    sourceIds: ['britannica_academic', 'inikori_transatlantic']
  },

  'indian_rebellion_begins_1857': {
    id: 'indian_rebellion_begins_1857',
    name: 'Beginning of the Indian Rebellion',
    year: 1857,
    dateString: 'May 10, 1857 CE',
    locationName: 'Meerut, India',
    coordinates: [28.984, 77.706],
    participants: ['Indian sepoys', 'Bahadur Shah II', 'British East India Company'],
    polityIds: ['british_empire', 'mughal_empire'],
    description: 'Indian soldiers at Meerut rebelled against East India Company authority, and the uprising spread to Delhi and other parts of northern and central India.',
    historicalSignificance: 'The rebellion led to the end of East India Company rule and the transfer of authority in India to the British Crown in 1858.',
    category: 'political',
    sourceIds: ['britannica_academic']
  },

  'indian_independence_1947': {
    id: 'indian_independence_1947',
    name: 'Indian Independence',
    year: 1947,
    dateString: 'August 15, 1947 CE',
    locationName: 'New Delhi, India',
    coordinates: [28.614, 77.209],
    participants: ['Jawaharlal Nehru', 'Lord Mountbatten', 'Indian independence movement'],
    polityIds: ['british_empire'],
    description: 'British rule ended as India became independent; partition at the same time created the new state of Pakistan and triggered mass displacement.',
    historicalSignificance: 'Independence ended nearly two centuries of expanding British rule on the subcontinent and reshaped South Asia through partition and decolonization.',
    category: 'political',
    sourceIds: ['britannica_academic']
  }
};
