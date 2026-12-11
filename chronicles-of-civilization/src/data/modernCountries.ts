import { ModernCountrySuccessor } from '../types';

export const MODERN_COUNTRY_SUCCESSORS: Record<string, ModernCountrySuccessor> = {
  'india': {
    modernCountry: 'Republic of India',
    isoCode: 'IND',
    center: [20.5937, 78.9629],
    successors: [
      {
        polityId: 'maurya_empire',
        periodString: 'c. 322–185 BCE',
        relationship: 'predecessor_state',
        notes: 'United northern and central Indian subcontinent with capital at Pataliputra (Patna), introducing pan-subcontinental administration and Buddhist cultural missions.'
      },
      {
        polityId: 'gupta_empire',
        periodString: 'c. 319–550 CE',
        relationship: 'predecessor_state',
        notes: 'Classical golden age of Sanskrit literature, mathematics (decimal system and zero), and astronomical treatises.'
      },
      {
        polityId: 'delhi_sultanate',
        periodString: '1206–1526 CE',
        relationship: 'predecessor_state',
        notes: 'Series of five successive Islamic dynasties (Mamluk, Khalji, Tughlaq, Sayyid, Lodi) establishing centralized authority in Delhi.'
      },
      {
        polityId: 'mughal_empire',
        periodString: '1526–1857 CE',
        relationship: 'predecessor_state',
        notes: 'Early modern gunpowder empire unifying nearly the entire subcontinent, generating landmark architecture and immense textile trade.'
      },
      {
        polityId: 'british_empire',
        periodString: '1757–1947 CE',
        relationship: 'colonial_administration',
        notes: 'Administered under the British East India Company (Company Rule) and directly under the British Crown (British Raj) until partition and independence in 1947.'
      }
    ]
  },

  'italy': {
    modernCountry: 'Italian Republic',
    isoCode: 'ITA',
    center: [41.8719, 12.5674],
    successors: [
      {
        polityId: 'roman_empire',
        periodString: '509 BCE – 476 CE',
        relationship: 'predecessor_state',
        notes: 'Roman Republic and Empire centered at Rome, transforming the Italian peninsula into the core of Mediterranean civilization.'
      },
      {
        polityId: 'byzantine_empire',
        periodString: '535–751 CE',
        relationship: 'territorial_overlap',
        notes: 'Justinian\'s Gothic War reconquered Italy; Byzantine administration endured as the Exarchate of Ravenna and Katepanikion of Italy.'
      },
      {
        polityId: 'holy_roman_empire',
        periodString: '962–1806 CE',
        relationship: 'territorial_overlap',
        notes: 'Northern Italy constituted the Kingdom of Italy within the Holy Roman Empire, giving rise to fiercely independent city-republics (Venice, Florence, Genoa, Milan).'
      },
      {
        polityId: 'napoleonic_france',
        periodString: '1796–1814 CE',
        relationship: 'territorial_overlap',
        notes: 'Reorganized under French revolutionary control as the Kingdom of Italy (Napoleon as King) and annexed departments, introducing the civil code.'
      }
    ]
  },

  'turkey': {
    modernCountry: 'Republic of Turkey',
    isoCode: 'TUR',
    center: [38.9637, 35.2433],
    successors: [
      {
        polityId: 'achaemenid',
        periodString: '546–334 BCE',
        relationship: 'territorial_overlap',
        notes: 'Anatolia organized into four imperial satrapies (Lydia, Sparda, Cappadocia, Cilicia) under Persian imperial governors.'
      },
      {
        polityId: 'macedon',
        periodString: '334–301 BCE',
        relationship: 'territorial_overlap',
        notes: 'Liberated Greek coastal cities; subsequently fractured among Antigonid and Seleucid Diadochi realms.'
      },
      {
        polityId: 'roman_empire',
        periodString: '133 BCE – 330 CE',
        relationship: 'predecessor_state',
        notes: 'Kingdom of Pergamon willed to Rome; Asia Minor became one of the wealthiest Roman provinces.'
      },
      {
        polityId: 'byzantine_empire',
        periodString: '330–1453 CE',
        relationship: 'predecessor_state',
        notes: 'Anatolia served as the agricultural, military, and human reservoir for the Byzantine Empire with capital at Constantinople.'
      },
      {
        polityId: 'ottoman_empire',
        periodString: '1299–1922 CE',
        relationship: 'predecessor_state',
        notes: 'Direct imperial predecessor state; transformed into the modern secular Turkish Republic under Mustafa Kemal Atatürk in 1923.'
      }
    ]
  },

  'china': {
    modernCountry: 'People\'s Republic of China',
    isoCode: 'CHN',
    center: [35.8617, 104.1954],
    successors: [
      {
        polityId: 'han_dynasty',
        periodString: '202 BCE – 220 CE',
        relationship: 'predecessor_state',
        notes: 'Established Confucian administrative model, opened the Silk Road, and crystallized Han ethnic identity.'
      },
      {
        polityId: 'tang_dynasty',
        periodString: '618–907 CE',
        relationship: 'predecessor_state',
        notes: 'Golden age of cosmopolitan civilization, classical poetry, and Silk Road trade spanning from the Pacific to Central Asia.'
      },
      {
        polityId: 'song_dynasty',
        periodString: '960–1279 CE',
        relationship: 'predecessor_state',
        notes: 'Commercial revolution, invention of magnetic compass, movable type, and explosive gunpowder weapons.'
      },
      {
        polityId: 'mongol_empire',
        periodString: '1271–1368 CE (Yuan Dynasty)',
        relationship: 'predecessor_state',
        notes: 'Kublai Khan unified China after three centuries of division, moving the capital to Khanbaliq (modern Beijing).'
      },
      {
        polityId: 'ming_dynasty',
        periodString: '1368–1644 CE',
        relationship: 'predecessor_state',
        notes: 'Restoration of native Han governance, construction of the stone Great Wall and the Forbidden City, Zheng He treasure voyages.'
      },
      {
        polityId: 'qing_dynasty',
        periodString: '1644–1912 CE',
        relationship: 'predecessor_state',
        notes: 'Manchu dynasty expanding borders to encompass Tibet, Xinjiang, Mongolia, and Taiwan, creating the territorial shape of modern China.'
      }
    ]
  }
};
