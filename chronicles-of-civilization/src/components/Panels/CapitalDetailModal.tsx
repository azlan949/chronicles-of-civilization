import React from 'react';
import { X, Landmark, MapPin, Crown, ChevronRight, Crosshair } from 'lucide-react';
import { CapitalCity } from '../../types';
import { POLITIES } from '../../data/polities';
import { RULERS } from '../../data/rulers';
import { resolveCapitalArchitectureStyle } from '../Map/three/citiesMonumentsLayer';

interface CapitalDetailModalProps {
  capital: CapitalCity;
  onClose: () => void;
  onOpenEntity: (polityId: string) => void;
  onOpenRuler: (rulerId: string) => void;
  onFlyTo?: (coords: [number, number], zoom?: number) => void;
}

export const CapitalDetailModal: React.FC<CapitalDetailModalProps> = ({
  capital,
  onClose,
  onOpenEntity,
  onOpenRuler,
  onFlyTo,
}) => {
  const firstPolityId = capital.periods[0]?.polityId || '';
  const archStyle = resolveCapitalArchitectureStyle(capital, firstPolityId, capital.name);
  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-fadeIn select-none">
      <div className="w-full max-w-2xl max-h-[85vh] bg-charcoal-900 border border-gold/40 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-charcoal-700 bg-charcoal-950 flex items-start justify-between">
          <div className="flex items-start space-x-3">
            <div className="w-10 h-10 rounded-lg bg-gold/15 border border-gold/40 flex items-center justify-center shrink-0">
              <Landmark className="w-5 h-5 text-gold" />
            </div>
            <div>
              <span className="text-[10px] uppercase font-serif tracking-widest text-gold px-2 py-0.5 rounded bg-charcoal-800 border border-gold/20">
                Historic World Capital
              </span>
              <h3 className="font-serif font-bold text-lg text-white mt-1">
                {capital.name}
              </h3>
              <div className="text-xs text-parchment-400 mt-0.5 flex items-center gap-2 flex-wrap">
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-gold/80" />
                  <span>Coordinates: {capital.coordinates[0].toFixed(3)}°N, {capital.coordinates[1].toFixed(3)}°E</span>
                </span>
                {onFlyTo && (
                  <button
                    type="button"
                    onClick={() => {
                      onFlyTo(capital.coordinates, 6.5);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-charcoal-800 border border-gold/40 text-[11px] text-gold hover:bg-gold hover:text-charcoal-950 font-serif transition-colors"
                  >
                    <Crosshair className="w-3 h-3" />
                    <span>Fly 3D Camera Here</span>
                  </button>
                )}
              </div>
              <div className="text-[10px] text-amber-300/80 mt-1">
                3D Globe Architectural Silhouette: <strong>{archStyle.replace(/_/g, ' ')}</strong> (illustrative epoch typology)
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1 rounded text-parchment-400 hover:text-parchment-100 hover:bg-charcoal-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 text-xs sm:text-sm text-parchment-200">
          {/* Significance */}
          <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
            <h4 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider mb-1.5">
              Historical & Strategic Significance
            </h4>
            <p className="leading-relaxed text-parchment-200">
              {capital.significance}
            </p>
          </div>

          {/* Historical Names Over Time */}
          {capital.ancientNames.length > 0 && (
            <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
              <h4 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider mb-1.5">
                Historical Toponyms & Ancient Names
              </h4>
              <div className="space-y-1">
                {capital.ancientNames.map((an, i) => (
                  <div key={i} className="flex items-center justify-between text-xs py-1 border-b border-charcoal-800/60 last:border-none">
                    <span className="font-serif font-bold text-parchment-100">{an.name}</span>
                    <span className="text-[10px] text-parchment-400">
                      {an.validFrom < 0 ? `${1 - an.validFrom} BCE` : `${an.validFrom} CE`} – {an.validUntil < 0 ? `${1 - an.validUntil} BCE` : `${an.validUntil} CE`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Capital Periods by Empire */}
          <div>
            <h4 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider mb-1.5">
              Imperial & State Jurisdictions
            </h4>
            <div className="space-y-1.5">
              {capital.periods.map((p, idx) => {
                const polity = POLITIES[p.polityId];
                if (!polity) return null;
                return (
                  <div
                    key={idx}
                    onClick={() => onOpenEntity(polity.id)}
                    className="p-2.5 rounded-lg bg-charcoal-950 border border-charcoal-800 hover:border-gold/40 cursor-pointer transition-colors flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="font-serif font-bold text-parchment-100">{polity.name}</div>
                      <div className="text-[10px] text-parchment-400">
                        Capital period: {p.validFrom < 0 ? `${1 - p.validFrom} BCE` : `${p.validFrom} CE`} – {p.validUntil < 0 ? `${1 - p.validUntil} BCE` : `${p.validUntil} CE`}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-parchment-400" />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Related Rulers */}
          {capital.relatedRulers.length > 0 && (
            <div>
              <h4 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider mb-1.5 flex items-center gap-1.5">
                <Crown className="w-3.5 h-3.5 text-gold" />
                <span>Associated Sovereign Builders & Monarchs</span>
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {capital.relatedRulers.map(rId => {
                  const ruler = RULERS[rId];
                  return (
                    <button
                      key={rId}
                      onClick={() => onOpenRuler(rId)}
                      className="px-2.5 py-1 rounded bg-charcoal-950 border border-charcoal-700 hover:border-gold text-xs text-parchment-200 transition-colors"
                    >
                      {ruler?.name || rId}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
