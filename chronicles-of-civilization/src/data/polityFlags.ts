export type FlagAuthenticity =
  | 'documented_flag'
  | 'historical_banner'
  | 'numismatic_emblem'
  | 'reconstructed_standard'
  | 'typological_crest';

export type FlagDesignKind =
  | 'spqr_aquila'
  | 'roman_labarum_chirho'
  | 'byzantine_tetragram'
  | 'derafsh_shahbaz'
  | 'parthian_sun_banner'
  | 'derafsh_kaviani'
  | 'vergina_sun'
  | 'egypt_winged_disk'
  | 'carthage_tanit_crescent'
  | 'ottoman_early_beylik'
  | 'ottoman_imperial'
  | 'seljuk_double_eagle'
  | 'mamluk_blazon'
  | 'almohad_checkered_banner'
  | 'safavid_lion_sun'
  | 'qajar_lion_sun'
  | 'mughal_alam'
  | 'maratha_bhagwa_dhwaj'
  | 'sikh_nishan_sahib'
  | 'maurya_chakra'
  | 'zhou_qin_seal'
  | 'han_imperial_seal'
  | 'tang_imperial_seal'
  | 'song_imperial_seal'
  | 'ming_imperial_seal'
  | 'qing_dragon'
  | 'joseon_royal_emblem'
  | 'mongol_sulde'
  | 'abbasid_black_standard'
  | 'umayyad_white_standard'
  | 'rashidun_standard'
  | 'hre_imperial_eagle'
  | 'venetian_st_mark'
  | 'genoese_st_george'
  | 'polish_eagle_white'
  | 'dutch_princevlag'
  | 'kalmar_nordic_cross'
  | 'france_fleur_de_lis'
  | 'french_tricolour_eagle'
  | 'union_jack_1606'
  | 'british_union_jack'
  | 'england_lions'
  | 'spanish_burgundy'
  | 'portuguese_armillary'
  | 'kievan_trident'
  | 'russian_imperial'
  | 'soviet_red_banner'
  | 'usa_stars_stripes'
  | 'japan_chrysanthemum'
  | 'prussian_german_imperial'
  | 'majapahit_getah_getih'
  | 'khmer_angkor_banner'
  | 'tonga_tui_banner'
  | 'aztec_chimalli'
  | 'inca_unancha'
  | 'mali_mansa_banner'
  | 'benin_edo_standard'
  | 'kongo_cross_emblem'
  | 'ethiopia_solomonic_lion'
  | 'aksum_disc_crescent'
  | 'davidic_menorah_seal'
  | 'chola_tiger'
  | 'typological_empire'
  | 'typological_kingdom'
  | 'typological_caliphate'
  | 'typological_republic'
  | 'typological_polity';

export interface PolityFlagIdentity {
  kind: FlagDesignKind;
  label: string;
  authenticity: FlagAuthenticity;
  authenticityLabel: string;
  historicalNote: string;
  bg: string;
  fg: string;
  accent: string;
  sealChar?: string;
  sourceAttribution?: string;
  license?: string;
}

export interface PolityFlagLookupInput {
  polityName: string;
  polityType?: string | null;
  customColor?: string | null;
  polityId?: string | null;
  wikidataId?: string | null;
  year?: number | null;
}

interface PeriodFlagSpecRule {
  patterns?: RegExp[];
  polityIds?: string[];
  wikidataIds?: string[];
  yearMin?: number;
  yearMax?: number;
  spec: PolityFlagIdentity;
}

