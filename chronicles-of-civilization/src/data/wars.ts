import { War } from '../types';

export const WARS: Record<string, War> = {
  'greco_persian_wars': {
    id: 'greco_persian_wars',
    name: 'Greco-Persian Wars',
    alternativeNames: ['Persian Wars'],
    startDate: -498, // 499 BCE (Ionian Revolt)
    endDate: -448,   // 449 BCE (Peace of Callias)
    region: 'europe',
    combatants: [
      { polityId: 'achaemenid', side: 'side_a', role: 'primary_belligerent' },
      { polityId: 'macedon', side: 'side_b', role: 'primary_belligerent' }
    ],
    commanders: [
      { name: 'Darius I', polityId: 'achaemenid', side: 'side_a', rulerId: 'darius_i' },
      { name: 'Xerxes I', polityId: 'achaemenid', side: 'side_a' },
      { name: 'Miltiades', polityId: 'macedon', side: 'side_b' },
      { name: 'Themistocles', polityId: 'macedon', side: 'side_b' }
    ],
    causes: [
      {
        category: 'political',
        description: 'Athenian and Eretrian naval support for the Ionian Greek city-states rebelling against Achaemenid rule in Anatolia.'
      },
      {
        category: 'territorial',
        description: 'Achaemenid strategic aim to secure the Aegean frontier and bring mainland Greek poleis under Persian tribute.'
      }
    ],
    phases: [
      {
        phase: 1,
        title: 'First Persian Invasion & Marathon (492–490 BCE)',
        startYear: -491,
        endYear: -489,
        description: 'Darius I dispatched Datis and Artaphernes across the Aegean; Athenian and Plataean hoplites decisively defeated the landing force at Marathon.'
      },
      {
        phase: 2,
        title: 'Second Persian Invasion & Greek Counteroffensive (480–449 BCE)',
        startYear: -479,
        endYear: -448,
        description: 'Following Thermopylae, Greek victories at Salamis and Plataea ended Achaemenid expansion in mainland Greece.'
      }
    ],
    turningPoints: [
      'Battle of Marathon (490 BCE): Demonstrated that Greek hoplites could defeat an Achaemenid expeditionary army.',
      'Battle of Salamis (480 BCE): Shattered the Persian invasion fleet.'
    ],
    outcome: 'Decisive coalition victory by Athens, Sparta, and allied Greek city-states; Ionian cities gained autonomy.',
    consequences: 'Preserved independent Greek city-state institutions and ushered in the Classical Athenian Golden Age.',
    battleIds: ['battle_marathon'],
    sourceIds: ['cambridge_ancient_hist'],
    casualtiesEstimated: 'Tens of thousands across land and naval campaigns (classical Greek figures remain approximate).',
    casualtiesCertainty: 'Estimated; contemporary administrative archives from the Achaemenid side do not survive for battle totals.'
  },

  'alexander_campaigns': {
    id: 'alexander_campaigns',
    name: 'Campaigns of Alexander the Great',
    alternativeNames: ['Macedonian Conquest of the Persian Empire', 'Pan-Hellenic Asian Expedition'],
    startDate: -333, // 334 BCE
    endDate: -322,   // 323 BCE
    region: 'middle_east',
    combatants: [
      { polityId: 'macedon', side: 'side_a', role: 'primary_belligerent' },
      { polityId: 'achaemenid', side: 'side_b', role: 'primary_belligerent' }
    ],
    commanders: [
      { name: 'Alexander III of Macedon', polityId: 'macedon', side: 'side_a', rulerId: 'alexander_the_great' },
      { name: 'Parmenion', polityId: 'macedon', side: 'side_a' },
      { name: 'Darius III', polityId: 'achaemenid', side: 'side_b' },
      { name: 'Memnon of Rhodes', polityId: 'achaemenid', side: 'side_b' },
      { name: 'Bessus (Satrap of Bactria)', polityId: 'achaemenid', side: 'side_b' },
      { name: 'King Porus (Paurava)', polityId: 'maurya_empire', side: 'side_b' }
    ],
    causes: [
      {
        category: 'ideological',
        description: 'Pan-Hellenic ideological justification to avenge the Persian invasions of Greece (Xerxes\' sacking of Athens in 480 BCE).'
      },
      {
        category: 'economic',
        description: 'Macedonian crown was deeply indebted following Philip II\'s military buildup; Persian imperial treasuries promised immense wealth.'
      },
      {
        category: 'strategic',
        description: 'Eliminating the Achaemenid naval fleet that continuously financed anti-Macedonian rebellions in Greek city-states.'
      }
    ],
    phases: [
      {
        phase: 1,
        title: 'Anatolian Beachhead & Granicus (334 BCE)',
        startYear: -333,
        endYear: -332,
        description: 'Alexander crossed the Hellespont with 32,000 infantry and 5,100 cavalry, winning the Battle of the Granicus River and liberating Ionian Greek cities along the Aegean.'
      },
      {
        phase: 2,
        title: 'Levantine Coast, Siege of Tyre & Egypt (333–331 BCE)',
        startYear: -332,
        endYear: -330,
        description: 'Defeated Darius III personally at Issus (333 BCE); subdued the eastern Mediterranean through the brutal 7-month siege of Tyre, and entered Egypt unopposed, founding Alexandria.'
      },
      {
        phase: 3,
        title: 'Heart of the Empire: Gaugamela & Fall of Persepolis (331–330 BCE)',
        startYear: -330,
        endYear: -329,
        description: 'Crossed the Euphrates and Tigris to win the decisive tactical masterpiece at Gaugamela. Entered Babylon and Susa peacefully, before looting and burning the ceremonial capital of Persepolis.'
      },
      {
        phase: 4,
        title: 'Bactrian Guerrilla War & Indian Expedition (329–325 BCE)',
        startYear: -328,
        endYear: -324,
        description: 'Pursued Bessus through Sogdiana and Bactria in harsh counter-insurgency warfare; married Roxana; invaded the Punjab, defeating Porus at the Hydaspes before his army mutinied at the Hyphasis River.'
      }
    ],
    turningPoints: [
      'Battle of Issus (333 BCE): Proved the Macedonian sarissa phalanx and Companion cavalry could shatter an imperial Persian army led in person by the Great King.',
      'Battle of Gaugamela (331 BCE): Broken Achaemenid royal authority, opening the heartlands of Mesopotamia and Iran.',
      'Army Mutiny at the Hyphasis River (326 BCE): Forced Alexander to halt eastward expansion and begin the perilous return march through Gedrosia.'
    ],
    outcome: 'Decisive Macedonian victory; total overthrow of the 220-year-old Achaemenid Persian Empire.',
    consequences: 'Spread of Hellenistic culture, language, and urban architecture across Southwest Asia and Egypt; establishment of the successor Diadochi kingdoms.',
    battleIds: ['battle_granicus', 'battle_issus', 'battle_gaugamela', 'battle_hydaspes'],
    sourceIds: ['arrian_anabasis', 'cambridge_ancient_hist'],
    casualtiesEstimated: 'Estimated 150,000–300,000 soldiers and civilians across all campaigns (ancient sources are prone to gross exaggeration).',
    casualtiesCertainty: 'Evidence uncertain; ancient casualty statistics cannot be independently verified and are heavily biased toward victorious Greek counts.',
    campaignMapVectors: [
      {
        label: 'Granicus to Issus Route (334–333 BCE)',
        points: [[40.76, 22.52], [40.22, 27.24], [38.42, 27.14], [36.85, 30.70], [36.58, 36.17]]
      },
      {
        label: 'Tyre to Egypt & Alexandria (332 BCE)',
        points: [[36.58, 36.17], [33.27, 35.20], [31.50, 34.46], [31.20, 29.91], [29.20, 25.51], [30.04, 31.23]]
      },
      {
        label: 'Mesopotamia & Gaugamela March (331 BCE)',
        points: [[30.04, 31.23], [33.51, 36.29], [36.36, 43.15], [32.53, 44.42], [32.19, 48.24], [29.93, 52.89]]
      },
      {
        label: 'Central Asia & Indus Valley (330–325 BCE)',
        points: [[29.93, 52.89], [34.34, 62.20], [39.65, 66.97], [34.52, 69.17], [32.65, 73.65], [24.86, 67.01], [32.53, 44.42]]
      }
    ]
  },

  'byzantine_ottoman_wars': {
    id: 'byzantine_ottoman_wars',
    name: 'Byzantine–Ottoman Wars',
    alternativeNames: ['Ottoman Conquest of the Byzantine Empire'],
    startDate: 1265,
    endDate: 1453,
    region: 'middle_east',
    combatants: [
      { polityId: 'ottoman_empire', side: 'side_a', role: 'primary_belligerent' },
      { polityId: 'byzantine_empire', side: 'side_b', role: 'primary_belligerent' }
    ],
    commanders: [
      { name: 'Osman I', polityId: 'ottoman_empire', side: 'side_a' },
      { name: 'Orhan', polityId: 'ottoman_empire', side: 'side_a' },
      { name: 'Murad I', polityId: 'ottoman_empire', side: 'side_a' },
      { name: 'Mehmed II', polityId: 'ottoman_empire', side: 'side_a', rulerId: 'mehmed_ii' },
      { name: 'Michael VIII Palaiologos', polityId: 'byzantine_empire', side: 'side_b' },
      { name: 'Constantine XI Palaiologos', polityId: 'byzantine_empire', side: 'side_b' },
      { name: 'Giovanni Giustiniani Longo', polityId: 'byzantine_empire', side: 'side_b' }
    ],
    causes: [
      {
        category: 'territorial',
        description: 'Byzantine weakness after the devastating Fourth Crusade sack (1204 CE) left Anatolian frontiers underfunded and vulnerable.'
      },
      {
        category: 'ideological',
        description: 'Ghazi ideology of frontier expansion and the prophetic Islamic tradition regarding the conquest of Constantinople.'
      },
      {
        category: 'strategic',
        description: 'The possession of Constantinople was necessary to unite Ottoman possessions in the Balkans with those in Anatolia.'
      }
    ],
    phases: [
      {
        phase: 1,
        title: 'Loss of Byzantine Bithynia (1265–1337)',
        startYear: 1265,
        endYear: 1337,
        description: 'Osman I defeated Byzantine forces at Bapheus (1302); Bursa fell in 1326 and Nicaea in 1331, eliminating Byzantine rule in Asia Minor.'
      },
      {
        phase: 2,
        title: 'Ottoman Crossing into Europe (1354–1402)',
        startYear: 1354,
        endYear: 1402,
        description: 'Süleyman Pasha seized Gallipoli in 1354 following an earthquake; Ottomans rapidly conquered Thrace, moved capital to Adrianople (Edirne), encircling Constantinople.'
      },
      {
        phase: 3,
        title: 'Timurid Interregnum & Respite (1402–1422)',
        startYear: 1402,
        endYear: 1422,
        description: 'Timur crushed Sultan Bayezid I at the Battle of Ankara (1402), triggering an Ottoman civil war that temporarily saved Constantinople for half a century.'
      },
      {
        phase: 4,
        title: 'The Final Siege & Fall of Constantinople (1453)',
        startYear: 1453,
        endYear: 1453,
        description: '21-year-old Sultan Mehmed II deployed giant super-cannons (designed by Orban), rolled ships overland into the Golden Horn, and breached the Theodosian Walls on May 29, 1453.'
      }
    ],
    turningPoints: [
      'Fall of Gallipoli (1354): Provided the Ottomans their first permanent foothold on European soil.',
      'Battle of the Maritsa (1371) & Kosovo (1389): Destroyed Balkan Christian resistance, leaving Byzantium an isolated enclave.',
      'Breach of the St. Romanus Gate (May 29, 1453): Ended 1,123 years of Roman imperial rule in Constantinople.'
    ],
    outcome: 'Decisive Ottoman victory; destruction of the Byzantine Empire and establishment of Istanbul as the new Ottoman imperial capital.',
    consequences: 'Mass migration of Greek scholars and classical manuscripts to Italy accelerating the Renaissance; European quest for alternative sea routes to India/Asia.',
    battleIds: ['battle_varna', 'fall_of_constantinople_1453'],
    sourceIds: ['oxford_byzantine_dict', 'chalcraft_middle_east', 'cambridge_medieval_hist'],
    casualtiesEstimated: 'Documented military losses and civilian casualties: approximately 100,000–250,000 over the two-century conflict.',
    casualtiesCertainty: 'Approximate historical reconstruction based on Byzantine and Ottoman chronicles.',
    campaignMapVectors: [
      {
        label: 'Advance through Thrace to Constantinople',
        points: [[41.67, 26.55], [41.35, 27.50], [41.01, 28.98]]
      }
    ]
  },

  'napoleonic_wars': {
    id: 'napoleonic_wars',
    name: 'The Napoleonic Wars',
    alternativeNames: ['Coalition Wars', 'Napoleonic Era Conflicts'],
    startDate: 1803,
    endDate: 1815,
    region: 'europe',
    combatants: [
      { polityId: 'napoleonic_france', side: 'side_a', role: 'primary_belligerent' },
      { polityId: 'british_empire', side: 'side_b', role: 'primary_belligerent' }
    ],
    commanders: [
      { name: 'Napoleon Bonaparte', polityId: 'napoleonic_france', side: 'side_a', rulerId: 'napoleon_bonaparte' },
      { name: 'Louis-Alexandre Berthier', polityId: 'napoleonic_france', side: 'side_a' },
      { name: 'Michel Ney', polityId: 'napoleonic_france', side: 'side_a' },
      { name: 'Horatio Nelson', polityId: 'british_empire', side: 'side_b' },
      { name: 'Arthur Wellesley, Duke of Wellington', polityId: 'british_empire', side: 'side_b' },
      { name: 'Mikhail Kutuzov', polityId: 'british_empire', side: 'side_b' },
      { name: 'Gebhard Leberecht von Blücher', polityId: 'british_empire', side: 'side_b' }
    ],
    causes: [
      {
        category: 'ideological',
        description: 'Monarchical European powers sought to extinguish the revolutionary principles of popular sovereignty and liberalism emanating from France.'
      },
      {
        category: 'economic',
        description: 'Britain\'s commercial naval dominance collided with France\'s Continental System embargo designed to bankrupt British manufacturing.'
      },
      {
        category: 'territorial',
        description: 'Napoleon\'s territorial redesign of Germany, Italy, and the Low Countries dismantled the traditional European balance of power.'
      }
    ],
    phases: [
      {
        phase: 1,
        title: 'War of the Third & Fourth Coalitions: Austerlitz & Jena (1805–1807)',
        startYear: 1805,
        endYear: 1807,
        description: 'Nelson destroyed the Franco-Spanish fleet at Trafalgar; Napoleon shattered Austria and Russia at Austerlitz, crushed Prussia at Jena-Auerstedt, and signed the Treaty of Tilsit.'
      },
      {
        phase: 2,
        title: 'Peninsular War: The Spanish Ulcer (1808–1814)',
        startYear: 1808,
        endYear: 1814,
        description: 'French invasion of Iberia ignited ferocious Spanish guerrilla resistance supported by Wellington\'s British army, tying down 300,000 elite French troops.'
      },
      {
        phase: 3,
        title: 'Invasion of Russia & War of the Sixth Coalition (1812–1814)',
        startYear: 1812,
        endYear: 1814,
        description: 'Napoleon entered Russia with 600,000 troops; after the bloody stalemate of Borodino and the burning of Moscow, catastrophic winter retreat destroyed the Grande Armée. Crushed at Leipzig (1813).'
      },
      {
        phase: 4,
        title: 'The Hundred Days & Waterloo (1815)',
        startYear: 1815,
        endYear: 1815,
        description: 'Napoleon escaped exile from Elba, rallying France for 100 days until decisive defeat by Wellington and Blücher at Waterloo on June 18, 1815.'
      }
    ],
    turningPoints: [
      'Battle of Trafalgar (1805): Confirmed British Royal Navy total command of the oceans, preventing invasion of Britain.',
      'Battle of Austerlitz (1805): The masterpiece of tactical deception, dissolving the Holy Roman Empire.',
      'Catastrophic Retreat from Moscow (1812): Lost 500,000 veterans, decisively swinging the military balance to the Coalition.',
      'Battle of Waterloo (1815): Final military downfall of Napoleon.'
    ],
    outcome: 'Decisive Coalition victory; restoration of the Bourbon monarchy and reorganization of Europe at the Congress of Vienna.',
    consequences: 'Concert of Europe balance-of-power system, dissolution of Holy Roman Empire, explosion of nationalism across Germany and Italy.',
    battleIds: ['battle_austerlitz', 'battle_trafalgar', 'battle_borodino', 'battle_leipzig', 'battle_waterloo'],
    sourceIds: ['britannica_academic', 'seshat_cliopatria'],
    casualtiesEstimated: 'Estimated 3,500,000 to 6,000,000 total military and civilian deaths across Europe.',
    casualtiesCertainty: 'Generally accepted historical casualty range synthesized from European demographic registries.',
    campaignMapVectors: [
      {
        label: 'Austerlitz Campaign Route (1805)',
        points: [[48.57, 7.75], [48.40, 9.99], [48.13, 11.58], [48.20, 16.37], [49.13, 16.76]]
      },
      {
        label: 'Russian Campaign Axis (1812)',
        points: [[54.68, 25.27], [55.19, 30.20], [54.78, 32.05], [55.51, 35.82], [55.75, 37.61]]
      },
      {
        label: 'Waterloo Campaign (1815)',
        points: [[48.85, 2.35], [50.41, 4.44], [50.68, 4.41]]
      }
    ]
  },

  'mongol_conquests': {
    id: 'mongol_conquests',
    name: 'Mongol Invasions and Conquests',
    alternativeNames: ['Expansion of the Great Mongol State', 'Pax Mongolica Conflicts'],
    startDate: 1206,
    endDate: 1294,
    region: 'central_asia',
    combatants: [
      { polityId: 'mongol_empire', side: 'side_a', role: 'primary_belligerent' },
      { polityId: 'abbasid_caliphate', side: 'side_b', role: 'primary_belligerent' }
    ],
    commanders: [
      { name: 'Genghis Khan', polityId: 'mongol_empire', side: 'side_a', rulerId: 'genghis_khan' },
      { name: 'Subutai Bahadur', polityId: 'mongol_empire', side: 'side_a' },
      { name: 'Jebe Noyan', polityId: 'mongol_empire', side: 'side_a' },
      { name: 'Batu Khan', polityId: 'mongol_empire', side: 'side_a' },
      { name: 'Hulagu Khan', polityId: 'mongol_empire', side: 'side_a' },
      { name: 'Caliph al-Musta\'sim', polityId: 'abbasid_caliphate', side: 'side_b' },
      { name: 'Qutuz (Mamluk Sultan)', polityId: 'abbasid_caliphate', side: 'side_b' }
    ],
    causes: [
      {
        category: 'economic',
        description: 'Steppe nomad dependency on trade with agrarian empires; retaliation when Khwarazmian governor executed Mongol trade caravans at Otrar.'
      },
      {
        category: 'ideological',
        description: 'Tengri mandate: Genghis Khan believed the Eternal Sky granted him and his descendants universal sovereignty over the world.'
      },
      {
        category: 'strategic',
        description: 'Elimination of all rival steppe federations and sedentary kingdoms capable of sheltering dissident nomad factions.'
      }
    ],
    phases: [
      {
        phase: 1,
        title: 'Northern China & Western Xia (1207–1215)',
        startYear: 1207,
        endYear: 1215,
        description: 'Subjugated Western Xia; breached the Great Wall to defeat the Jurchen Jin dynasty at Yehuling, capturing Zhongdu (Beijing) in 1215.'
      },
      {
        phase: 2,
        title: 'Destruction of Khwarazm (1219–1221)',
        startYear: 1219,
        endYear: 1221,
        description: 'Retaliatory blitzkrieg across Transoxiana and Persia; Bukhara, Samarkand, and Nishapur razed; Shah Muhammad fled and died in exile.'
      },
      {
        phase: 3,
        title: 'Subutai\'s European Reconnaissance & Invasion (1223–1242)',
        startYear: 1223,
        endYear: 1242,
        description: 'Subutai circumnavigated the Caspian Sea, crushing the Rus\' at Kalka River; returned in 1237 under Batu to destroy Kiev, Ryazan, and shatter Polish and Hungarian armies simultaneously at Legnica and Mohi (1241).'
      },
      {
        phase: 4,
        title: 'Fall of Baghdad & Southern Song Conquest (1258–1279)',
        startYear: 1258,
        endYear: 1279,
        description: 'Hulagu destroyed the Abbasid Caliphate in 1258; halted by Mamluks at Ain Jalut (1260). Kublai Khan completed the arduous conquest of Southern Song in 1279, establishing the Yuan Dynasty.'
      }
    ],
    turningPoints: [
      'Battle of Yehuling (1211): Shattered the elite Jin army, exposing northern China.',
      'Battle of the Kalka River (1223): Demonstrated total tactical superiority of nomadic mounted archery over fragmented medieval European chivalry.',
      'Siege of Baghdad (1258): Extinguished the 500-year Abbasid Caliphate.',
      'Battle of Ain Jalut (1260): First permanent tactical defeat halting Mongol westward advance into the Levant and Egypt.'
    ],
    outcome: 'Mongol triumph across Eurasia; creation of four vast khanates operating within the Pax Mongolica trade zone.',
    consequences: 'Spread of paper money, gunpowder, printing technology, and pandemic pathogens (the Black Death); devastating demographic collapse in Persia and northern China.',
    battleIds: ['battle_zhongdu', 'battle_kalka_river', 'siege_baghdad_1258', 'battle_ain_jalut'],
    sourceIds: ['secret_history_mongols', 'seshat_cliopatria'],
    casualtiesEstimated: 'Estimated 20,000,000 to 40,000,000 across Eurasia from direct military action, sieges, famine, and displacement.',
    casualtiesCertainty: 'Approximate historical consensus from historical demography (Broadberry, Maddison); local chroniclers frequently multiplied casualties tenfold.',
    campaignMapVectors: [
      {
        label: 'Khwarazmian Campaign (1219–1221)',
        points: [[47.19, 102.84], [43.65, 87.61], [42.87, 74.59], [42.84, 68.30], [39.65, 66.97], [36.21, 59.57]]
      },
      {
        label: 'Subutai Great Raid across Rus & Caucasus (1220–1223)',
        points: [[36.21, 59.57], [40.40, 49.86], [41.71, 44.78], [47.50, 40.00], [47.25, 37.50], [51.53, 46.00]]
      },
      {
        label: 'Invasion of Central Europe (1240–1241)',
        points: [[50.45, 30.52], [51.10, 17.03], [47.88, 20.92], [45.81, 15.98]]
      }
    ]
  },

  'world_war_one': {
    id: 'world_war_one',
    name: 'World War I',
    alternativeNames: ['First World War', 'Great War'],
    startDate: 1914,
    endDate: 1918,
    region: 'europe',
    combatants: [
      { polityId: 'british_empire', side: 'side_a', role: 'primary_belligerent' },
      { polityId: 'french_third_republic', side: 'side_a', role: 'primary_belligerent' },
      { polityId: 'german_empire', side: 'side_b', role: 'primary_belligerent' }
    ],
    commanders: [],
    causes: [{ category: 'strategic', description: 'Alliance commitments, imperial rivalries, militarization, and the July Crisis escalated into a general European war.' }],
    phases: [{ phase: 1, title: 'War on the Western Front', startYear: 1914, endYear: 1918, description: 'The Somme offensive was among the major Allied campaigns against German forces on the Western Front.' }],
    turningPoints: ['Battle of the Somme (1916): A major Allied offensive that failed to break through but imposed heavy losses on both sides.'],
    outcome: 'Allied victory; the German Empire and its allies were defeated.',
    consequences: 'The armistice of November 1918 ended the fighting, followed by the dissolution of several empires and major political changes in Europe.',
    battleIds: ['battle_somme'],
    sourceIds: ['britannica_academic']
  },

  'world_war_two': {
    id: 'world_war_two',
    name: 'World War II',
    alternativeNames: ['Second World War'],
    startDate: 1939,
    endDate: 1945,
    region: 'europe',
    combatants: [
      { polityId: 'united_states', side: 'side_a', role: 'primary_belligerent' },
      { polityId: 'united_kingdom', side: 'side_a', role: 'primary_belligerent' },
      { polityId: 'soviet_union', side: 'side_a', role: 'primary_belligerent' },
      { polityId: 'nazi_germany', side: 'side_b', role: 'primary_belligerent' },
      { polityId: 'empire_of_japan', side: 'side_b', role: 'primary_belligerent' }
    ],
    commanders: [],
    causes: [{ category: 'ideological', description: 'Axis expansionism and aggression led to a global war against the Allied coalition.' }],
    phases: [
      { phase: 1, title: 'Axis Expansion and Allied Counteroffensives', startYear: 1939, endYear: 1945, description: 'The battles of Midway, Stalingrad, and the Ardennes formed part of the wider Allied campaigns across the Pacific and Europe.' }
    ],
    turningPoints: [
      'Battle of Midway (1942): Checked Japanese expansion in the central Pacific.',
      'Battle of Stalingrad (1942-1943): Ended Germany\'s summer offensive and shifted initiative on the Eastern Front.',
      'Battle of the Bulge (1944-1945): Failed German offensive that depleted reserves on the Western Front.'
    ],
    outcome: 'Allied victory; Germany and Japan surrendered in 1945.',
    consequences: 'The war caused immense human and material losses, ended the Nazi and Japanese empires, and established the United States and Soviet Union as superpowers.',
    battleIds: ['battle_stalingrad', 'battle_midway', 'battle_of_the_bulge'],
    sourceIds: ['britannica_academic']
  },

  'gulf_war_1990_1991': {
    id: 'gulf_war_1990_1991',
    name: 'Gulf War (1990-1991)',
    alternativeNames: ['Persian Gulf War', 'Operation Desert Storm'],
    startDate: 1990,
    endDate: 1991,
    region: 'middle_east',
    combatants: [
      { polityId: 'united_states', side: 'side_a', role: 'primary_belligerent' },
      { polityId: 'united_kingdom', side: 'side_a', role: 'ally' },
      { polityId: 'republic_of_iraq', side: 'side_b', role: 'primary_belligerent' }
    ],
    commanders: [],
    causes: [{ category: 'territorial', description: 'Iraq invaded and annexed Kuwait in August 1990, prompting a United Nations-backed coalition campaign.' }],
    phases: [{ phase: 1, title: 'Air and Ground Campaign', startYear: 1991, endYear: 1991, description: 'Coalition forces conducted an air campaign followed by a ground offensive that drove Iraqi forces from Kuwait.' }],
    turningPoints: ['Battle of 73 Easting (February 1991): Coalition armored forces defeated Iraqi defensive units during the ground campaign.'],
    outcome: 'Coalition victory; Iraqi forces were expelled from Kuwait.',
    consequences: 'Kuwait was restored as an independent state; Iraq remained under sanctions and no-fly zones after the ceasefire.',
    battleIds: ['battle_73_easting'],
    sourceIds: ['us_army_jayhawk', 'britannica_academic']
  },

  'iraq_war_2003_2011': {
    id: 'iraq_war_2003_2011',
    name: 'Iraq War (2003-2011)',
    alternativeNames: ['2003 Invasion of Iraq', 'Second Gulf War'],
    startDate: 2003,
    endDate: 2011,
    region: 'middle_east',
    combatants: [
      { polityId: 'united_states', side: 'side_a', role: 'primary_belligerent' },
      { polityId: 'united_kingdom', side: 'side_a', role: 'ally' },
      { polityId: 'republic_of_iraq', side: 'side_b', role: 'primary_belligerent' }
    ],
    commanders: [],
    causes: [{ category: 'strategic', description: 'A U.S.-led coalition invaded Iraq in March 2003; the stated rationale and legal basis remain disputed.' }],
    phases: [{ phase: 1, title: 'Invasion and Capture of Baghdad', startYear: 2003, endYear: 2003, description: 'Coalition forces advanced on Baghdad and ended Ba\'athist government control of the capital in April.' }],
    turningPoints: ['Battle of Baghdad (April 2003): Coalition forces occupied the capital, ending the Iraqi government\'s control there.'],
    outcome: 'The Ba\'athist government was overthrown; U.S. forces withdrew in 2011 after years of insurgency and sectarian conflict.',
    consequences: 'The invasion and subsequent conflict caused extensive civilian harm and political upheaval; long-term effects continued after the withdrawal.',
    battleIds: ['battle_baghdad_2003'],
    sourceIds: ['britannica_academic']
  },

  'russian_invasion_ukraine_2022': {
    id: 'russian_invasion_ukraine_2022',
    name: 'Russian Invasion of Ukraine (2022-present)',
    alternativeNames: ['Full-scale Russian invasion of Ukraine', 'Russo-Ukrainian War, full-scale phase'],
    startDate: 2022,
    endDate: 2026,
    region: 'europe',
    combatants: [
      { polityId: 'ukraine', side: 'side_a', role: 'primary_belligerent' },
      { polityId: 'russian_federation', side: 'side_b', role: 'primary_belligerent' }
    ],
    commanders: [],
    causes: [{ category: 'territorial', description: 'Russia launched a full-scale invasion of Ukraine in February 2022, escalating the conflict that began in 2014.' }],
    phases: [
      { phase: 1, title: 'Initial Invasion and Defense of Kyiv', startYear: 2022, endYear: 2022, description: 'Russian forces attacked on multiple axes; Ukrainian forces defended Kyiv and forced a Russian withdrawal from northern Ukraine.' },
      { phase: 2, title: 'Eastern and Southern Campaigns', startYear: 2022, endYear: 2026, description: 'Prolonged fighting included the sieges and battles of Mariupol, Bakhmut, Avdiivka, and the Pokrovsk offensive.' }
    ],
    turningPoints: [
      'Battle of Kyiv (2022): Russian forces failed to capture the capital and withdrew from northern Ukraine.',
      'Siege of Mariupol (2022): Russian forces captured the city after a prolonged siege.',
      'Battle of Bakhmut (2022-2023) and Battle of Avdiivka (2023-2024): Protracted attritional battles in Donetsk Oblast.',
      'Pokrovsk Offensive (2024-2026): Russian forces captured Pokrovsk and Myrnohrad by early 2026, according to ISW.'
    ],
    outcome: 'Ongoing as of 2026; no final outcome has been established.',
    consequences: 'The invasion has caused extensive military and civilian losses, displacement, and continuing changes to front lines and regional security.',
    battleIds: ['battle_kyiv_2022', 'siege_mariupol_2022', 'battle_bakhmut', 'battle_avdiivka', 'pokrovsk_offensive'],
    sourceIds: ['isw_bakhmut_retrospective', 'isw_avdiivka_retrospective', 'isw_pokrovsk_2026']
  }
};
