import { PolityTerritory } from '../types';

export const POLITY_TERRITORIES: PolityTerritory[] = [
  // ==========================================
  // ERA: 500 BCE (astroYear: -499)
  // ==========================================
  {
    id: 'achaemenid_500bce',
    polityId: 'achaemenid',
    validFrom: -550,
    validUntil: -334,
    controlType: 'core',
    certainty: 'well_established',
    labelPosition: [32.0, 53.0],
    geometry: {
      type: 'Polygon',
      coordinates: [[
        [26.0, 41.5], [30.5, 41.2], [38.0, 41.0], [44.0, 42.0], [50.0, 42.5], 
        [58.0, 42.0], [67.0, 40.0], [72.0, 36.5], [74.0, 32.0], [70.0, 26.0], 
        [65.0, 24.5], [58.0, 25.0], [50.0, 28.0], [48.0, 30.0], [44.0, 30.5], 
        [38.0, 28.5], [34.0, 28.0], [31.5, 29.5], [29.0, 31.0], [27.0, 31.5], 
        [28.0, 36.5], [26.0, 38.5], [26.0, 41.5]
      ]]
    },
    sourceIds: ['cambridge_ancient_hist', 'seshat_cliopatria'],
    notes: 'Achaemenid Empire under Darius I at its greatest administrative expanse.'
  },
  {
    id: 'achaemenid_egypt_500bce',
    polityId: 'achaemenid',
    validFrom: -525,
    validUntil: -404,
    controlType: 'core',
    certainty: 'well_established',
    labelPosition: [27.0, 30.0],
    geometry: {
      type: 'Polygon',
      coordinates: [[
        [29.0, 31.5], [33.5, 31.2], [34.0, 28.0], [33.0, 24.0], [31.5, 22.0], 
        [28.5, 22.0], [27.0, 26.0], [28.0, 30.0], [29.0, 31.5]
      ]]
    },
    sourceIds: ['cambridge_ancient_hist'],
    notes: 'Egyptian satrapy (Mudraya) annexed by Cambyses II.'
  },

  // ==========================================
  // ERA: 331 BCE (astroYear: -330)
  // ==========================================
  {
    id: 'macedon_331bce',
    polityId: 'macedon',
    validFrom: -334,
    validUntil: -323,
    controlType: 'core',
    certainty: 'well_established',
    labelPosition: [34.0, 45.0],
    geometry: {
      type: 'Polygon',
      coordinates: [[
        [21.0, 41.0], [26.0, 41.5], [32.0, 41.0], [38.0, 41.0], [44.0, 41.5], 
        [48.0, 39.0], [52.0, 36.5], [58.0, 36.0], [65.0, 37.0], [71.0, 35.5], 
        [74.0, 32.5], [71.0, 28.0], [66.0, 25.0], [58.0, 25.5], [51.0, 29.0], 
        [47.0, 30.5], [44.0, 31.0], [36.0, 32.0], [33.0, 31.0], [30.0, 31.5], 
        [29.0, 27.0], [32.0, 24.0], [34.0, 28.0], [35.5, 33.5], [30.0, 36.5], 
        [26.0, 38.0], [23.5, 37.5], [21.5, 38.5], [21.0, 41.0]
      ]]
    },
    sourceIds: ['arrian_anabasis', 'cambridge_ancient_hist'],
    notes: 'Macedonian Empire of Alexander the Great following victory at Gaugamela.'
  },
  {
    id: 'maurya_331bce',
    polityId: 'maurya_empire',
    validFrom: -322,
    validUntil: -185,
    controlType: 'core',
    certainty: 'well_established',
    labelPosition: [24.0, 80.0],
    geometry: {
      type: 'Polygon',
      coordinates: [[
        [68.0, 33.0], [74.0, 34.0], [80.0, 30.0], [88.0, 27.0], [92.0, 24.0], 
        [88.0, 21.0], [82.0, 16.0], [77.0, 12.0], [75.0, 14.0], [73.0, 19.0], 
        [70.0, 23.0], [67.0, 26.0], [68.0, 33.0]
      ]]
    },
    sourceIds: ['cambridge_ancient_hist', 'seshat_cliopatria'],
    notes: 'Maurya Empire under Chandragupta and Ashoka the Great.'
  },

  // ==========================================
  // ERA: 1 CE (astroYear: 1)
  // ==========================================
  {
    id: 'roman_empire_1ce',
    polityId: 'roman_empire',
    validFrom: -27,
    validUntil: 395,
    controlType: 'core',
    certainty: 'well_established',
    labelPosition: [41.0, 14.0],
    geometry: {
      type: 'Polygon',
      coordinates: [[
        [-8.5, 42.5], [-1.0, 46.0], [5.0, 49.5], [7.5, 51.0], [12.0, 48.0], 
        [16.0, 48.0], [20.0, 45.0], [26.0, 44.0], [30.0, 43.0], [35.0, 41.5], 
        [41.0, 40.5], [42.0, 37.0], [37.0, 34.0], [35.5, 32.0], [32.0, 31.0], 
        [32.5, 25.0], [29.5, 23.0], [28.0, 28.0], [24.0, 31.5], [18.0, 30.5], 
        [10.0, 34.0], [2.0, 35.5], [-5.0, 35.5], [-9.5, 37.0], [-8.5, 42.5]
      ]]
    },
    sourceIds: ['cambridge_ancient_hist', 'seshat_cliopatria'],
    notes: 'Roman Empire at the dawn of the Principate under Augustus.'
  },
  {
    id: 'han_dynasty_1ce',
    polityId: 'han_dynasty',
    validFrom: -202,
    validUntil: 220,
    controlType: 'core',
    certainty: 'well_established',
    labelPosition: [33.0, 110.0],
    geometry: {
      type: 'Polygon',
      coordinates: [[
        [98.0, 39.5], [105.0, 40.5], [115.0, 40.5], [122.0, 40.0], [122.0, 36.5], 
        [120.0, 32.0], [120.0, 27.0], [116.0, 22.5], [108.0, 20.5], [105.0, 22.0], 
        [102.0, 25.0], [100.0, 29.0], [102.0, 34.0], [98.0, 39.5]
      ]]
    },
    sourceIds: ['sima_qian_shiji', 'seshat_cliopatria'],
    notes: 'Han Dynasty core territories with early Silk Road Hexi corridor.'
  },
  {
    id: 'han_tarim_influence_1ce',
    polityId: 'han_dynasty',
    validFrom: -60,
    validUntil: 180,
    controlType: 'influence',
    certainty: 'approximate',
    labelPosition: [40.0, 85.0],
    geometry: {
      type: 'Polygon',
      coordinates: [[
        [75.0, 38.0], [82.0, 41.0], [94.0, 43.0], [98.0, 39.5], [92.0, 37.0], 
        [83.0, 36.5], [75.0, 38.0]
      ]]
    },
    sourceIds: ['seshat_cliopatria'],
    notes: 'Protectorate of the Western Regions (Tarim Basin oasis city-states).'
  },

  // ==========================================
  // ERA: 476 CE (astroYear: 476)
  // ==========================================
  {
    id: 'byzantine_476ce',
    polityId: 'byzantine_empire',
    validFrom: 395,
    validUntil: 600,
    controlType: 'core',
    certainty: 'well_established',
    labelPosition: [37.0, 29.0],
    geometry: {
      type: 'Polygon',
      coordinates: [[
        [19.0, 41.5], [23.0, 42.0], [28.0, 42.0], [33.0, 41.5], [40.0, 41.0], 
        [42.0, 37.5], [37.0, 34.5], [35.5, 32.0], [32.5, 31.0], [32.0, 24.0], 
        [28.0, 23.0], [26.0, 31.0], [23.0, 32.0], [20.0, 37.0], [19.0, 41.5]
      ]]
    },
    sourceIds: ['oxford_byzantine_dict', 'cambridge_medieval_hist'],
    notes: 'Eastern Roman / Byzantine Empire surviving the collapse of the Western half.'
  },
  {
    id: 'western_rome_remnant_476ce',
    polityId: 'roman_empire',
    validFrom: 450,
    validUntil: 476,
    controlType: 'core',
    certainty: 'approximate',
    labelPosition: [43.5, 12.0],
    geometry: {
      type: 'Polygon',
      coordinates: [[
        [7.0, 45.0], [11.0, 46.5], [14.0, 46.0], [16.0, 44.0], [15.5, 41.0], 
        [16.0, 38.0], [14.0, 37.0], [11.5, 41.0], [9.0, 44.0], [7.0, 45.0]
      ]]
    },
    sourceIds: ['cambridge_medieval_hist'],
    notes: 'Final Western Roman remnant territory under Romulus Augustulus prior to Odoacer\'s coup.'
  },

  // ==========================================
  // ERA: 622 CE (astroYear: 622)
  // ==========================================
  {
    id: 'byzantine_622ce',
    polityId: 'byzantine_empire',
    validFrom: 602,
    validUntil: 636,
    controlType: 'core',
    certainty: 'well_established',
    labelPosition: [39.0, 28.0],
    geometry: {
      type: 'Polygon',
      coordinates: [[
        [20.0, 39.0], [24.0, 41.5], [29.0, 41.5], [36.0, 41.5], [40.0, 41.0], 
        [37.0, 37.0], [32.0, 36.0], [27.0, 37.0], [24.0, 36.0], [20.0, 39.0]
      ]]
    },
    sourceIds: ['oxford_byzantine_dict'],
    notes: 'Byzantine Empire under Heraclius during the cataclysmic Byzantine-Sasanian War.'
  },

  // ==========================================
  // ERA: 750 CE (astroYear: 750)
  // ==========================================
  {
    id: 'abbasid_750ce',
    polityId: 'abbasid_caliphate',
    validFrom: 750,
    validUntil: 945,
    controlType: 'core',
    certainty: 'well_established',
    labelPosition: [31.0, 45.0],
    geometry: {
      type: 'Polygon',
      coordinates: [[
        [10.0, 35.0], [16.0, 32.0], [24.0, 31.5], [31.0, 31.0], [36.0, 35.0], 
        [43.0, 37.0], [50.0, 38.5], [58.0, 38.0], [67.0, 40.0], [72.0, 37.0], 
        [70.0, 30.0], [68.0, 25.0], [56.0, 23.0], [50.0, 18.0], [44.0, 13.0], 
        [40.0, 18.0], [35.0, 25.0], [32.0, 29.0], [28.0, 24.0], [15.0, 26.0], 
        [10.0, 32.0], [10.0, 35.0]
      ]]
    },
    sourceIds: ['cambridge_medieval_hist', 'seshat_cliopatria'],
    notes: 'Abbasid Caliphate at its height following the overthrow of the Umayyads.'
  },
  {
    id: 'tang_dynasty_750ce',
    polityId: 'tang_dynasty',
    validFrom: 626,
    validUntil: 755,
    controlType: 'core',
    certainty: 'well_established',
    labelPosition: [34.0, 107.0],
    geometry: {
      type: 'Polygon',
      coordinates: [[
        [80.0, 42.0], [90.0, 44.0], [105.0, 43.0], [116.0, 41.0], [122.0, 40.0], 
        [122.0, 32.0], [118.0, 24.0], [108.0, 21.0], [104.0, 23.0], [101.0, 28.0], 
        [98.0, 34.0], [88.0, 38.0], [80.0, 42.0]
      ]]
    },
    sourceIds: ['seshat_cliopatria'],
    notes: 'Tang Empire under Xuanzong prior to the catastrophic An Lushan Rebellion.'
  },

  // ==========================================
  // ERA: 1000 CE (astroYear: 1000)
  // ==========================================
  {
    id: 'byzantine_1000ce',
    polityId: 'byzantine_empire',
    validFrom: 976,
    validUntil: 1025,
    controlType: 'core',
    certainty: 'well_established',
    labelPosition: [39.0, 29.0],
    geometry: {
      type: 'Polygon',
      coordinates: [[
        [19.0, 42.0], [24.0, 44.0], [28.5, 44.0], [32.0, 42.0], [38.0, 41.5], 
        [43.0, 40.0], [40.0, 37.0], [36.0, 36.0], [30.0, 36.5], [26.0, 36.0], 
        [20.0, 37.5], [19.0, 42.0]
      ]]
    },
    sourceIds: ['oxford_byzantine_dict'],
    notes: 'Byzantine Empire at its apex under Emperor Basil II ("Bulgar-Slayer").'
  },
  {
    id: 'song_dynasty_1000ce',
    polityId: 'song_dynasty',
    validFrom: 960,
    validUntil: 1127,
    controlType: 'core',
    certainty: 'well_established',
    labelPosition: [31.0, 114.0],
    geometry: {
      type: 'Polygon',
      coordinates: [[
        [105.0, 36.0], [114.0, 37.0], [119.0, 35.0], [121.0, 31.0], [120.0, 25.0], 
        [116.0, 22.0], [109.0, 21.0], [105.0, 24.0], [102.0, 28.0], [105.0, 36.0]
      ]]
    },
    sourceIds: ['seshat_cliopatria'],
    notes: 'Northern Song Dynasty of China prior to the Jurchen invasion.'
  },

  // ==========================================
  // ERA: 1200 CE (astroYear: 1200)
  // ==========================================
  {
    id: 'mongol_tribes_1200ce',
    polityId: 'mongol_empire',
    validFrom: 1189,
    validUntil: 1206,
    controlType: 'core',
    certainty: 'approximate',
    labelPosition: [48.0, 110.0],
    geometry: {
      type: 'Polygon',
      coordinates: [[
        [100.0, 49.0], [108.0, 52.0], [118.0, 51.0], [118.0, 46.0], [108.0, 44.0], 
        [100.0, 45.0], [100.0, 49.0]
      ]]
    },
    sourceIds: ['secret_history_mongols'],
    notes: 'Mongol confederation under Temüjin consolidating the Onon-Kherlen steppes.'
  },
  {
    id: 'mongol_empire_1227ce',
    polityId: 'mongol_empire',
    validFrom: 1206,
    validUntil: 1260,
    controlType: 'core',
    certainty: 'well_established',
    labelPosition: [45.0, 85.0],
    geometry: {
      type: 'Polygon',
      coordinates: [[
        [46.0, 50.0], [60.0, 55.0], [80.0, 54.0], [105.0, 53.0], [122.0, 48.0], 
        [122.0, 37.0], [114.0, 34.0], [105.0, 33.0], [92.0, 34.0], [78.0, 34.0], 
        [68.0, 32.0], [54.0, 34.0], [48.0, 38.0], [44.0, 44.0], [46.0, 50.0]
      ]]
    },
    sourceIds: ['secret_history_mongols', 'seshat_cliopatria'],
    notes: 'Mongol Empire upon the death of Genghis Khan (1227 CE).'
  },

  // ==========================================
  // ERA: 1453 CE (astroYear: 1453)
  // ==========================================
  {
    id: 'ottoman_1453ce',
    polityId: 'ottoman_empire',
    validFrom: 1440,
    validUntil: 1512,
    controlType: 'core',
    certainty: 'well_established',
    labelPosition: [40.0, 27.0],
    geometry: {
      type: 'Polygon',
      coordinates: [[
        [20.0, 42.5], [24.0, 44.0], [28.0, 43.5], [35.0, 41.5], [38.0, 40.0], 
        [37.0, 37.0], [31.0, 36.5], [26.0, 37.0], [22.0, 38.0], [20.0, 42.5]
      ]]
    },
    sourceIds: ['chalcraft_middle_east', 'seshat_cliopatria'],
    notes: 'Ottoman Empire under Sultan Mehmed II surrounding Constantinople.'
  },
  {
    id: 'byzantine_remnant_1453ce',
    polityId: 'byzantine_empire',
    validFrom: 1448,
    validUntil: 1453,
    controlType: 'core',
    certainty: 'well_established',
    labelPosition: [41.0, 28.9],
    geometry: {
      type: 'Polygon',
      coordinates: [[
        [28.8, 41.1], [29.1, 41.1], [29.1, 40.9], [28.8, 40.9], [28.8, 41.1]
      ]]
    },
    sourceIds: ['oxford_byzantine_dict'],
    notes: 'Byzantine Empire reduced to the besieged walled enclave of Constantinople.'
  },
  {
    id: 'inca_1453ce',
    polityId: 'inca_empire',
    validFrom: 1438,
    validUntil: 1532,
    controlType: 'core',
    certainty: 'approximate',
    labelPosition: [-13.0, -73.0],
    geometry: {
      type: 'Polygon',
      coordinates: [[
        [-79.0, -2.0], [-76.0, -6.0], [-71.0, -13.0], [-66.0, -18.0], [-68.0, -23.0], 
        [-70.5, -20.0], [-73.0, -15.0], [-78.0, -8.0], [-80.5, -3.0], [-79.0, -2.0]
      ]]
    },
    sourceIds: ['britannica_academic', 'seshat_cliopatria'],
    notes: 'Inca Empire (Tawantinsuyu) expanding along the Andean cordillera.'
  },
  {
    id: 'aztec_1453ce',
    polityId: 'aztec_empire',
    validFrom: 1428,
    validUntil: 1521,
    controlType: 'core',
    certainty: 'approximate',
    labelPosition: [19.0, -99.0],
    geometry: {
      type: 'Polygon',
      coordinates: [[
        [-101.0, 20.5], [-97.5, 20.5], [-96.0, 18.5], [-98.0, 16.5], [-100.5, 17.5], 
        [-101.0, 20.5]
      ]]
    },
    sourceIds: ['britannica_academic'],
    notes: 'Aztec Triple Alliance controlling Central Mexico and tributary routes.'
  },

  // ==========================================
  // ERA: 1600 CE (astroYear: 1600)
  // ==========================================
  {
    id: 'mughal_1600ce',
    polityId: 'mughal_empire',
    validFrom: 1556,
    validUntil: 1707,
    controlType: 'core',
    certainty: 'well_established',
    labelPosition: [25.0, 78.0],
    geometry: {
      type: 'Polygon',
      coordinates: [[
        [66.0, 33.0], [74.0, 35.0], [80.0, 31.0], [88.0, 27.0], [92.0, 24.0], 
        [88.0, 21.0], [82.0, 18.0], [76.0, 19.0], [72.0, 22.0], [68.0, 26.0], 
        [66.0, 33.0]
      ]]
    },
    sourceIds: ['seshat_cliopatria', 'britannica_academic'],
    notes: 'Mughal Empire under Akbar the Great governing northern and central India.'
  },

  // ==========================================
  // ERA: 1800 CE / Napoleonic (astroYear: 1805)
  // ==========================================
  {
    id: 'napoleonic_france_1805',
    polityId: 'napoleonic_france',
    validFrom: 1804,
    validUntil: 1814,
    controlType: 'core',
    certainty: 'well_established',
    labelPosition: [47.5, 3.5],
    geometry: {
      type: 'Polygon',
      coordinates: [[
        [-4.5, 48.5], [2.0, 51.0], [7.0, 51.5], [8.0, 48.5], [9.5, 45.0], 
        [12.0, 43.5], [10.0, 42.0], [7.5, 43.5], [3.0, 42.5], [-1.5, 43.5], 
        [-1.0, 46.5], [-4.5, 48.5]
      ]]
    },
    sourceIds: ['britannica_academic'],
    notes: 'First French Empire directly ruled departments.'
  },
  {
    id: 'napoleonic_rhine_influence_1805',
    polityId: 'napoleonic_france',
    validFrom: 1806,
    validUntil: 1813,
    controlType: 'influence',
    certainty: 'well_established',
    labelPosition: [50.0, 10.0],
    geometry: {
      type: 'Polygon',
      coordinates: [[
        [6.5, 51.0], [13.0, 54.0], [15.0, 51.0], [13.0, 47.5], [8.5, 48.0], 
        [6.5, 51.0]
      ]]
    },
    sourceIds: ['britannica_academic'],
    notes: 'Confederation of the Rhine (Napoleonic client states in Germany).'
  },
  {
    id: 'british_empire_1800',
    polityId: 'british_empire',
    validFrom: 1800,
    validUntil: 1947,
    controlType: 'core',
    certainty: 'well_established',
    labelPosition: [54.0, -2.5],
    geometry: {
      type: 'Polygon',
      coordinates: [[
        [-5.5, 50.0], [-1.0, 50.5], [1.5, 52.0], [0.0, 54.5], [-2.0, 58.5], 
        [-6.0, 58.5], [-6.0, 55.0], [-5.0, 52.0], [-5.5, 50.0]
      ]]
    },
    sourceIds: ['britannica_academic'],
    notes: 'United Kingdom of Great Britain and Ireland.'
  }
];
