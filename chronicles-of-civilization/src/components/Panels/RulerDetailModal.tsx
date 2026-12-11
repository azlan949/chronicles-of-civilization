import React from 'react';
import { X, Crown, Landmark, Swords, BookOpen, Scroll, Award } from 'lucide-react';
import { Ruler } from '../../types';
import { POLITIES } from '../../data/polities';
import { HISTORICAL_SOURCES } from '../../data/sources';

interface RulerDetailModalProps {
  ruler: Ruler;
  onClose: () => void;
  onOpenEntity: (polityId: string) => void;
  onOpenWar: (warId: string) => void;
  onOpenBattle: (battleId: string) => void;
}

export const RulerDetailModal: React.FC<RulerDetailModalProps> = ({
  ruler,
  onClose,
  onOpenEntity,
  onOpenWar,
  onOpenBattle
}) => {
  const polity = POLITIES[ruler.polityId];
  const sources = ruler.sources.map(sId => HISTORICAL_SOURCES[sId]).filter(Boolean);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-fadeIn select-none">
      <div className="w-full max-w-3xl max-h-[90vh] bg-charcoal-900 border border-gold/50 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-6 border-b border-charcoal-700 bg-charcoal-950 flex items-start justify-between">
          <div className="flex items-start space-x-3.5">
            <div className="w-14 h-14 rounded-xl bg-gold/15 border border-gold flex items-center justify-center shadow-lg shrink-0">
              <Crown className="w-7 h-7 text-gold" />
            </div>
            <div>
              <div className="flex items-center space-x-2 flex-wrap">
                <h2 className="text-xl sm:text-2xl font-bold font-serif text-parchment-50 leading-tight">
                  {ruler.name}
                </h2>
              </div>
              {ruler.alternativeNames.length > 0 && (
                <div className="text-xs text-parchment-400 mt-0.5">
                  {ruler.alternativeNames.join(' • ')}
                </div>
              )}
              <div className="flex items-center space-x-3 text-xs text-parchment-300 mt-2 flex-wrap">
                <span>
                  <strong>Reign:</strong> {ruler.reignStart < 0 ? `${1 - ruler.reignStart} BCE` : `${ruler.reignStart} CE`} – {ruler.reignEnd < 0 ? `${1 - ruler.reignEnd} BCE` : `${ruler.reignEnd} CE`}
                </span>
                {ruler.dynasty && (
                  <span><strong>Dynasty:</strong> {ruler.dynasty}</span>
                )}
                {polity && (
                  <span 
                    onClick={() => onOpenEntity(polity.id)}
                    className="text-gold hover:underline cursor-pointer font-serif"
                  >
                    {polity.name}
                  </span>
                )}
              </div>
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
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 text-xs sm:text-sm text-parchment-200">
          {/* Dynastic Succession Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700 text-xs">
            <div>
              <div className="text-[10px] text-parchment-400 uppercase font-serif">Predecessor</div>
              <div className="font-semibold text-parchment-100 mt-0.5">
                {ruler.predecessor || 'Not documented'}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-parchment-400 uppercase font-serif">Successor</div>
              <div className="font-semibold text-parchment-100 mt-0.5">
                {ruler.successor || 'Not documented'}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-parchment-400 uppercase font-serif">Seat of Rule / Capital</div>
              <div className="font-semibold text-parchment-100 mt-0.5">
                {ruler.capital || polity?.capitalName || 'Imperial Seat'}
              </div>
            </div>
          </div>

          {/* Historical Legacy */}
          <div className="p-4 rounded-xl bg-charcoal-950 border border-charcoal-700">
            <h4 className="font-serif font-bold text-xs uppercase text-gold tracking-wider mb-1.5 flex items-center gap-1.5">
              <Award className="w-4 h-4 text-gold" />
              <span>Historical Legacy & Impact</span>
            </h4>
            <p className="leading-relaxed text-parchment-200">
              {ruler.historicalLegacy}
            </p>
          </div>

          {/* Major Institutional & Legal Reforms */}
          {ruler.majorReforms.length > 0 && (
            <div className="p-4 rounded-xl bg-charcoal-950 border border-charcoal-700">
              <h4 className="font-serif font-bold text-xs uppercase text-gold tracking-wider mb-2 flex items-center gap-1.5">
                <Scroll className="w-4 h-4 text-gold" />
                <span>Major Reforms & State Initiatives</span>
              </h4>
              <ul className="text-xs text-parchment-300 space-y-1.5 pl-4 list-disc">
                {ruler.majorReforms.map((reform, idx) => (
                  <li key={idx} className="leading-relaxed">{reform}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Sources */}
          {sources.length > 0 && (
            <div>
              <div className="text-[10px] uppercase font-serif text-parchment-400 font-bold mb-1 flex items-center gap-1">
                <BookOpen className="w-3.5 h-3.5 text-gold/70" />
                <span>Documented Primary & Academic Sources</span>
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
