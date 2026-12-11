import { Ruler } from '../types';

export const RULERS: Record<string, Ruler> = {
  'alexander_the_great': {
    id: 'alexander_the_great',
    name: 'Alexander III of Macedon',
    alternativeNames: ['Alexander the Great', 'Megas Alexandros', 'Iskandar'],
    reignStart: -335, // 336 BCE
    reignEnd: -322,   // 323 BCE
    birthYear: -355,  // 356 BCE
    deathYear: -322,  // 323 BCE
    dynasty: 'Argead Dynasty',
    polityId: 'macedon',
    predecessor: 'Philip II of Macedon',
    successor: 'Philip III Arrhidaeus & Alexander IV (partitioned among Diadochi)',
    capital: 'Pella / Babylon',
    majorWars: ['alexander_campaigns'],
    majorBattles: ['battle_granicus', 'battle_issus', 'battle_gaugamela', 'battle_hydaspes'],
    majorReforms: ['Integration of Persian nobility into imperial court', 'Establishment of 70+ Greek-modeled poleis', 'Universal silver tetradrachm standard currency'],
    majorEvents: ['cutting_gordian_knot', 'founding_alexandria', 'burning_of_persepolis'],
    historicalLegacy: 'Undefeated in tactical battle throughout his life, his lightning conquests dismantled the Persian Empire and inaugurated the Hellenistic Era, causing an explosion of Greek cultural synthesis from the Nile to the Indus.',
    sources: ['arrian_anabasis', 'cambridge_ancient_hist'],
    certainty: 'well_established'
  },

  'cyrus_the_great': {
    id: 'cyrus_the_great',
    name: 'Cyrus II (The Great)',
    alternativeNames: ['Cyrus the Elder', 'Kūruš'],
    reignStart: -558, // 559 BCE
    reignEnd: -529,   // 530 BCE
    birthYear: -599,  // c. 600 BCE
    deathYear: -529,  // 530 BCE
    dynasty: 'Achaemenid Dynasty',
    polityId: 'achaemenid',
    predecessor: 'Cambyses I (Anshan) / Astyages (Media)',
    successor: 'Cambyses II',
    capital: 'Pasargadae',
    majorWars: ['persian_revolt', 'conquest_of_lydia', 'conquest_of_babylon'],
    majorBattles: ['battle_of_ptiria', 'battle_of_thymbra', 'battle_of_opis'],
    majorReforms: ['Pioneered satrapal governance with local autonomies', 'Rebuilt religious sanctuaries across Mesopotamia', 'Permitted exiled Jews to return to Jerusalem and rebuild the Temple'],
    majorEvents: ['cyrus_cylinder', 'fall_of_babylon_539'],
    historicalLegacy: 'Revered as an archetype of the enlightened monarch by both Persians and Greeks (Xenophon’s Cyropaedia). The Cyrus Cylinder is recognized as an early landmark of religious freedom and humane imperial policy.',
    sources: ['cambridge_ancient_hist', 'seshat_cliopatria'],
    certainty: 'well_established'
  },

  'augustus': {
    id: 'augustus',
    name: 'Augustus (Gaius Octavius)',
    alternativeNames: ['Octavian', 'Imperator Caesar Divi Filius Augustus'],
    reignStart: -26, // 27 BCE
    reignEnd: 14,    // 14 CE
    birthYear: -62,  // 63 BCE
    deathYear: 14,   // 14 CE
    dynasty: 'Julio-Claudian Dynasty',
    polityId: 'roman_empire',
    predecessor: 'Julius Caesar (adopted father / dictator)',
    successor: 'Tiberius',
    capital: 'Rome',
    majorWars: ['final_war_roman_republic', 'cantabrian_wars', 'germanic_campaigns'],
    majorBattles: ['battle_philippi', 'battle_actium'],
    majorReforms: ['Established the Principate constitutional structure', 'Created the Praetorian Guard and Roman Fire Watch (Vigiles)', 'Comprehensive census and moral legislation (Leges Juliae)'],
    majorEvents: ['pax_romana', 'annexation_of_egypt', 'res_gestae_divi_augusti'],
    historicalLegacy: 'Successfully transformed Rome from an unstable oligarchic republic racked by a century of civil wars into a durable Mediterranean empire, famously boasting that he found Rome a city of brick and left it a city of marble.',
    sources: ['cambridge_ancient_hist', 'britannica_academic'],
    certainty: 'well_established'
  },

  'genghis_khan': {
    id: 'genghis_khan',
    name: 'Genghis Khan (Temüjin)',
    alternativeNames: ['Chinggis Khaan', 'Temüjin Borjigin', 'Universal Ruler'],
    reignStart: 1206,
    reignEnd: 1227,
    birthYear: 1162,
    deathYear: 1227,
    dynasty: 'Borjigin Dynasty',
    polityId: 'mongol_empire',
    predecessor: 'Yesügei (clan chieftain)',
    successor: 'Ögedei Khan (designated son and Khagan)',
    capital: 'Karakorum / Camp along Kherlen River',
    majorWars: ['unification_of_steppe', 'conquest_of_western_xia', 'conquest_of_jin', 'conquest_of_khwarazm'],
    majorBattles: ['battle_of_the_thirteen_wings', 'battle_of_yehuling', 'siege_of_samarkand', 'battle_of_the_indus'],
    majorReforms: ['Promulgated the Yassa supreme legal code', 'Abolished aristocratic tribal privilege in favor of strict military meritocracy', 'Constructed the Yam transcontinental pony-express courier network', 'Guaranteed absolute religious toleration and tax exemption for clergy'],
    majorEvents: ['kurultai_1206', 'khwarazmian_caravan_massacre', 'sack_of_bukhara'],
    historicalLegacy: 'United the warring nomadic pastoralists of Inner Asia into the most lethal and disciplined military apparatus of the pre-modern world, launching conquests that redrew the political map of Eurasia from the Sea of Japan to Poland.',
    sources: ['secret_history_mongols', 'seshat_cliopatria'],
    certainty: 'well_established'
  },

  'mehmed_ii': {
    id: 'mehmed_ii',
    name: 'Mehmed II (The Conqueror)',
    alternativeNames: ['Fatih Sultan Mehmed', 'Mehmed the Conqueror', 'Muhammed II'],
    reignStart: 1451,
    reignEnd: 1481,
    birthYear: 1432,
    deathYear: 1481,
    dynasty: 'House of Osman',
    polityId: 'ottoman_empire',
    predecessor: 'Murad II',
    successor: 'Bayezid II',
    capital: 'Kostantiniyye (Istanbul)',
    majorWars: ['conquest_of_constantinople', 'ottoman_venetian_war', 'conquest_of_trebizond', 'conquest_of_albania'],
    majorBattles: ['fall_of_constantinople_1453', 'battle_of_otlukbeli'],
    majorReforms: ['Codified imperial laws into the Kanunname', 'Adopted the Byzantine imperial title Kayser-i Rûm (Caesar of Rome)', 'Constructed the Grand Bazaar and Topkapi Palace complexes'],
    majorEvents: ['fall_of_constantinople_1453', 'conversion_of_hagia_sophia'],
    historicalLegacy: 'Extinguished the final remnant of the ancient Roman Empire in 1453, transforming the Ottoman state into an undisputed world empire and establishing Istanbul as the political and architectural heart of the Islamic world.',
    sources: ['chalcraft_middle_east', 'cambridge_medieval_hist'],
    certainty: 'well_established'
  },

  'ashoka_the_great': {
    id: 'ashoka_the_great',
    name: 'Ashoka Maurya (The Great)',
    alternativeNames: ['Devanampiya Piyadassi', 'Ashoka the Great'],
    reignStart: -267, // 268 BCE
    reignEnd: -231,   // 232 BCE
    birthYear: -303,  // 304 BCE
    deathYear: -231,  // 232 BCE
    dynasty: 'Mauryan Dynasty',
    polityId: 'maurya_empire',
    predecessor: 'Bindusara',
    successor: 'Dasharatha Maurya',
    capital: 'Pataliputra',
    majorWars: ['kalinga_war'],
    majorBattles: ['battle_kalinga'],
    majorReforms: ['Proclaimed policy of Dhamma (moral righteousness and non-violence)', 'Prohibited animal sacrifices and established veterinary hospitals', 'Constructed rest-houses, wells, and banyan tree shade groves along arterial highways', 'Dispatched Buddhist diplomatic embassies to Greece, Egypt, and Sri Lanka'],
    majorEvents: ['rock_edicts_inscribed', 'third_buddhist_council'],
    historicalLegacy: 'One of the most extraordinary transformations in political history: remorseful after slaughtering over 100,000 people in Kalinga, he renounced war, embraced Buddhism, and ruled through non-violence and social benevolence.',
    sources: ['cambridge_ancient_hist', 'seshat_cliopatria'],
    certainty: 'well_established'
  },

  'emperor_taizong_tang': {
    id: 'emperor_taizong_tang',
    name: 'Emperor Taizong of Tang (Li Shimin)',
    alternativeNames: ['Li Shimin', 'Tian Kehan (Heavenly Khagan)'],
    reignStart: 626,
    reignEnd: 649,
    birthYear: 598,
    deathYear: 649,
    dynasty: 'Tang Dynasty',
    polityId: 'tang_dynasty',
    predecessor: 'Emperor Gaozu of Tang',
    successor: 'Emperor Gaozong of Tang',
    capital: 'Chang\'an',
    majorWars: ['tang_conquest_of_eastern_turks', 'tang_conquest_of_tuyuhun', 'tang_goguryeo_wars'],
    majorBattles: ['battle_of_hulao', 'battle_of_yinshan'],
    majorReforms: ['Promulgated the definitive Tang Legal Code', 'Refined the equal-field land distribution system', 'Instituted rigorous civil service examinations open to non-nobles', 'Accepted candid criticism from minister Wei Zheng as a model of virtuous rule'],
    majorEvents: ['xuanwu_gate_incident', 'xuanzang_journey_reception'],
    historicalLegacy: 'Regarded in Chinese historiography as the exemplary co-founder of the Tang Golden Age, celebrated for military brilliance, administrative tolerance, and humility in taking counsel.',
    sources: ['seshat_cliopatria', 'britannica_academic'],
    certainty: 'well_established'
  },

  'napoleon_bonaparte': {
    id: 'napoleon_bonaparte',
    name: 'Napoleon I Bonaparte',
    alternativeNames: ['Napoléon Bonaparte', 'The Little Corporal', 'Emperor of the French'],
    reignStart: 1804,
    reignEnd: 1814,
    birthYear: 1769,
    deathYear: 1821,
    dynasty: 'House of Bonaparte',
    polityId: 'napoleonic_france',
    predecessor: 'French Consulate (First Consul: himself)',
    successor: 'Louis XVIII (Bourbon Restoration)',
    capital: 'Paris',
    majorWars: ['napoleonic_wars', 'peninsular_war', 'french_invasion_of_russia'],
    majorBattles: ['battle_austerlitz', 'battle_jena_auerstedt', 'battle_wagram', 'battle_borodino', 'battle_leipzig', 'battle_waterloo'],
    majorReforms: ['The Napoleonic Civil Code (Code Civil des Français)', 'Creation of the Bank of France and the Franc Germinal', 'Establishment of the Lycée secondary education system', 'Concordat of 1801 with the Holy See'],
    majorEvents: ['coup_of_18_brumaire', 'coronation_at_notre_dame', 'retreat_from_moscow', 'the_hundred_days'],
    historicalLegacy: 'A military and political titan whose tactical masterpieces continue to be studied in military academies worldwide. His legal codification dismantled feudal law across the European continent and remains the basis of civil law in dozens of modern nations.',
    sources: ['britannica_academic', 'seshat_cliopatria'],
    certainty: 'well_established'
  },

  'akbar_the_great': {
    id: 'akbar_the_great',
    name: 'Jalal-ud-din Muhammad Akbar (The Great)',
    alternativeNames: ['Akbar I', 'Akbar the Great'],
    reignStart: 1556,
    reignEnd: 1605,
    birthYear: 1542,
    deathYear: 1605,
    dynasty: 'Mughal Dynasty',
    polityId: 'mughal_empire',
    predecessor: 'Humayun',
    successor: 'Jahangir (Prince Salim)',
    capital: 'Agra / Fatehpur Sikri / Lahore',
    majorWars: ['mughal_conquest_of_malwa', 'siege_of_chittorgarh', 'conquest_of_gujarat', 'conquest_of_bengal'],
    majorBattles: ['second_battle_of_panipat', 'battle_of_haldighati'],
    majorReforms: ['Abolition of the Jizya tax on non-Muslim subjects', 'Mansabdari military administrative ranks', 'Establishment of the Ibadat Khana (House of Worship) for inter-religious debates', 'Policy of Sulh-i-Kul (universal peace)'],
    majorEvents: ['founding_of_fatehpur_sikri', 'proclamation_of_din_i_ilahi'],
    historicalLegacy: 'Consolidated the Mughal Empire into the economic powerhouse of South Asia, famous for extraordinary religious tolerance, patronage of Indo-Persian arts, and administrative brilliance.',
    sources: ['seshat_cliopatria', 'britannica_academic'],
    certainty: 'well_established'
  },

  'justinian_i': {
    id: 'justinian_i',
    name: 'Justinian I (The Great)',
    alternativeNames: ['Flavius Petrus Sabbatius Iustinianus', 'Justinian the Great'],
    reignStart: 527,
    reignEnd: 565,
    birthYear: 482,
    deathYear: 565,
    dynasty: 'Justinian Dynasty',
    polityId: 'byzantine_empire',
    predecessor: 'Justin I',
    successor: 'Justin II',
    capital: 'Constantinople',
    majorWars: ['vandalic_war', 'gothic_war', 'iberian_war'],
    majorBattles: ['battle_of_dara', 'battle_of_tricamarum', 'battle_of_taginae'],
    majorReforms: ['Corpus Juris Civilis (Codex Justinianus) systematic codification of Roman law', 'Construction of the Hagia Sophia cathedral', 'Administrative streamlining against provincial corruption'],
    majorEvents: ['nika_riots', 'plague_of_justinian_541', 'reconquest_of_rome'],
    historicalLegacy: 'The last native Latin-speaking Roman Emperor, whose legal code preserved Roman jurisprudence for modern civilization and whose generals briefly reconquered Italy and North Africa, though his reign was battered by the catastrophic 541 Plague.',
    sources: ['oxford_byzantine_dict', 'cambridge_medieval_hist'],
    certainty: 'well_established'
  }
};
