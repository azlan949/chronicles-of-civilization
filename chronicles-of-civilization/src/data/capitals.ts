import { CapitalCity } from '../types';

export const CAPITALS: Record<string, CapitalCity> = {
  'rome': {
    id: 'rome',
    name: 'Rome',
    ancientNames: [
      { name: 'Roma', validFrom: -752, validUntil: 2026 }
    ],
    coordinates: [41.902, 12.496],
    periods: [
      { polityId: 'roman_empire', validFrom: -26, validUntil: 286, isPrimaryCapital: true }
    ],
    significance: 'The "Eternal City", legendary birthplace and administrative nucleus of the Roman Republic and Principate, housing the Roman Senate, Forum, and Colosseum.',
    relatedRulers: ['augustus', 'trajan', 'marcus_aurelius', 'constantine_the_great'],
    majorEvents: ['founding_of_rome', 'pax_romana', 'sack_of_rome_410'],
    sourceIds: ['cambridge_ancient_hist', 'britannica_academic']
  },

  'constantinople': {
    id: 'constantinople',
    name: 'Constantinople / Istanbul',
    ancientNames: [
      { name: 'Byzantion', validFrom: -657, validUntil: 329 },
      { name: 'Konstantinoupolis', validFrom: 330, validUntil: 1453 },
      { name: 'Kostantiniyye / Istanbul', validFrom: 1453, validUntil: 2026 }
    ],
    coordinates: [41.008, 28.978],
    periods: [
      { polityId: 'byzantine_empire', validFrom: 330, validUntil: 1453, isPrimaryCapital: true },
      { polityId: 'ottoman_empire', validFrom: 1453, validUntil: 1922, isPrimaryCapital: true }
    ],
    significance: 'Guarding the Golden Horn and Bosphorus strait between Europe and Asia, the imperial capital of the Roman/Byzantine Empire for 1,123 years and the Ottoman Empire for 469 years.',
    relatedRulers: ['constantine_the_great', 'justinian_i', 'basil_ii', 'constantine_xi', 'mehmed_ii', 'suleiman_the_magnificent'],
    majorEvents: ['fall_of_constantinople', 'fourth_crusade_sack', 'hagia_sophia_consecration'],
    sourceIds: ['oxford_byzantine_dict', 'chalcraft_middle_east']
  },

  'changan': {
    id: 'changan',
    name: 'Chang\'an (Xi\'an)',
    ancientNames: [
      { name: 'Chang\'an', validFrom: -201, validUntil: 907 },
      { name: 'Xi\'an', validFrom: 1369, validUntil: 2026 }
    ],
    coordinates: [34.265, 108.954],
    periods: [
      { polityId: 'han_dynasty', validFrom: -201, validUntil: 9, isPrimaryCapital: true },
      { polityId: 'tang_dynasty', validFrom: 618, validUntil: 904, isPrimaryCapital: true }
    ],
    significance: 'Eastern terminus of the Silk Road and the most populous metropolitan grid city in the medieval world during the Tang Dynasty, housing over a million citizens within its massive walls.',
    relatedRulers: ['emperor_gaozu_han', 'emperor_wu_han', 'emperor_taizong_tang', 'wu_zetian'],
    majorEvents: ['opening_silk_road', 'an_lushan_rebellion'],
    sourceIds: ['sima_qian_shiji', 'seshat_cliopatria']
  },

  'karakorum': {
    id: 'karakorum',
    name: 'Karakorum (Kharkhorin)',
    ancientNames: [
      { name: 'Qaraqorum', validFrom: 1220, validUntil: 1388 }
    ],
    coordinates: [47.197, 102.842],
    periods: [
      { polityId: 'mongol_empire', validFrom: 1220, validUntil: 1264, isPrimaryCapital: true }
    ],
    significance: 'Founded by Genghis Khan in the Orkhon Valley as supply base and fortified by Ögedei Khan with the silver fountain crafted by Parisian goldsmith Guillaume Bouchier, visited by envoys from France, Rome, and Song China.',
    relatedRulers: ['genghis_khan', 'ogedei_khan', 'mongke_khan'],
    majorEvents: ['kurultai_1206', 'great_khan_elections'],
    sourceIds: ['secret_history_mongols', 'seshat_cliopatria']
  },

  'baghdad': {
    id: 'baghdad',
    name: 'Baghdad (Madinat al-Salam)',
    ancientNames: [
      { name: 'Madinat al-Salam (City of Peace)', validFrom: 762, validUntil: 1258 },
      { name: 'Baghdad', validFrom: 1258, validUntil: 2026 }
    ],
    coordinates: [33.315, 44.366],
    periods: [
      { polityId: 'abbasid_caliphate', validFrom: 762, validUntil: 1258, isPrimaryCapital: true }
    ],
    significance: 'Founded in 762 CE by Caliph al-Mansur on a circular geometric blueprint, Baghdad housed the famous Bayt al-Hikma (House of Wisdom) and was the preeminent intellectual capital of the Islamic Golden Age.',
    relatedRulers: ['al_mansur', 'harun_al_rashid', 'al_mamun'],
    majorEvents: ['founding_of_baghdad', 'siege_of_baghdad_1258'],
    sourceIds: ['cambridge_medieval_hist', 'seshat_cliopatria']
  },

  'persepolis': {
    id: 'persepolis',
    name: 'Persepolis (Takht-e Jamshid)',
    ancientNames: [
      { name: 'Pārsa', validFrom: -517, validUntil: -329 }
    ],
    coordinates: [29.935, 52.891],
    periods: [
      { polityId: 'achaemenid', validFrom: -517, validUntil: -329, isPrimaryCapital: true }
    ],
    significance: 'The ceremonial jewel of the Achaemenid Empire begun by Darius the Great, celebrated for the Apadana Palace bas-reliefs showing the twenty-three tributary nations bearing gifts for Nowruz.',
    relatedRulers: ['darius_i', 'xerxes_i', 'darius_iii'],
    majorEvents: ['burning_of_persepolis'],
    sourceIds: ['cambridge_ancient_hist']
  },

  'pataliputra': {
    id: 'pataliputra',
    name: 'Pataliputra (Patna)',
    ancientNames: [
      { name: 'Pataliputra', validFrom: -489, validUntil: 600 }
    ],
    coordinates: [25.612, 85.144],
    periods: [
      { polityId: 'maurya_empire', validFrom: -321, validUntil: -184, isPrimaryCapital: true }
    ],
    significance: 'Described by Greek ambassador Megasthenes as Palibothra, surrounded by a timber palisade with 570 towers and 64 gates at the confluence of the Ganges and Son rivers.',
    relatedRulers: ['chandragupta_maurya', 'ashoka_the_great'],
    majorEvents: ['third_buddhist_council', 'ashoka_edicts'],
    sourceIds: ['cambridge_ancient_hist', 'seshat_cliopatria']
  },

  'delhi': {
    id: 'delhi',
    name: 'Delhi (Shahjahanabad)',
    ancientNames: [
      { name: 'Indraprastha', validFrom: -1000, validUntil: 1100 },
      { name: 'Dilli', validFrom: 1206, validUntil: 1648 },
      { name: 'Shahjahanabad', validFrom: 1648, validUntil: 1857 }
    ],
    coordinates: [28.613, 77.209],
    periods: [
      { polityId: 'delhi_sultanate', validFrom: 1206, validUntil: 1526, isPrimaryCapital: true },
      { polityId: 'mughal_empire', validFrom: 1648, validUntil: 1857, isPrimaryCapital: true }
    ],
    significance: 'The imperial fulcrum of northern India, guarded by the Red Fort, Qutb Minar, and Jama Masjid, surviving dozens of dynastic transfers and foreign invasions.',
    relatedRulers: ['akbar_the_great', 'shah_jahan', 'aurangzeb'],
    majorEvents: ['construction_red_fort', 'first_battle_of_panipat'],
    sourceIds: ['seshat_cliopatria', 'britannica_academic']
  },

  'cusco': {
    id: 'cusco',
    name: 'Cusco (Qosqo)',
    ancientNames: [
      { name: 'Qosqo (Navel of the World)', validFrom: 1200, validUntil: 1533 }
    ],
    coordinates: [-13.531, -71.967],
    periods: [
      { polityId: 'inca_empire', validFrom: 1438, validUntil: 1533, isPrimaryCapital: true }
    ],
    significance: 'Designed by Emperor Pachacuti in the anatomical shape of a puma, with Sacsayhuamán forming the head and the golden sun temple Coricancha at its sacred center.',
    relatedRulers: ['pachacuti_inca', 'huayna_capac', 'atahualpa'],
    majorEvents: ['qhapaq_nan_road_completion'],
    sourceIds: ['britannica_academic']
  },

  'tenochtitlan': {
    id: 'tenochtitlan',
    name: 'Tenochtitlan (Mexico City)',
    ancientNames: [
      { name: 'Mēxihco-Tenōchtitlan', validFrom: 1325, validUntil: 1521 }
    ],
    coordinates: [19.432, -99.133],
    periods: [
      { polityId: 'aztec_empire', validFrom: 1428, validUntil: 1521, isPrimaryCapital: true }
    ],
    significance: 'An awe-inspiring lake city founded where an eagle perched on a cactus devoured a serpent, linked by three grand causeways and fed by floating chinampa agriculture.',
    relatedRulers: ['moctezuma_i', 'moctezuma_ii', 'cuauhtemoc'],
    majorEvents: ['siege_of_tenochtitlan_1521'],
    sourceIds: ['britannica_academic']
  },

  'paris': {
    id: 'paris',
    name: 'Paris',
    ancientNames: [
      { name: 'Lutetia', validFrom: -52, validUntil: 360 },
      { name: 'Paris', validFrom: 508, validUntil: 2026 }
    ],
    coordinates: [48.856, 2.352],
    periods: [
      { polityId: 'kingdom_of_france', validFrom: 987, validUntil: 1792, isPrimaryCapital: true },
      { polityId: 'napoleonic_france', validFrom: 1804, validUntil: 1815, isPrimaryCapital: true }
    ],
    significance: 'The cultural and political engine of France, radiant capital of the Enlightenment, French Revolution, and Napoleonic Europe.',
    relatedRulers: ['louis_xiv', 'napoleon_bonaparte'],
    majorEvents: ['french_revolution_1789', 'coronation_of_napoleon'],
    sourceIds: ['britannica_academic']
  },

  'london': {
    id: 'london',
    name: 'London',
    ancientNames: [
      { name: 'Londinium', validFrom: 47, validUntil: 410 },
      { name: 'Lundenwic / London', validFrom: 600, validUntil: 2026 }
    ],
    coordinates: [51.507, -0.127],
    periods: [
      { polityId: 'british_empire', validFrom: 1600, validUntil: 1997, isPrimaryCapital: true }
    ],
    significance: 'The maritime trading capital and legislative heart of the British Empire, financial center of the Industrial Revolution and site of Westminster Parliament.',
    relatedRulers: ['elizabeth_i', 'george_iii', 'queen_victoria'],
    majorEvents: ['industrial_revolution', 'great_fire_of_london'],
    sourceIds: ['britannica_academic']
  }
};
