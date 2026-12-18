import json, os, time

ROOT = r'd:\3rd sem\default word doc\vibe c tests\my first ever project\chronicles-of-civilization-fixed (1)\chronicles-of-civilization'

def load_json(rel):
    with open(os.path.join(ROOT, *rel.split('/')), encoding='utf-8') as f:
        return json.load(f)

def save_json(rel, data):
    path = os.path.join(ROOT, *rel.split('/'))
    tmp = path + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    for attempt in range(8):
        try:
            os.replace(tmp, path)
            return
        except PermissionError:
            time.sleep(0.25 * (attempt + 1))
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    try:
        os.remove(tmp)
    except OSError:
        pass

def main():
    PORTRAIT_URL = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f1/Prime_Minister_Imran_Khan_Adresses_the_Forum_01.jpg/500px-Prime_Minister_Imran_Khan_Adresses_the_Forum_01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail'
    RID = 'ruler_Q155164'
    SHARD = 155164 % 64  # 28

    short_summary = (
        'Imran Ahmed Khan Niazi (born 5 October 1952) served as the 22nd Prime Minister of Pakistan '
        'from August 2018 to April 2022, after leading Pakistan to the 1992 Cricket World Cup title '
        'and founding Pakistan Tehreek-e-Insaf (PTI) in 1996.'
    )

    index_entry = {
        'id': RID,
        'shard': SHARD,
        'wikidataId': 'Q155164',
        'name': 'Imran Khan',
        'nativeName': [
            'عمران احمد خان نیازی',
            'عمران خان',
            '伊姆蘭·汗',
            'イムラン・カーン',
        ],
        'alternativeNames': [
            'Imran Ahmed Khan Niazi',
            'Kaptaan',
        ],
        'titles': [
            '22nd Prime Minister of Pakistan',
            'Head of Government / Prime Minister',
            'Founder-Chairman of Pakistan Tehreek-e-Insaf (PTI)',
        ],
        'rulerCategory': 'political_leader',
        'gender': 'male',
        'isFemaleSovereign': False,
        'polityId': 'pakistan',
        'polityName': 'Islamic Republic of Pakistan',
        'polityQids': ['Q843'],
        'cliopatriaPolityIds': ['clio_islamic-republic-of-pakistan'],
        'region': 'south_asia',
        'era': 'modern',
        'reignStart': 2018,
        'reignEnd': 2022,
        'reignDisplay': '18 August 2018 – 10 April 2022',
        'reignSpans': [[2018, 2022]],
        'reignOngoing': False,
        'reignApprox': False,
        'birthYear': 1952,
        'deathYear': None,
        'birthApprox': False,
        'deathApprox': False,
        'dynasty': None,
        'capital': 'Islamabad',
        'portraitUrl': PORTRAIT_URL,
        'portraitType': 'contemporary_portrait',
        'portraitVerification': 'verified_commons',
        'shortSummary': short_summary,
        'hasFullBiography': True,
        'battleIds': [],
        'warIds': [],
        'victoriesCount': 0,
        'defeatsCount': 0,
        'otherOutcomeCount': 0,
        'verificationStatus': 'Verified',
        'hasDisputes': False,
        'sourceIds': ['na_gov_pk', 'pmo_gov_pk', 'npg_london', 'whoruled'],
        'notabilityScore': 36,
    }

    dossier_entry = {
        **index_entry,
        'portrait': {
            'url': PORTRAIT_URL,
            'sourceUrl': 'https://commons.wikimedia.org/wiki/File:Prime_Minister_Imran_Khan_Adresses_the_Forum_01.jpg',
            'creator': 'Imran Khan Official Channel (Wikimedia Commons)',
            'license': 'CC BY 3.0',
            'attribution': 'Imran Khan Official Channel via Wikimedia Commons',
            'dateOriginal': '2019',
            'type': 'contemporary_portrait',
            'verification': 'verified_commons',
        },
        'birthPlace': 'Lahore, Punjab, Pakistan',
        'deathPlace': None,
        'parents': [
            {'name': 'Ikramullah Khan Niazi', 'relation': 'father'},
            {'name': 'Shaukat Khanum', 'relation': 'mother'},
        ],
        'spouses': [
            {'name': 'Jemima Goldsmith (m. 1995–2004)'},
            {'name': 'Reham Khan (m. 2014–2015)'},
            {'name': 'Bushra Bibi (m. 2018)'},
        ],
        'children': [
            {'name': 'Sulaiman Isa Khan'},
            {'name': 'Kasim Khan'},
        ],
        'dynastyIds': [],
        'reigns': [
            {
                'polityId': 'pakistan',
                'polityName': 'Islamic Republic of Pakistan',
                'polityQid': 'Q843',
                'title': '22nd Prime Minister of Pakistan',
                'startYear': 2018,
                'endYear': 2022,
                'ongoing': False,
                'approximate': False,
                'dynasty': None,
                'entryCircumstance': '2018 General Election Parliamentary Majority (18 August 2018)',
                'exitCircumstance': 'Removed via Parliamentary Vote of No Confidence (10 April 2022)',
            }
        ],
        'predecessors': [
            {'name': 'Nasir-ul-Mulk (Caretaker PM)', 'year': 2018},
            {'name': 'Shahid Khaqan Abbasi (21st Elected PM)', 'year': 2018},
        ],
        'successors': [
            {'name': 'Shehbaz Sharif (23rd PM)', 'rulerId': 'ruler_shehbaz_sharif', 'year': 2022},
        ],
        'biography': {
            'summary': (
                'Imran Ahmed Khan Niazi (born 5 October 1952 in Lahore) is a Pakistani statesman, '
                'philanthropist, and former international cricketer who served as the 22nd Prime Minister '
                'of Pakistan from 18 August 2018 to 10 April 2022 under Pakistan’s parliamentary '
                'constitutional system. Rising initially to global prominence as one of cricket’s leading '
                'all-rounders and the captain of Pakistan’s victorious 1992 Cricket World Cup campaign, '
                'he later founded the Shaukat Khanum Memorial Cancer Hospital and entered national politics '
                'by establishing Pakistan Tehreek-e-Insaf (PTI) in April 1996.'
            ),
            'earlyLife': (
                'Born on 5 October 1952 in Lahore to civil engineer Ikramullah Khan Niazi and Shaukat '
                'Khanum, Khan was educated at Aitchison College (Lahore) and the Royal Grammar School '
                'Worcester in England before matriculating at Keble College, University of Oxford, where '
                'he studied Philosophy, Politics, and Economics (graduating in 1975) and captained the '
                'Oxford University cricket team. Playing internationally from 1971 to 1992, he recorded '
                '3,807 runs and 362 wickets in 88 Tests and culminated his career by captaining Pakistan '
                'to win the 1992 Cricket World Cup in Melbourne. Following his mother’s death from cancer '
                'in 1985, he spearheaded public fundraising to open Pakistan’s first specialized charity '
                'cancer facility, Shaukat Khanum Memorial Cancer Hospital and Research Centre (Lahore, '
                '1994), and later founded Namal Institute (now Namal University) in Mianwali while '
                'serving as Chancellor of the University of Bradford (2005–2014).'
            ),
            'riseToPower': (
                'In April 1996, Khan founded Pakistan Tehreek-e-Insaf (PTI) on an anti-corruption and '
                'welfare-state ("Riyasat-e-Madina" inspired social protection) platform. Elected to the '
                'National Assembly from Mianwali in 2002, he became a prominent opposition voice during '
                'the 2000s, boycotted the 2008 election alongside coalition partners over emergency rule, '
                'and surged to national prominence after large public rallies beginning in Lahore in October '
                '2011. In the 2013 general election, PTI became the second-largest party by popular vote '
                'and formed the provincial government in Khyber Pakhtunkhwa (introducing police, health '
                'insurance, and afforestation reforms). In the 2018 general election, PTI emerged as the '
                'largest party in the National Assembly; on 17 August 2018, Khan secured 176 votes to be '
                'elected Prime Minister and took oath on 18 August 2018.'
            ),
            'reignAndPolicies': (
                'Upon taking office in August 2018 amid a severe balance-of-payments crisis, his '
                'government pursued external financing from regional partners and an International Monetary '
                'Fund (IMF) Extended Fund Facility alongside austerity adjustments. Domestically, his '
                'administration expanded social protection via the Ehsaas Programme (launched 2019), '
                'broadened provincial Sehat Sahulat universal health coverage, and scaled up environmental '
                'restoration under the Ten Billion Tree Tsunami initiative. During the COVID-19 pandemic '
                '(2020–2021), Pakistan utilized targeted "smart lockdowns" coordinated through the '
                'National Command and Operation Centre (NCOC) to balance public health and economic '
                'continuity. In foreign affairs, his administration opened the Kartarpur Corridor for '
                'Sikh pilgrims in November 2019, managed elevated tensions with India following the '
                'February 2019 Balakot crisis, sought economic engagement with China under CPEC Phase II, '
                'and advocated calibrated diplomacy around Afghanistan after 2021 and Ukraine in 2022.'
            ),
            'campaigns': (
                'On 10 April 2022, following coalition defections and a constitutional Supreme Court '
                'ruling restoring no-confidence proceedings, Imran Khan became the first Prime Minister of '
                'Pakistan removed from office via a parliamentary vote of no confidence (174 votes in '
                'the 342-seat National Assembly), succeeded by Shehbaz Sharif. Khan subsequently led '
                'nationwide mass rallies and by-election campaigns demanding early general elections. In '
                'November 2022, he survived an armed assassination attempt during a protest march in '
                'Wazirabad. Between 2023 and 2025, following the 9 May 2023 protests after his brief '
                'arrest at the Islamabad High Court, Khan faced numerous legal cases — including Toshakhana '
                'gift valuation, Cipher diplomatic secrecy, and Al-Qadir Trust proceedings — resulting in '
                'imprisonment from August 2023 onward, with several earlier convictions suspended or '
                'overturned on appeal while political-party and legal challenges continued. In the '
                'February 2024 general election, PTI-backed independent candidates won the largest plurality '
                'of National Assembly seats despite electoral symbol restrictions.'
            ),
            'legacy': (
                'Historians and political scientists assess Imran Khan’s career across three enduring '
                'dimensions: Pakistan’s first Cricket World Cup-winning captain; the builder of South '
                'Asia’s most recognized charitable cancer hospital model; and the political figure who '
                'broke Pakistan’s multi-decade two-party dominance (PML-N and PPP) by mobilizing urban '
                'youth and diaspora constituencies. Supporters highlight his anti-corruption mobilization, '
                'welfare card initiatives, and foreign policy sovereignty, whereas critics point to '
                'macroeconomic inflation, institutional clashes, governance centralization, and '
                'constitutional polarization between 2018 and 2024.'
            ),
        },
        'majorReforms': [
            {'title': 'Ehsaas Social Protection Framework (2019–2022)', 'year': 2019, 'description': 'Consolidated poverty-alleviation cash transfers, interest-free micro-loans, and emergency COVID relief reaching millions of households.'},
            {'title': 'Sehat Sahulat Universal Health Insurance Card', 'year': 2020, 'description': 'Expanded publicly funded inpatient health coverage across Khyber Pakhtunkhwa, Punjab, Islamabad, and Azad Kashmir.'},
            {'title': 'Ten Billion Tree Tsunami & Climate Diplomacy', 'year': 2018, 'description': 'Scaled reforestation and protected-area conservation nationwide (building on Khyber Pakhtunkhwa’s 2014 Billion Tree initiative).'},
            {'title': 'Single National Curriculum & NCOC Pandemic Coordination', 'year': 2020, 'description': 'Instituted federal-provincial data coordination for COVID-19 response and phased primary education curriculum harmonization.'},
        ],
        'achievements': [
            'Captained Pakistan to win the 1992 ICC Cricket World Cup (Australia/New Zealand).',
            'Founded Shaukat Khanum Memorial Cancer Hospital & Research Centre (Lahore, 1994; Peshawar, 2015) and Namal University.',
            'Elected 22nd Prime Minister of Pakistan (18 August 2018 – 10 April 2022), transforming national electoral competition around a three-party axis.',
            'Inaugurated the visa-free Kartarpur Corridor (November 2019) linking Gurdwara Darbar Sahib in Pakistan to Indian Punjab.',
        ],
        'historicalEvents': [
            {'title': '1992 Cricket World Cup Victory', 'year': 1992, 'description': 'Captained Pakistan to a 22-run victory over England at the Melbourne Cricket Ground on 25 March 1992.'},
            {'title': 'Founding of Pakistan Tehreek-e-Insaf (PTI)', 'year': 1996, 'description': 'Launched PTI in Lahore on 25 April 1996 as a reformist political movement.'},
            {'title': 'Sworn in as 22nd Prime Minister of Pakistan', 'year': 2018, 'description': 'Took oath of office at Aiwan-e-Sadr on 18 August 2018 after the July 2018 general election.'},
            {'title': 'Kartarpur Corridor Inauguration', 'year': 2019, 'description': 'Opened cross-border pilgrimage corridor ahead of the 550th birth anniversary of Guru Nanak.'},
            {'title': 'Parliamentary Vote of No Confidence', 'year': 2022, 'description': 'Voted out of office by the National Assembly on 10 April 2022 after 3 years and 235 days in office.'},
            {'title': 'Wazirabad Assassination Attempt & Post-2023 Legal Proceedings', 'year': 2023, 'description': 'Survived a gunfire attack in November 2022; later detained and prosecuted across multiple proceedings from August 2023 onward while retaining broad electoral support.'},
        ],
        'claims': [
            {'claim': 'Served as 22nd Prime Minister of Pakistan from 18 August 2018 to 10 April 2022', 'source': 'National Assembly of Pakistan — Former Prime Ministers', 'sourceUrl': 'https://na.gov.pk/en/content.php?id=75', 'sourceLevel': 'primary'},
            {'claim': 'Birth date 5 October 1952 (Lahore); parliamentary office MNA NA-95 Mianwali', 'source': 'National Assembly of Pakistan — Member Profile', 'sourceUrl': 'https://www.na.gov.pk/en/profile.php?uid=1334', 'sourceLevel': 'primary'},
            {'claim': 'Archival portrait sitters registry entry (1952–)', 'source': 'National Portrait Gallery, London', 'sourceUrl': 'https://www.npg.org.uk/collections/search/person/mp91769/imran-khan', 'sourceLevel': 'institutional'},
        ],
        'disputes': [],
        'hasDisputes': False,
        'verificationStatus': 'Verified',
        'sourceIds': ['na_gov_pk', 'pmo_gov_pk', 'npg_london', 'whoruled'],
        'sources': [
            {
                'id': 'na_gov_pk',
                'title': 'National Assembly of Pakistan — Former Prime Ministers & Member Profile',
                'authorOrInstitution': 'National Assembly of Pakistan',
                'url': 'https://na.gov.pk/en/content.php?id=75',
                'license': 'Official Public Record',
                'sourceLevel': 'primary',
            },
            {
                'id': 'na_gov_pk_member',
                'title': 'Imran Ahmad Khan Niazi — MNA Parliamentary Profile',
                'authorOrInstitution': 'National Assembly of Pakistan',
                'url': 'https://www.na.gov.pk/en/profile.php?uid=1334',
                'license': 'Official Public Record',
                'sourceLevel': 'primary',
            },
            {
                'id': 'pmo_gov_pk',
                'title': 'Prime Minister’s Office — Islamic Republic of Pakistan',
                'authorOrInstitution': 'Government of Pakistan',
                'url': 'https://pmo.gov.pk/',
                'license': 'Official Public Record',
                'sourceLevel': 'primary',
            },
            {
                'id': 'npg_london',
                'title': 'Imran Khan — National Portrait Gallery Sitter Record',
                'authorOrInstitution': 'National Portrait Gallery, London',
                'url': 'https://www.npg.org.uk/collections/search/person/mp91769/imran-khan',
                'license': 'Institutional Catalogue',
                'sourceLevel': 'institutional',
            },
            {
                'id': 'wp_imran',
                'title': 'Imran Khan — Wikipedia Biographical Entry & Wikidata Q155164',
                'authorOrInstitution': 'Wikimedia Foundation',
                'url': 'https://en.wikipedia.org/wiki/Imran_Khan',
                'license': 'CC BY-SA 4.0',
                'sourceLevel': 'secondary',
            },
        ],
        'wikipediaUrl': 'https://en.wikipedia.org/wiki/Imran_Khan',
        'wikidataUrl': 'https://www.wikidata.org/wiki/Q155164',
        'externalIds': {'wikidata': 'Q155164', 'npg': 'mp91769'},
        'notabilityScore': 36,
    }

    ridx = load_json('public/data/rulers/rulers-index.json')
    replaced = False
    for i, r in enumerate(ridx):
        if r.get('id') == RID or r.get('wikidataId') == 'Q155164':
            ridx[i] = index_entry
            replaced = True
            break
    if not replaced:
        ridx.append(index_entry)
    save_json('public/data/rulers/rulers-index.json', ridx)

    shard_rel = f'public/data/rulers/dossiers/shard_{SHARD}.json'
    shard_data = load_json(shard_rel)
    shard_data[RID] = dossier_entry
    save_json(shard_rel, shard_data)

    # Link predecessor/successor neatly if Shehbaz Sharif exists
    for r in ridx:
        if r.get('id') == 'ruler_shehbaz_sharif':
            sfn = f"public/data/rulers/dossiers/shard_{r['shard']}.json"
            sd = load_json(sfn)
            if 'ruler_shehbaz_sharif' in sd:
                preds = sd['ruler_shehbaz_sharif'].get('predecessors') or []
                if not any(p.get('rulerId') == RID for p in preds):
                    preds.insert(0, {'name': 'Imran Khan (22nd PM)', 'rulerId': RID, 'year': 2022})
                    sd['ruler_shehbaz_sharif']['predecessors'] = preds
                    save_json(sfn, sd)
            break

    print(f'Successfully inserted/updated {RID} in rulers-index.json (total={len(ridx)}) and {shard_rel}')

if __name__ == '__main__':
    main()
