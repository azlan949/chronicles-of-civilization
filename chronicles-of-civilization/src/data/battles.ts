import { Battle } from '../types';

export const BATTLES: Record<string, Battle> = {
  'battle_gaugamela': {
    id: 'battle_gaugamela',
    name: 'Battle of Gaugamela',
    warId: 'alexander_campaigns',
    year: -330, // 331 BCE
    dateString: 'October 1, 331 BCE',
    locationName: 'Near Tel Gomel / ancient Arbela (modern northern Iraq)',
    coordinates: [36.36, 43.15],
    sideAId: 'macedon',
    sideBId: 'achaemenid',
    winningSideId: 'macedon',
    losingSideId: 'achaemenid',
    outcome: 'Victory',
    outcomeClassification: 'decisive',
    outcomeConfidence: 'high',
    verificationStatus: 'verified',
    combatants: [
      {
        polityId: 'macedon',
        label: 'Macedonian and League of Corinth Alliance',
        commanders: ['Alexander III of Macedon', 'Parmenion', 'Hephaestion', 'Craterus'],
        estimatedStrength: 'c. 40,000 heavy & light infantry, 7,000 Companion cavalry'
      },
      {
        polityId: 'achaemenid',
        label: 'Achaemenid Imperial Army',
        commanders: ['Darius III', 'Bessus', 'Mazaeus'],
        estimatedStrength: 'c. 50,000–100,000 (ancient claims of 250,000–1,000,000 are rejected by modern historians), 200 scythed chariots, 15 war elephants'
      }
    ],
    result: 'Decisive Macedonian tactical and strategic victory',
    background: 'After refusing Darius\'s peace offers of half the empire, Alexander marched into the Mesopotamian heartland. Darius assembled a massive imperial levy from across his satrapies on an engineered, flattened plain suited for chariot charges.',
    forces: 'Macedonian professional sarissa phalanxes flanked by elite Companion shock cavalry vs. diverse multi-ethnic Persian host including Immortals, Bactrian horse archers, and armored cavalry.',
    strategy: 'Alexander advanced obliquely to his right, drawing the Persian left wing outward. When a gap opened in the Persian line between the charging wing and center, Alexander formed a wedge with his Companion cavalry and charged directly at Darius himself.',
    course: 'Darius\'s scythed chariots were neutralized by Macedonian archers and parted phalanx ranks. Alexander\'s cavalry wedge shattered the Persian royal center; Darius panicked and fled in his chariot. Alexander turned back to rescue Parmenion\'s hard-pressed left wing, securing total victory.',
    significance: 'Shattered the central authority of the Achaemenid Empire. Alexander took the imperial capitals of Babylon and Susa without resistance and was proclaimed King of Asia.',
    uncertaintyDisputed: 'Exact casualty numbers and initial Persian strength remain widely debated among military historians; the exact location of the battlefield was long contested between Tel Gomel and Karamlesh.',
    casualtyEstimate: 'Macedonian: c. 500–1,000 dead; Persian: estimated 10,000–40,000 dead (ancient Arrian claims 300,000 Persian dead are propaganda).',
    sourceIds: ['arrian_anabasis', 'cambridge_ancient_hist']
  },

  'fall_of_constantinople_1453': {
    id: 'fall_of_constantinople_1453',
    name: 'Siege and Fall of Constantinople',
    warId: 'byzantine_ottoman_wars',
    year: 1453,
    dateString: 'April 6 – May 29, 1453 CE',
    locationName: 'Theodosian Walls, Constantinople (modern Istanbul, Turkey)',
    coordinates: [41.015, 28.932],
    sideAId: 'ottoman_empire',
    sideBId: 'byzantine_empire',
    winningSideId: 'ottoman_empire',
    losingSideId: 'byzantine_empire',
    outcome: 'Victory',
    outcomeClassification: 'decisive',
    outcomeConfidence: 'high',
    verificationStatus: 'verified',
    combatants: [
      {
        polityId: 'ottoman_empire',
        label: 'Ottoman Empire',
        commanders: ['Sultan Mehmed II', 'Çandarlı Halil Pasha', 'Zaganos Pasha'],
        estimatedStrength: 'c. 60,000–80,000 regular troops (including 10,000 Janissaries), 69 heavy siege guns, 100+ naval vessels'
      },
      {
        polityId: 'byzantine_empire',
        label: 'Byzantine Empire & Venetian/Genoese Volunteers',
        commanders: ['Emperor Constantine XI Palaiologos †', 'Giovanni Giustiniani Longo'],
        estimatedStrength: 'c. 7,000–8,500 defenders (approx. 5,000 Greeks, 2,000 Italian volunteers), 26 galleys'
      }
    ],
    result: 'Decisive Ottoman victory; fall of the Byzantine Empire',
    background: 'Constantinople was a heavily depopulated imperial enclave surrounded by Ottoman territory. Mehmed II resolved to eliminate the strategic Christian thorn in the center of his realm.',
    forces: 'Ottoman Janissaries and provincial sipahis armed with the world\'s largest bronze bombardment cannons (including the 27-foot Basilica gun cast by Hungarian engineer Orban) vs. desperately outnumbered Greek, Genoese, and Venetian defenders along the tripartite Theodosian Walls.',
    strategy: 'Mehmed executed an amphibious masterstroke by rolling seventy galleys over greased wooden rollers across Galata hill into the Golden Horn, bypassing the defensive boom chain and forcing the defenders to spread their thin forces along the sea walls.',
    course: 'After 53 days of relentless bombardment, the final assault launched in the early hours of May 29. Genoese captain Giustiniani was mortally wounded, causing defender panic. Ottoman Janissaries broke through the Kerkoporta gate and breached the walls. Constantine XI cast off his imperial insignia and died fighting in the breach.',
    significance: 'Brought an end to the Roman Empire after 1,480 years (from Augustus) or 2,206 years (from founding of Rome). Constantinople became the capital of the Ottoman Empire, and the migration of Greek humanists to Italy ignited the Renaissance.',
    uncertaintyDisputed: 'Controversy persists over whether the Kerkoporta postern gate was left unlocked by accident or opened by treachery; the precise fate of Constantine XI\'s body remains unconfirmed.',
    casualtyEstimate: 'Defenders: c. 4,000 killed, c. 30,000 enslaved; Ottoman losses: estimated 10,000–20,000 casualties.',
    sourceIds: ['oxford_byzantine_dict', 'chalcraft_middle_east', 'cambridge_medieval_hist']
  },

  'battle_austerlitz': {
    id: 'battle_austerlitz',
    name: 'Battle of Austerlitz',
    warId: 'napoleonic_wars',
    year: 1805,
    dateString: 'December 2, 1805 CE',
    locationName: 'Slavkov u Brna (Austerlitz), Moravia (modern Czech Republic)',
    coordinates: [49.13, 16.76],
    sideAId: 'napoleonic_france',
    sideBId: 'third_coalition_austria_russia',
    winningSideId: 'napoleonic_france',
    losingSideId: 'third_coalition_austria_russia',
    outcome: 'Victory',
    outcomeClassification: 'decisive',
    outcomeConfidence: 'high',
    verificationStatus: 'verified',
    combatants: [
      {
        polityId: 'napoleonic_france',
        label: 'French Empire (Grande Armée)',
        commanders: ['Napoleon Bonaparte', 'Louis-Nicolas Davout', 'Jean-de-Dieu Soult', 'Jean Lannes'],
        estimatedStrength: 'c. 72,000 men, 157 guns'
      },
      {
        polityId: 'british_empire',
        label: 'Allied Austro-Russian Coalition',
        commanders: ['Tsar Alexander I', 'Holy Roman Emperor Francis II', 'Mikhail Kutuzov', 'Franz von Weyrother'],
        estimatedStrength: 'c. 85,000 men, 318 guns'
      }
    ],
    result: 'Decisive French tactical and strategic masterpiece',
    background: 'After capturing an Austrian army at Ulm, Napoleon occupied Vienna but faced a superior combined Russian and Austrian army in Moravia. He deliberately feigned weakness to lure the Allies into a trap.',
    forces: 'Veterans of the Camp de Boulogne (Grande Armée) operating under revolutionary corps command structure vs. traditional Austrian and Russian imperial regiments.',
    strategy: 'Napoleon intentionally weakened his right flank at the Pratzen Heights, tempting the Allies into stripping their center to roll up his right. When the Allied columns committed down the hills, Marshal Soult\'s corps emerged from morning fog to seize the heights, splitting the Allied army in half.',
    course: 'Davout\'s III Corps marched 70 miles in 48 hours to hold the right flank at Telnitz and Sokolnitz against overwhelming odds. At 9:00 AM, the "Sun of Austerlitz" broke through the fog, and Soult attacked the Pratzen Heights. The Allied center collapsed, and retreating Russian units were routed onto the frozen Satschan ponds under French artillery bombardment.',
    significance: 'Considered Napoleon\'s tactical masterpiece. Forced Austria to sign the Treaty of Pressburg, dissolved the 1,000-year-old Holy Roman Empire, and established French mastery over continental Europe.',
    uncertaintyDisputed: 'The degree of Allied drownings on the Satschan ponds was exaggerated in Napoleon\'s official bulletin; modern archaeology retrieved very few bodies and horses from the drained ponds.',
    casualtyEstimate: 'French: 1,305 dead, 6,940 wounded; Allies: 15,000 dead/wounded, 12,000 captured, 180 artillery pieces taken.',
    sourceIds: ['britannica_academic']
  },

  'battle_zhongdu': {
    id: 'battle_zhongdu',
    name: 'Siege of Zhongdu (Beijing)',
    warId: 'mongol_conquests',
    year: 1215,
    dateString: '1214–1215 CE',
    locationName: 'Zhongdu (modern Beijing, China)',
    coordinates: [39.90, 116.40],
    sideAId: 'mongol_empire',
    sideBId: 'jurchen_jin',
    winningSideId: 'mongol_empire',
    losingSideId: 'jurchen_jin',
    outcome: 'Victory',
    outcomeClassification: 'decisive',
    outcomeConfidence: 'high',
    verificationStatus: 'verified',
    combatants: [
      {
        polityId: 'mongol_empire',
        label: 'Mongol Empire',
        commanders: ['Genghis Khan', 'Subutai', 'Muqali'],
        estimatedStrength: 'c. 60,000 mounted troops, auxiliary Chinese engineers'
      },
      {
        polityId: 'song_dynasty',
        label: 'Jurchen Jin Dynasty',
        commanders: ['Emperor Xuanzong of Jin', 'Wanyan Fuxing'],
        estimatedStrength: 'c. 80,000 garrison troops'
      }
    ],
    result: 'Decisive Mongol victory; sack of the Jin southern capital',
    background: 'Following their smashing victory at Yehuling in 1211, the Mongols surrounded Zhongdu, the colossal walled capital of the Jurchen Jin Empire.',
    forces: 'Mongol cavalry employing adopted Chinese counter-weight siege engines and gunpowder bombs against massive 40-foot rammed-earth fortifications.',
    strategy: 'Instead of storming the impregnable forty-foot walls directly, Genghis Khan starved the city through an agonizing year-long blockade while destroying all relief armies.',
    course: 'Famine grew so severe that cannibalism broke out inside the city. Commander Wanyan Fuxing committed suicide by poison; the remaining garrison surrendered on June 1, 1215, and the city was systematically looted and burned.',
    significance: 'Marked the moment the Mongols transitioned from steppe raiders to conquerors capable of reducing world-class fortified metropolitan capitals.',
    uncertaintyDisputed: 'Casualty figures from the prolonged starvation are estimated; historical accounts emphasize the destruction of Jin imperial records.',
    casualtyEstimate: 'Jin civilian and military deaths estimated in tens of thousands due to starvation; Mongol losses negligible.',
    sourceIds: ['secret_history_mongols', 'seshat_cliopatria']
  },

  'battle_kalka_river': {
    id: 'battle_kalka_river',
    name: 'Battle of the Kalka River',
    warId: 'mongol_conquests',
    year: 1223,
    dateString: 'May 31, 1223 CE',
    locationName: 'Kalmius River region, modern Donetsk Oblast, Ukraine',
    coordinates: [47.25, 37.50],
    sideAId: 'mongol_empire',
    sideBId: 'kievan_rus_cuman_coalition',
    winningSideId: 'mongol_empire',
    losingSideId: 'kievan_rus_cuman_coalition',
    outcome: 'Victory',
    outcomeClassification: 'decisive',
    outcomeConfidence: 'high',
    verificationStatus: 'verified',
    combatants: [
      {
        polityId: 'mongol_empire',
        label: 'Mongol Reconnaissance Force',
        commanders: ['Subutai Bahadur', 'Jebe Noyan'],
        estimatedStrength: 'c. 20,000 horse archers and heavy cavalry (two tumens)'
      },
      {
        polityId: 'byzantine_empire',
        label: 'Allied Kievan Rus\' Principalities & Polovtsian Cumans',
        commanders: ['Mstislav the Bold (Galich)', 'Mstislav III of Kiev', 'Kotyan Khan'],
        estimatedStrength: 'c. 30,000–50,000 knights, druzhina guards, and cuman light horse'
      }
    ],
    result: 'Annihilation of the Rus\'-Cuman alliance',
    background: 'Subutai and Jebe were conducting a 5,000-mile reconnaissance raid around the Caspian Sea. The Cuman khan fled to his Rus\' princely relatives pleading for aid against the unknown steppe newcomers.',
    forces: 'Discipline-forged Mongol horse archers with compound composite bows vs. heavily armored, arrogant, but politically fractured Rus\' feudal cavalry.',
    strategy: 'Subutai executed an intentional nine-day feigned retreat, stringing out the pursuing Rus\' army over fifty miles into an exhausted, disorganized column before turning to strike.',
    course: 'When the vanguard of Cumans and Galicians reached the Kalka River, the Mongols suddenly closed the trap with pincers of heavy lancers. The Cuman line broke and trampled the arriving Rus\' reinforcements. Mstislav of Kiev was besieged on a hill, surrendered under false promise of safe conduct, and was suffocated beneath the wooden victory platform on which Subutai and his generals dined.',
    significance: 'First military confrontation between Mongols and European states; laid bare the political divisions of the Rus\' principalities that led to their total conquest fourteen years later.',
    uncertaintyDisputed: 'Modern historians note that Subutai had no orders to conquer Rus\' at this time; the engagement was purely a reconnaissance-in-force that escalated.',
    casualtyEstimate: 'Rus\' and Cumans: an estimated 20,000–30,000 killed; Mongol: minor losses (under 1,500).',
    sourceIds: ['secret_history_mongols', 'cambridge_medieval_hist']
  },

  'battle_marathon': {
    id: 'battle_marathon',
    name: 'Battle of Marathon',
    warId: 'greco_persian_wars',
    year: -489, // 490 BCE
    dateString: 'August or September, 490 BCE',
    locationName: 'Marathon plain, Attica, Greece',
    coordinates: [38.118, 23.978],
    sideAId: 'athens_plataea',
    sideBId: 'achaemenid',
    winningSideId: 'athens_plataea',
    losingSideId: 'achaemenid',
    outcome: 'Victory',
    outcomeClassification: 'decisive',
    outcomeConfidence: 'high',
    verificationStatus: 'verified',
    combatants: [
      {
        polityId: 'macedon', // Representing Greek poleis
        label: 'Athens and Plataea',
        commanders: ['Miltiades', 'Callimachus (Polemarch)'],
        estimatedStrength: 'c. 10,000 Athenian hoplites, 1,000 Plataeans'
      },
      {
        polityId: 'achaemenid',
        label: 'Achaemenid Persian Expeditionary Force',
        commanders: ['Datis', 'Artaphernes'],
        estimatedStrength: 'c. 20,000–25,000 infantry and cavalry'
      }
    ],
    result: 'Decisive Greek (Athenian) victory',
    background: 'King Darius I sent an expeditionary fleet to punish Athens and Eretria for supporting the Ionian Revolt. The Persians landed in the bay of Marathon, 26 miles from Athens.',
    forces: 'Armored Greek bronze hoplites armed with 8-foot dory spears in tight phalanx vs. Persian composite archers and light wicker-shielded sparabara infantry.',
    strategy: 'Miltiades reinforced the Athenian wings while intentionally thinning the center, advancing rapidly under missile fire to close the distance and avoid missile attrition.',
    course: 'The Persian center pushed through the thin Athenian middle, but the reinforced Athenian wings routed the Persian flanks and wheeled inward to encircle the Persian center, driving them into the marsh and ships.',
    significance: 'First time a Greek army defeated an Achaemenid imperial army in a pitched battle; proved that the Persian Empire was not invincible and gave rise to the legendary run of Pheidippides.',
    uncertaintyDisputed: 'Herodotus claims exactly 192 Athenians and 6,400 Persians fell; modern scholars accept the Athenian casualty list as accurate (inscribed on monument) but consider the Persian count an estimate.',
    casualtyEstimate: 'Athenians: 192 killed; Plataeans: 11 killed; Persians: c. 6,400 killed.',
    sourceIds: ['cambridge_ancient_hist']
  },

  'battle_waterloo': {
    id: 'battle_waterloo',
    name: 'Battle of Waterloo',
    warId: 'napoleonic_wars',
    year: 1815,
    dateString: 'June 18, 1815 CE',
    locationName: 'Near Waterloo / Mont-Saint-Jean, Belgium',
    coordinates: [50.68, 4.41],
    sideAId: 'napoleonic_france',
    sideBId: 'seventh_coalition',
    winningSideId: 'seventh_coalition',
    losingSideId: 'napoleonic_france',
    outcome: 'Victory',
    outcomeClassification: 'decisive',
    outcomeConfidence: 'high',
    verificationStatus: 'verified',
    combatants: [
      {
        polityId: 'napoleonic_france',
        label: 'French Armée du Nord',
        commanders: ['Napoleon Bonaparte', 'Michel Ney', 'Emmanuel de Grouchy'],
        estimatedStrength: 'c. 72,000 men, 252 guns'
      },
      {
        polityId: 'british_empire',
        label: 'Anglo-Allied & Prussian Army',
        commanders: ['Duke of Wellington', 'Field Marshal Gebhard von Blücher'],
        estimatedStrength: 'Wellington: c. 68,000 men; Blücher: c. 50,000 men arriving in afternoon'
      }
    ],
    result: 'Decisive Seventh Coalition victory; permanent end of the Napoleonic Wars',
    background: 'Napoleon escaped exile from Elba and marched on Belgium to strike Wellington\'s Anglo-Allied force and Blücher\'s Prussians before Austrian and Russian armies could arrive.',
    forces: 'Veteran French infantry and heavy cuirassiers vs. Wellington\'s multinational British, Dutch, and Hanoverian squares, reinforced by Blücher\'s Prussian corps.',
    strategy: 'Napoleon delayed his main assault until midday to let muddy ground dry for artillery; Wellington adopted a reverse-slope defensive tactic to protect troops from cannon fire.',
    course: 'French attacks on the fortified farmhouse of Hougoumont and La Haye Sainte failed to break Wellington\'s infantry squares. In the late afternoon, Blücher\'s Prussians arrived on the French right flank at Plancenoit. Napoleon launched his ultimate reserve—the undefeated Imperial Guard—which was repulsed by British musket volleys, causing a general French panic ("La Garde recule!").',
    significance: 'Brought a definitive end to the 23-year French Revolutionary and Napoleonic Wars; Napoleon was exiled to Saint Helena until his death.',
    uncertaintyDisputed: 'Debates continue over Marshal Grouchy\'s failure to march to the sound of the guns and Napoleon\'s health during the battle.',
    casualtyEstimate: 'French: c. 25,000 killed/wounded, 8,000 captured; Allies: c. 22,000 killed/wounded.',
    sourceIds: ['britannica_academic']
  },

  'battle_talas': {
    id: 'battle_talas',
    name: 'Battle of Talas',
    year: 751,
    dateString: 'July 751 CE',
    locationName: 'Near Atlakh on the Talas River, Central Asia (site approximate)',
    coordinates: [42.525, 72.233],
    sideAId: 'abbasid_caliphate',
    sideBId: 'tang_dynasty',
    winningSideId: 'abbasid_caliphate',
    losingSideId: 'tang_dynasty',
    outcome: 'Victory',
    outcomeClassification: 'victory',
    outcomeConfidence: 'medium',
    verificationStatus: 'verified',
    combatants: [
      {
        polityId: 'abbasid_caliphate',
        label: 'Abbasid forces and Central Asian allies',
        commanders: ['Ziyad ibn Salih']
      },
      {
        polityId: 'tang_dynasty',
        label: 'Tang expeditionary army and regional allies',
        commanders: ['Gao Xianzhi', 'Li Siye']
      }
    ],
    result: 'Abbasid victory; the Tang expeditionary army retreated east.',
    background: 'The battle arose from competing Tang and Abbasid influence among Central Asian states along important routes west of the Tang frontier.',
    forces: 'The armies included Tang troops, Abbasid forces, and Central Asian contingents. Surviving accounts disagree substantially about their size and composition.',
    strategy: 'The armies fought for several days near the Talas River. The role of the Karluk forces is disputed: accounts differ on whether they changed sides during the battle or were already allied with the Abbasids.',
    course: 'After the Tang position broke, Gao Xianzhi withdrew east with part of his army. The surviving narratives differ on the sequence of fighting and the number of troops captured or killed.',
    significance: 'The battle was a setback for Tang influence in Transoxiana, but its long-term strategic importance is debated. The popular claim that captured Chinese papermakers introduced papermaking to the Islamic world through this battle is not established.',
    uncertaintyDisputed: 'The precise battlefield, army strengths, casualty totals, Karluk allegiance, and scale of the battle\'s strategic consequences remain disputed.',
    sourceIds: ['cambridge_medieval_hist', 'britannica_academic']
  },

  'battle_plassey_1757': {
    id: 'battle_plassey_1757',
    name: 'Battle of Plassey',
    year: 1757,
    dateString: 'June 23, 1757 CE',
    locationName: 'Plassey (Palashi), Bengal, India',
    coordinates: [23.80, 88.25],
    sideAId: 'east_india_company',
    sideBId: 'nawab_of_bengal',
    winningSideId: 'east_india_company',
    losingSideId: 'nawab_of_bengal',
    outcome: 'Victory',
    outcomeClassification: 'victory',
    outcomeConfidence: 'high',
    verificationStatus: 'verified',
    combatants: [
      {
        polityId: 'british_empire',
        label: 'British East India Company and allied defectors',
        commanders: ['Robert Clive', 'Mir Jafar'],
        estimatedStrength: 'About 3,000 Company troops; published totals vary.'
      },
      {
        polityId: 'mughal_empire',
        label: 'Army of the Nawab of Bengal, a formally Mughal province',
        commanders: ['Siraj ud-Daulah', 'Mir Madan Khan', 'Mohanlal'],
        estimatedStrength: 'Often reported at about 50,000, though estimates and effective strength vary.'
      }
    ],
    result: 'East India Company victory after much of the Nawab\'s army, including Mir Jafar\'s contingent, did not fully engage.',
    background: 'The conflict followed a breakdown in relations between the East India Company and Bengal\'s Nawab over Company fortifications, trade privileges, and the seizure of Calcutta.',
    forces: 'The Company fielded European troops, Indian sepoys, artillery, and sailors. The Nawab\'s larger army included infantry, cavalry, artillery, and a small French detachment.',
    strategy: 'Clive used a defensive position in a mango grove and relied on the non-participation of Mir Jafar\'s faction. Rain damaged the Nawab\'s powder supplies while the Company protected much of its ammunition.',
    course: 'After artillery exchanges and the death of commander Mir Madan, the Nawab ordered a withdrawal. Company forces advanced, and the army dispersed; Siraj ud-Daulah fled.',
    significance: 'The victory gave the Company decisive political leverage in Bengal and accelerated its transition from a trading power to a territorial one.',
    uncertaintyDisputed: 'The exact troop totals and casualty figures vary across accounts; the outcome depended heavily on court alliances and defections, not simply battlefield tactics.',
    casualtyEstimate: 'Company records report 22 killed and 50 wounded. Bengal losses are commonly estimated at about 500, but the figure is uncertain.',
    sourceIds: ['britannica_academic']
  },

  'battle_buxar_1764': {
    id: 'battle_buxar_1764',
    name: 'Battle of Buxar',
    year: 1764,
    dateString: 'October 22-23, 1764 CE',
    locationName: 'Buxar, Bihar, India',
    coordinates: [25.567, 83.983],
    sideAId: 'east_india_company',
    sideBId: 'mughal_bengal_awadh_alliance',
    winningSideId: 'east_india_company',
    losingSideId: 'mughal_bengal_awadh_alliance',
    outcome: 'Victory',
    outcomeClassification: 'decisive',
    outcomeConfidence: 'high',
    verificationStatus: 'verified',
    combatants: [
      {
        polityId: 'british_empire',
        label: 'British East India Company',
        commanders: ['Hector Munro'],
        estimatedStrength: 'About 17,000 Company troops in commonly cited estimates.'
      },
      {
        polityId: 'mughal_empire',
        label: 'Alliance of the Mughal emperor, Bengal, and Awadh',
        commanders: ['Shah Alam II', 'Mir Qasim', 'Shuja-ud-Daula', 'Mirza Najaf Khan'],
        estimatedStrength: 'Often estimated at about 40,000; figures vary by account.'
      }
    ],
    result: 'Decisive East India Company victory over the allied forces.',
    background: 'The battle followed the Company\'s growing intervention in Bengal and the flight of former Bengal Nawab Mir Qasim, who allied with Mughal emperor Shah Alam II and Awadh ruler Shuja-ud-Daula.',
    forces: 'Company troops included British regulars, Indian sepoys, and cavalry. The opposing alliance combined Mughal, Bengal, and Awadh forces.',
    strategy: 'The Company formed its infantry and artillery into coordinated lines. During the engagement, Company troops countered the allied advance and pressed the retreat.',
    course: 'Fighting near Buxar ended with the allied army withdrawing. Shah Alam II subsequently negotiated with the Company, while the Treaty of Allahabad formalized major political and fiscal concessions in 1765.',
    significance: 'The victory helped establish Company power in Bengal and Bihar; the resulting revenue-collection rights strengthened its finances and military reach.',
    uncertaintyDisputed: 'The battle is variously dated October 22 or October 22-23, and casualty totals differ among historical accounts.',
    casualtyEstimate: 'Commonly cited estimates give fewer than 1,000 Company casualties and about 6,000 allied casualties; exact totals are uncertain.',
    sourceIds: ['britannica_academic']
  },

  'battle_trafalgar': {
    id: 'battle_trafalgar',
    name: 'Battle of Trafalgar',
    warId: 'napoleonic_wars',
    year: 1805,
    dateString: 'October 21, 1805 CE',
    locationName: 'Cape Trafalgar, off the coast of Cadiz, Spain',
    coordinates: [36.25, -6.20],
    sideAId: 'british_empire',
    sideBId: 'franco_spanish_fleet',
    winningSideId: 'british_empire',
    losingSideId: 'franco_spanish_fleet',
    outcome: 'Victory',
    outcomeClassification: 'decisive',
    outcomeConfidence: 'high',
    verificationStatus: 'verified',
    combatants: [
      {
        polityId: 'british_empire',
        label: 'Royal Navy',
        commanders: ['Horatio Nelson', 'Cuthbert Collingwood'],
        estimatedStrength: '27 ships of the line, with frigates and smaller vessels.'
      },
      {
        polityId: 'napoleonic_france',
        label: 'French and Spanish combined fleet',
        commanders: ['Pierre-Charles Villeneuve', 'Federico Gravina'],
        estimatedStrength: '33 ships of the line, with frigates and smaller vessels.'
      }
    ],
    result: 'Decisive British naval victory; the Royal Navy captured or destroyed numerous opposing ships and lost none during the battle.',
    background: 'Napoleon sought control of the English Channel for a possible invasion of Britain. The French and Spanish fleets attempted to break the British blockade and join forces.',
    forces: 'The Royal Navy faced a numerically larger French and Spanish fleet. Readiness, crew experience, and the state of training varied across both fleets.',
    strategy: 'Nelson attacked the opposing line in two columns, aiming to break it into sections and concentrate British ships against isolated parts of the fleet.',
    course: 'The British columns broke through the Franco-Spanish line and engaged at close range. Nelson was mortally wounded; the allied fleet was defeated, and a severe storm afterward damaged or wrecked several ships.',
    significance: 'Trafalgar confirmed British naval supremacy and ended Napoleon\'s immediate invasion plans, but it did not end the Napoleonic Wars or decide the continental land war.',
    uncertaintyDisputed: 'Casualty and ship-loss totals vary depending on whether losses in the post-battle storm and subsequent actions are included.',
    casualtyEstimate: 'British losses are commonly reported as 458 killed and 1,208 wounded. Franco-Spanish losses were substantially higher, with totals varying by accounting method.',
    sourceIds: ['britannica_academic']
  },

  'battle_granicus': {
    id: 'battle_granicus',
    name: 'Battle of the Granicus',
    warId: 'alexander_campaigns',
    year: -333,
    dateString: 'May 334 BCE',
    locationName: 'Granicus (Biga) River crossing near Gümüşçay, northwestern Anatolia',
    coordinates: [40.317, 27.281],
    sideAId: 'macedon',
    sideBId: 'achaemenid',
    winningSideId: 'macedon',
    losingSideId: 'achaemenid',
    outcome: 'Victory',
    outcomeClassification: 'victory',
    outcomeConfidence: 'high',
    verificationStatus: 'verified',
    combatants: [
      {
        polityId: 'macedon',
        label: 'Macedonian and Hellenic League army',
        commanders: ['Alexander III of Macedon', 'Parmenion']
      },
      {
        polityId: 'achaemenid',
        label: 'Achaemenid satrapal forces and Greek mercenaries',
        commanders: ['Arsites', 'Memnon of Rhodes', 'Spithridates']
      }
    ],
    result: 'Macedonian victory; Persian forces withdrew from the field.',
    background: 'Alexander crossed the Hellespont in 334 BCE and met the Persian satraps defending western Anatolia near the Granicus River.',
    forces: 'Macedonian cavalry and infantry faced Persian cavalry and Greek mercenaries. Ancient accounts give sharply conflicting force and casualty totals.',
    strategy: 'Alexander attacked across the river before the Persian army could prevent the crossing, committing cavalry and infantry to establish a bridgehead.',
    course: 'The fighting began at the river crossing and developed into a cavalry engagement. After the Persian cavalry withdrew, Macedonian forces attacked the Greek mercenaries who remained on the field.',
    significance: 'The victory opened western Anatolia to Alexander and established a foothold for the wider campaign against the Achaemenid Empire.',
    uncertaintyDisputed: 'Ancient narratives disagree on the battle sequence, Persian troop numbers, and casualties; the precise crossing site is also debated.',
    sourceIds: ['arrian_anabasis', 'cambridge_ancient_hist']
  },

  'battle_issus': {
    id: 'battle_issus',
    name: 'Battle of Issus',
    warId: 'alexander_campaigns',
    year: -332,
    dateString: 'November 333 BCE',
    locationName: 'Near the Pinarus River, close to modern İskenderun, Turkey',
    coordinates: [36.753, 36.192],
    sideAId: 'macedon',
    sideBId: 'achaemenid',
    winningSideId: 'macedon',
    losingSideId: 'achaemenid',
    outcome: 'Victory',
    outcomeClassification: 'decisive',
    outcomeConfidence: 'high',
    verificationStatus: 'verified',
    combatants: [
      {
        polityId: 'macedon',
        label: 'Macedonian and Hellenic League army',
        commanders: ['Alexander III of Macedon', 'Parmenion', 'Craterus']
      },
      {
        polityId: 'achaemenid',
        label: 'Achaemenid imperial army',
        commanders: ['Darius III', 'Bessus', 'Arsames']
      }
    ],
    result: 'Decisive Macedonian victory; Darius III fled the battlefield.',
    background: 'Darius III marched west and crossed behind Alexander, cutting the Macedonian army\'s supply line before the two forces met on a narrow coastal plain.',
    forces: 'Alexander\'s army fought the larger Achaemenid force on terrain constrained by the sea and mountains. Estimates for Persian strength vary widely.',
    strategy: 'The narrow battlefield limited the advantage of the larger Persian army. Alexander led a cavalry attack against the Persian line while his infantry fought across the Pinarus.',
    course: 'After difficult fighting at the river, Alexander\'s attack broke the Persian center. Darius fled, and the Achaemenid army withdrew.',
    significance: 'The victory weakened Achaemenid control in the eastern Mediterranean and gave Alexander access to the Levantine coast.',
    uncertaintyDisputed: 'The exact river identified as the ancient Pinarus and the size of both armies remain debated; ancient troop counts are unreliable.',
    sourceIds: ['arrian_anabasis', 'cambridge_ancient_hist']
  },

  'battle_hydaspes': {
    id: 'battle_hydaspes',
    name: 'Battle of the Hydaspes',
    warId: 'alexander_campaigns',
    year: -325,
    dateString: 'May 326 BCE (approximate)',
    locationName: 'Hydaspes (Jhelum) River, Punjab, in modern Pakistan',
    coordinates: [32.828, 73.639],
    sideAId: 'macedon',
    sideBId: 'paurava_kingdom',
    winningSideId: 'macedon',
    losingSideId: 'paurava_kingdom',
    outcome: 'Victory',
    outcomeClassification: 'victory',
    outcomeConfidence: 'high',
    verificationStatus: 'verified',
    combatants: [
      {
        polityId: 'macedon',
        label: 'Macedonian army and allied contingents',
        commanders: ['Alexander III of Macedon', 'Craterus', 'Coenus']
      },
      {
        polityId: 'paurava_kingdom',
        label: 'Paurava kingdom',
        commanders: ['King Porus']
      }
    ],
    result: 'Macedonian victory; Porus was captured and later retained as a regional ruler under Alexander.',
    background: 'Alexander campaigned east of the Indus and faced Porus on the Hydaspes River, which was swollen by seasonal rain.',
    forces: 'The Paurava army included war elephants. Ancient sources report widely varying troop strengths and casualties for both sides.',
    strategy: 'Alexander used repeated feints along the river before crossing upstream with a force intended to attack Porus\' flank.',
    course: 'After the crossing, Macedonian cavalry and infantry engaged Porus\' army in difficult, muddy conditions. The fighting was costly, and Porus was captured after his forces were defeated.',
    significance: 'The battle extended Alexander\'s campaign into the Punjab, but his exhausted army later refused to advance farther east.',
    uncertaintyDisputed: 'The date, troop counts, casualty totals, and precise battlefield site are uncertain; the Paurava kingdom\'s political boundaries and capital are not securely established.',
    sourceIds: ['arrian_anabasis', 'cambridge_ancient_hist']
  },

  'battle_varna': {
    id: 'battle_varna',
    name: 'Battle of Varna',
    warId: 'byzantine_ottoman_wars',
    year: 1444,
    dateString: 'November 10, 1444 CE',
    locationName: 'Near Varna, present-day Bulgaria',
    coordinates: [43.210, 27.915],
    sideAId: 'kingdom_of_hungary',
    sideBId: 'ottoman_empire',
    winningSideId: 'ottoman_empire',
    losingSideId: 'kingdom_of_hungary',
    outcome: 'Victory',
    outcomeClassification: 'victory',
    outcomeConfidence: 'high',
    verificationStatus: 'verified',
    combatants: [
      {
        polityId: 'kingdom_of_hungary',
        label: 'Hungarian-led Crusader coalition, including Polish and Wallachian forces',
        commanders: ['Władysław III of Poland and Hungary', 'János Hunyadi']
      },
      {
        polityId: 'ottoman_empire',
        label: 'Ottoman Empire',
        commanders: ['Sultan Murad II']
      }
    ],
    result: 'Ottoman victory; King Władysław III was killed and the crusader army retreated.',
    background: 'A coalition led by Hungary and Poland campaigned to reverse Ottoman expansion in the Balkans. The expected naval blockade of Ottoman reinforcements did not take effect.',
    forces: 'The crusader army was largely Hungarian and included contingents from other Christian powers. The Ottoman army was larger, though exact totals are disputed.',
    strategy: 'Hunyadi organized a defensive line. Władysław III then led an attack toward the Ottoman center, where the sultan\'s guard stopped the advance.',
    course: 'The king\'s attack failed and he was killed. The coalition lost cohesion and withdrew after heavy casualties.',
    significance: 'The defeat ended the last major central European campaign intended to halt Ottoman advances before the fall of Constantinople in 1453.',
    uncertaintyDisputed: 'Medieval accounts differ on army sizes and losses; reported figures should be treated as estimates.',
    sourceIds: ['cambridge_medieval_hist', 'britannica_academic']
  },

  'battle_borodino': {
    id: 'battle_borodino',
    name: 'Battle of Borodino',
    warId: 'napoleonic_wars',
    year: 1812,
    dateString: 'September 7, 1812 CE (August 26, Old Style)',
    locationName: 'Near Borodino, west of Moscow, Russian Empire',
    coordinates: [55.525, 35.817],
    sideAId: 'napoleonic_france',
    sideBId: 'russian_empire',
    outcome: 'Disputed',
    outcomeClassification: 'disputed',
    outcomeConfidence: 'disputed',
    verificationStatus: 'disputed',
    perspectiveNotes: 'French forces held the battlefield after fierce assaults while the Russian army withdrew intact; historians debate whether tactical occupation constituted a French victory or strategic Russian preservation.',
    combatants: [
      {
        polityId: 'napoleonic_france',
        label: 'Grande Armée and allied contingents',
        commanders: ['Napoleon Bonaparte', 'Michel Ney', 'Louis-Nicolas Davout']
      },
      {
        polityId: 'russian_empire',
        label: 'Imperial Russian Army',
        commanders: ['Mikhail Kutuzov', 'Mikhail Barclay de Tolly', 'Pyotr Bagration']
      }
    ],
    result: 'The Russian army withdrew; the French occupied the battlefield but did not destroy the Russian force.',
    background: 'During Napoleon\'s invasion of Russia, Kutuzov chose to make a stand near Borodino on the road to Moscow.',
    forces: 'Both armies committed well over 100,000 troops. Strength and loss estimates vary across records and historians.',
    strategy: 'Russian forces defended a line of field fortifications. French attacks focused on the Bagration flèches and the Raevsky redoubt.',
    course: 'The French captured key redoubts after repeated assaults. The Russian army withdrew in order the next day, leaving Napoleon in possession of the field but still intact as a fighting force.',
    significance: 'Borodino was the largest and bloodiest single-day engagement of the 1812 invasion. Its outcome enabled Napoleon to enter Moscow but did not compel Russia to make peace.',
    uncertaintyDisputed: 'The tactical outcome and casualty totals remain debated; estimates are affected by inconsistent reporting and political claims on both sides.',
    casualtyEstimate: 'Combined casualties are usually estimated in the tens of thousands; published totals differ substantially.',
    sourceIds: ['britannica_academic']
  },

  'battle_leipzig': {
    id: 'battle_leipzig',
    name: 'Battle of Leipzig',
    warId: 'napoleonic_wars',
    year: 1813,
    dateString: 'October 16-19, 1813 CE',
    locationName: 'Leipzig, Saxony (modern Germany)',
    coordinates: [51.340, 12.373],
    sideAId: 'napoleonic_france',
    sideBId: 'sixth_coalition',
    winningSideId: 'sixth_coalition',
    losingSideId: 'napoleonic_france',
    outcome: 'Victory',
    outcomeClassification: 'decisive',
    outcomeConfidence: 'high',
    verificationStatus: 'verified',
    combatants: [
      {
        polityId: 'napoleonic_france',
        label: 'French-led forces',
        commanders: ['Napoleon Bonaparte', 'Michel Ney', 'Joachim Murat']
      },
      {
        polityId: 'russian_empire',
        label: 'Sixth Coalition, including Russian, Prussian, Austrian, and Swedish forces',
        commanders: ['Alexander I of Russia', 'Gebhard Leberecht von Blücher', 'Karl Philipp von Schwarzenberg', 'Jean-Baptiste Bernadotte']
      }
    ],
    result: 'Decisive Sixth Coalition victory; Napoleon retreated west from Germany.',
    background: 'After the retreat from Russia, Napoleon attempted to reassert control in Germany. Coalition armies converged on Leipzig and threatened his lines of communication.',
    forces: 'Britannica estimates approximately 185,000 French and allied troops against approximately 320,000 Coalition troops; totals differ among sources.',
    strategy: 'Napoleon concentrated his army around Leipzig and initially repelled separate Coalition attacks. Coalition reinforcements then enabled a coordinated assault.',
    course: 'After heavy fighting over several days, Napoleon began retreating west across the Elster. The bridge was destroyed while French troops were still withdrawing, trapping many in the city.',
    significance: 'The defeat ended Napoleon\'s effective control over Germany east of the Rhine and opened the way for the Coalition invasion of France.',
    uncertaintyDisputed: 'Reported force and casualty totals vary by source and by whether allied contingents and prisoners are counted.',
    casualtyEstimate: 'Britannica reports about 38,000 French killed and wounded and 55,000 Coalition casualties; these totals are estimates.',
    sourceIds: ['britannica_academic']
  },

  'battle_ain_jalut': {
    id: 'battle_ain_jalut',
    name: 'Battle of Ain Jalut',
    year: 1260,
    dateString: 'September 3, 1260 CE',
    locationName: 'Ayn Jalut spring, Jezreel Valley, present-day Israel',
    coordinates: [32.551, 35.357],
    sideAId: 'mamluk_sultanate',
    sideBId: 'mongol_empire',
    winningSideId: 'mamluk_sultanate',
    losingSideId: 'mongol_empire',
    outcome: 'Victory',
    outcomeClassification: 'victory',
    outcomeConfidence: 'high',
    verificationStatus: 'verified',
    combatants: [
      {
        polityId: 'mamluk_sultanate',
        label: 'Mamluk Sultanate of Egypt',
        commanders: ['Sultan Qutuz', 'Baybars']
      },
      {
        polityId: 'mongol_empire',
        label: 'Mongol force with regional allied contingents',
        commanders: ['Kitbuqa Noyan']
      }
    ],
    result: 'Mamluk victory; the Mongol force withdrew from the region.',
    background: 'After Hulagu withdrew much of his army east, a smaller Mongol force remained in Syria. The Mamluk sultan Qutuz marched north from Egypt to confront it.',
    forces: 'The strength of both armies is uncertain. Published estimates range from roughly 10,000 to 20,000 on each side.',
    strategy: 'The Mamluk vanguard under Baybars engaged the Mongols and withdrew, drawing them toward terrain where Qutuz had concealed additional forces.',
    course: 'The Mongols pursued the vanguard into the valley and were attacked by the Mamluk main force. Kitbuqa was captured and killed, and the Mongol army retreated.',
    significance: 'The battle checked the Mongol advance into Egypt and the southern Levant, while the Mongol Empire remained powerful elsewhere.',
    uncertaintyDisputed: 'The battle narrative and army totals rely on medieval accounts that differ; claims that it permanently ended Mongol expansion are overstated.',
    sourceIds: ['cambridge_medieval_hist', 'britannica_academic']
  },

  'siege_baghdad_1258': {
    id: 'siege_baghdad_1258',
    name: 'Siege and Capture of Baghdad',
    year: 1258,
    dateString: 'January-February 1258 CE',
    locationName: 'Baghdad, Iraq',
    coordinates: [33.315, 44.366],
    sideAId: 'mongol_empire',
    sideBId: 'abbasid_caliphate',
    winningSideId: 'mongol_empire',
    losingSideId: 'abbasid_caliphate',
    outcome: 'Victory',
    outcomeClassification: 'decisive',
    outcomeConfidence: 'high',
    verificationStatus: 'verified',
    combatants: [
      {
        polityId: 'mongol_empire',
        label: 'Mongol army under the command of Hulagu',
        commanders: ['Hulagu Khan']
      },
      {
        polityId: 'abbasid_caliphate',
        label: 'Abbasid Caliphate',
        commanders: ['Caliph al-Musta\'sim']
      }
    ],
    result: 'Mongol victory; Baghdad was captured after a siege and the Abbasid caliphate lost its political center there.',
    background: 'Hulagu led a Mongol campaign westward against the Abbasid caliphate, whose rulers rejected demands to submit.',
    forces: 'Mongol besiegers confronted the city\'s Abbasid defenders. Reliable force totals are not established.',
    strategy: 'Mongol forces surrounded Baghdad and used siege operations to breach its defenses. The city surrendered after the walls were penetrated.',
    course: 'The city fell in February 1258. The capture was followed by extensive destruction and loss of life, though later accounts differ greatly in scale.',
    significance: 'The fall ended Baghdad\'s role as the seat of Abbasid political power and transformed the balance of power across the Middle East.',
    uncertaintyDisputed: 'Medieval accounts disagree on the extent of destruction and the number of people killed; extreme figures should not be treated as settled.',
    sourceIds: ['cambridge_medieval_hist', 'britannica_academic']
  },

  'battle_somme': {
    id: 'battle_somme',
    warId: 'world_war_one',
    name: 'Battle of the Somme',
    year: 1916,
    dateString: 'July 1-November 18, 1916 CE',
    locationName: 'Somme River valley, Picardy, France',
    coordinates: [50.016, 2.698],
    sideAId: 'anglo_french_entente',
    sideBId: 'german_empire',
    outcome: 'Inconclusive',
    outcomeClassification: 'indecisive',
    outcomeConfidence: 'medium',
    verificationStatus: 'corroborated',
    perspectiveNotes: 'Mixed tactical and strategic assessments: Allied forces advanced roughly 10 km at immense cost and relieved pressure on Verdun, while Germany held major defensive belts.',
    combatants: [
      {
        polityId: 'british_empire',
        label: 'British Empire',
        commanders: ['Douglas Haig', 'Henry Rawlinson']
      },
      {
        polityId: 'french_third_republic',
        label: 'French Republic',
        commanders: ['Joseph Joffre', 'Ferdinand Foch']
      },
      {
        polityId: 'german_empire',
        label: 'German Empire',
        commanders: ['Erich von Falkenhayn', 'Fritz von Below']
      }
    ],
    result: 'Anglo-French offensive gained limited ground but did not achieve a breakthrough; German forces held much of their defensive line.',
    background: 'The Allies planned a joint offensive on the Somme in 1916. The German attack at Verdun diverted much of the intended French force, leaving the British to carry the main effort.',
    forces: 'The campaign involved millions of British Empire, French, and German personnel over several months. Strength and casualty totals vary by source and counting period.',
    strategy: 'After a week-long bombardment, Allied infantry attacked along a broad front. Subsequent operations targeted German trenches, fortified villages, and ridgelines.',
    course: 'The first day brought exceptionally heavy British losses. Fighting continued through November; Allied forces advanced in places but did not break through the German lines.',
    significance: 'The battle became a defining example of industrial attrition on the Western Front and shaped Allied and German tactics for the remainder of the war.',
    uncertaintyDisputed: 'Casualty comparisons are contested because the belligerents used different accounting methods and some totals cover different dates or sectors.',
    casualtyEstimate: 'Common estimates are about 420,000 British, 200,000 French, and 400,000-600,000 German casualties; precise totals are disputed.',
    sourceIds: ['britannica_academic']
  },

  'battle_stalingrad': {
    id: 'battle_stalingrad',
    warId: 'world_war_two',
    name: 'Battle of Stalingrad',
    year: 1942,
    endYear: 1943,
    dateString: 'August 1942-February 2, 1943 CE',
    locationName: 'Stalingrad (now Volgograd), Soviet Union',
    coordinates: [48.708, 44.514],
    sideAId: 'soviet_union',
    sideBId: 'nazi_germany',
    winningSideId: 'soviet_union',
    losingSideId: 'nazi_germany',
    outcome: 'Victory',
    outcomeClassification: 'decisive',
    outcomeConfidence: 'high',
    verificationStatus: 'verified',
    combatants: [
      {
        polityId: 'soviet_union',
        label: 'Soviet Union',
        commanders: ['Joseph Stalin', 'Georgy Zhukov', 'Vasily Chuikov', 'Konstantin Rokossovsky']
      },
      {
        polityId: 'nazi_germany',
        label: 'Germany and Axis allied forces',
        commanders: ['Adolf Hitler', 'Friedrich Paulus', 'Hermann Hoth', 'Erich von Manstein']
      }
    ],
    result: 'Soviet victory; the German Sixth Army surrendered after Soviet forces encircled it.',
    background: 'German forces advanced toward the Volga and Caucasus oil fields in 1942. Stalingrad was a major industrial and transport center on the Volga.',
    forces: 'The campaign involved German, Soviet, Romanian, Italian, and Hungarian forces. Strength and losses varied greatly across its stages and are recorded differently by source.',
    strategy: 'Soviet forces defended the city and maintained crossings over the Volga, then launched Operation Uranus against exposed Axis flanks to encircle the German Sixth Army.',
    course: 'After months of urban fighting, Soviet forces surrounded the German Sixth Army in November 1942. The remaining encircled forces surrendered in February 1943.',
    significance: 'The defeat ended Germany\'s 1942 summer offensive and shifted the strategic initiative on the Eastern Front to the Soviet Union.',
    uncertaintyDisputed: 'The battle\'s start date depends on whether the approach fighting or the city assault is counted. Total military and civilian casualty estimates vary widely.',
    casualtyEstimate: 'Axis casualties are commonly estimated in the hundreds of thousands; Soviet military losses exceeded one million by some archival counts. Totals depend on the period and forces included.',
    sourceIds: ['britannica_academic']
  },

  'battle_of_the_bulge': {
    id: 'battle_of_the_bulge',
    warId: 'world_war_two',
    name: 'Battle of the Bulge',
    year: 1944,
    endYear: 1945,
    dateString: 'December 16, 1944-January 25, 1945 CE',
    locationName: 'Ardennes region of Belgium and Luxembourg',
    coordinates: [50.004, 5.720],
    sideAId: 'allied_western_front',
    sideBId: 'nazi_germany',
    winningSideId: 'allied_western_front',
    losingSideId: 'nazi_germany',
    outcome: 'Victory',
    outcomeClassification: 'decisive',
    outcomeConfidence: 'high',
    verificationStatus: 'verified',
    combatants: [
      {
        polityId: 'united_states',
        label: 'United States and U.S.-led Allied forces',
        commanders: ['Dwight D. Eisenhower', 'Omar Bradley', 'George S. Patton']
      },
      {
        polityId: 'united_kingdom',
        label: 'United Kingdom and British forces',
        commanders: ['Bernard Montgomery']
      },
      {
        polityId: 'nazi_germany',
        label: 'German forces',
        commanders: ['Adolf Hitler', 'Gerd von Rundstedt', 'Walter Model', 'Hasso von Manteuffel']
      }
    ],
    result: 'Allied victory; the German offensive failed to reach Antwerp and the front was restored.',
    background: 'Germany launched a surprise winter offensive through the Ardennes, aiming to split Allied forces and seize Antwerp.',
    forces: 'Hundreds of thousands of Allied and German troops fought across Belgium and Luxembourg; exact figures vary with the dates and sectors counted.',
    strategy: 'German forces sought to exploit surprise and poor weather to break through the Ardennes. Allied units held key road junctions while reserves counterattacked the salient.',
    course: 'The German advance created a salient in Allied lines but stalled short of the Meuse. Allied forces relieved Bastogne and pushed the German forces back.',
    significance: 'The failed offensive consumed German reserves and was the last major German attack on the Western Front.',
    uncertaintyDisputed: 'Casualty and equipment-loss figures vary depending on whether the wider Ardennes-Alsace campaign is included.',
    casualtyEstimate: 'Britannica estimates about 75,000 Allied and 120,000 German casualties; other official counts differ.',
    sourceIds: ['britannica_academic']
  },

  'battle_midway': {
    id: 'battle_midway',
    warId: 'world_war_two',
    name: 'Battle of Midway',
    year: 1942,
    dateString: 'June 3-7, 1942 CE',
    locationName: 'Near Midway Atoll, central Pacific',
    coordinates: [30.000, -178.000],
    sideAId: 'united_states',
    sideBId: 'empire_of_japan',
    winningSideId: 'united_states',
    losingSideId: 'empire_of_japan',
    outcome: 'Victory',
    outcomeClassification: 'decisive',
    outcomeConfidence: 'high',
    verificationStatus: 'verified',
    combatants: [
      {
        polityId: 'united_states',
        label: 'United States Pacific Fleet',
        commanders: ['Chester W. Nimitz', 'Frank Jack Fletcher', 'Raymond A. Spruance']
      },
      {
        polityId: 'empire_of_japan',
        label: 'Imperial Japanese Navy',
        commanders: ['Isoroku Yamamoto', 'Chūichi Nagumo', 'Tamon Yamaguchi']
      }
    ],
    result: 'Decisive U.S. naval victory; Japan lost four fleet carriers, while the United States lost Yorktown and Hammann.',
    background: 'Japan sought to seize Midway and draw the U.S. Pacific Fleet into a decisive carrier battle. U.S. code-breaking helped Nimitz prepare an ambush.',
    forces: 'The United States deployed three fleet carriers and land-based aircraft. Japan deployed four fleet carriers as part of a larger, dispersed operation.',
    strategy: 'U.S. forces used intelligence to position carrier groups northeast of Midway. Japanese forces began with an air attack on the atoll while searching for the U.S. fleet.',
    course: 'Carrier aircraft attacked in waves on June 4. U.S. dive-bombers struck three Japanese carriers; the fourth was later found and sunk. The Yorktown was sunk after Japanese counterattacks.',
    significance: 'The battle halted Japan\'s immediate expansion in the central Pacific and shifted the strategic initiative toward the Allies.',
    uncertaintyDisputed: 'Some operational details and loss accounting differ between U.S. and Japanese records; the exact significance as a singular turning point is debated.',
    casualtyEstimate: 'Britannica reports about 3,000 Japanese and 317 U.S. personnel killed; U.S. losses included one carrier and one destroyer.',
    sourceIds: ['britannica_academic']
  },

  'battle_73_easting': {
    id: 'battle_73_easting',
    warId: 'gulf_war_1990_1991',
    name: 'Battle of 73 Easting',
    year: 1991,
    dateString: 'February 26, 1991 CE',
    locationName: 'Southern Iraq, near the 73 Easting grid line',
    coordinates: [29.845, 46.791],
    sideAId: 'gulf_war_coalition',
    sideBId: 'republic_of_iraq',
    winningSideId: 'gulf_war_coalition',
    losingSideId: 'republic_of_iraq',
    outcome: 'Victory',
    outcomeClassification: 'victory',
    outcomeConfidence: 'high',
    verificationStatus: 'verified',
    combatants: [
      {
        polityId: 'united_states',
        label: 'U.S. VII Corps, including the 2nd Armored Cavalry Regiment',
        commanders: ['Frederick M. Franks Jr.', 'Don Holder', 'H. R. McMaster']
      },
      {
        polityId: 'united_kingdom',
        label: 'British 1st Armoured Division',
        commanders: ['Rupert Smith']
      },
      {
        polityId: 'republic_of_iraq',
        label: 'Iraqi Republican Guard and other Iraqi units',
        commanders: ['Salah Aboud Mahmoud']
      }
    ],
    result: 'Coalition armored victory; Iraqi defensive units were defeated and the VII Corps advance continued.',
    background: 'During the ground campaign of the Gulf War, U.S. VII Corps advanced into Iraq to engage Republican Guard forces defending the approaches to Kuwait.',
    forces: 'The engagement centered on U.S. armored cavalry and Iraqi armored and mechanized formations. Published vehicle-loss and casualty totals vary by scope and source.',
    strategy: 'U.S. units advanced east in poor visibility, using reconnaissance, thermal sights, artillery, and maneuver to locate and engage prepared Iraqi positions.',
    course: 'Fighting intensified near the 70-74 Easting lines. U.S. cavalry units engaged Iraqi tanks and infantry positions, with combat continuing into the evening.',
    significance: 'The engagement is a prominent example of modern armored combat and helped clear the way for the wider Coalition advance.',
    uncertaintyDisputed: 'The term can refer narrowly to the 2nd Armored Cavalry Regiment engagement or more broadly to nearby VII Corps operations; vehicle destruction totals vary by definition.',
    casualtyEstimate: 'The U.S. 2nd Armored Cavalry Regiment reported six killed and nineteen wounded. Iraqi estimates include hundreds killed or wounded and more than 1,000 captured, but totals depend on the engagement boundaries used.',
    sourceIds: ['us_army_jayhawk']
  },

  'battle_baghdad_2003': {
    id: 'battle_baghdad_2003',
    warId: 'iraq_war_2003_2011',
    name: 'Battle of Baghdad (2003)',
    year: 2003,
    dateString: 'April 3-12, 2003 CE',
    locationName: 'Baghdad, Iraq',
    coordinates: [33.315, 44.366],
    sideAId: 'us_led_coalition',
    sideBId: 'republic_of_iraq',
    winningSideId: 'us_led_coalition',
    losingSideId: 'republic_of_iraq',
    outcome: 'Victory',
    outcomeClassification: 'victory',
    outcomeConfidence: 'high',
    verificationStatus: 'verified',
    combatants: [
      {
        polityId: 'united_states',
        label: 'U.S.-led Coalition forces',
        commanders: ['George W. Bush', 'Tommy Franks', 'David D. McKiernan']
      },
      {
        polityId: 'republic_of_iraq',
        label: 'Iraqi forces under Saddam Hussein',
        commanders: ['Saddam Hussein', 'Qusay Hussein']
      }
    ],
    result: 'Coalition forces occupied Baghdad; organized Ba\'athist control of the capital collapsed, though fighting continued in parts of the city.',
    background: 'After the invasion of Iraq began in March 2003, U.S.-led forces advanced toward Baghdad, the political and military center of Saddam Hussein\'s government.',
    forces: 'U.S. Army and Marine formations fought Iraqi regular, Republican Guard, and paramilitary forces. Reported force totals vary by source and phase.',
    strategy: 'Coalition commanders used rapid armored advances and repeated incursions, then seized key government sites rather than clearing every neighborhood block by block.',
    course: 'U.S. forces secured the airport and conducted armored "Thunder Runs" through the city. The Republican Palace and central districts were occupied by April 9, with combat continuing afterward.',
    significance: 'The capture of Baghdad ended the Iraqi government\'s control of the capital but did not end the Iraq War or the ensuing insurgency.',
    uncertaintyDisputed: 'Iraqi military and civilian losses remain disputed; figures vary with the dates and areas included in the battle.',
    casualtyEstimate: 'A contemporary battle estimate lists 34 Coalition personnel killed and roughly 1,700-2,300 Iraqi combatants killed; totals vary by source and scope.',
    sourceIds: ['britannica_academic']
  },

  'battle_kyiv_2022': {
    id: 'battle_kyiv_2022',
    warId: 'russian_invasion_ukraine_2022',
    name: 'Battle of Kyiv (2022)',
    year: 2022,
    dateString: 'February 24-April 2, 2022 CE',
    locationName: 'Kyiv and surrounding Kyiv Oblast, Ukraine',
    coordinates: [50.450, 30.523],
    sideAId: 'ukraine',
    sideBId: 'russian_federation',
    winningSideId: 'ukraine',
    losingSideId: 'russian_federation',
    outcome: 'Victory',
    outcomeClassification: 'victory',
    outcomeConfidence: 'high',
    verificationStatus: 'verified',
    combatants: [
      {
        polityId: 'ukraine',
        label: 'Ukrainian Armed Forces and territorial defense',
        commanders: ['Oleksandr Syrskyi']
      },
      {
        polityId: 'russian_federation',
        label: 'Russian Armed Forces',
        commanders: []
      }
    ],
    result: 'Ukrainian defensive victory; Russian forces withdrew from the Kyiv region in early April.',
    background: 'Russia launched a major offensive toward Kyiv at the start of its full-scale invasion of Ukraine, seeking to capture the capital and force a rapid political outcome.',
    forces: 'Russian ground and airborne forces advanced from Belarus and other directions. Ukrainian regular forces, territorial defense units, and civilians mobilized to defend the capital.',
    strategy: 'Russian forces attempted to seize key approaches and encircle Kyiv. Ukrainian forces defended urban access routes, disrupted supply lines, and counterattacked around the city.',
    course: 'Russian forces advanced to the outskirts but failed to take or fully encircle the capital. Ukrainian counterattacks pushed them back; Russia announced a withdrawal and Ukraine retook the surrounding region.',
    significance: 'The defense of Kyiv prevented Russia from capturing Ukraine\'s capital and ended the initial northern offensive.',
    uncertaintyDisputed: 'This entry covers a broad campaign across Kyiv Oblast, not only fighting within the city. Military loss claims from both sides are incomplete and contested.',
    casualtyEstimate: 'Military casualty totals are disputed and not reliably established for the full Kyiv campaign.',
    sourceIds: ['britannica_academic']
  },

  'siege_mariupol_2022': {
    id: 'siege_mariupol_2022',
    warId: 'russian_invasion_ukraine_2022',
    name: 'Siege of Mariupol',
    year: 2022,
    endYear: 2022,
    dateString: 'February 24-May 20, 2022 CE',
    locationName: 'Mariupol, Ukraine',
    coordinates: [47.098, 37.610],
    sideAId: 'ukraine',
    sideBId: 'russian_federation',
    winningSideId: 'russian_federation',
    losingSideId: 'ukraine',
    outcome: 'Victory',
    outcomeClassification: 'victory',
    outcomeConfidence: 'high',
    verificationStatus: 'corroborated',
    combatants: [
      {
        polityId: 'ukraine',
        label: 'Ukrainian Armed Forces and National Guard',
        commanders: ['Denys Prokopenko', 'Serhiy Volynskyi']
      },
      {
        polityId: 'russian_federation',
        label: 'Russian forces and aligned separatist forces',
        commanders: ['Mikhail Mizintsev']
      }
    ],
    result: 'Russian victory; Ukrainian forces in the Azovstal complex surrendered after the city was encircled and captured.',
    background: 'Mariupol was a major port and industrial city on the Sea of Azov. Russian and aligned forces attacked it during the southern campaign of the 2022 invasion.',
    forces: 'Russian forces and aligned formations fought Ukrainian marines, National Guard, territorial defense, and other units. Civilian residents remained trapped during much of the siege.',
    strategy: 'Russian forces encircled and bombarded the city before advancing through its districts. Ukrainian defenders held out in the Azovstal steelworks after other positions fell.',
    course: 'The city was surrounded in early March. After prolonged urban fighting and an extended defense at Azovstal, Ukrainian forces ended their combat mission and surrendered in May.',
    significance: 'The capture secured Russian control of Mariupol and a land corridor along the Sea of Azov, at an enormous cost to the city and its residents.',
    uncertaintyDisputed: 'Civilian death tolls are unresolved and range from thousands to much higher estimates; military casualty claims are also disputed.',
    casualtyEstimate: 'The UN confirmed 1,348 civilian deaths by June 2022 and warned the true toll was likely thousands higher. Later estimates remain uncertain.',
    sourceIds: ['hrw_mariupol_report']
  },

  'battle_bakhmut': {
    id: 'battle_bakhmut',
    warId: 'russian_invasion_ukraine_2022',
    name: 'Battle of Bakhmut',
    year: 2022,
    endYear: 2023,
    dateString: 'July 2022-May 20, 2023 CE',
    locationName: 'Bakhmut, Donetsk Oblast, Ukraine',
    coordinates: [48.583, 38.000],
    sideAId: 'ukraine',
    sideBId: 'russian_federation',
    winningSideId: 'russian_federation',
    losingSideId: 'ukraine',
    outcome: 'Victory',
    outcomeClassification: 'victory',
    outcomeConfidence: 'medium',
    verificationStatus: 'corroborated',
    perspectiveNotes: 'Tactical capture of Bakhmut by Russian and Wagner Group forces; observers debate whether attrition losses outweighed strategic gains.',
    combatants: [
      {
        polityId: 'ukraine',
        label: 'Ukrainian Armed Forces',
        commanders: ['Oleksandr Syrskyi']
      },
      {
        polityId: 'russian_federation',
        label: 'Russian forces, including the Wagner Group and aligned forces',
        commanders: ['Yevgeny Prigozhin']
      }
    ],
    result: 'Russian forces captured most of Bakhmut by May 2023 after a prolonged battle of attrition; Ukrainian forces withdrew from the city.',
    background: 'The fight developed during Russia\'s 2022 eastern offensive. Bakhmut became the focus of repeated assaults and a major Ukrainian defensive effort in Donetsk Oblast.',
    forces: 'Russian regular forces and Wagner Group units fought Ukrainian regular, National Guard, and territorial defense units. Reliable total strength figures are not available.',
    strategy: 'Russian forces used repeated infantry assaults and artillery to press toward and through the city. Ukraine reinforced the defense and later withdrew from positions inside Bakhmut while counterattacking on the flanks.',
    course: 'Fighting around the approaches intensified from mid-2022 and developed into urban combat. Russian forces took the city center and most districts by May 2023; fighting continued on nearby flanks.',
    significance: 'The battle became a major example of attritional urban warfare. The city\'s tactical value and the strategic meaning of its capture remain debated.',
    uncertaintyDisputed: 'The precise start and end dates vary by definition. Casualty claims by both sides are highly contested and independent totals are unavailable.',
    casualtyEstimate: 'No reliable comprehensive casualty total is established; both sides suffered heavy losses over many months.',
    sourceIds: ['isw_bakhmut_retrospective']
  },

  'battle_avdiivka': {
    id: 'battle_avdiivka',
    warId: 'russian_invasion_ukraine_2022',
    name: 'Battle of Avdiivka',
    year: 2023,
    endYear: 2024,
    dateString: 'October 10, 2023-February 17, 2024 CE',
    locationName: 'Avdiivka, Donetsk Oblast, Ukraine',
    coordinates: [48.130, 37.770],
    sideAId: 'ukraine',
    sideBId: 'russian_federation',
    winningSideId: 'russian_federation',
    losingSideId: 'ukraine',
    outcome: 'Victory',
    outcomeClassification: 'victory',
    outcomeConfidence: 'medium',
    verificationStatus: 'corroborated',
    combatants: [
      {
        polityId: 'ukraine',
        label: 'Ukrainian Armed Forces',
        commanders: ['Oleksandr Syrskyi', 'Oleksandr Tarnavskyi']
      },
      {
        polityId: 'russian_federation',
        label: 'Russian Armed Forces and aligned formations',
        commanders: ['Andrey Mordvichev']
      }
    ],
    result: 'Russian forces captured Avdiivka after Ukrainian forces withdrew to avoid encirclement.',
    background: 'Avdiivka had been near the front line since 2014 and was heavily fortified. Russia launched a renewed offensive against the city in October 2023.',
    forces: 'Russian combined-arms formations attacked Ukrainian brigades defending the city and its approaches. Reported force strengths vary by date and source.',
    strategy: 'Russian forces applied pressure from multiple directions with artillery, armor, infantry, and air-delivered glide bombs. Ukrainian defenders held prepared positions and later withdrew to new lines.',
    course: 'Russian forces made incremental advances through late 2023 before breaking through the southern and northern defenses in early 2024. Ukraine withdrew from the city on February 17.',
    significance: 'The capture was Russia\'s largest territorial gain since Bakhmut, but its broader strategic impact and the cost of the battle are disputed.',
    uncertaintyDisputed: 'Both sides issued conflicting casualty and equipment-loss claims. Independent comprehensive totals are unavailable.',
    casualtyEstimate: 'No independently verified total is established; estimates of Russian killed and wounded vary widely.',
    sourceIds: ['isw_avdiivka_retrospective']
  },

  'pokrovsk_offensive': {
    id: 'pokrovsk_offensive',
    warId: 'russian_invasion_ukraine_2022',
    name: 'Pokrovsk Offensive',
    year: 2024,
    endYear: 2026,
    dateString: 'July 2024-February 2026 CE',
    locationName: 'Pokrovsk and Myrnohrad, Donetsk Oblast, Ukraine',
    coordinates: [48.283, 37.183],
    sideAId: 'ukraine',
    sideBId: 'russian_federation',
    winningSideId: 'russian_federation',
    losingSideId: 'ukraine',
    outcome: 'Victory',
    outcomeClassification: 'victory',
    outcomeConfidence: 'low',
    verificationStatus: 'single_source',
    perspectiveNotes: 'Battlefield capture of Pokrovsk and Myrnohrad reported by ISW (Feb 2026); wider operational impact within the ongoing Russo-Ukrainian war remains unsettled.',
    combatants: [
      {
        polityId: 'ukraine',
        label: 'Ukrainian Armed Forces',
        commanders: []
      },
      {
        polityId: 'russian_federation',
        label: 'Russian Armed Forces',
        commanders: []
      }
    ],
    result: 'Russian forces captured Pokrovsk and Myrnohrad by early 2026 after a prolonged campaign; subsequent strategic effects remain unsettled.',
    background: 'After the capture of Avdiivka, Russian forces advanced northwest toward Pokrovsk, a Ukrainian logistics and transport hub in Donetsk Oblast.',
    forces: 'Russian and Ukrainian forces fought across a broad front that shifted over more than a year. Reported force levels and losses vary by source and date.',
    strategy: 'Russian forces pressed toward Pokrovsk and Myrnohrad through repeated assaults and flanking advances. Ukrainian forces defended the approaches, counterattacked locally, and sought to preserve supply routes.',
    course: 'The offensive began with advances in July 2024, expanded through surrounding settlements, and later included fighting inside Pokrovsk. Russian forces took the cities by early 2026, according to ISW assessment.',
    significance: 'The campaign produced Russia\'s largest territorial gain since Bakhmut, but the broader operational consequences remain uncertain.',
    uncertaintyDisputed: 'Front-line control changed repeatedly and claims of encirclement, capture, and losses were contested. This record reflects the reported capture by February 2026, not a conclusion of the wider war.',
    casualtyEstimate: 'No independently verified comprehensive casualty total is available.',
    sourceIds: ['isw_pokrovsk_2026']
  },

  'battle_of_otlukbeli': {
    id: 'battle_of_otlukbeli',
    name: 'Battle of Otlukbeli',
    alternativeNames: ['Otlukbeli Meydan Muharebesi', 'Battle of Başkent', 'Battle of Tercan'],
    year: 1473,
    dateString: 'August 11, 1473 CE',
    locationName: 'Otlukbeli (near Tercan and Erzincan), Eastern Anatolia, present-day Turkey',
    coordinates: [39.97361, 40.02222],
    historicalRegion: 'Anatolia / Middle East',
    presentDayCountry: 'Turkey',
    sideAId: 'ottoman_empire',
    sideBId: 'aq_qoyunlu',
    winningSideId: 'ottoman_empire',
    losingSideId: 'aq_qoyunlu',
    outcome: 'Victory',
    outcomeClassification: 'decisive',
    outcomeConfidence: 'high',
    verificationStatus: 'verified',
    combatants: [
      {
        polityId: 'ottoman_empire',
        label: 'Ottoman Empire',
        commanders: ['Sultan Mehmed II (Mehmed the Conqueror)', 'Şehzade Mustafa', 'Şehzade Bayezid', 'Davud Pasha', 'Gedik Ahmed Pasha', 'Mahmud Pasha'],
        estimatedStrength: 'Approx. 70,000–100,000 soldiers (historians often cite ~85,000, including Janissary musketeers and field artillery)'
      },
      {
        polityId: 'aq_qoyunlu',
        label: 'Aq Qoyunlu Confederation',
        commanders: ['Uzun Hasan', 'Ughurlu Muhammad', 'Zayn-al-Abidin Mirza †', 'Pir Ahmed'],
        estimatedStrength: 'Contemporary chronicles claim 70,000–300,000 (largely Turkmen light and heavy cavalry; exact modern figure uncertain)'
      }
    ],
    result: 'Decisive Ottoman victory; Uzun Hasan defeated and Ottoman control confirmed across Anatolia.',
    background: 'Competition between Ottoman Sultan Mehmed II and Aq Qoyunlu ruler Uzun Hasan intensified over Karaman, Trabzon (conquered by the Ottomans in 1461), and Aq Qoyunlu diplomatic alliances with Venice and European powers aiming to supply firearms against the Ottomans.',
    forces: 'Disciplined Ottoman standing forces, Janissary infantry armed with arquebuses, and mobile wagon-fortified cannon batteries vs. Uzun Hasan\'s predominantly traditional Turkmen cavalry confederation.',
    strategy: 'Mehmed II marched deep into eastern Anatolia to force a pitched battle near Erzincan after an earlier Aq Qoyunlu vanguard clash near Malatya (August 1, 1473), anchoring his center behind artillery and firearms rather than engaging solely in cavalry skirmishes.',
    course: 'On August 11, 1473, Ottoman right and left flanks commanded by princes Mustafa and Bayezid alongside concentrated gunpowder artillery volleys shattered the Aq Qoyunlu cavalry charges. Uzun Hasan\'s son Zayn-al-Abidin was killed, senior commanders were captured, and Uzun Hasan fled the field.',
    significance: 'Halted Aq Qoyunlu westward expansion into Anatolia, secured eastern frontier fortresses such as Şebinkarahisar, and paved the way for Aq Qoyunlu internal fragmentation and eventual overthrow by the Safavids.',
    consequences: 'Uzun Hasan relinquished claims west of the Euphrates; Ottoman hegemony in Anatolia remained unchallenged from the east until the rise of the Safavid dynasty under Shah Ismail.',
    uncertaintyDisputed: 'Exact troop counts (particularly high figures of 200,000–300,000 cited in some medieval chronicles for Aq Qoyunlu forces) are treated with scholarly caution; the decisive Ottoman victory is unanimously attested.',
    casualtyEstimate: 'Early chronicle accounts report heavy Aq Qoyunlu losses and several thousand Ottoman casualties, though exact statistical counts cannot be independently audited.',
    sourceIds: ['tdv_islam_ansiklopedisi_otlukbeli', 'iranica_aq_qoyunlu', 'msb_otlukbeli_1473', 'babinger_mehmed_1992']
  },

  'battle_badr': {
    id: 'battle_badr',
    name: 'Battle of Badr',
    alternativeNames: ['Yawm al-Furqan (The Day of the Criterion)', 'Ghazwat Badr'],
    year: 624,
    dateString: 'March 13, 624 CE (17 Ramadan 2 AH)',
    locationName: 'Wells of Badr, Hejaz, present-day Saudi Arabia',
    coordinates: [23.73333, 38.76667],
    historicalRegion: 'Arabian Peninsula / Hejaz',
    presentDayCountry: 'Saudi Arabia',
    sideAId: 'first_islamic_state',
    sideBId: 'quraysh',
    winningSideId: 'first_islamic_state',
    losingSideId: 'quraysh',
    outcome: 'Victory',
    outcomeClassification: 'decisive',
    outcomeConfidence: 'high',
    verificationStatus: 'verified',
    combatants: [
      {
        polityId: 'first_islamic_state',
        label: 'Muslims of Medina (First Islamic State)',
        commanders: ['Muhammad', 'Hamza ibn Abd al-Muttalib', 'Ali ibn Abi Talib', 'Abu Bakr', 'Umar ibn al-Khattab', 'Sa\'d ibn Mu\'adh'],
        estimatedStrength: 'Approx. 313 men (Muhajirun and Medinese Ansar), 2 horses, 70 camels'
      },
      {
        polityId: 'quraysh',
        label: 'Quraysh of Mecca',
        commanders: ['Amr ibn Hisham (Abu Jahl) †', 'Utba ibn Rabi\'a †', 'Shaybah ibn Rabi\'ah †', 'Umayya ibn Khalaf †', 'Al-Walid ibn Utba †'],
        estimatedStrength: 'Approx. 600–1,000 fighters (commonly cited ~950–1,000), ~100 horses, 170 camels'
      }
    ],
    result: 'Decisive victory for the Muslims of Medina; Quraysh leadership suffered severe losses and withdrew.',
    background: 'Following years of persecution in Mecca and the Hijrah (migration) to Medina in 622 CE, tensions escalated after Meccans confiscated Muslim property. In early 624 CE, a force from Medina marched to intercept a major Quraysh trade caravan returning from Syria.',
    forces: 'A small, lightly equipped Muslim force comprising Meccan emigrants (Muhajirun) and Medinese allies (Ansar of Aws and Khazraj) opposed a significantly larger, heavily armed Quraysh relief army mobilized from Mecca.',
    strategy: 'Advised by al-Hubab ibn al-Mundhir, Muhammad positioned the Muslim forces to control the strategic water wells at Badr and formed compact, disciplined defensive ranks facing westward rather than dispersing in traditional tribal skirmishing.',
    course: 'After opening duels in which Muslim champions Hamza, Ali, and Ubayda ibn al-Harith prevailed against Quraysh notables, a general engagement broke out. Despite numerical inferiority, coordinated Muslim ranks broke Quraysh morale, killing key Meccan commanders including Amr ibn Hisham (Abu Jahl).',
    significance: 'Transformed the nascent Medinese community into a recognized political and military power in western Arabia and set the trajectory of the Muslim–Quraysh conflict until the conquest of Mecca (630 CE).',
    consequences: 'Quraysh lost numerous senior elders and prestige; roughly 70 Meccan captives were taken and mostly ransomed, while Medina\'s internal unity and regional alliances strengthened markedly.',
    uncertaintyDisputed: 'Traditional early Arabic historiography supplies nearly all narrative details, with minor variations across chronicles regarding Quraysh contingent sizes (600–1,000); the Muslim victory is undisputed across historical scholarship.',
    casualtyEstimate: 'Muslims of Medina: 14 killed (6 Muhajirun, 8 Ansar). Quraysh of Mecca: approx. 70 killed and 70 captured in traditional historical accounts.',
    sourceIds: ['oxford_badr_624', 'islam_museum_badr', 'watt_muhammad_medina']
  }
};