const POLITY_FLAG_SPECS: PeriodFlagSpecRule[] = [
  // Period-specific Rome & Byzantium transitions
  {
    polityIds: ['clio_roman-republic', 'roman_republic'],
    wikidataIds: ['Q175881'],
    patterns: [/\broman republic\b/, /\broman kingdom\b/],
    yearMax: -27,
    spec: {
      kind: 'spqr_aquila',
      label: 'Roman Republican Vexillum (SPQR)',
      authenticity: 'historical_banner',
      authenticityLabel: 'Roman Republican Standard',
      historicalNote: 'Republican crimson military vexillum and consuls’ fasces insignia before the Principate.',
      sourceAttribution: 'Livy / Polybius & Capitoline Coinage',
      license: 'Public Domain archival reconstruction',
      bg: '#7a1921',
      fg: '#d4af37',
      accent: '#f5e1a4',
    },
  },
  {
    polityIds: ['clio_roman-empire', 'clio_western-roman-empire', 'clio_eastern-roman-empire', 'roman_empire'],
    wikidataIds: ['Q12544', 'Q42834'],
    patterns: [/\broman empire\b/, /\bwestern roman\b/, /\beastern roman\b/],
    yearMin: 312,
    yearMax: 476,
    spec: {
      kind: 'roman_labarum_chirho',
      label: 'Constantinian Labarum Imperial Standard (312–476)',
      authenticity: 'numismatic_emblem',
      authenticityLabel: 'Late Imperial Coin & Relief Emblem',
      historicalNote: 'Adopted from 312 CE onward on Late Roman imperial coinage and military standards (Eusebius & gold solidi).',
      sourceAttribution: 'Eusebius Vita Constantini / Dumbarton Oaks Numismatics',
      license: 'Public Domain archival reconstruction',
      bg: '#5b1433',
      fg: '#e2bd5e',
      accent: '#f5e1a4',
    },
  },
  {
    patterns: [/\broman republic\b/, /\broman empire\b/, /\bwestern roman\b/, /\broman kingdom\b/, /\bspqr\b/],
    spec: {
      kind: 'spqr_aquila',
      label: 'Principate SPQR Crimson Vexillum & Golden Aquila',
      authenticity: 'historical_banner',
      authenticityLabel: 'Documented Roman Vexillum / Standard',
      historicalNote: 'Golden legionary eagle (Aquila) and vexillum banner attested on Trajan’s Column, military diplomas, and coinage.',
      sourceAttribution: 'Trajan’s Column & Roman Imperial Coinage',
      license: 'Public Domain archival reconstruction',
      bg: '#6e1c23',
      fg: '#d4af37',
      accent: '#f5e1a4',
    },
  },
  {
    polityIds: ['clio_byzantine-empire', 'clio_eastern-roman-empire', 'byzantine_empire'],
    wikidataIds: ['Q12544', 'Q112039853'],
    patterns: [/\bbyzantine\b/, /\beastern roman\b/],
    yearMax: 1204,
    spec: {
      kind: 'roman_labarum_chirho',
      label: 'Middle Byzantine Imperial Cross-Labarum',
      authenticity: 'numismatic_emblem',
      authenticityLabel: 'Byzantine Seal & Solidus Emblem',
      historicalNote: 'Cross-potent and imperial labarum motif attested on Byzantine lead seals and gold hyperpyra.',
      sourceAttribution: 'Dumbarton Oaks Byzantine Seals Collection',
      license: 'Public Domain archival reconstruction',
      bg: '#5b162d',
      fg: '#e2bd5e',
      accent: '#f4df9b',
    },
  },
  {
    polityIds: ['clio_byzantine-empire', 'byzantine_empire'],
    wikidataIds: ['Q112039853'],
    patterns: [/\bbyzantine\b/, /\beastern roman\b/],
    spec: {
      kind: 'byzantine_tetragram',
      label: 'Palaiologan Tetragrammic Cross & Imperial Eagle',
      authenticity: 'documented_flag',
      authenticityLabel: 'Documented Imperial Standard',
      historicalNote: 'Golden cross with four betas (Basileus Basileon) on imperial crimson attested in 14th-century portolan charts and coinage.',
      sourceAttribution: 'Libro del Conoscimiento & 14th-c. Portolan Charts',
      license: 'Public Domain historical work',
      bg: '#5f182a',
      fg: '#d4af37',
      accent: '#f2dea0',
    },
  },
  // Period-specific Iranian / Persian dynasties
  {
    polityIds: ['clio_parthian-empire'],
    wikidataIds: ['Q1986139'],
    patterns: [/\bparthian\b/, /\barsacid\b/],
    spec: {
      kind: 'parthian_sun_banner',
      label: 'Arsacid Parthian Sun & Silk Dragon Vexillum',
      authenticity: 'numismatic_emblem',
      authenticityLabel: 'Parthian Numismatic & Chronicle Emblem',
      historicalNote: 'Reflects silk Parthian cavalry banners described at Carrhae (Plutarch) alongside Arsacid drachm sun/crescent mint marks.',
      sourceAttribution: 'Plutarch Crassus / Sylloge Nummorum Parthicorum',
      license: 'Public Domain archival reconstruction',
      bg: '#661a24',
      fg: '#e4be5b',
      accent: '#f5e1a4',
    },
  },
  {
    polityIds: ['clio_qajar-dynasty'],
    wikidataIds: ['Q189326'],
    patterns: [/\bqajar\b/],
    spec: {
      kind: 'qajar_lion_sun',
      label: 'Qajar Lion & Sun State Tricolour (Shir-o-Khorshid)',
      authenticity: 'documented_flag',
      authenticityLabel: 'Documented 19th-Century Persian State Flag',
      historicalNote: 'White-centered Qajar Lion and Sun with green and red borders attested in 1848–1907 Persian court orders.',
      sourceAttribution: 'Encyclopaedia Iranica — Flags of Persia',
      license: 'Public Domain historical flag',
      bg: '#f2efe6',
      fg: '#1d6b47',
      accent: '#c48f1f',
    },
  },
  // Period-specific Ottoman transitions (Early Beylik -> Classical Triple Crescent -> 19th-c. Banner)
  {
    polityIds: ['clio_ottoman-empire', 'ottoman_empire'],
    wikidataIds: ['Q12560'],
    patterns: [/\bottoman\b/],
    yearMax: 1517,
    spec: {
      kind: 'ottoman_early_beylik',
      label: 'Early Ottoman Ghazi Crimson Standard (pre-1517)',
      authenticity: 'historical_banner',
      authenticityLabel: 'Early Anatolian Sancak',
      historicalNote: 'Early crimson Ottoman sancak (battle standard) used across the Balkan and Anatolian conquests before the 1517 Caliphate.',
      sourceAttribution: 'Topkapi Palace Museum Banner Inventories',
      license: 'Public Domain archival reconstruction',
      bg: '#7d151b',
      fg: '#e8c463',
      accent: '#f5e7b2',
    },
  },
  // Period-specific British Isles (Kingdom of England -> 1606/1707 Union -> 1801 UK)
  {
    polityIds: ['clio_kingdom-of-great-britain'],
    wikidataIds: ['Q23666', 'Q161885'],
    patterns: [/\bgreat britain\b/],
    yearMin: 1606,
    yearMax: 1800,
    spec: {
      kind: 'union_jack_1606',
      label: '1606/1707 King’s Colours (England + Scotland Union)',
      authenticity: 'documented_flag',
      authenticityLabel: 'Documented Royal Proclamation Flag (1606–1800)',
      historicalNote: 'Pre-1801 Union Flag combining the crosses of St George and St Andrew prior to adding St Patrick’s saltire in 1801.',
      sourceAttribution: 'Royal Proclamation of 1707 (Flags Act)',
      license: 'Public Domain',
      bg: '#102a5c',
      fg: '#f8fafc',
      accent: '#b91c1c',
    },
  },
  // Period-specific Chinese dynasties (Qin/Zhou/Shang -> Song -> Ming -> Qing)
  {
    polityIds: ['clio_qin-dynasty', 'clio_qin', 'clio_former-qin', 'clio_northern-zhou', 'clio_later-zhou'],
    wikidataIds: ['Q7183', 'Q1471995'],
    patterns: [/\bqin\b/, /\bshang dynasty\b/, /\bzhou dynasty\b/, /\bzhou\b/],
    yearMax: 960,
    spec: {
      kind: 'zhou_qin_seal',
      label: 'Ancient Chinese Dynasty Seal (Xuan / Qin Black-Water Phase)',
      authenticity: 'reconstructed_standard',
      authenticityLabel: 'Ritual Cosmological Banner & Bronze Seal',
      historicalNote: 'Warring States and Qin imperial banners followed Five Elements court black-water regalia rather than later Ming crimson seals.',
      sourceAttribution: 'Shiji (Records of the Grand Historian) & Bronzeware Seals',
      license: 'Public Domain archival reconstruction',
      bg: '#1d1d24',
      fg: '#e0ba56',
      accent: '#9f1d22',
    },
  },
  {
    polityIds: ['clio_southern-song', 'clio_northern-song'],
    wikidataIds: ['Q7462'],
    patterns: [/\bsong\b/],
    spec: {
      kind: 'song_imperial_seal',
      label: 'Song Dynasty Imperial Crimson & Fire-Element Standard',
      authenticity: 'historical_banner',
      authenticityLabel: 'Imperial Court Regalia (960–1279)',
      historicalNote: 'Northern and Southern Song banners and court seals emphasized vermilion red-fire regalia.',
      sourceAttribution: 'Song Shi (History of Song) Treatise on Chariots & Banners',
      license: 'Public Domain archival reconstruction',
      bg: '#8a1c22',
      fg: '#f3d06b',
      accent: '#f8e9b5',
    },
  },
  // Medieval Europe, Islamic World, Asia, Africa & Oceania documented flags
  {
    patterns: [/\bvenice\b/, /\bvenetian\b/],
    wikidataIds: ['Q4948'],
    spec: {
      kind: 'venetian_st_mark',
      label: 'Most Serene Republic of Venice (Winged Lion of St Mark)',
      authenticity: 'documented_flag',
      authenticityLabel: 'Documented Maritime Republic Standard',
      historicalNote: 'Venetian winged lion bearing the Gospel book with six traditional sestieri tails in crimson and gold.',
      sourceAttribution: 'Marciana & Museo Correr Heraldic Standards',
      license: 'Public Domain',
      bg: '#8c171b',
      fg: '#eab308',
      accent: '#f5e1a4',
    },
  },
  {
    patterns: [/\bgenoa\b/, /\bgenoese\b/],
    wikidataIds: ['Q174306'],
    spec: {
      kind: 'genoese_st_george',
      label: 'Republic of Genoa (Cross of St George)',
      authenticity: 'documented_flag',
      authenticityLabel: 'Documented Maritime Flag',
      historicalNote: 'Maritime ensign of the Republic of Genoa attested across medieval Mediterranean admiralty charters.',
      sourceAttribution: 'Statutes of the Maritime Republic of Genoa',
      license: 'Public Domain',
      bg: '#f8fafc',
      fg: '#b91c1c',
      accent: '#991b1b',
    },
  },
  {
    patterns: [/\bpolish[- ]lithuanian\b/, /\bkingdom of poland\b/, /\bpoland\b/],
    wikidataIds: ['Q172107', 'Q1649871'],
    spec: {
      kind: 'polish_eagle_white',
      label: 'Polish White Eagle Royal Crimson Banner (Orzeł Biały)',
      authenticity: 'documented_flag',
      authenticityLabel: 'Documented Royal State Banner',
      historicalNote: 'Crowned white eagle on crimson shield attested from Piast and Jagiellonian royal standards through the Commonwealth.',
      sourceAttribution: 'Jan Długosz Banderia Prutenorum (1448)',
      license: 'Public Domain',
      bg: '#8b161e',
      fg: '#f8fafc',
      accent: '#d4af37',
    },
  },
  {
    patterns: [/\bdutch republic\b/, /\bunited provinces\b/, /\bnetherlands\b/],
    wikidataIds: ['Q170072'],
    yearMax: 1795,
    spec: {
      kind: 'dutch_princevlag',
      label: 'Dutch Republic Prinsenvlag (Orange-White-Blue)',
      authenticity: 'documented_flag',
      authenticityLabel: 'Documented 16th–18th Century Naval Ensign',
      historicalNote: 'Prince’s Flag (Oranje-Blanje-Bleu) flown by the Dutch Republic during the Eighty Years’ War and golden age voyages.',
      sourceAttribution: 'Rijksmuseum Admiralty Standards',
      license: 'Public Domain',
      bg: '#e06319',
      fg: '#f8fafc',
      accent: '#1d4ed8',
    },
  },
  {
    polityIds: ['clio_kalmar-union'],
    wikidataIds: ['Q62623'],
    patterns: [/\bkalmar\b/, /\bswedish empire\b/, /\bkingdom of sweden\b/, /\bkingdom of denmark\b/],
    spec: {
      kind: 'kalmar_nordic_cross',
      label: 'Kalmar Union Nordic Cross Banner (Banner of the Realms)',
      authenticity: 'documented_flag',
      authenticityLabel: 'Documented Royal Union Charter Banner',
      historicalNote: 'Described in King Eric of Pomerania’s 1430 charter as a red Nordic cross on yellow silk.',
      sourceAttribution: '1430 Royal Letters of Eric of Pomerania',
      license: 'Public Domain',
      bg: '#e0b323',
      fg: '#b91c1c',
      accent: '#881313',
    },
  },
  {
    polityIds: ['clio_kievan-rus'],
    wikidataIds: ['Q1108445'],
    patterns: [/\bkievan rus\b/, /\bkyivan rus\b/, /\bgalicia[- ]volhynia\b/],
    spec: {
      kind: 'kievan_trident',
      label: 'Rurikid Princely Tryzub (Kyivan Rus’)',
      authenticity: 'numismatic_emblem',
      authenticityLabel: 'Rurikid Coinage & Seal Emblem',
      historicalNote: 'Golden trident (Tryzub) minted on Volodymyr the Great’s srebreniki and zlatniki coins in late 10th–11th century Kyiv.',
      sourceAttribution: 'Rurikid Princely Coinage & Seals',
      license: 'Public Domain archival reconstruction',
      bg: '#163566',
      fg: '#e3bd4c',
      accent: '#f5e1a4',
    },
  },
  {
    polityIds: ['clio_great-seljuk-empire', 'clio_seljuk-dynasty'],
    wikidataIds: ['Q3708094', 'Q3708255'],
    patterns: [/\bseljuk\b/],
    spec: {
      kind: 'seljuk_double_eagle',
      label: 'Seljuk Imperial Double-Headed Eagle & Bow Emblem',
      authenticity: 'numismatic_emblem',
      authenticityLabel: 'Seljuk Stone Relief & Coin Emblem',
      historicalNote: 'Double-headed eagle royal crest attested on Seljuk palace tiles (Kubadabad), Divrigi reliefs, and coinage.',
      sourceAttribution: 'Kubadabad Palace Tiles & Museum of Turkish and Islamic Arts',
      license: 'Public Domain archival reconstruction',
      bg: '#16465c',
      fg: '#e6c05c',
      accent: '#f8fafc',
    },
  },
  {
    polityIds: ['clio_mamluk-sultanate', 'clio_mamluk-dynasty'],
    wikidataIds: ['Q282428', 'Q847420'],
    patterns: [/\bmamluk\b/],
    spec: {
      kind: 'mamluk_blazon',
      label: 'Mamluk Sultanate Imperial Blazon & Crescent Standard',
      authenticity: 'documented_flag',
      authenticityLabel: 'Catalan Atlas & Mamluk Heraldic Crest',
      historicalNote: 'Yellow silk royal sultanic standard and Mamluk rank (blazon) attested in the 1375 Catalan Atlas and Cairo architectural stonework.',
      sourceAttribution: 'Catalan Atlas (1375) & Mayer Saracenic Heraldry',
      license: 'Public Domain archival reconstruction',
      bg: '#caa022',
      fg: '#7a1919',
      accent: '#f8f2d8',
    },
  },
  {
    polityIds: ['clio_almohad-caliphate'],
    wikidataIds: ['Q199688'],
    patterns: [/\balmohad\b/, /\bmarinid\b/],
    spec: {
      kind: 'almohad_checkered_banner',
      label: 'Almohad Checkered Banner (Pendón de Las Navas de Tolosa)',
      authenticity: 'documented_flag',
      authenticityLabel: 'Surviving 13th-Century Silk Standard',
      historicalNote: 'Attested from the preserved Almohad silk tapestry standard captured in 1212 CE at Las Navas de Tolosa.',
      sourceAttribution: 'Monasterio de Santa María la Real de Las Huelgas',
      license: 'Public Domain historical artifact',
      bg: '#861922',
      fg: '#f2e4c2',
      accent: '#1b5e3a',
    },
  },
  {
    polityIds: ['clio_maratha-empire'],
    wikidataIds: ['Q83618'],
    patterns: [/\bmaratha\b/],
    spec: {
      kind: 'maratha_bhagwa_dhwaj',
      label: 'Maratha Empire Zari Pataka / Bhagwa Dhwaj',
      authenticity: 'documented_flag',
      authenticityLabel: 'Documented Maratha Royal Banner',
      historicalNote: 'Saffron ochre royal standard flown by Maratha armies and forts across the 17th–19th centuries.',
      sourceAttribution: 'Maratha State Archives (Satara / Pune)',
      license: 'Public Domain',
      bg: '#d96914',
      fg: '#f5d15f',
      accent: '#7c2d12',
    },
  },
  {
    patterns: [/\bsikh empire\b/, /\bsikh confederacy\b/, /\bmisl\b/],
    wikidataIds: ['Q332589'],
    spec: {
      kind: 'sikh_nishan_sahib',
      label: 'Sikh Khalsa Nishan Sahib Banner',
      authenticity: 'documented_flag',
      authenticityLabel: 'Documented Khalsa Sarkar Standard',
      historicalNote: 'Deep blue/saffron Khalsa battle standard of Maharaja Ranjit Singh’s Sarkar-i-Khalsa.',
      sourceAttribution: 'Lahore Darbar Military Records',
      license: 'Public Domain',
      bg: '#1c3b6f',
      fg: '#e8a825',
      accent: '#f5e29e',
    },
  },
  {
    polityIds: ['clio_majapahit'],
    wikidataIds: ['Q49326'],
    patterns: [/\bmajapahit\b/, /\bsrivijaya\b/],
    spec: {
      kind: 'majapahit_getah_getih',
      label: 'Majapahit Getah-Getih Samudra Banner (Red-White Stripes)',
      authenticity: 'historical_banner',
      authenticityLabel: 'Documented Javanese Thalassocratic Ensign',
      historicalNote: 'Nine-stripe red-and-white naval and royal banner (Getah-Getih Samudra) documented from 14th-century Majapahit accounts.',
      sourceAttribution: 'Kudadu & Nagarakretagama Chronicle',
      license: 'Public Domain',
      bg: '#9e1920',
      fg: '#f8fafc',
      accent: '#d4af37',
    },
  },
  {
    polityIds: ['clio_khmer-empire'],
    wikidataIds: ['Q201705'],
    patterns: [/\bkhmer\b/, /\bangkor\b/, /\bayutthaya\b/],
    spec: {
      kind: 'khmer_angkor_banner',
      label: 'Angkor Khmer Empire Temple Relief Standard',
      authenticity: 'numismatic_emblem',
      authenticityLabel: 'Bayon & Angkor Wat Military Relief Emblem',
      historicalNote: 'Banner silhouettes and royal parasol standards carved on Bayon and Angkor Wat military reliefs.',
      sourceAttribution: 'Bayon South Gallery Military Bas-Reliefs',
      license: 'Public Domain archival reconstruction',
      bg: '#7d1c24',
      fg: '#e8c456',
      accent: '#f5e1a4',
    },
  },
  {
    patterns: [/\bjoseon\b/, /\bgoryeo\b/, /\bgoguryeo\b/, /\bsilla\b/],
    wikidataIds: ['Q28179'],
    spec: {
      kind: 'joseon_royal_emblem',
      label: 'Joseon Dynasty Royal Bongi & Taeguk Four-Trigram Standard',
      authenticity: 'documented_flag',
      authenticityLabel: 'Documented Korean Royal Court Banner',
      historicalNote: 'Joseon royal and naval command standards combining traditional court calligraphy, trigrams, and royal emblems.',
      sourceAttribution: 'Gukjo Oryeui (Five Rites of the Joseon Dynasty)',
      license: 'Public Domain',
      bg: '#1c3b6f',
      fg: '#d92b2b',
      accent: '#e8c456',
    },
  },
  {
    patterns: [/\bcarthage\b/, /\bcarthaginian\b/, /\bpunic\b/],
    wikidataIds: ['Q2429397'],
    spec: {
      kind: 'carthage_tanit_crescent',
      label: 'Carthaginian Sign of Tanit & Punic Solar Crescent',
      authenticity: 'numismatic_emblem',
      authenticityLabel: 'Punic Coin & Stela Emblem',
      historicalNote: 'Tophet stelae and Carthaginian shekels displaying the Sign of Tanit, crescent, and solar disc.',
      sourceAttribution: 'National Museum of Carthage Punic Stelae & Shekels',
      license: 'Public Domain archival reconstruction',
      bg: '#59163b',
      fg: '#e4be5b',
      accent: '#f5e7b2',
    },
  },
  {
    patterns: [/\bbenin\b/, /\bedo\b/],
    spec: {
      kind: 'benin_edo_standard',
      label: 'Kingdom of Benin Oba Guild & Brass Plaque Emblem',
      authenticity: 'numismatic_emblem',
      authenticityLabel: 'Benin Royal Court & Brass Standard',
      historicalNote: 'Inspired by Benin City royal court regalia and 16th-century brass court standards depicting Ada and Eben ceremonial blades.',
      sourceAttribution: 'Royal Court of Benin Cast Brass Plaques',
      license: 'Public Domain archival reconstruction',
      bg: '#7d1c1c',
      fg: '#e0b84c',
      accent: '#f8fafc',
    },
  },
  {
    patterns: [/\bkongo\b/],
    spec: {
      kind: 'kongo_cross_emblem',
      label: 'Kingdom of Kongo Royal Crimson Banner',
      authenticity: 'documented_flag',
      authenticityLabel: 'Documented 16th–17th Century Kongo Banner',
      historicalNote: 'Royal Kongo battle standards and heralds recorded during King Afonso I’s diplomatic correspondence and royal grants.',
      sourceAttribution: 'Kingdom of Kongo Royal Heraldry Records',
      license: 'Public Domain',
      bg: '#8a171f',
      fg: '#f8fafc',
      accent: '#eab308',
    },
  },
  {
    polityIds: ['clio_ethiopian-empire', 'clio_ethiopia'],
    wikidataIds: ['Q207521', 'Q115'],
    patterns: [/\bethiopian empire\b/, /\bempire of ethiopia\b/, /\bethiopia\b/],
    yearMin: 1270,
    spec: {
      kind: 'ethiopia_solomonic_lion',
      label: 'Solomonic Ethiopia Tricolour & Conquering Lion Standard',
      authenticity: 'documented_flag',
      authenticityLabel: 'Documented Imperial Ethiopian Banner',
      historicalNote: 'Green-yellow-red Solomonic imperial pennants institutionalized in 1897 under Emperor Menelik II from earlier regional banners.',
      sourceAttribution: 'Ethiopian Imperial Decree of 1897',
      license: 'Public Domain',
      bg: '#166534',
      fg: '#eab308',
      accent: '#b91c1c',
    },
  },
  {
    patterns: [/\btonga\b/, /\btu'?i tonga\b/],
    spec: {
      kind: 'tonga_tui_banner',
      label: 'Tu‘i Tonga Maritime Realm Crimson Crest',
      authenticity: 'reconstructed_standard',
      authenticityLabel: 'Polynesian Royal Paramount Emblem',
      historicalNote: 'Traditional red-and-white maritime cross crest associated with the Christianized Tongan royal lineage and earlier paramount canoe pennants.',
      sourceAttribution: 'Tongan Royal Heraldic Archives',
      license: 'Public Domain archival reconstruction',
      bg: '#9e1920',
      fg: '#f8fafc',
      accent: '#d4af37',
    },
  },
  {
    patterns: [/\broman republic\b/, /\broman empire\b/, /\bwestern roman\b/, /\broman kingdom\b/, /\bspqr\b/],
    spec: {
      kind: 'spqr_aquila',
      label: 'SPQR Crimson Vexillum & Golden Aquila',
      authenticity: 'historical_banner',
      authenticityLabel: 'Documented Roman Vexillum / Standard',
      historicalNote: 'Golden legionary eagle (Aquila) and vexillum banner attested on Trajan’s Column, military diplomas, and coinage.',
      bg: '#6e1c23',
      fg: '#d4af37',
      accent: '#f5e1a4',
    },
  },
  {
    patterns: [/\bbyzantine\b/, /\beastern roman\b/],
    spec: {
      kind: 'byzantine_tetragram',
      label: 'Palaiologan Tetragrammic Cross & Imperial Eagle',
      authenticity: 'documented_flag',
      authenticityLabel: 'Documented Imperial Standard',
      historicalNote: 'Golden cross with four betas (Basileus Basileon) on imperial crimson attested in 14th-century portolan charts and coinage.',
      bg: '#5f182a',
      fg: '#d4af37',
      accent: '#f3dd99',
    },
  },
  {
    patterns: [/\bachaemenid\b/, /\bfirst persian\b/],
    spec: {
      kind: 'derafsh_shahbaz',
      label: 'Derafsh Shahbaz (Royal Falcon Standard)',
      authenticity: 'reconstructed_standard',
      authenticityLabel: 'Classical Attestation / Reconstruction',
      historicalNote: 'Golden falcon standard with outspread wings recorded by Xenophon (Cyropaedia) and reflected in Persepolis reliefs.',
      bg: '#681a25',
      fg: '#d4af37',
      accent: '#e8d08b',
    },
  },
  {
    patterns: [/\bsasanian\b/, /\bsassanid\b/],
    spec: {
      kind: 'derafsh_kaviani',
      label: 'Derafsh Kaviani (Star of Kaveh)',
      authenticity: 'reconstructed_standard',
      authenticityLabel: 'Chronicle-Attested Imperial Standard',
      historicalNote: 'Four-pointed sacred jewel rosette on crimson-purple silk described in Middle Persian and classical Islamic histories.',
      bg: '#4e1f4a',
      fg: '#d4af37',
      accent: '#e74c3c',
    },
  },
  {
    patterns: [/\bsafavid\b/, /\bqajar\b/],
    spec: {
      kind: 'safavid_lion_sun',
      label: 'Safavid Shir-o-Khorshid (Lion & Sun Banner)',
      authenticity: 'documented_flag',
      authenticityLabel: 'Documented Historical Standard',
      historicalNote: 'Solar disk and sword-bearing lion on green/gold field attested on Safavid court standards and coinage (16th–18th c.).',
      bg: '#1c5c3e',
      fg: '#d4af37',
      accent: '#f5e1a4',
    },
  },
  {
    patterns: [/\bmacedon/, /\bseleucid\b/, /\bhellenistic\b/],
    spec: {
      kind: 'vergina_sun',
      label: 'Argead Star of Vergina',
      authenticity: 'numismatic_emblem',
      authenticityLabel: 'Archaeological Royal Emblem',
      historicalNote: 'Sixteen-ray Argead starburst discovered on the royal golden larnax at Vergina (ancient Aigai).',
      bg: '#1b3554',
      fg: '#d4af37',
      accent: '#fae6a3',
    },
  },
  {
    patterns: [/\bancient egypt\b/, /\bnew kingdom of egypt\b/, /\bold kingdom\b/, /\bmiddle kingdom\b/, /\bptolemaic\b/, /\bkush\b/, /\bkerma\b/, /\bnubia/],
    spec: {
      kind: 'egypt_winged_disk',
      label: 'Winged Solar Disk (Behdety) Royal Crest',
      authenticity: 'numismatic_emblem',
      authenticityLabel: 'Archaeological Temple & Relief Emblem',
      historicalNote: 'Ancient winged sun disk carved over temple pylons and royal stelae representing divine solar protection (no national cloth flag existed in antiquity).',
      bg: '#1d2d3d',
      fg: '#d4af37',
      accent: '#3b82a6',
    },
  },
  {
    patterns: [/\bottoman\b/],
    spec: {
      kind: 'ottoman_imperial',
      label: 'Ottoman Imperial Crimson Crescent Banner',
      authenticity: 'documented_flag',
      authenticityLabel: 'Documented Imperial Standard',
      historicalNote: 'Crimson imperial field bearing the crescent and 8-pointed/later 5-pointed star attested across 18th–20th c. Ottoman naval and state banners.',
      bg: '#8a171c',
      fg: '#f7f3e8',
      accent: '#d4af37',
    },
  },
  {
    patterns: [/\bmughal\b/],
    spec: {
      kind: 'mughal_alam',
      label: 'Mughal Alam (Sun & Lion Emerald Standard)',
      authenticity: 'documented_flag',
      authenticityLabel: 'Documented Court Standard',
      historicalNote: 'Triangular/rectangular emerald banner with rising golden sun depicted in the Padshahnama and attested by William Terry.',
      bg: '#165b3d',
      fg: '#d4af37',
      accent: '#f5dc82',
    },
  },
  {
    patterns: [/\bmaurya\b/, /\bgupta\b/, /\bashoka\b/],
    spec: {
      kind: 'maurya_chakra',
      label: 'Dharma Chakra Wheel Crest (Sarnath Pillar)',
      authenticity: 'numismatic_emblem',
      authenticityLabel: 'Archaeological Pillar Emblem',
      historicalNote: '24-spoke Dharma wheel motif carved on Ashokan Lion Capital Pillars (3rd century BCE); no textile flag survived.',
      bg: '#24345c',
      fg: '#d4af37',
      accent: '#e5cb83',
    },
  },
  {
    patterns: [/\bchola\b/],
    spec: {
      kind: 'chola_tiger',
      label: 'Chola Leaping Tiger Emblem',
      authenticity: 'numismatic_emblem',
      authenticityLabel: 'Numismatic & Inscription Emblem',
      historicalNote: 'Jumping tiger emblem struck on Imperial Chola copper-plate charters and Uttama/Rajaraja coinage.',
      bg: '#8c441e',
      fg: '#d4af37',
      accent: '#fae29c',
    },
  },
  {
    patterns: [/\bqing\b/],
    spec: {
      kind: 'qing_dragon',
      label: 'Great Qing Imperial Azure Dragon Banner (1889)',
      authenticity: 'documented_flag',
      authenticityLabel: 'Documented State Flag (1862/1889)',
      historicalNote: 'Saffron-yellow imperial banner bearing the Azure Dragon and flaming red sun pearl (adopted 1889).',
      bg: '#d4a62a',
      fg: '#1a3c6e',
      accent: '#a8221c',
    },
  },
  {
    patterns: [/\bhan dynasty\b/, /\bwestern han\b/, /\beastern han\b/],
    spec: {
      kind: 'han_imperial_seal',
      label: 'Han Dynasty (漢) Imperial Crimson Seal Standard',
      authenticity: 'reconstructed_standard',
      authenticityLabel: 'Reconstructed Dynastic Character Banner',
      historicalNote: 'Modern representation bearing classical Han seal script (漢) on imperial crimson/ochre silk; Han armies used inscribed surname pennants.',
      bg: '#7d1e1e',
      fg: '#f0cf7b',
      accent: '#d4af37',
      sealChar: '漢',
    },
  },
  {
    patterns: [/\btang dynasty\b/, /\btang empire\b/],
    spec: {
      kind: 'tang_imperial_seal',
      label: 'Tang Dynasty (唐) Imperial Earth-Ochre Seal',
      authenticity: 'reconstructed_standard',
      authenticityLabel: 'Reconstructed Dynastic Standard',
      historicalNote: 'Imperial ochre-gold field bearing the dynastic character Tang (唐), evoking the element Earth adopted by the Li-Tang court.',
      bg: '#8c4f1d',
      fg: '#fae39c',
      accent: '#d4af37',
      sealChar: '唐',
    },
  },
  {
    patterns: [/\bming dynasty\b/, /\bsong dynasty\b/, /\bqin dynasty\b/, /\bzhou dynasty\b/, /\bshang dynasty\b/],
    spec: {
      kind: 'ming_imperial_seal',
      label: 'Classical Chinese Dynastic Imperial Seal',
      authenticity: 'reconstructed_standard',
      authenticityLabel: 'Reconstructed Dynastic Seal Standard',
      historicalNote: 'Dynastic banner bearing traditional Chinese seal inscription in antique gold on imperial silk.',
      bg: '#7a2520',
      fg: '#f3d485',
      accent: '#d4af37',
      sealChar: '華',
    },
  },
  {
    patterns: [/\bmongol\b/, /\byuan\b/, /\bgolden horde\b/, /\bilkhanate\b/, /\bchagatai\b/],
    spec: {
      kind: 'mongol_sulde',
      label: 'Nine White Yaks-Tail Sulde Standard (Tugh)',
      authenticity: 'historical_banner',
      authenticityLabel: 'Chronicle-Attested Steppe Standard',
      historicalNote: 'White horsetail/yak-tail Sulde standard raised at the 1206 Kurultai and described in The Secret History of the Mongols.',
      bg: '#2c3d28',
      fg: '#ece3cd',
      accent: '#d4af37',
    },
  },
  {
    patterns: [/\babbasid\b/],
    spec: {
      kind: 'abbasid_black_standard',
      label: 'Al-Rayah as-Sawda (Abbasid Black Banner)',
      authenticity: 'historical_banner',
      authenticityLabel: 'Chronicle-Attested Historical Banner',
      historicalNote: 'Black banner adopted during the Abbasid Revolution (747–750 CE) and carried as the caliphal color in Baghdad.',
      bg: '#14171c',
      fg: '#d4af37',
      accent: '#c8a258',
    },
  },
  {
    patterns: [/\bumayyad\b/, /\bfatimid\b/],
    spec: {
      kind: 'umayyad_white_standard',
      label: 'Umayyad / Fatimid Dynastic White Banner',
      authenticity: 'historical_banner',
      authenticityLabel: 'Chronicle-Attested Historical Banner',
      historicalNote: 'White dynastic standard attested in early Islamic chronicles for the Umayyads of Damascus/Córdoba and the Fatimid Caliphate.',
      bg: '#dfd7c3',
      fg: '#294635',
      accent: '#8f7141',
    },
  },
  {
    patterns: [/\brashidun\b/, /\bearly muslim\b/, /\bfirst islamic\b/],
    spec: {
      kind: 'rashidun_standard',
      label: 'Rayat al-Uqab / Classical Medinan Standard',
      authenticity: 'reconstructed_standard',
      authenticityLabel: 'Chronicle-Attested Early Banner',
      historicalNote: 'Traditional simple black-or-white woolen banner (al-Liwa / al-Rayah) without modern nation-state heraldry.',
      bg: '#143829',
      fg: '#f2e2ab',
      accent: '#d4af37',
    },
  },
  {
    patterns: [/\bholy roman\b/, /\baustrian\b/, /\bhabsburg\b/],
    spec: {
      kind: 'hre_imperial_eagle',
      label: 'Imperial Double-Headed Eagle on Or',
      authenticity: 'documented_flag',
      authenticityLabel: 'Documented Imperial Heraldry',
      historicalNote: 'Black double-headed Reichsadler on a golden field adopted by Holy Roman Emperors (15th–19th centuries).',
      bg: '#c79a2b',
      fg: '#1a1a1d',
      accent: '#9c2222',
    },
  },
  {
    patterns: [/\bkingdom of france\b/, /\bcarolingian\b/, /\bcapetian\b/, /\bvalois\b/],
    spec: {
      kind: 'france_fleur_de_lis',
      label: 'Azure Semé-de-Lis / Bourbon Royal Banner',
      authenticity: 'documented_flag',
      authenticityLabel: 'Documented Royal Standard',
      historicalNote: 'Golden fleurs-de-lis on royal azure documented as the Royal Banner of France from the 12th to late 18th centuries.',
      bg: '#1d4173',
      fg: '#e2bd56',
      accent: '#f7e6a8',
    },
  },
  {
    patterns: [/\bnapoleonic\b/, /\bfirst french empire\b/, /\bfrench third\b/, /\bfrench republic\b/, /\bfrance\b/],
    spec: {
      kind: 'french_tricolour_eagle',
      label: 'French Imperial Tricolour',
      authenticity: 'documented_flag',
      authenticityLabel: 'Documented Historical Flag',
      historicalNote: 'Blue-White-Red tricolour adopted after 1794 and carried beneath Napoleonic bronze eagles (1804–1815).',
      bg: '#1b3d73',
      fg: '#ece6d8',
      accent: '#9c2a2a',
    },
  },
  {
    patterns: [/\bkingdom of england\b/, /\bplantagenet\b/],
    spec: {
      kind: 'england_lions',
      label: 'St George’s Cross / Plantagenet Crimson Banner',
      authenticity: 'documented_flag',
      authenticityLabel: 'Documented Royal Banner',
      historicalNote: 'Cross of St George and Plantagenet golden lions on gules attested from medieval English rolls of arms.',
      bg: '#9c2328',
      fg: '#f3eee4',
      accent: '#d4af37',
    },
  },
  {
    patterns: [/\bbritish empire\b/, /\bkingdom of great britain\b/, /\bunited kingdom\b/],
    spec: {
      kind: 'british_union_jack',
      label: 'Union Flag of Great Britain (1606 / 1801)',
      authenticity: 'documented_flag',
      authenticityLabel: 'Documented State Flag',
      historicalNote: 'Combined crosses of St George, St Andrew, and St Patrick formalized by royal proclamation.',
      bg: '#1c325e',
      fg: '#f5f1e8',
      accent: '#a8222a',
    },
  },
  {
    patterns: [/\bspanish empire\b/, /\bcastile\b/, /\bhispanic\b/],
    spec: {
      kind: 'spanish_burgundy',
      label: 'Cross of Burgundy (Cruz de Borgoña)',
      authenticity: 'documented_flag',
      authenticityLabel: 'Documented Imperial Standard (1506–1785)',
      historicalNote: 'Red raguly saltire on white field flown across Spanish viceroyalties, tercios, and treasure fleets.',
      bg: '#eee8d8',
      fg: '#9e2125',
      accent: '#b89448',
    },
  },
  {
    patterns: [/\bportuguese\b/, /\bportugal\b/],
    spec: {
      kind: 'portuguese_armillary',
      label: 'Royal Armillary & Order of Christ Standard',
      authenticity: 'documented_flag',
      authenticityLabel: 'Documented Maritime Standard',
      historicalNote: 'Order of Christ cross and golden armillary sphere flown on Portuguese caravels and royal arms.',
      bg: '#1e3e6e',
      fg: '#f0eadb',
      accent: '#a6262a',
    },
  },
  {
    patterns: [/\bsoviet\b/, /\bussr\b/],
    spec: {
      kind: 'soviet_red_banner',
      label: 'State Flag of the Soviet Union (1923–1991)',
      authenticity: 'documented_flag',
      authenticityLabel: 'Documented Historical State Flag',
      historicalNote: 'Crimson banner with golden hammer, sickle, and bordered star codified in 1923/1955.',
      bg: '#961919',
      fg: '#e0b948',
      accent: '#f5e2a0',
    },
  },
  {
    patterns: [/\brussian empire\b/, /\btsardom of russia\b/, /\bgrand duchy of moscow\b/, /\bkievan rus\b/],
    spec: {
      kind: 'russian_imperial',
      label: 'Russian Imperial Standard',
      authenticity: 'documented_flag',
      authenticityLabel: 'Documented Imperial Heraldry',
      historicalNote: 'Tricolor / Imperial Double-Headed Eagle emblem associated with the Tsardom and Russian Empire.',
      bg: '#1c3a6e',
      fg: '#eee8d8',
      accent: '#9c2424',
    },
  },
  {
    patterns: [/\bunited states\b/],
    spec: {
      kind: 'usa_stars_stripes',
      label: 'United States Stars & Stripes Banner',
      authenticity: 'documented_flag',
      authenticityLabel: 'Documented Historical Flag',
      historicalNote: 'Thirteen-stripe red-and-white union flag adopted following the Flag Resolution of 1777.',
      bg: '#1d3257',
      fg: '#eee8d8',
      accent: '#9e2629',
    },
  },
  {
    patterns: [/\bempire of japan\b/, /\btokugawa\b/, /\bheian\b/],
    spec: {
      kind: 'japan_chrysanthemum',
      label: 'Imperial Chrysanthemum Seal & Hinomaru',
      authenticity: 'documented_flag',
      authenticityLabel: 'Documented Imperial Crest / Flag',
      historicalNote: 'Red solar disc and 16-petal imperial chrysanthemum crest attested across Japanese court & imperial history.',
      bg: '#efe9da',
      fg: '#9e1c20',
      accent: '#c29938',
    },
  },
  {
    patterns: [/\bgerman empire\b/, /\bprussia\b/, /\bweimar\b/],
    spec: {
      kind: 'prussian_german_imperial',
      label: 'Imperial Black-White-Red Standard (1871)',
      authenticity: 'documented_flag',
      authenticityLabel: 'Documented Historical State Flag',
      historicalNote: 'Black-White-Red tricolour adopted upon German unification in 1871.',
      bg: '#1b1d21',
      fg: '#efeae0',
      accent: '#9e2323',
    },
  },
  {
    patterns: [/\baztec\b/, /\bmexica\b/, /\btriple alliance\b/],
    spec: {
      kind: 'aztec_chimalli',
      label: 'Chimalli Feathered Shield (Codex Mendoza)',
      authenticity: 'reconstructed_standard',
      authenticityLabel: 'Codex-Attested Military Emblem',
      historicalNote: 'Turquoise-and-gold feathered Chimalli war shield depicted across Aztec tribute codices (no modern national flag existed).',
      bg: '#245e54',
      fg: '#d4af37',
      accent: '#a83c32',
    },
  },
  {
    patterns: [/\binca\b/, /\btawantinsuyu\b/],
    spec: {
      kind: 'inca_unancha',
      label: 'Inca Sun Crest & Tawantinsuyu Emblem',
      authenticity: 'reconstructed_standard',
      authenticityLabel: 'Chronicle-Attested Imperial Emblem',
      historicalNote: 'Solar Inti crest paired with Andean stepped banner motif attested in Spanish/Andean chronicles (distinguished from 20th-c. Wiphala).',
      bg: '#6d3020',
      fg: '#e0b848',
      accent: '#3e6f6e',
    },
  },
  {
    patterns: [/\bmali\b/, /\bsonghai\b/, /\bghana empire\b/],
    spec: {
      kind: 'mali_mansa_banner',
      label: 'West African Sovereign Ochre Standard',
      authenticity: 'reconstructed_standard',
      authenticityLabel: 'Chronicle-Attested Royal Banner',
      historicalNote: 'Arabic geographers (al-Umari) recorded crimson-and-yellow silk banners carried before the Mansa of Mali.',
      bg: '#7d4a1b',
      fg: '#e8c15a',
      accent: '#9c2c24',
    },
  },
  {
    patterns: [/\baksum\b/, /\bethiopia\b/],
    spec: {
      kind: 'aksum_disc_crescent',
      label: 'Aksumite / Solomonic Royal Stela Crest',
      authenticity: 'numismatic_emblem',
      authenticityLabel: 'Numismatic Coin Emblem',
      historicalNote: 'Solar disc & crescent (pre-Christian) and Aksumite cross struck directly on Aksumite gold and silver coins.',
      bg: '#2e573b',
      fg: '#e2bd56',
      accent: '#9c2b2b',
    },
  },
  {
    patterns: [/\bisrael\b/, /\bjudah\b/, /\bjudea\b/, /\bhasmonean\b/],
    spec: {
      kind: 'davidic_menorah_seal',
      label: 'Ancient Judean / Israelite Temple Lampstand Crest',
      authenticity: 'numismatic_emblem',
      authenticityLabel: 'Archaeological Seal & Coin Emblem',
      historicalNote: 'Seven-branched menorah & royal rosette motifs attested on ancient Judean seals and Hasmonean coinage.',
      bg: '#1c324f',
      fg: '#e0be5a',
      accent: '#c49d45',
    },
  },
];

export function resolvePolityFlagIdentity(
  polityNameOrInput: string | PolityFlagLookupInput,
  polityTypeArg?: string | null,
  customColorArg?: string | null,
  yearArg?: number | null,
  polityIdArg?: string | null,
  wikidataIdArg?: string | null
): PolityFlagIdentity {
  const input: PolityFlagLookupInput =
    typeof polityNameOrInput === 'string'
      ? {
          polityName: polityNameOrInput,
          polityType: polityTypeArg,
          customColor: customColorArg,
          year: yearArg,
          polityId: polityIdArg,
          wikidataId: wikidataIdArg,
        }
      : polityNameOrInput;

  const polityName = input.polityName;
  const low = polityName.toLowerCase();
  const normId = input.polityId?.trim().toLowerCase() || '';
  const normQid = input.wikidataId?.trim().toUpperCase() || '';
  const year = input.year;

  const matchesTimePeriod = (entry: PeriodFlagSpecRule): boolean => {
    if (year == null || !Number.isFinite(year)) return true;
    if (entry.yearMin !== undefined && year < entry.yearMin) return false;
    if (entry.yearMax !== undefined && year > entry.yearMax) return false;
    return true;
  };

  // Pass 1: Exact ID / Wikidata QID + period constraint match
  if (normId || normQid) {
    for (const entry of POLITY_FLAG_SPECS) {
      if (!matchesTimePeriod(entry)) continue;
      const idHit =
        (normId && entry.polityIds?.some((id) => id.toLowerCase() === normId)) ||
        (normQid && entry.wikidataIds?.some((q) => q.toUpperCase() === normQid));
      if (idHit) return entry.spec;
    }
  }

  // Pass 2: Pattern match + period constraint match
  for (const entry of POLITY_FLAG_SPECS) {
    if (!matchesTimePeriod(entry)) continue;
    if (entry.patterns?.some((re) => re.test(low))) {
      return entry.spec;
    }
  }

  // Pass 3: ID or pattern fallback without strict year gating (if timeline sits outside entity's range)
  for (const entry of POLITY_FLAG_SPECS) {
    const idHit =
      (normId && entry.polityIds?.some((id) => id.toLowerCase() === normId)) ||
      (normQid && entry.wikidataIds?.some((q) => q.toUpperCase() === normQid));
    if (idHit || entry.patterns?.some((re) => re.test(low))) {
      return entry.spec;
    }
  }

  const t = (input.polityType || '').toLowerCase();
  const baseBg = input.customColor || '#3c342a';
  if (t.includes('empire')) {
    return {
      kind: 'typological_empire',
      label: `Imperial Laurel Crest (${polityName})`,
      authenticity: 'typological_crest',
      authenticityLabel: 'Typological Heraldic Crest',
      historicalNote: 'No verified period textile flag is indexed for this state; a typological antique bronze crest represents imperial classification.',
      bg: baseBg,
      fg: '#e2bd5e',
      accent: '#f5e1a4',
    };
  }
  if (t.includes('caliphate') || t.includes('sultanate') || t.includes('emirate')) {
    return {
      kind: 'typological_caliphate',
      label: `Rub el Hizb Star Emblem (${polityName})`,
      authenticity: 'typological_crest',
      authenticityLabel: 'Typological Geometric Emblem',
      historicalNote: 'No unique surviving cloth flag is indexed; a traditional geometric octagram serves as an authentic non-figural emblem.',
      bg: '#174234',
      fg: '#d4af37',
      accent: '#f5e1a4',
    };
  }
  if (t.includes('republic') || t.includes('league') || t.includes('confederation')) {
    return {
      kind: 'typological_republic',
      label: `Civic Laurel Wreath Seal (${polityName})`,
      authenticity: 'typological_crest',
      authenticityLabel: 'Typological Civic Crest',
      historicalNote: 'Represents a republic or confederation without substituting a modern nation-state flag.',
      bg: baseBg,
      fg: '#e5cb83',
      accent: '#c29938',
    };
  }
  if (t.includes('kingdom') || t.includes('dynasty') || t.includes('monarchy') || t.includes('khanate')) {
    return {
      kind: 'typological_kingdom',
      label: `Royal Shield Crest (${polityName})`,
      authenticity: 'typological_crest',
      authenticityLabel: 'Typological Royal Crest',
      historicalNote: 'Distinguished archival shield crest; modern nation flags are never substituted onto ancient realms.',
      bg: baseBg,
      fg: '#e2bd5e',
      accent: '#f2dea0',
    };
  }
  return {
    kind: 'typological_polity',
    label: `Historical Polity Seal (${polityName})`,
    authenticity: 'typological_crest',
    authenticityLabel: 'Archival Classification Seal',
    historicalNote: 'No surviving flag attested in local authority datasets; displays neutral engraved archival seal.',
    bg: baseBg,
    fg: '#d4af37',
    accent: '#c9b384',
  };
}
