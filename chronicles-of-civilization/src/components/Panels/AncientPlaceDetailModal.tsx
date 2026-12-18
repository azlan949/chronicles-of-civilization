import React from 'react';
import {
  X,
  MapPin,
  Compass,
  ExternalLink,
  Link2,
  AlertCircle,
  BookOpen,
  Calendar,
} from 'lucide-react';
import { AncientPlace } from '../../types';
import { astroToYearString } from '../../utils/dateUtils';

interface AncientPlaceDetailModalProps {
  place: AncientPlace;
  onClose: () => void;
  onSelectConnectedPlace?: (pleiadesId: string) => void;
  onFlyTo?: (coords: [number, number], zoom?: number) => void;
}

export const AncientPlaceDetailModal: React.FC<AncientPlaceDetailModalProps> = ({
  place,
  onClose,
  onSelectConnectedPlace,
  onFlyTo,
}) => {
  const [lat, lng] = place.coordinates;
  const isRough = place.locationPrecision.toLowerCase() !== 'precise';

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-fadeIn select-none">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="ancient-place-title"
        className="w-full max-w-2xl max-h-[88vh] bg-charcoal-900 border border-amber-500/40 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        <header className="p-4 sm:p-5 border-b border-charcoal-700 bg-charcoal-950 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-500/15 border border-amber-500/40 flex items-center justify-center shrink-0">
              <Compass className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] uppercase font-serif tracking-widest text-amber-300 px-2 py-0.5 rounded bg-charcoal-800 border border-amber-500/20">
                  Ancient City / Historical Place
                </span>
                {place.placeTypes.slice(0, 3).map((pt) => (
                  <span
                    key={pt}
                    className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-charcoal-800 text-parchment-300 border border-charcoal-700"
                  >
                    {pt.replace(/-/g, ' ')}
                  </span>
                ))}
              </div>
              <h2
                id="ancient-place-title"
                className="font-serif font-bold text-lg sm:text-xl text-white mt-1"
              >
                {place.title}
              </h2>
              <div className="flex items-center gap-3 text-xs text-parchment-400 mt-1 flex-wrap">
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-amber-300" />
                  {lat.toFixed(4)}°, {lng.toFixed(4)}°
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                    isRough
                      ? 'bg-amber-950/70 text-amber-200 border border-amber-500/40'
                      : 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/30'
                  }`}
                >
                  Precision: {place.locationPrecision}
                  {place.accuracyRadiusMeters !== undefined
                    ? ` (±${Math.round(place.accuracyRadiusMeters).toLocaleString()} m)`
                    : ''}
                </span>
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close place details"
            className="p-1.5 rounded-lg text-parchment-400 hover:text-parchment-50 hover:bg-charcoal-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 text-xs sm:text-sm text-parchment-200">
          {isRough && (
            <div className="p-3 rounded-xl bg-amber-950/35 border border-amber-500/40 flex items-start gap-2.5 text-xs text-amber-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
              <span>
                Representative coordinates are marked <strong>{place.locationPrecision}</strong> in Pleiades
                (e.g., digitized from an atlas grid or unverified ancient testimony) and should not be
                treated as an exact modern survey pin.
              </span>
            </div>
          )}

          {place.description && (
            <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
              <h3 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider mb-1.5">
                Historical &amp; Archaeological Description
              </h3>
              <p className="leading-relaxed text-parchment-200">{place.description}</p>
            </div>
          )}

          {(place.minYear !== undefined && place.minYear !== null) ||
          (place.maxYear !== undefined && place.maxYear !== null) ? (
            <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs text-parchment-300">
                <Calendar className="w-4 h-4 text-gold" />
                <span>Documented Attestation Window:</span>
              </div>
              <span className="font-serif font-bold text-parchment-100">
                {place.minYear !== undefined && place.minYear !== null
                  ? astroToYearString(place.minYear)
                  : '?'}{' '}
                –{' '}
                {place.maxYear !== undefined && place.maxYear !== null
                  ? astroToYearString(place.maxYear)
                  : '?'}
              </span>
            </div>
          ) : null}

          {place.altNames.length > 0 && (
            <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
              <h3 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider mb-2">
                Attested &amp; Alternative Historical Names
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {place.altNames.map((an, idx) => (
                  <span
                    key={idx}
                    className="px-2 py-1 rounded bg-charcoal-900 border border-charcoal-700 text-xs text-parchment-100"
                  >
                    {an.name}
                    {an.language ? (
                      <span className="ml-1 text-[10px] text-parchment-400">({an.language})</span>
                    ) : null}
                  </span>
                ))}
              </div>
            </div>
          )}

          {place.connections.length > 0 && (
            <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
              <h3 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider mb-2 flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5 text-gold" />
                <span>Documented Place Connections</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {place.connections.map((conn, idx) => (
                  <button
                    key={idx}
                    onClick={() =>
                      onSelectConnectedPlace && onSelectConnectedPlace(`pleiades_${conn.targetId}`)
                    }
                    className="p-2 rounded-lg bg-charcoal-900 border border-charcoal-800 hover:border-amber-400/50 text-left transition-colors"
                  >
                    <div className="font-serif font-bold text-xs text-white">
                      {conn.title}
                    </div>
                    <div className="text-[10px] text-parchment-400 capitalize">
                      {conn.type.replace(/_/g, ' ')} • Pleiades #{conn.targetId}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700 space-y-2 text-xs">
            <h3 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-gold" />
              <span>Provenance &amp; Canonical Identifier</span>
            </h3>
            <div className="text-parchment-300">
              <strong>Pleiades ID:</strong> {place.pleiadesId} ·{' '}
              <strong>Provenance:</strong> {place.provenance}
            </div>
            <div className="text-parchment-400">
              <strong>Source:</strong> {place.source} · <strong>License:</strong> {place.license}
            </div>
            <div className="flex items-center justify-between pt-1 flex-wrap gap-2">
              <a
                href={place.uri}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-amber-300 hover:text-amber-200 underline underline-offset-2"
              >
                <span>Open canonical Pleiades record</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>

              {onFlyTo && (
                <button
                  onClick={() => {
                    onFlyTo(place.coordinates, 7);
                    onClose();
                  }}
                  className="px-3 py-1 rounded bg-charcoal-800 hover:bg-amber-500 hover:text-charcoal-950 text-amber-200 font-serif text-xs border border-amber-500/30 transition-colors"
                >
                  Center Map on Site
                </button>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
