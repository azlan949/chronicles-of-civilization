import React from 'react';
import { X, Swords, MapPin, Users, Target, ShieldAlert, BookOpen } from 'lucide-react';
import { Battle } from '../../types';
import { POLITIES } from '../../data/polities';
import { WARS } from '../../data/wars';
import { HISTORICAL_SOURCES } from '../../data/sources';

interface BattleDetailModalProps {
  battle: Battle;
  onClose: () => void;
  onOpenEntity: (polityId: string) => void;
  onOpenWar: (warId: string) => void;
}

export const BattleDetailModal: React.FC<BattleDetailModalProps> = ({
  battle,
  onClose,
  onOpenEntity,
  onOpenWar
}) => {
  const sources = battle.sourceIds.map(sId => HISTORICAL_SOURCES[sId]).filter(Boolean);
  const war = battle.warId ? WARS[battle.warId] : undefined;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-fadeIn select-none">
      <div className="w-full max-w-3xl max-h-[90vh] bg-charcoal-900 border border-red-500/50 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-6 border-b border-charcoal-700 bg-charcoal-950 flex items-start justify-between">
          <div className="flex items-start space-x-3.5">
            <div className="w-12 h-12 rounded-xl bg-red-950 border border-red-500 flex items-center justify-center shadow-lg shrink-0">
              <span className="text-2xl">⚔</span>
            </div>
            <div>
              <div className="flex items-center space-x-2 flex-wrap">
                <h2 className="text-xl sm:text-2xl font-bold font-serif text-parchment-50 leading-tight">
                  {battle.name}
                </h2>
              </div>
              <div className="flex items-center space-x-3 text-xs text-parchment-300 mt-1 flex-wrap">
                <span><strong>Date:</strong> {battle.dateString}</span>
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-red-400" />
                  <span>{battle.locationName}</span>
                </span>
              </div>
              <div className="mt-2 text-xs font-semibold text-emerald-400 bg-emerald-950/40 border border-emerald-500/30 px-2.5 py-1 rounded inline-block">
                Outcome: {battle.result}
              </div>
              {war && (
                <button
                  onClick={() => onOpenWar(war.id)}
                  className="mt-2 block text-xs text-gold hover:text-gold-light underline underline-offset-2"
                >
                  View campaign: {war.name}
                </button>
              )}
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
          {/* Opposing Forces & Commanders */}
          <div>
            <h4 className="font-serif font-bold text-xs uppercase text-gold tracking-wider mb-2 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-gold" />
              <span>Combatants & Command Structure</span>
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {battle.combatants.map((c, idx) => {
                const polity = POLITIES[c.polityId];
                return (
                  <div key={idx} className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
                    <div 
                      onClick={() => polity && onOpenEntity(polity.id)}
                      className="font-serif font-bold text-sm text-parchment-100 hover:text-gold cursor-pointer transition-colors flex items-center justify-between"
                    >
                      <span>{c.label}</span>
                      {polity && (
                        <span 
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: polity.color }}
                        />
                      )}
                    </div>
                    <div className="text-xs text-parchment-300 mt-1.5">
                      <strong>Commanders:</strong> {c.commanders.join(', ')}
                    </div>
                    {c.estimatedStrength && (
                      <div className="text-[11px] text-parchment-400 mt-1">
                        <strong>Forces:</strong> {c.estimatedStrength}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Strategic Background */}
          <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
            <h4 className="font-serif font-bold text-xs uppercase text-gold tracking-wider mb-1 flex items-center gap-1.5">
              <Target className="w-4 h-4 text-gold" />
              <span>Strategic Background</span>
            </h4>
            <p className="leading-relaxed text-parchment-300">
              {battle.background}
            </p>
          </div>

          {/* Strategy & Tactical Formations */}
          <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
            <h4 className="font-serif font-bold text-xs uppercase text-gold tracking-wider mb-1">
              Strategy & Tactical Maneuvers
            </h4>
            <p className="leading-relaxed text-parchment-300">
              {battle.strategy}
            </p>
          </div>

          {/* Course of the Engagement */}
          <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
            <h4 className="font-serif font-bold text-xs uppercase text-gold tracking-wider mb-1">
              Course of the Battle
            </h4>
            <p className="leading-relaxed text-parchment-300">
              {battle.course}
            </p>
          </div>

          {/* Historical Significance */}
          <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
            <h4 className="font-serif font-bold text-xs uppercase text-gold tracking-wider mb-1">
              Historical Significance
            </h4>
            <p className="leading-relaxed text-parchment-200">
              {battle.significance}
            </p>
          </div>

          {/* Casualties & Disputed Facts (Section 33 & 35) */}
          {(battle.casualtyEstimate || battle.uncertaintyDisputed) && (
            <div className="p-3.5 rounded-xl bg-charcoal-950 border border-amber-500/40 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-serif font-bold text-amber-400">
                <ShieldAlert className="w-4 h-4" />
                <span>CASUALTIES & HISTORICAL UNCERTAINTY</span>
              </div>
              {battle.casualtyEstimate && (
                <div className="text-xs text-parchment-200">
                  <strong>Estimated Casualties:</strong> {battle.casualtyEstimate}
                </div>
              )}
              {battle.uncertaintyDisputed && (
                <div className="text-[11px] text-parchment-300/80 leading-relaxed italic border-t border-charcoal-800 pt-1">
                  Note: {battle.uncertaintyDisputed}
                </div>
              )}
            </div>
          )}

          {/* Sourced References */}
          {sources.length > 0 && (
            <div>
              <div className="text-[10px] uppercase font-serif text-parchment-400 font-bold mb-1 flex items-center gap-1">
                <BookOpen className="w-3.5 h-3.5 text-gold/70" />
                <span>Academic Sources & Primary Records</span>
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
