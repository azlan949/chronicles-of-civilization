import React, { useState } from 'react';
import { X, GitCompare, ArrowRight, Castle, Swords, Calendar } from 'lucide-react';
import { getHistoricalSnapshot } from '../../services/historyEngine';
import { astroToYearString, CHECKPOINT_YEARS } from '../../utils/dateUtils';
import { Polity } from '../../types';

interface ComparisonModalProps {
  onClose: () => void;
  onSelectYear: (year: number) => void;
  onOpenEntity: (polityId: string) => void;
}

export const ComparisonModal: React.FC<ComparisonModalProps> = ({
  onClose,
  onSelectYear,
  onOpenEntity
}) => {
  const [yearA, setYearA] = useState<number>(1200);
  const [yearB, setYearB] = useState<number>(1500);

  const snapshotA = getHistoricalSnapshot(yearA);
  const snapshotB = getHistoricalSnapshot(yearB);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md animate-fadeIn select-none">
      <div className="w-full max-w-5xl max-h-[92vh] bg-charcoal-900 border border-gold/40 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-charcoal-700 bg-charcoal-950 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-lg bg-gold/15 border border-gold/40 flex items-center justify-center shrink-0">
              <GitCompare className="w-5 h-5 text-gold" />
            </div>
            <div>
              <h3 className="font-serif font-bold text-lg text-parchment-50">
                Comparative Historical Analysis Mode
              </h3>
              <p className="text-xs text-parchment-400">
                Contrast political geography, dominant powers, and world events between two historical eras.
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

        {/* Dual Year Selectors */}
        <div className="grid grid-cols-2 divide-x divide-charcoal-700 bg-charcoal-950/70 border-b border-charcoal-700 p-3 text-xs">
          {/* Side A Selector */}
          <div className="px-4 flex items-center justify-between">
            <span className="font-serif font-bold text-gold">ERA A:</span>
            <select
              value={yearA}
              onChange={(e) => setYearA(parseInt(e.target.value, 10))}
              className="bg-charcoal-800 border border-charcoal-600 rounded px-2.5 py-1 text-parchment-100 font-serif focus:outline-none focus:border-gold"
            >
              {CHECKPOINT_YEARS.map(c => (
                <option key={c.astroYear} value={c.astroYear}>
                  {c.display} — {c.label}
                </option>
              ))}
            </select>
            <button
              onClick={() => { onSelectYear(yearA); onClose(); }}
              className="text-[11px] text-gold hover:underline font-serif"
            >
              Set Active Map →
            </button>
          </div>

          {/* Side B Selector */}
          <div className="px-4 flex items-center justify-between">
            <span className="font-serif font-bold text-sky-400">ERA B:</span>
            <select
              value={yearB}
              onChange={(e) => setYearB(parseInt(e.target.value, 10))}
              className="bg-charcoal-800 border border-charcoal-600 rounded px-2.5 py-1 text-parchment-100 font-serif focus:outline-none focus:border-sky-400"
            >
              {CHECKPOINT_YEARS.map(c => (
                <option key={c.astroYear} value={c.astroYear}>
                  {c.display} — {c.label}
                </option>
              ))}
            </select>
            <button
              onClick={() => { onSelectYear(yearB); onClose(); }}
              className="text-[11px] text-sky-400 hover:underline font-serif"
            >
              Set Active Map →
            </button>
          </div>
        </div>

        {/* Side-by-Side Comparison Body */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-charcoal-700">
          {/* COLUMN A */}
          <div className="p-4 sm:p-5 space-y-4">
            <div className="p-3 rounded-xl bg-charcoal-950 border border-gold/40">
              <div className="text-xl font-serif font-black text-gold">
                {astroToYearString(yearA)}
              </div>
              <div className="text-xs text-parchment-400">
                {snapshotA.activePolities.length} Documented Polities • {snapshotA.activeWars.length} Major Wars
              </div>
            </div>

            {/* Dominant Polities in Era A */}
            <div>
              <h5 className="font-serif font-bold text-xs uppercase text-gold tracking-wider mb-2 flex items-center gap-1.5">
                <Castle className="w-3.5 h-3.5 text-gold" />
                <span>Dominant Powers in {astroToYearString(yearA)}</span>
              </h5>
              <div className="space-y-1.5">
                {snapshotA.activePolities.map(p => (
                  <div 
                    key={p.id}
                    onClick={() => onOpenEntity(p.id)}
                    className="p-2.5 rounded-lg bg-charcoal-950 border border-charcoal-800 hover:border-gold/40 cursor-pointer transition-all flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center space-x-2">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: p.color }} />
                      <span className="font-serif font-bold text-parchment-100">{p.name}</span>
                    </div>
                    <span className="text-[10px] text-parchment-400 capitalize">{p.type}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Conflicts in Era A */}
            {snapshotA.activeWars.length > 0 && (
              <div>
                <h5 className="font-serif font-bold text-xs uppercase text-red-400 tracking-wider mb-2 flex items-center gap-1.5">
                  <Swords className="w-3.5 h-3.5" />
                  <span>Ongoing Major Conflicts</span>
                </h5>
                <div className="space-y-1 text-xs">
                  {snapshotA.activeWars.map(w => (
                    <div key={w.id} className="p-2 rounded bg-charcoal-950 border border-charcoal-800">
                      <div className="font-serif font-bold text-parchment-100">{w.name}</div>
                      <div className="text-[10px] text-parchment-400 mt-0.5">{w.outcome}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* COLUMN B */}
          <div className="p-4 sm:p-5 space-y-4">
            <div className="p-3 rounded-xl bg-charcoal-950 border border-sky-500/40">
              <div className="text-xl font-serif font-black text-sky-400">
                {astroToYearString(yearB)}
              </div>
              <div className="text-xs text-parchment-400">
                {snapshotB.activePolities.length} Documented Polities • {snapshotB.activeWars.length} Major Wars
              </div>
            </div>

            {/* Dominant Polities in Era B */}
            <div>
              <h5 className="font-serif font-bold text-xs uppercase text-sky-400 tracking-wider mb-2 flex items-center gap-1.5">
                <Castle className="w-3.5 h-3.5 text-sky-400" />
                <span>Dominant Powers in {astroToYearString(yearB)}</span>
              </h5>
              <div className="space-y-1.5">
                {snapshotB.activePolities.map(p => (
                  <div 
                    key={p.id}
                    onClick={() => onOpenEntity(p.id)}
                    className="p-2.5 rounded-lg bg-charcoal-950 border border-charcoal-800 hover:border-sky-500/40 cursor-pointer transition-all flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center space-x-2">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: p.color }} />
                      <span className="font-serif font-bold text-parchment-100">{p.name}</span>
                    </div>
                    <span className="text-[10px] text-parchment-400 capitalize">{p.type}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Conflicts in Era B */}
            {snapshotB.activeWars.length > 0 && (
              <div>
                <h5 className="font-serif font-bold text-xs uppercase text-red-400 tracking-wider mb-2 flex items-center gap-1.5">
                  <Swords className="w-3.5 h-3.5" />
                  <span>Ongoing Major Conflicts</span>
                </h5>
                <div className="space-y-1 text-xs">
                  {snapshotB.activeWars.map(w => (
                    <div key={w.id} className="p-2 rounded bg-charcoal-950 border border-charcoal-800">
                      <div className="font-serif font-bold text-parchment-100">{w.name}</div>
                      <div className="text-[10px] text-parchment-400 mt-0.5">{w.outcome}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
