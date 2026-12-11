import { HistoricalClaim } from '../types';

export const HISTORICAL_CLAIMS: Record<string, HistoricalClaim> = {
  'achaemenid_population_size': {
    id: 'achaemenid_population_size',
    entityId: 'achaemenid',
    topic: 'Imperial Population and Percentage of Global Humanity',
    claimA: {
      description: 'The Achaemenid Empire ruled approximately 49.4 million out of an estimated global population of 112.4 million in 480 BCE, representing roughly 44% of humankind.',
      source: 'McEvedy & Jones, Atlas of World Population History (1978); Guinness World Records historical demography consensus.'
    },
    claimB: {
      description: 'Recent archaeological surveys in the Persian heartland and Nile Delta suggest global population was higher (c. 150–160 million), placing Persian imperial share closer to 25–30%.',
      source: 'Scheidel, The Great Leveler / Princeton/Stanford Working Papers in Classics (2015).'
    },
    status: 'disputed'
  },

  'constantinople_gate_breach': {
    id: 'constantinople_gate_breach',
    entityId: 'byzantine_empire',
    topic: 'The Fall of Constantinople: The Kerkoporta Postern Gate',
    claimA: {
      description: 'The small Kerkoporta sally-port gate was inadvertently left unlocked or unbarred by defenders during the chaotic night bombardment, allowing fifty Janissaries to climb the wall and raise the Ottoman standard.',
      source: 'Ducas, Byzantine History (contemporary 15th-century chronicle); adopted by Steven Runciman (The Fall of Constantinople 1453).'
    },
    claimB: {
      description: 'The Kerkoporta story is a post-conquest dramatic trope designed to explain the catastrophic collapse without acknowledging the complete structural exhaustion of the defenders at the Romanus Gate.',
      source: 'Marios Philippides & Walter K. Hanak, The Siege and the Fall of Constantinople in 1453: Historiography, Topography, and Military Studies (Ashgate 2011).'
    },
    status: 'disputed'
  },

  'gaugamela_persian_strength': {
    id: 'gaugamela_persian_strength',
    entityId: 'macedon',
    topic: 'Persian Imperial Troop Strength at Gaugamela',
    claimA: {
      description: 'Classical accounts (Arrian, Plutarch, Diodorus Siculus) report Persian numbers between 250,000 and 1,000,000 men with 200 scythed chariots.',
      source: 'Arrian, Anabasis of Alexander, Book III; Diodorus Siculus, Bibliotheca historica.'
    },
    claimB: {
      description: 'Modern logistical analysis of campsite space, water availability near Arbela, and satrapal recruitment ceilings indicate Persian forces realistically numbered between 50,000 and 100,000 troops.',
      source: 'Hans Delbrück, History of the Art of War (Vol. 1); Engels, Alexander the Great and the Logistics of the Macedonian Army (Univ. of California Press 1978).'
    },
    status: 'disputed'
  },

  'kalinga_war_casualties': {
    id: 'kalinga_war_casualties',
    entityId: 'maurya_empire',
    topic: 'Ashoka\'s Edict XIII Casualty Claims',
    claimA: {
      description: 'Rock Edict XIII states that 100,000 were slain in combat, 150,000 were deported as captives, and many times that number perished from displacement and hunger.',
      source: 'Ashoka\'s Major Rock Edicts (Edict XIII, inscribed c. 257 BCE at Kalsi, Girnar, and Shahbazgarhi).'
    },
    claimB: {
      description: 'Historians argue these round numbers represent symbolic literary conventions of royal contrition and moral repentance rather than literal statistical body counts.',
      source: 'Romila Thapar, Ashoka and the Decline of the Mauryas (Oxford University Press 1997).'
    },
    status: 'approximate'
  }
};
