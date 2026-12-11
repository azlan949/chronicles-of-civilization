import React from 'react';
import { X, Swords, Target, Flag, ShieldAlert, BookOpen, Compass, ChevronRight } from 'lucide-react';
import { War } from '../../types';
import { POLITIES } from '../../data/polities';
import { BATTLES } from '../../data/battles';
import { HISTORICAL_SOURCES } from '../../data/sources';

interface WarDetailModalProps {
  war: War;
  onClose: () => void;
  onActivateWarMode: (war: War) => void;
  onOpenBattle: (battleId: string) => void;
  onOpenEntity: (polityId: string) => void;
}

export const WarDetailModal: React.FC<WarDetailModalProps> = ({
  war,
  onClose,
  onActivateWarMode,
  onOpenBattle,
  onOpenEntity
}) => {
  const battles = war.battleIds.map(bId => BATTLES[bId]).filter(Boolean);
  const sources = war.sourceIds.map(sId => HISTORICAL_SOURCES[sId]).filter(Boolean);

  const sideACombatants = war.combatants.filter(c => c.side === 'side_a');
  const sideBCombatants = war.combatants.filter(c => c.side === 'side_b');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-fadeIn select-none">
      <div className="w-full max-w-4xl max-h-[90vh] bg-charcoal-900 border border-red-500/50 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-6 border-b border-charcoal-700 bg-charcoal-950 flex items-start justify-between">
          <div className="flex items-start space-x-3.5">
            <div className="w-12 h-12 rounded-xl bg-red-950 border border-red-500 flex items-center justify-center shadow-lg shrink-0">
              <Swords className="w-6 h-6 text-red-400" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-bold font-serif text-parchment-50 leading-tight">
                {war.name}
              </h2>
              <div className="flex items-center space-x-3 text-xs text-parchment-300 mt-1 flex-wrap">
                <span>
                  <strong>Duration:</strong> {war.startDate < 0 ? `${1 - war.startDate} BCE` : `${war.startDate} CE`} – {war.endDate < 0 ? `${1 - war.endDate} BCE` : `${war.endDate} CE`}
                </span>
                <span className="capitalize">
                  <strong>Theater:</strong> {war.region.replace('_', ' ')}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => onActivateWarMode(war)}
              className="px-3 py-1.5 rounded-lg bg-red-900 hover:bg-red-800 text-red-100 text-xs font-serif font-bold transition-all border border-red-500 shadow flex items-center gap-1.5"
            >
              <Swords className="w-3.5 h-3.5" />
              <span>Launch War Mode</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-parchment-400 hover:text-parchment-50 hover:bg-charcoal-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 text-xs sm:text-sm text-parchment-200">
          {/* Belligerent Coalitions */}
          <div>
            <h4 className="font-serif font-bold text-xs uppercase text-gold tracking-wider mb-2">
              Belligerent Coalitions
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Side A */}
              <div className="p-3.5 rounded-xl bg-charcoal-950 border border-blue-500/40">
                <div className="font-serif font-bold text-xs uppercase tracking-wider text-blue-400 mb-1.5">
                  Coalition / Faction A
                </div>
                <div className="space-y-1">
                  {sideACombatants.map(c => {
                    const polity = POLITIES[c.polityId];
                    return (
                      <div 
                        key={c.polityId} 
                        onClick={() => polity && onOpenEntity(polity.id)}
                        className="text-parchment-100 hover:text-gold cursor-pointer transition-colors font-medium flex items-center justify-between"
                      >
                        <span>{polity?.name || c.polityId}</span>
                        <span className="text-[10px] text-parchment-400 capitalize">{c.role.replace('_', ' ')}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Side B */}
              <div className="p-3.5 rounded-xl bg-charcoal-950 border border-red-500/40">
                <div className="font-serif font-bold text-xs uppercase tracking-wider text-red-400 mb-1.5">
                  Coalition / Faction B
                </div>
                <div className="space-y-1">
                  {sideBCombatants.map(c => {
                    const polity = POLITIES[c.polityId];
                    return (
                      <div 
                        key={c.polityId} 
                        onClick={() => polity && onOpenEntity(polity.id)}
                        className="text-parchment-100 hover:text-gold cursor-pointer transition-colors font-medium flex items-center justify-between"
                      >
                        <span>{polity?.name || c.polityId}</span>
                        <span className="text-[10px] text-parchment-400 capitalize">{c.role.replace('_', ' ')}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Secondary Battle Timeline (Section 23) */}
          {battles.length > 0 && (
            <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
              <h4 className="font-serif font-bold text-xs uppercase text-gold tracking-wider mb-2 flex items-center gap-1.5">
                <span>⚔ Chronological Campaign Battles</span>
              </h4>
              <div className="flex items-center space-x-2 overflow-x-auto pb-2">
                {battles.map(b => (
                  <div
                    key={b.id}
                    onClick={() => onOpenBattle(b.id)}
                    className="p-2.5 rounded-lg bg-charcoal-900 border border-charcoal-700 hover:border-gold/50 cursor-pointer transition-all shrink-0 min-w-[180px]"
                  >
                    <div className="font-serif font-bold text-xs text-parchment-100 truncate">{b.name}</div>
                    <div className="text-[10px] text-red-400 mt-0.5">{b.dateString}</div>
                    <div className="text-[10px] text-emerald-400/90 mt-1 truncate">{b.result}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Why did it happen? (Section 19) */}
          <div>
            <h4 className="font-serif font-bold text-xs uppercase text-gold tracking-wider mb-2 flex items-center gap-1.5">
              <Target className="w-4 h-4 text-gold" />
              <span>Why Did It Happen? (Documented Historical Causes)</span>
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {war.causes.map((cause, idx) => (
                <div key={idx} className="p-3 rounded-lg bg-charcoal-950 border border-charcoal-700">
                  <div className="text-[10px] uppercase font-serif font-bold text-amber-400 mb-1">
                    {cause.category} Cause
                  </div>
                  <p className="text-xs text-parchment-300 leading-relaxed">
                    {cause.description}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* What happened? (Chronological Phases 1 to 4) */}
          <div>
            <h4 className="font-serif font-bold text-xs uppercase text-gold tracking-wider mb-2">
              Conflict Progression (Historical Phases)
            </h4>
            <div className="space-y-3">
              {war.phases.map(phase => (
                <div key={phase.phase} className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-serif font-bold text-parchment-100">
                      Phase {phase.phase}: {phase.title}
                    </span>
                    <span className="text-gold/80 font-serif">
                      {phase.startYear < 0 ? `${1 - phase.startYear} BCE` : `${phase.startYear} CE`} – {phase.endYear < 0 ? `${1 - phase.endYear} BCE` : `${phase.endYear} CE`}
                    </span>
                  </div>
                  <p className="text-xs text-parchment-300 leading-relaxed">
                    {phase.description}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Turning Points & Resolution */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
              <h5 className="font-serif font-bold text-xs uppercase text-amber-400 tracking-wider mb-1.5">
                Strategic Turning Points
              </h5>
              <ul className="text-xs text-parchment-300 space-y-1.5 pl-4 list-disc">
                {war.turningPoints.map((tp, idx) => (
                  <li key={idx} className="leading-relaxed">{tp}</li>
                ))}
              </ul>
            </div>

            <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
              <h5 className="font-serif font-bold text-xs uppercase text-emerald-400 tracking-wider mb-1.5">
                Outcome & Consequences
              </h5>
              <p className="text-xs text-parchment-200 leading-relaxed mb-2 font-medium">
                {war.outcome}
              </p>
              <p className="text-xs text-parchment-300 leading-relaxed">
                {war.consequences}
              </p>
            </div>
          </div>

          {/* Casualties & Sources */}
          {war.casualtiesEstimated && (
            <div className="p-3.5 rounded-xl bg-charcoal-950 border border-amber-500/40 text-xs">
              <div className="flex items-center gap-1.5 text-amber-400 font-serif font-bold mb-1">
                <ShieldAlert className="w-4 h-4" />
                <span>CASUALTY FIGURES & METHODOLOGY</span>
              </div>
              <div className="text-parchment-200 leading-relaxed">{war.casualtiesEstimated}</div>
              {war.casualtiesCertainty && (
                <div className="text-[11px] text-parchment-400 italic mt-1 border-t border-charcoal-800 pt-1">
                  Confidence Status: {war.casualtiesCertainty}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
