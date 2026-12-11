import { HistoricalSource } from '../types';

export const HISTORICAL_SOURCES: Record<string, HistoricalSource> = {
  'seshat_cliopatria': {
    id: 'seshat_cliopatria',
    title: 'Cliopatria / Seshat Global History Databank Polities and Territorial GIS',
    author: 'Seshat Project & Cliopatria GIS Research Group',
    institution: 'Evolution Institute & Oxford University',
    publication: 'Cliopatria Spatial History Project',
    year: 2023,
    doiOrUrl: 'https://seshatdatabank.info',
    type: 'gis_dataset',
    license: 'CC BY 4.0',
    attributionNote: 'Cliopatria polity boundary historical reconstructions licensed under Creative Commons Attribution 4.0 International.'
  },
  'natural_earth': {
    id: 'natural_earth',
    title: 'Natural Earth Vector Geographic Data',
    author: 'Tom Patterson, Nathaniel Vaughn Kelso et al.',
    institution: 'North American Cartographic Information Society (NACIS)',
    publication: 'Natural Earth 1:50m / 1:110m Physical & Cultural Vectors',
    year: 2024,
    doiOrUrl: 'https://www.naturalearthdata.com',
    type: 'gis_dataset',
    license: 'Public Domain',
    attributionNote: 'Natural Earth public domain reference cartographic basemap.'
  },
  'cambridge_ancient_hist': {
    id: 'cambridge_ancient_hist',
    title: 'The Cambridge Ancient History (Volumes III - XIV)',
    author: 'Boardman, J., Hammond, N. G. L., Lewis, D. M., Ostwald, M. (Eds.)',
    institution: 'Cambridge University Press',
    publication: 'Cambridge University Press',
    year: 2000,
    type: 'academic_book'
  },
  'cambridge_medieval_hist': {
    id: 'cambridge_medieval_hist',
    title: 'The New Cambridge Medieval History (Volumes I - VII)',
    author: 'McKitterick, R., Abulafia, D., Allmand, C. et al.',
    institution: 'Cambridge University Press',
    publication: 'Cambridge University Press',
    year: 1998,
    type: 'academic_book'
  },
  'euratlas': {
    id: 'euratlas',
    title: 'Euratlas Georeferenced Historical Vector Data of Europe and Mediterranean',
    author: 'Christos Nüssli',
    institution: 'Euratlas Cartographic Research',
    publication: 'Euratlas Historical GIS',
    year: 2021,
    doiOrUrl: 'https://www.euratlas.net',
    type: 'gis_dataset'
  },
  'arrian_anabasis': {
    id: 'arrian_anabasis',
    title: 'The Anabasis of Alexander',
    author: 'Arrian of Nicomedia (Lucius Flavius Arrianus)',
    publication: 'Loeb Classical Library (trans. P. A. Brunt)',
    year: 'c. 150 CE / 1976 ed.',
    type: 'primary_source'
  },
  'thucydides_peloponnesian': {
    id: 'thucydides_peloponnesian',
    title: 'History of the Peloponnesian War',
    author: 'Thucydides',
    publication: 'Oxford Classical Texts',
    year: 'c. 400 BCE / 1942 ed.',
    type: 'primary_source'
  },
  'sima_qian_shiji': {
    id: 'sima_qian_shiji',
    title: 'Records of the Grand Historian (Shiji)',
    author: 'Sima Qian',
    publication: 'Columbia University Press (trans. Burton Watson)',
    year: 'c. 94 BCE / 1993 ed.',
    type: 'primary_source'
  },
  'secret_history_mongols': {
    id: 'secret_history_mongols',
    title: 'The Secret History of the Mongols: A Mongolian Epic Chronicle of the Thirteenth Century',
    author: 'Anonymous Mongol Court Scribes',
    publication: 'Brill Inner Asian Library (trans. Igor de Rachewiltz)',
    year: 'c. 1240 CE / 2006 ed.',
    type: 'primary_source'
  },
  'oxford_byzantine_dict': {
    id: 'oxford_byzantine_dict',
    title: 'The Oxford Dictionary of Byzantium',
    author: 'Kazhdan, Alexander (Ed.)',
    institution: 'Oxford University Press',
    publication: 'Oxford University Press',
    year: 1991,
    type: 'academic_book'
  },
  'britannica_academic': {
    id: 'britannica_academic',
    title: 'Encyclopaedia Britannica Academic Edition',
    author: 'Britannica Editorial Board',
    institution: 'Encyclopaedia Britannica Inc.',
    publication: 'Britannica Online Academic Repository',
    year: 2024,
    type: 'academic_book'
  },
  'us_army_jayhawk': {
    id: 'us_army_jayhawk',
    title: 'JAYHAWK!: The VII Corps in the Persian Gulf War',
    author: 'Stephen A. Bourque',
    institution: 'U.S. Army Center of Military History',
    publication: 'U.S. Army Center of Military History Publication 70-73-1',
    year: 2002,
    doiOrUrl: 'https://history.army.mil/html/books/070/70-73-1/cmhPub_70-73-1.pdf',
    type: 'academic_book',
    attributionNote: 'Official U.S. Army history documenting VII Corps operations, including the Battle of 73 Easting.'
  },
  'hrw_mariupol_report': {
    id: 'hrw_mariupol_report',
    title: 'Our City Was Gone: Russia\'s Devastation of Mariupol, Ukraine',
    author: 'Human Rights Watch, SITU Research, and Truth Hounds',
    institution: 'Human Rights Watch',
    publication: 'Human Rights Watch',
    year: 2024,
    doiOrUrl: 'https://www.hrw.org/feature/russia-ukraine-war-mariupol/report',
    type: 'research_report'
  },
  'isw_bakhmut_retrospective': {
    id: 'isw_bakhmut_retrospective',
    title: 'The Kremlin\'s Pyrrhic Victory in Bakhmut: A Retrospective on the Battle for Bakhmut',
    author: 'Kateryna Stepanenko',
    institution: 'Institute for the Study of War',
    publication: 'Institute for the Study of War',
    year: 2023,
    doiOrUrl: 'https://www.understandingwar.org/backgrounder/kremlin%E2%80%99s-pyrrhic-victory-bakhmut-retrospective-battle-bakhmut',
    type: 'research_report'
  },
  'isw_avdiivka_retrospective': {
    id: 'isw_avdiivka_retrospective',
    title: 'Russian Offensive Campaign Assessment, February 18, 2024',
    author: 'Institute for the Study of War',
    institution: 'Institute for the Study of War',
    publication: 'Russian Offensive Campaign Assessment',
    year: 2024,
    doiOrUrl: 'https://www.understandingwar.org/backgrounder/russian-offensive-campaign-assessment-february-18-2024',
    type: 'research_report'
  },
  'isw_pokrovsk_2026': {
    id: 'isw_pokrovsk_2026',
    title: 'Russian Offensive Campaign Assessment, February 25, 2026',
    author: 'Institute for the Study of War',
    institution: 'Institute for the Study of War',
    publication: 'Russian Offensive Campaign Assessment',
    year: 2026,
    doiOrUrl: 'https://understandingwar.org/research/russia-ukraine/russian-offensive-campaign-assessment-february-25-2026/',
    type: 'research_report'
  },
  'runciman_crusades': {
    id: 'runciman_crusades',
    title: 'A History of the Crusades (3 Vols)',
    author: 'Runciman, Steven',
    institution: 'Cambridge University Press',
    publication: 'Cambridge University Press',
    year: 1951,
    type: 'academic_book'
  },
  'inikori_transatlantic': {
    id: 'inikori_transatlantic',
    title: 'The Transatlantic Slave Trade and the Global Economy',
    author: 'Inikori, Joseph E.',
    institution: 'Duke University Press',
    publication: 'Duke University Press',
    year: 2002,
    type: 'peer_reviewed_paper'
  },
  'chalcraft_middle_east': {
    id: 'chalcraft_middle_east',
    title: 'A History of the Ottoman Empire and Modern Middle East',
    author: 'Finkel, Caroline',
    institution: 'Basic Books',
    publication: 'Osman\'s Dream: The History of the Ottoman Empire',
    year: 2006,
    type: 'academic_book'
  }
};
