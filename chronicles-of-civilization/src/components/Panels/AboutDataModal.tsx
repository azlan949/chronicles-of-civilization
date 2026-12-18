import React, { useEffect, useState } from 'react';
import { X, Info, Database, Scale } from 'lucide-react';
import {
  loadBattleCompletenessAudit,
  loadRulerCoverageAudit,
} from '../../services/historicalDataService';
import { BattleCompletenessAudit, RulerCoverageAudit } from '../../types';
import { resolveAssetUrl } from '../../utils/assetUrl';

interface AboutDataModalProps {
  onClose: () => void;
}

export const AboutDataModal: React.FC<AboutDataModalProps> = ({ onClose }) => {
  const [audit, setAudit] = useState<BattleCompletenessAudit | null>(null);
  const [rulerAudit, setRulerAudit] = useState<RulerCoverageAudit | null>(null);

  useEffect(() => {
    loadBattleCompletenessAudit().then(setAudit);
    loadRulerCoverageAudit().then(setRulerAudit);
  }, []);
  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md animate-fadeIn select-none">
      <div className="w-full max-w-4xl max-h-[92vh] bg-charcoal-900 border border-gold/40 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-charcoal-700 bg-charcoal-950 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-lg bg-gold/15 border border-gold/40 flex items-center justify-center shrink-0">
              <Info className="w-5 h-5 text-gold" />
            </div>
            <div>
              <h3 className="font-serif font-bold text-lg text-white">
                About the Data & Cartographic Methodology
              </h3>
              <p className="text-xs text-parchment-400">
                Academic sourcing, spatial GIS reconstructions, and uncertainty transparency.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-parchment-400 hover:text-parchment-50 hover:bg-charcoal-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 text-xs sm:text-sm text-parchment-200">
          {/* Carved Stone Relief Official Emblem Banner */}
          <div className="rounded-xl overflow-hidden border border-[#8f7141]/60 bg-[#120f0c] shadow-lg">
            <img
              src={resolveAssetUrl('/images/chronicles-logo-banner.jpg')}
              alt="Chronicles of Civilization engraved historical relief artwork showing ancient monuments, globe, compass, and hourglass"
              className="w-full max-h-52 object-cover object-center"
            />
          </div>

          {/* Core Philosophy Banner */}
          <div className="p-4 rounded-xl bg-charcoal-950 border border-gold/30">
            <h4 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider mb-1 flex items-center gap-1.5">
              <Scale className="w-4 h-4 text-gold" />
              <span>Historical Accuracy Over Visual Completeness</span>
            </h4>
            <p className="text-xs text-parchment-300 leading-relaxed">
              Chronicles of Civilization adheres to strict academic historiography: we do not invent fictional rulers, synthetic casualty statistics, or falsely surveyed geometric borders to artificially fill unrecorded regions. Where evidence is approximate, disputed, or lost to time, it is explicitly classified as such.
            </p>
          </div>

          {/* Primary GIS & Academic Datasets */}
          <div>
            <h4 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider mb-2 flex items-center gap-1.5">
              <Database className="w-4 h-4 text-gold" />
              <span>Primary Datasets & Attributions</span>
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
                <div className="font-serif font-bold text-white text-xs">
                  Cliopatria — UC Merced GIS Center (Bennett et al. 2025)
                </div>
                <div className="text-[11px] text-gold/80 mt-0.5">License: CC BY 4.0 · 3400 BCE – 2024 CE</div>
                <p className="text-[11px] text-parchment-300 mt-1 leading-relaxed">
                  Provides aligned worldwide historical polity boundary snapshots and intervals, preserving Wikidata QID and SeshatID identifiers as external metadata.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
                <div className="font-serif font-bold text-white text-xs">
                  Pleiades Gazetteer of Past Places (ISAW NYU)
                </div>
                <div className="text-[11px] text-amber-300 mt-0.5">License: CC BY 3.0 · Ancient Cities &amp; Sites</div>
                <p className="text-[11px] text-parchment-300 mt-1 leading-relaxed">
                  Authoritative scholarly gazetteer of ancient settlements, ports, sanctuaries, and forts with attested names and explicit positional precision metadata. Coverage is strongest in the Mediterranean, Near East, Europe, and North Africa.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
                <div className="font-serif font-bold text-white text-xs">
                  Natural Earth Cartographic Vectors (1:50m)
                </div>
                <div className="text-[11px] text-emerald-400 mt-0.5">License: Public Domain</div>
                <p className="text-[11px] text-parchment-300 mt-1 leading-relaxed">
                  Provides physical coastlines, lakes, rivers, and modern country reference borders curated by the North American Cartographic Information Society (NACIS).
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
                <div className="font-serif font-bold text-white text-xs">
                  Every Battle, The War Atlas, CDB90 &amp; HistWarDB
                </div>
                <div className="text-[11px] text-red-300 mt-0.5">
                  Licenses: CC BY 4.0 · CC BY-SA 4.0 · CC0 1.0 · MIT (COW/GW excluded)
                </div>
                <p className="text-[11px] text-parchment-300 mt-1 leading-relaxed">
                  {audit
                    ? `${audit.totalBattles.toLocaleString()} indexed battles (${audit.wellDocumented.toLocaleString()} Well Documented, ${audit.partiallyDocumented.toLocaleString()} Partially Documented, ${audit.limitedHistoricalRecords.toLocaleString()} Limited Historical Records) plus 1,486 enriched wars with belligerent coalitions and uncertainty metadata.`
                    : 'Geocoded historical battles combined with Purcell-Analytics War Atlas, CDB90 military studies, HistWarDB participations, and Wikipedia/Wikidata citations.'}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
                <div className="font-serif font-bold text-white text-xs">
                  AWMC Geodata, CShapes 2.0 &amp; Supplemental Chronicles
                </div>
                <div className="text-[11px] text-amber-300 mt-0.5">
                  Licenses: ODbL 1.0 (AWMC) · CC BY-NC-SA 4.0 (CShapes 2.0) · CC BY 4.0 · CC BY-SA 4.0 · MIT
                </div>
                <p className="text-[11px] text-parchment-300 mt-1 leading-relaxed">
                  Integrates 3,165 AWMC ancient roads, 385 aqueducts/canals, 268 inland water polygons, 710 modern-era state border snapshots (1886–2019 CShapes 2.0, kept separate from Cliopatria with COW/GW codes stripped), 419 empire biographies (War Atlas / Chronology of Civilizations), and 192 curated global HistoryMap events.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
                <div className="font-serif font-bold text-white text-xs">
                  WhoRuled &amp; Global Historical Rulers Corpus
                </div>
                <div className="text-[11px] text-parchment-400 mt-0.5">
                  Licenses: CC0 1.0 · CC BY 4.0 · CC BY-SA 4.0 · MIT · BSD-3-Clause
                </div>
                <p className="text-[11px] text-parchment-300 mt-1 leading-relaxed">
                  {rulerAudit
                    ? `${rulerAudit.uniqueRulerRecordsImported.toLocaleString()} verified sovereigns, monarchs, regents & leaders (${((rulerAudit.byCategory?.monarch || 0) + (rulerAudit.byCategory?.sovereign_ruler || 0)).toLocaleString()} monarchs/sovereigns, ${rulerAudit.femaleSovereignsCount.toLocaleString()} female sovereigns, ${rulerAudit.withPortraits.toLocaleString()} documented portraits/artifacts, ${rulerAudit.withBattleRelationships.toLocaleString()} battle-linked, ${rulerAudit.withDynastyLinks.toLocaleString()} dynasty-linked).`
                    : 'Integrates WhoRuled, European Monarchies Timeline, Crusader Atlas, Padişahlar Atlası, Rulers of the Past / Ancient Egypt / Ancient Rome, Chinese History (24 Histories), De Imperatoribus Romanis / Nomisma, Archigos 4.1, and Wikidata SPARQL.'}
                </p>
              </div>
            </div>
          </div>

          {/* Border Reconstruction Philosophy (Section 5) */}
          <div className="p-4 rounded-xl bg-charcoal-950 border border-charcoal-700 space-y-2">
            <h4 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider">
              Border Reconstruction Philosophy
            </h4>
            <p className="text-xs text-parchment-300 leading-relaxed">
              Ancient and medieval polities did not have satellite-surveyed modern borders. Power radiated outward from fortified royal centers into frontier buffer zones. The map uses four distinct visual treatments:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1">
              <div className="flex items-center gap-2 p-2 rounded bg-charcoal-900 border border-charcoal-800">
                <span className="w-3.5 h-2 rounded bg-gold border border-gold inline-block" />
                <span><strong>Core Territory:</strong> Direct tax collection & garrisons</span>
              </div>
              <div className="flex items-center gap-2 p-2 rounded bg-charcoal-900 border border-charcoal-800">
                <span className="w-3.5 h-2 rounded bg-gold/30 border border-gold border-dashed inline-block" />
                <span><strong>Approximate Extent:</strong> Reconstructed boundary</span>
              </div>
              <div className="flex items-center gap-2 p-2 rounded bg-charcoal-900 border border-charcoal-800">
                <span className="w-3.5 h-2 rounded bg-sky-500/25 border border-sky-400 inline-block" />
                <span><strong>Tributary / Influence:</strong> Indirect or vassal suzerainty</span>
              </div>
              <div className="flex items-center gap-2 p-2 rounded bg-charcoal-900 border border-charcoal-800">
                <span className="w-3.5 h-0.5 border-t border-sky-400 border-dotted inline-block" />
                <span><strong>Modern Reference:</strong> Distinct modern baseline</span>
              </div>
            </div>
          </div>

          {/* Standards & Flags Authentication (Section 27) */}
          <div className="p-4 rounded-xl bg-charcoal-950 border border-charcoal-700 space-y-1.5">
            <h4 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider">
              Historical Flags, Banners & Emblems
            </h4>
            <p className="text-xs text-parchment-300 leading-relaxed">
              We strictly avoid the historical anachronism of displaying modern national flags for ancient and medieval entities (e.g. displaying the modern flag of Italy for the Roman Empire, or modern flag of Iran for the Achaemenids). Where military standards (Roman Aquila, Achaemenid Shahbaz), dynastic seals, or royal banners are attested in archaeology and coin mints, they are displayed with explicit documentation of their historical provenance.
            </p>
          </div>

          {/* Temporal Handling (Section 11) */}
          <div className="p-4 rounded-xl bg-charcoal-950 border border-charcoal-700 space-y-1.5">
            <h4 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider">
              Astronomical Temporal Indexing
            </h4>
            <p className="text-xs text-parchment-300 leading-relaxed">
              To eliminate non-linear mathematical gaps between 1 BCE and 1 CE, the engine uses astronomical year numbering internally (1 BCE = 0, 2 BCE = -1, 500 BCE = -499), while always rendering familiar historical notation (e.g. <strong>331 BCE</strong>, <strong>1453 CE</strong>) across the entire interface.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
