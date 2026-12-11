import React from 'react';
import { X, Info, ShieldCheck, Database, Scale, Globe, BookOpen, AlertCircle } from 'lucide-react';
import { HISTORICAL_SOURCES } from '../../data/sources';

interface AboutDataModalProps {
  onClose: () => void;
}

export const AboutDataModal: React.FC<AboutDataModalProps> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md animate-fadeIn select-none">
      <div className="w-full max-w-4xl max-h-[92vh] bg-charcoal-900 border border-gold/40 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-charcoal-700 bg-charcoal-950 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-lg bg-gold/15 border border-gold/40 flex items-center justify-center shrink-0">
              <Info className="w-5 h-5 text-gold" />
            </div>
            <div>
              <h3 className="font-serif font-bold text-lg text-parchment-50">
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
          {/* Core Philosophy Banner */}
          <div className="p-4 rounded-xl bg-charcoal-950 border border-gold/30">
            <h4 className="font-serif font-bold text-xs uppercase text-gold tracking-wider mb-1 flex items-center gap-1.5">
              <Scale className="w-4 h-4 text-gold" />
              <span>Historical Accuracy Over Visual Completeness</span>
            </h4>
            <p className="text-xs text-parchment-300 leading-relaxed">
              Chronicles of Civilization adheres to strict academic historiography: we do not invent fictional rulers, synthetic casualty statistics, or falsely surveyed geometric borders to artificially fill unrecorded regions. Where evidence is approximate, disputed, or lost to time, it is explicitly classified as such.
            </p>
          </div>

          {/* Primary GIS & Academic Datasets */}
          <div>
            <h4 className="font-serif font-bold text-xs uppercase text-gold tracking-wider mb-2 flex items-center gap-1.5">
              <Database className="w-4 h-4 text-gold" />
              <span>Primary Datasets & Attributions</span>
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
                <div className="font-serif font-bold text-parchment-100 text-xs">
                  Seshat Global History Databank / Cliopatria
                </div>
                <div className="text-[11px] text-gold/80 mt-0.5">License: Creative Commons Attribution 4.0 (CC BY 4.0)</div>
                <p className="text-[11px] text-parchment-300 mt-1 leading-relaxed">
                  Provides dated global polity polygons, political extent estimations, and imperial longevity records curated by Oxford University and the Evolution Institute.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
                <div className="font-serif font-bold text-parchment-100 text-xs">
                  Natural Earth Cartographic Vectors
                </div>
                <div className="text-[11px] text-emerald-400 mt-0.5">License: Public Domain</div>
                <p className="text-[11px] text-parchment-300 mt-1 leading-relaxed">
                  Provides physical coastline, river basins, ocean bathymetry, and modern political reference layers curated by the North American Cartographic Information Society (NACIS).
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
                <div className="font-serif font-bold text-parchment-100 text-xs">
                  Cambridge Ancient & Medieval History
                </div>
                <div className="text-[11px] text-parchment-400 mt-0.5">Publisher: Cambridge University Press</div>
                <p className="text-[11px] text-parchment-300 mt-1 leading-relaxed">
                  The gold-standard reference series for dates, administrative structures, dynastic reigns, and regional campaigns across the Old World.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
                <div className="font-serif font-bold text-parchment-100 text-xs">
                  Euratlas Historical GIS Vector Data
                </div>
                <div className="text-[11px] text-parchment-400 mt-0.5">Author: Christos Nüssli</div>
                <p className="text-[11px] text-parchment-300 mt-1 leading-relaxed">
                  Georeferenced spatial reconstructions of European, Mediterranean, and Near Eastern administrative territories at century checkpoints.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
                <div className="font-serif font-bold text-parchment-100 text-xs">
                  Correlates of War Project
                </div>
                <div className="text-[11px] text-sky-300 mt-0.5">Inter-State War Data v4.0 · MIDLOC v1.1</div>
                <p className="text-[11px] text-parchment-300 mt-1 leading-relaxed">
                  Provides inter-state war records and geocoded locations associated with militarized interstate disputes. Source codes and date precision are preserved; dispute locations are not presented as battle sites.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
                <div className="font-serif font-bold text-parchment-100 text-xs">
                  <a href="https://commons.wikimedia.org/" target="_blank" rel="noreferrer" className="hover:text-gold">
                    Wikimedia Commons Historical Map Archive
                  </a>
                </div>
                <div className="text-[11px] text-sky-300 mt-0.5">Per-file licenses and attribution shown with each result</div>
                <p className="text-[11px] text-parchment-300 mt-1 leading-relaxed">
                  Map search results and thumbnails are provided by the Wikimedia Commons API. Rights vary by file; consult the linked file page and license before reuse.
                </p>
              </div>
            </div>
          </div>

          {/* Border Reconstruction Philosophy (Section 5) */}
          <div className="p-4 rounded-xl bg-charcoal-950 border border-charcoal-700 space-y-2">
            <h4 className="font-serif font-bold text-xs uppercase text-gold tracking-wider">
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
            <h4 className="font-serif font-bold text-xs uppercase text-gold tracking-wider">
              Historical Flags, Banners & Emblems
            </h4>
            <p className="text-xs text-parchment-300 leading-relaxed">
              We strictly avoid the historical anachronism of displaying modern national flags for ancient and medieval entities (e.g. displaying the modern flag of Italy for the Roman Empire, or modern flag of Iran for the Achaemenids). Where military standards (Roman Aquila, Achaemenid Shahbaz), dynastic seals, or royal banners are attested in archaeology and coin mints, they are displayed with explicit documentation of their historical provenance.
            </p>
          </div>

          {/* Temporal Handling (Section 11) */}
          <div className="p-4 rounded-xl bg-charcoal-950 border border-charcoal-700 space-y-1.5">
            <h4 className="font-serif font-bold text-xs uppercase text-gold tracking-wider">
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
