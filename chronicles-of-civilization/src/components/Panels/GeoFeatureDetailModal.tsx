import React from 'react';
import { X, Compass, Route, Droplets, Globe, Info } from 'lucide-react';
import { GeoFeatureDetail } from '../../types';
import { astroToYearString } from '../../utils/dateUtils';

interface GeoFeatureDetailModalProps {
  feature: GeoFeatureDetail;
  onClose: () => void;
}

export const GeoFeatureDetailModal: React.FC<GeoFeatureDetailModalProps> = ({
  feature,
  onClose,
}) => {
  const isWater =
    feature.kind === 'aqueduct' ||
    feature.kind === 'canal' ||
    feature.kind === 'swamp' ||
    feature.kind === 'inland_water' ||
    feature.kind === 'lake';
  const isBorder = feature.kind === 'cshapes_border';

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-fadeIn select-none">
      <section
        role="dialog"
        aria-modal="true"
        aria-label={`Geographic feature details: ${feature.name}`}
        className="w-full max-w-xl bg-charcoal-900 border border-gold/40 rounded-2xl shadow-2xl overflow-hidden"
      >
        <header className="p-4 sm:p-5 border-b border-charcoal-700 bg-charcoal-950 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-gold/15 border border-gold/40 flex items-center justify-center shrink-0">
              {isBorder ? (
                <Globe className="w-5 h-5 text-gold" />
              ) : isWater ? (
                <Droplets className="w-5 h-5 text-sky-300" />
              ) : (
                <Route className="w-5 h-5 text-amber-300" />
              )}
            </div>
            <div>
              <span className="text-[10px] uppercase font-serif tracking-widest text-gold px-2 py-0.5 rounded bg-charcoal-800 border border-gold/20">
                {feature.classification || feature.kind.replace(/_/g, ' ')}
              </span>
              <h2 className="font-serif font-bold text-lg text-white mt-1">
                {feature.name}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close geographic feature details"
            className="p-1.5 rounded-lg text-parchment-400 hover:text-parchment-50 hover:bg-charcoal-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="p-4 sm:p-5 space-y-3 text-xs sm:text-sm text-parchment-200">
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="p-3 rounded-xl bg-charcoal-950 border border-charcoal-800">
              <dt className="text-[10px] uppercase text-parchment-400 font-serif">Record ID</dt>
              <dd className="text-parchment-100 font-mono mt-0.5">{feature.id}</dd>
            </div>
            <div className="p-3 rounded-xl bg-charcoal-950 border border-charcoal-800">
              <dt className="text-[10px] uppercase text-parchment-400 font-serif">Historical Horizon</dt>
              <dd className="text-parchment-100 mt-0.5">
                {feature.fromYear !== undefined && feature.toYear !== undefined
                  ? `${astroToYearString(feature.fromYear)} – ${astroToYearString(feature.toYear)}`
                  : feature.timeperiod || 'Attested in Historical GIS'}
              </dd>
            </div>
            {feature.capitalName && (
              <div className="p-3 rounded-xl bg-charcoal-950 border border-charcoal-800">
                <dt className="text-[10px] uppercase text-parchment-400 font-serif">Capital Recorded</dt>
                <dd className="text-parchment-100 mt-0.5">{feature.capitalName}</dd>
              </div>
            )}
            {feature.areaKm2 ? (
              <div className="p-3 rounded-xl bg-charcoal-950 border border-charcoal-800">
                <dt className="text-[10px] uppercase text-parchment-400 font-serif">Recorded Area</dt>
                <dd className="text-parchment-100 mt-0.5">
                  {feature.areaKm2.toLocaleString()} km²
                </dd>
              </div>
            ) : null}
          </dl>

          {feature.notes && (
            <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-800 text-xs text-parchment-300">
              <strong className="text-[#E6EAF0] font-serif uppercase text-[10px] block mb-1">
                Historical &amp; Archival Notes
              </strong>
              {feature.notes}
            </div>
          )}

          <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-800 text-xs space-y-1">
            <div className="font-serif font-bold text-[#E6EAF0] uppercase text-[10px] flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-gold" />
              <span>Source Provenance &amp; License</span>
            </div>
            <div className="text-parchment-200">
              <strong>Source:</strong> {feature.source}
            </div>
            <div className="text-parchment-400">
              <strong>License:</strong> {feature.license}
            </div>
            {feature.kind === 'ancient_road' && (
              <div className="text-[11px] text-parchment-400 pt-1 italic flex items-start gap-1">
                <Compass className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-300" />
                <span>
                  Mapped road infrastructure reflects surveyed classical road networks (military, administrative, or regional routes) and is not automatically classified as a long-distance trade route.
                </span>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
