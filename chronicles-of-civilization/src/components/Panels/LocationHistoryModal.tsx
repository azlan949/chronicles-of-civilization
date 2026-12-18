import React from 'react';
import { X, MapPin, Clock, ShieldCheck, ChevronRight } from 'lucide-react';
import { LocationHistoryEntry } from '../../services/historyEngine';
import { POLITIES } from '../../data/polities';

interface LocationHistoryModalProps {
  coordinates: { lat: number; lng: number };
  history: LocationHistoryEntry[];
  currentYear: number;
  onClose: () => void;
  onSelectEntity: (polityId: string) => void;
  onJumpToYear: (year: number) => void;
}

export const LocationHistoryModal: React.FC<LocationHistoryModalProps> = ({
  coordinates,
  history,
  currentYear,
  onClose,
  onSelectEntity,
  onJumpToYear
}) => {
  return (
    <div className="fixed right-3 top-20 bottom-20 z-[100] w-[min(92vw,36rem)] animate-fadeIn select-none pointer-events-none">
      <div className="h-full w-full bg-charcoal-900/95 backdrop-blur-md border border-gold/40 rounded-2xl shadow-2xl flex flex-col overflow-hidden pointer-events-auto">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-charcoal-700 bg-charcoal-950 flex items-start justify-between">
          <div className="flex items-start space-x-3">
            <div className="w-10 h-10 rounded-lg bg-gold/15 border border-gold/40 flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5 text-gold" />
            </div>
            <div>
              <h3 className="font-serif font-bold text-base sm:text-lg text-white">
                Territorial Lineage of Location
              </h3>
              <div className="text-xs text-parchment-400 mt-0.5">
                Coordinates: {coordinates.lat.toFixed(3)}°N, {coordinates.lng.toFixed(3)}°E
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

        {/* Content Body: Chronological Stack */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          <p className="text-xs text-parchment-300 leading-relaxed">
            Historical GIS reconstructs the sequence of sovereigns and political jurisdictions documented at this geographic position across human history:
          </p>

          {history.length === 0 ? (
            <div className="p-6 text-center rounded-xl bg-charcoal-950 border border-charcoal-800 text-xs text-parchment-400">
              No curated sovereign lineage record found at this exact coordinate. Click any Cliopatria territory polygon directly to inspect documented historical borders and provenance.
            </div>
          ) : (
            <div className="relative pl-6 space-y-4 before:content-[''] before:absolute before:left-2 before:top-2 before:bottom-2 before:w-[2px] before:bg-gold/30">
              {history.map((entry, idx) => {
                const polity = POLITIES[entry.polityId];
                const isCurrent = currentYear >= entry.validFrom && currentYear <= entry.validUntil;

                return (
                  <div key={idx} className="relative">
                    {/* Timeline bullet dot */}
                    <div className={`absolute -left-[27px] top-3 w-3 h-3 rounded-full border-2 ${
                      isCurrent 
                        ? 'bg-gold border-charcoal-950 shadow-glow-gold' 
                        : 'bg-charcoal-800 border-gold/50'
                    }`} />

                    <div className={`p-3.5 rounded-xl border transition-all ${
                      isCurrent
                        ? 'bg-charcoal-950 border-gold shadow-glow-gold'
                        : 'bg-charcoal-950/70 border-charcoal-800 hover:border-gold/30'
                    }`}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-serif font-bold text-sm text-parchment-100">
                          {entry.polityName}
                        </span>
                        <span className="text-[10px] text-gold/80 font-serif uppercase tracking-wider px-2 py-0.5 rounded bg-charcoal-900 border border-gold/20">
                          {entry.periodValid}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-xs text-parchment-300 mt-2">
                        <span className="capitalize text-[11px]">
                          <strong>Jurisdiction:</strong> {entry.controlType} control
                        </span>
                        {entry.rulerAtTime && (
                          <span className="text-[11px] text-parchment-400">
                            Ruler: {entry.rulerAtTime}
                          </span>
                        )}
                      </div>

                      <div className="mt-2.5 pt-2 border-t border-charcoal-800/80 flex items-center justify-between text-xs">
                        <button
                          onClick={() => {
                            onJumpToYear(Math.round((entry.validFrom + entry.validUntil) / 2));
                            onClose();
                          }}
                          className="text-[11px] text-gold hover:underline flex items-center gap-1 font-serif"
                        >
                          <Clock className="w-3 h-3" />
                          <span>View this Era on Map</span>
                        </button>

                        <button
                          onClick={() => {
                            onSelectEntity(entry.polityId);
                            onClose();
                          }}
                          className="text-[11px] text-parchment-200 hover:text-gold flex items-center gap-1"
                        >
                          <span>Inspect Polity Profile</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
