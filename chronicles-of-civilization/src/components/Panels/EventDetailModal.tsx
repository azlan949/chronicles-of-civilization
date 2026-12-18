import React from 'react';
import { X, MapPin, Users, Award, BookOpen, ChevronRight, Crown, Swords, Compass } from 'lucide-react';
import { HistoricalEvent } from '../../types';
import { POLITIES } from '../../data/polities';
import { RULERS } from '../../data/rulers';
import { WARS } from '../../data/wars';
import { HISTORICAL_SOURCES } from '../../data/sources';

interface EventDetailModalProps {
  event: HistoricalEvent;
  onClose: () => void;
  onOpenEntity: (polityId: string) => void;
  onOpenRuler?: (rulerId: string) => void;
  onOpenWar?: (warId: string) => void;
  onFocusLocation?: (year: number, coords: [number, number]) => void;
}

export const EventDetailModal: React.FC<EventDetailModalProps> = ({
  event,
  onClose,
  onOpenEntity,
  onOpenRuler,
  onOpenWar,
  onFocusLocation,
}) => {
  const sources = event.sourceIds.map(sId => HISTORICAL_SOURCES[sId]).filter(Boolean);

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-fadeIn select-none">
      <div className="w-full max-w-2xl max-h-[85vh] bg-charcoal-900 border border-gold/40 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-charcoal-700 bg-charcoal-950 flex items-start justify-between">
          <div className="flex items-start space-x-3">
            <div className="w-10 h-10 rounded-lg bg-gold/15 border border-gold/40 flex items-center justify-center shrink-0">
              <span className="text-gold text-xl font-bold">★</span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-serif tracking-widest text-gold px-2 py-0.5 rounded bg-charcoal-800 border border-gold/20">
                {event.category} Event
              </span>
              <h3 className="font-serif font-bold text-lg text-white mt-1">
                {event.name}
              </h3>
              <div className="flex items-center space-x-3 text-xs text-parchment-300 mt-1">
                <span><strong>Date:</strong> {event.dateString}</span>
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-gold/80" />
                  <span>{event.locationName}</span>
                </span>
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
          {/* Key Participants */}
          {event.participants.length > 0 && (
            <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
              <h4 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider mb-1.5 flex items-center gap-1.5">
                <Users className="w-4 h-4 text-gold" />
                <span>Historical Key Figures & Participants</span>
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {event.participants.map((person, idx) => (
                  <span key={idx} className="px-2 py-1 rounded bg-charcoal-900 border border-charcoal-700 text-xs text-parchment-100">
                    {person}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Description */}
          <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
            <h4 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider mb-1.5">
              Historical Context & Event Occurrence
            </h4>
            <p className="leading-relaxed text-parchment-200">
              {event.description}
            </p>
          </div>

          {/* Historical Significance */}
          <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
            <h4 className="font-serif font-bold text-xs uppercase text-[#E6EAF0] tracking-wider mb-1.5 flex items-center gap-1.5">
              <Award className="w-4 h-4 text-gold" />
              <span>Civilizational Significance & Lasting Legacy</span>
            </h4>
            <p className="leading-relaxed text-parchment-300">
              {event.historicalSignificance}
            </p>
          </div>

          {/* Related Polities */}
          {event.polityIds.length > 0 && (
            <div>
              <div className="text-[10px] uppercase font-serif text-parchment-400 font-bold mb-1.5">
                Connected Empires & States
              </div>
              <div className="space-y-1">
                {event.polityIds.map(pId => {
                  const polity = POLITIES[pId];
                  if (!polity) return null;
                  return (
                    <div
                      key={pId}
                      onClick={() => onOpenEntity(polity.id)}
                      className="p-2 rounded bg-charcoal-950 border border-charcoal-800 hover:border-gold/40 cursor-pointer transition-colors flex items-center justify-between text-xs"
                    >
                      <span className="font-serif font-bold text-parchment-100">{polity.name}</span>
                      <ChevronRight className="w-4 h-4 text-parchment-400" />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Related Rulers & Wars */}
          {((event.rulerIds && event.rulerIds.length > 0) ||
            (event.relatedWarIds && event.relatedWarIds.length > 0)) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {event.rulerIds && event.rulerIds.length > 0 && onOpenRuler && (
                <div>
                  <div className="text-[10px] uppercase font-serif text-parchment-400 font-bold mb-1">
                    Connected Rulers
                  </div>
                  <div className="space-y-1">
                    {event.rulerIds.map((rId) =>
                      RULERS[rId] ? (
                        <button
                          key={rId}
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenRuler(rId);
                          }}
                          className="w-full p-2 rounded bg-charcoal-950 border border-charcoal-800 hover:border-gold/40 text-left text-xs flex items-center gap-1.5 text-amber-200"
                        >
                          <Crown className="w-3.5 h-3.5 text-gold shrink-0" />
                          <span>{RULERS[rId].name}</span>
                        </button>
                      ) : null
                    )}
                  </div>
                </div>
              )}
              {event.relatedWarIds && event.relatedWarIds.length > 0 && onOpenWar && (
                <div>
                  <div className="text-[10px] uppercase font-serif text-parchment-400 font-bold mb-1">
                    Connected Conflicts
                  </div>
                  <div className="space-y-1">
                    {event.relatedWarIds.map((wId) =>
                      WARS[wId] ? (
                        <button
                          key={wId}
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenWar(wId);
                          }}
                          className="w-full p-2 rounded bg-charcoal-950 border border-charcoal-800 hover:border-red-400/40 text-left text-xs flex items-center gap-1.5 text-red-200"
                        >
                          <Swords className="w-3.5 h-3.5 text-red-400 shrink-0" />
                          <span>{WARS[wId].name}</span>
                        </button>
                      ) : null
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {onFocusLocation && event.coordinates && (
            <div>
              <button
                type="button"
                onClick={() => {
                  onFocusLocation(event.year, event.coordinates!);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 border border-gold/40 text-xs text-gold font-serif"
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Locate on Map &amp; Set {event.dateString}</span>
              </button>
            </div>
          )}

          {/* Sources */}
          {sources.length > 0 && (
            <div>
              <div className="text-[10px] uppercase font-serif text-parchment-400 font-bold mb-1 flex items-center gap-1">
                <BookOpen className="w-3.5 h-3.5 text-gold/70" />
                <span>Documented Sources</span>
              </div>
              <ul className="text-xs text-parchment-300 space-y-1 pl-4 list-disc">
                {sources.map(s => (
                  <li key={s.id}>
                    <strong>{s.title}</strong> — {s.author} ({s.publication || s.institution})
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
