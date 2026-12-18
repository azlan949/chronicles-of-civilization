import { HistoricalSource } from '../types';

export const HISTORICAL_SOURCES: Record<string, HistoricalSource> = {
  'seshat_cliopatria': {
    id: 'seshat_cliopatria',
    title: 'Cliopatria Aligned Historical Polity Boundaries (v1.2 / v0.2)',
    author: 'Bennett, J. S., Mutch, E., Tollefson, A., UC Merced GIS Center et al.',
    institution: 'UC Merced Library GIS Center & Seshat Global History Databank',
    publication: 'Scientific Data 12, 247 (2025) & UC Merced Aligned Cliopatria',
    year: 2025,
    doiOrUrl: 'https://github.com/ucmerced-giscenter/cliopatria',
    type: 'gis_dataset',
    license: 'CC BY 4.0',
    attributionNote: 'Cliopatria historical polity boundary reconstructions (3400 BCE – 2024 CE) licensed under CC BY 4.0. External Wikidata and SeshatID identifiers preserved as metadata.'
  },
  'pleiades_gazetteer': {
    id: 'pleiades_gazetteer',
    title: 'Pleiades: A Gazetteer of Past Places',
    author: 'Elliott, T., Becker, J., Gillies, S., et al. (ISAW NYU)',
    institution: 'Institute for the Study of the Ancient World (NYU) & Ancient World Mapping Center',
    publication: 'Pleiades Datasets v4.1',
    year: 2025,
    doiOrUrl: 'https://pleiades.stoa.org',
    type: 'gis_dataset',
    license: 'CC BY 3.0',
    attributionNote: 'Pleiades ancient place resources, attested toponyms, and positional precision metadata distributed under CC BY 3.0.'
  },
  'every_battle_wikidata': {
    id: 'every_battle_wikidata',
    title: 'Every Battle in History: Five Thousand Years of Battles in Wikidata',
    author: 'Hotham, Tristan',
    institution: 'Independent Research / Wikidata QLever Extract',
    publication: 'Zenodo (DOI: 10.5281/zenodo.23857870)',
    year: 2026,
    doiOrUrl: 'https://doi.org/10.5281/zenodo.23857870',
    type: 'gis_dataset',
    license: 'CC BY 4.0 (Wikidata CC0 source)',
    attributionNote: 'Geocoded historical battle records (3001 BCE – 2026 CE) derived from Wikidata via Every Battle; reflects documented coverage and Euro-modern weighting caveats.'
  },
  'whoruled_dataset': {
    id: 'whoruled_dataset',
    title: 'WhoRuled Historical Sovereigns & Offices Dataset',
    author: 'Sijwali, Nitin & Contributors',
    institution: 'WhoRuled Project',
    publication: 'WhoRuled Open Historical Atlas',
    year: 2026,
    doiOrUrl: 'https://github.com/nsijwali/WhoRuled',
    type: 'gis_dataset',
    license: 'CC0 1.0 / CC BY-SA 4.0',
    attributionNote: 'Source-cited historical ruler and officeholder timelines keyed by Wikidata QID.'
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
  },
  'tdv_islam_ansiklopedisi_otlukbeli': {
    id: 'tdv_islam_ansiklopedisi_otlukbeli',
    title: 'Otlukbeli Savaşı',
    author: 'Tansel, Selahattin / TDV İslâm Araştırmaları Merkezi',
    institution: 'Türkiye Diyanet Vakfı (TDV İslâm Ansiklopedisi)',
    publication: 'TDV İslâm Ansiklopedisi, Vol. 34',
    year: 2007,
    doiOrUrl: 'https://islamansiklopedisi.org.tr/otlukbeli-savasi',
    type: 'academic_book'
  },
  'iranica_aq_qoyunlu': {
    id: 'iranica_aq_qoyunlu',
    title: 'Āq Qoyunlū',
    author: 'Quiring-Zoche, R.',
    institution: 'Columbia University / Encyclopaedia Iranica Foundation',
    publication: 'Encyclopaedia Iranica, Vol. II, Fasc. 2',
    year: 1986,
    doiOrUrl: 'https://www.iranicaonline.org/articles/aq-qoyunlu/',
    type: 'academic_book'
  },
  'msb_otlukbeli_1473': {
    id: 'msb_otlukbeli_1473',
    title: 'Türk Silahlı Kuvvetleri Tarihi: Otlukbeli Meydan Muharebesi (11 Ağustos 1473)',
    author: 'Genelkurmay Askerî Tarih ve Stratejik Etüt (ATASE) Başkanlığı',
    institution: 'Republic of Türkiye Ministry of National Defence (MSB)',
    publication: 'MSB Askerî Tarih Arşivi',
    year: 1986,
    doiOrUrl: 'https://www.msb.gov.tr/Content/Upload/Docs/askeritariharsiv/37_tskt_otlukbeli_11_agu_1473.pdf',
    type: 'primary_source'
  },
  'babinger_mehmed_1992': {
    id: 'babinger_mehmed_1992',
    title: 'Mehmed the Conqueror and His Time',
    author: 'Babinger, Franz (trans. Ralph Manheim)',
    institution: 'Princeton University Press',
    publication: 'Princeton University Press',
    year: 1992,
    type: 'academic_book'
  },
  'oxford_badr_624': {
    id: 'oxford_badr_624',
    title: 'The Battle of Badr and Early Islamic Military Historiography',
    author: 'Oxford Academic Historical Reference',
    institution: 'Oxford University Press',
    publication: 'Oxford Academic Monographs / Encyclopaedia of Islam Tradition',
    year: 2024,
    doiOrUrl: 'https://academic.oup.com/book/57350/chapter-abstract/464644817',
    type: 'academic_book'
  },
  'islam_museum_badr': {
    id: 'islam_museum_badr',
    title: 'Battle of Badr (17 Ramadan 2 AH / 624 CE)',
    author: 'Islam Museum Curatorial Historical Archive',
    institution: 'Islam Museum',
    publication: 'Islam Museum Historical Events Registry',
    year: 2024,
    doiOrUrl: 'https://islam.museum/en/event/battle-of-badr/',
    type: 'museum_archive'
  },
  'watt_muhammad_medina': {
    id: 'watt_muhammad_medina',
    title: 'Muhammad at Medina',
    author: 'Watt, W. Montgomery',
    institution: 'University of Edinburgh / Oxford University Press',
    publication: 'Clarendon Press',
    year: 1956,
    type: 'academic_book'
  },
  'quran_primary_context': {
    id: 'quran_primary_context',
    title: 'The Qur\'an (Scriptural Context for Early Islamic History)',
    author: 'Primary Islamic Scripture',
    institution: 'Early Islamic Community',
    publication: 'Surahs 96, 3, 8, 33, 48, 5, 110 (Contextual Historical References)',
    type: 'primary_source'
  },
  'authenticated_hadith_collections': {
    id: 'authenticated_hadith_collections',
    title: 'Canonical Hadith Collections (Sahih al-Bukhari & Sahih Muslim)',
    author: 'Al-Bukhari & Muslim ibn al-Hajjaj',
    institution: 'Classical Hadith Criticism & Isnad Verification Tradition',
    publication: 'Al-Jami al-Sahih',
    type: 'primary_source'
  },
  'sirah_maghazi_tradition': {
    id: 'sirah_maghazi_tradition',
    title: 'Early Sirah and Maghazi Literature (Sirat Rasul Allah & Kitab al-Maghazi)',
    author: 'Ibn Ishaq / Ibn Hisham & al-Waqidi',
    institution: 'Early Arabic Historiographical Tradition (Critically Evaluated)',
    publication: 'Dar al-Ma\'arif / Guillaume Trans. (Oxford)',
    type: 'primary_source'
  },
  'britannica_muhammad': {
    id: 'britannica_muhammad',
    title: 'Muhammad | Biography, History, & Facts',
    author: 'Watt, W. Montgomery & Nicolai Sinai',
    institution: 'Encyclopaedia Britannica',
    doiOrUrl: 'https://www.britannica.com/biography/Muhammad',
    type: 'academic_book'
  },
  'cambridge_history_islam_rise': {
    id: 'cambridge_history_islam_rise',
    title: 'The New Cambridge History of Islam, Vol. 1: The Rise of Islam',
    author: 'Robinson, Chase F. (ed.) & Ella Landau-Tasseron',
    institution: 'Cambridge University Press',
    doiOrUrl: 'https://www.cambridge.org/core/books/new-cambridge-history-of-islam/',
    year: 2010,
    type: 'academic_book'
  },
  'openstax_rise_of_islam': {
    id: 'openstax_rise_of_islam',
    title: 'The Rise and Message of Islam (World History, Vol. 1, Sec. 11.1)',
    author: 'OpenStax World History Editorial Team',
    institution: 'Rice University / OpenStax',
    doiOrUrl: 'https://openstax.org/books/world-history-volume-1/pages/11-1-the-rise-and-message-of-islam',
    license: 'CC BY 4.0',
    type: 'academic_book'
  },
  'pbs_muhammad_timeline': {
    id: 'pbs_muhammad_timeline',
    title: 'Muhammad: Legacy of a Prophet — Historical Timeline',
    author: 'PBS Documentary Historical Advisory',
    institution: 'Public Broadcasting Service (PBS)',
    doiOrUrl: 'https://www.pbs.org/muhammad/timeline_html.shtml',
    type: 'museum_archive'
  }
};
