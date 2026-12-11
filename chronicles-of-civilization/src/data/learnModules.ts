import { LearnModule } from '../types';

export const LEARN_MODULES: LearnModule[] = [
  {
    id: 'mongol_expansion',
    title: 'The Rise of the Mongol Empire',
    subtitle: 'From Nomadic Steppe Feuds to the Largest Contiguous Empire in World History',
    era: 'medieval',
    estimatedMinutes: 8,
    description: 'Follow the dramatic expansion of the Mongol Empire across 13th-century Eurasia, examining how Genghis Khan reorganized nomad society and deployed superior mobility and siegecraft.',
    steps: [
      {
        stepNumber: 1,
        title: 'Step 1: Steppe Fragmentation & The Rise of Temüjin',
        year: 1200,
        targetCoords: [47.5, 106.0],
        zoom: 4,
        highlightPolities: ['mongol_empire'],
        narrativeText: 'In the late 12th century, the Mongolian plateau was consumed by incessant tribal blood feuds among the Tatars, Kereits, Merkits, Naimans, and Khamag Mongols. Temüjin, whose father Yesügei had been poisoned by Tatars, survived extreme hardship and built an army based on loyalty and merit rather than aristocratic clan nobility.',
        keyInsights: [
          'Nomadic society was fragmented by blood-feud vengeance cycles.',
          'Temüjin broke traditional tribal ties by integrating captured warriors directly into his own personal guard.'
        ],
        sourceReference: 'The Secret History of the Mongols; de Rachewiltz (Brill 2006).'
      },
      {
        stepNumber: 2,
        title: 'Step 2: The 1206 Kurultai & Proclamation of Genghis Khan',
        year: 1206,
        targetCoords: [48.7, 111.0],
        zoom: 5,
        highlightPolities: ['mongol_empire'],
        narrativeText: 'Having eliminated or absorbed all rival steppe federations, Temüjin convened a grand national assembly (Kurultai) at the source of the Onon River in the spring of 1206. Shaman Teb Tenggeri declared him chosen by the Eternal Blue Sky (Tengri), and the assembly acclaimed him Genghis Khan ("Universal Ruler"). He codified the Yassa legal code and reorganized the entire populace into a decimal military system.',
        keyInsights: [
          'Decimal military structure: units of 10, 100, 1,000, and 10,000 (Tumen).',
          'Promulgation of the Yassa: severe penalties for theft, treason, and unauthorized pillaging.'
        ],
        sourceReference: 'Cambridge History of Inner Asia: The Chinggisid Age.'
      },
      {
        stepNumber: 3,
        title: 'Step 3: Striking Northern China & The Fall of Zhongdu',
        year: 1215,
        targetCoords: [39.9, 116.4],
        zoom: 5,
        highlightPolities: ['mongol_empire', 'song_dynasty'],
        highlightBattles: ['battle_zhongdu'],
        narrativeText: 'Turning southward, Genghis Khan struck the Tangut Western Xia and then bypassed the Great Wall to engage the wealthy Jurchen Jin dynasty. After crushing the elite Jin army at Yehuling in 1211, the Mongols surrounded the imperial capital of Zhongdu (Beijing), taking it by starvation siege in 1215 and absorbing thousands of Chinese siege engineers and gunpowder specialists.',
        keyInsights: [
          'Mongol assimilation of Chinese counterweight siege artillery and gunpowder bombs.',
          'Forced relocation of artisans and engineers to service the imperial military machine.'
        ],
        sourceReference: 'Sneath, The Headless State: Aristocratic Orders, Kinship and Territory (2007).'
      },
      {
        stepNumber: 4,
        title: 'Step 4: The Khwarazmian Blitzkrieg & Subutai\'s Great Raid',
        year: 1221,
        targetCoords: [39.6, 66.9],
        zoom: 4,
        highlightPolities: ['mongol_empire', 'abbasid_caliphate'],
        narrativeText: 'When the governor of Otrar slaughtered a 500-camel Mongol diplomatic and trade caravan, Genghis Khan launched an unstoppable punitive campaign into Central Asia. Dividing his army into multiple converging columns across the Kyzylkum Desert, he sacked Bukhara, Samarkand, and Gurganj, while Subutai and Jebe embarked on a legendary 5,000-mile cavalry reconnaissance around the Caspian Sea, crushing the Rus\' at the Kalka River in 1223.',
        keyInsights: [
          'Converging multi-column operations across seemingly impassable desert topography.',
          'Psychological warfare: offering complete surrender terms or total annihilation.'
        ],
        sourceReference: 'Juvayni, Genghis Khan: The History of the World-Conqueror (trans. Boyle).'
      },
      {
        stepNumber: 5,
        title: 'Step 5: Fragmentation into Four Uluses (Pax Mongolica)',
        year: 1260,
        targetCoords: [42.0, 60.0],
        zoom: 3,
        highlightPolities: ['mongol_empire'],
        narrativeText: 'By 1260, the unified empire fractured along regional lines following the Toluid Civil War between Kublai and Ariq Böke. Four grand successor states emerged: the Yuan Dynasty in China, the Ilkhanate in Persia, the Chagatai Khanate in Central Asia, and the Golden Horde across Russia. Under the Pax Mongolica, transcontinental trade reached its historic zenith.',
        keyInsights: [
          'Division into four autonomous khanates: Yuan, Ilkhanate, Chagatai, Golden Horde.',
          'Pax Mongolica secured safe transit for merchants and ambassadors like Marco Polo.'
        ],
        sourceReference: 'Allsen, Culture and Conquest in Mongol Eurasia (Cambridge 2001).'
      }
    ]
  },

  {
    id: 'alexander_conquests',
    title: 'The Campaigns of Alexander the Great',
    subtitle: 'From the Plains of Chaeronea to the Banks of the Indus',
    era: 'classical',
    estimatedMinutes: 7,
    description: 'Trace the unbroken string of tactical victories that shattered the Achaemenid Persian Empire and planted Greek civilization across Egypt, Mesopotamia, and Central Asia.',
    steps: [
      {
        stepNumber: 1,
        title: 'Step 1: Crossing the Hellespont into Asia',
        year: -333,
        targetCoords: [40.2, 27.2],
        zoom: 5,
        highlightPolities: ['macedon', 'achaemenid'],
        narrativeText: 'In the spring of 334 BCE, 20-year-old King Alexander III of Macedon crossed the Hellespont into Asia Minor with 32,000 infantry and 5,100 cavalry. At the Granicus River, he led his Companion cavalry across the steep riverbed under heavy missile fire to rout the Persian satraps and liberate the Ionian Greek cities.',
        keyInsights: [
          'Philip II\'s tactical innovation: the 18-foot sarissa pike combined with heavy shock cavalry.',
          'Strategic aim: eliminating Persian naval support by capturing the Mediterranean coast on foot.'
        ],
        sourceReference: 'Arrian, Anabasis of Alexander, Book I.'
      },
      {
        stepNumber: 2,
        title: 'Step 2: The Tactical Pivot at Issus & Siege of Tyre',
        year: -332,
        targetCoords: [36.5, 36.1],
        zoom: 5,
        highlightPolities: ['macedon', 'achaemenid'],
        narrativeText: 'In November 333 BCE, King Darius III cut behind Alexander\'s line of communication at Issus. Despite being trapped on a narrow coastal plain, Alexander charged the Persian royal chariot, causing Darius to flee. Alexander subsequently spent seven months constructing a half-mile causeway through open sea to reduce the island citadel of Tyre, neutralizing the Persian naval fleet.',
        keyInsights: [
          'Issus neutralized Persian numeric superiority due to the restricted coastal terrain.',
          'Tyre siege proved Macedonian engineering prowess could breach offshore fortresses.'
        ],
        sourceReference: 'Curtius Rufus, Histories of Alexander the Great.'
      },
      {
        stepNumber: 3,
        title: 'Step 3: Gaugamela & The Burning of Persepolis',
        year: -330,
        targetCoords: [36.3, 43.1],
        zoom: 4,
        highlightPolities: ['macedon', 'achaemenid'],
        highlightBattles: ['battle_gaugamela'],
        narrativeText: 'On October 1, 331 BCE, Alexander met Darius III at Gaugamela on a leveled plain designed for scythed chariots. Executing an oblique cavalry advance, Alexander forced a gap in the Persian line and drove a wedge into the royal center. Darius fled again; Alexander claimed Babylon, Susa, and burned Persepolis in retribution for the 480 BCE burning of the Athenian Acropolis.',
        keyInsights: [
          'Gaugamela effectively dissolved Achaemenid central authority.',
          'Capture of the Persian imperial treasuries at Susa injected immense liquidity into Mediterranean economies.'
        ],
        sourceReference: 'Arrian, Anabasis of Alexander, Book III.'
      },
      {
        stepNumber: 4,
        title: 'Step 4: Battle of the Hydaspes & The Army Mutiny',
        year: -325,
        targetCoords: [32.6, 73.6],
        zoom: 4,
        highlightPolities: ['macedon'],
        narrativeText: 'Crossing the Hindu Kush into the Punjab, Alexander confronted King Porus at the Battle of the Hydaspes in 326 BCE, executing a complex monsoon river crossing to outflank 200 war elephants. However, at the Hyphasis (Beas) River, his exhausted veterans mutinied, refusing to march further toward the mighty Nanda Empire of Magadha, compelling him to turn south along the Indus.',
        keyInsights: [
          'Introduction of war elephants into Hellenistic military doctrine.',
          'The mutiny demonstrated the limits of royal charismatic command over weary Macedonian veterans.'
        ],
        sourceReference: 'Plutarch, Life of Alexander; Arrian, Book V.'
      }
    ]
  },

  {
    id: 'fall_of_rome',
    title: 'The Collapse of the Western Roman Empire',
    subtitle: 'From the Pax Romana to the Germanic Successor Kingdoms',
    era: 'late_antiquity',
    estimatedMinutes: 6,
    description: 'Investigate the complex web of external invasions, fiscal crises, military decentralization, and political instability that led to the collapse of the Western Roman Empire.',
    steps: [
      {
        stepNumber: 1,
        title: 'Step 1: The Imperial Zenith Under Trajan',
        year: 117,
        targetCoords: [41.9, 12.5],
        zoom: 4,
        highlightPolities: ['roman_empire'],
        narrativeText: 'In 117 CE under Emperor Trajan, the Roman Empire encompassed five million square kilometers and an estimated seventy million inhabitants, extending from northern Britain to the Persian Gulf. Roman legions guarded permanent stone limes frontiers along the Rhine and Danube, sustained by Mediterranean maritime commerce and unified Roman law.',
        keyInsights: [
          'Unprecedented infrastructure: 80,000 km of paved roads and standard gold/silver coinage.',
          'Frontier defense relied on peaceful hinterlands and subsidized client buffer kingdoms.'
        ],
        sourceReference: 'Cambridge Ancient History: The High Empire (Vol. XI).'
      },
      {
        stepNumber: 2,
        title: 'Step 2: The Third Century Crisis & Administrative Partition',
        year: 284,
        targetCoords: [40.0, 20.0],
        zoom: 4,
        highlightPolities: ['roman_empire'],
        narrativeText: 'Between 235 and 284 CE, over twenty-six claimant emperors reigned amidst civil war, hyperinflation, plague, and Germanic raids. Emperor Diocletian restored order by creating the Tetrarchy (rule of four), officially recognizing that the vast empire could no longer be effectively administered from a single capital by one ruler.',
        keyInsights: [
          'Devaluation of the silver denarius sparked profound economic dislocation.',
          'Shift of political power from Rome to militarized frontier capitals (Mediolanum, Trier, Sirmium, Nicomedia).'
        ],
        sourceReference: 'Jones, The Later Roman Empire, 284–602 (Blackwell 1964).'
      },
      {
        stepNumber: 3,
        title: 'Step 3: The Great Migrations & Sacks of Rome',
        year: 410,
        targetCoords: [41.9, 12.5],
        zoom: 5,
        highlightPolities: ['roman_empire'],
        narrativeText: 'Pressured by the westward thrust of the Huns from Central Asia, Visigoths, Vandals, and Suebi crossed the Roman frontiers in unprecedented numbers. Following the catastrophic Roman defeat at Adrianople (378 CE), Visigothic king Alaric sacked Rome in 410 CE—the first foreign capture of the city in eight hundred years—shattering imperial prestige.',
        keyInsights: [
          'Barbarian groups were often Roman allies (foederati) seeking land and legal status within imperial borders.',
          'Vandals conquered Carthage in 439 CE, depriving the Western Empire of vital grain and tax revenue.'
        ],
        sourceReference: 'Heather, The Fall of the Roman Empire: A New History of Rome and the Barbarians (Oxford 2005).'
      },
      {
        stepNumber: 4,
        title: 'Step 4: The 476 CE Denouement at Ravenna',
        year: 476,
        targetCoords: [44.4, 12.2],
        zoom: 5,
        highlightPolities: ['roman_empire', 'byzantine_empire'],
        narrativeText: 'By 476 CE, the Western Roman government exercised direct authority over little more than northern Italy. Germanic foederati commander Odoacer deposed the figurehead emperor Romulus Augustulus at Ravenna. Rather than crowning a puppet successor, Odoacer packaged the imperial regalia and dispatched them to Emperor Zeno in Constantinople, ruling Italy under Eastern Roman suzerainty.',
        keyInsights: [
          'The collapse was largely institutional in the West; the Eastern Roman (Byzantine) Empire survived another millennium.',
          'Western Europe fragmented into post-Roman Germanic kingdoms (Franks, Visigoths, Ostrogoths, Anglo-Saxons).'
        ],
        sourceReference: 'Ward-Perkins, The Fall of Rome and the End of Civilization (Oxford 2005).'
      }
    ]
  }
];
