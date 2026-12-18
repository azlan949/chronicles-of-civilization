import React from 'react';
import { Polity, PolityTerritory } from '../../types';
import { RULERS } from '../../data/rulers';
import { BATTLES } from '../../data/battles';
import { EVENTS } from '../../data/events';
import { WARS } from '../../data/wars';
import { Swords, Star, Landmark, ShieldAlert, ArrowRight, X } from 'lucide-react';
import { astroToYearString } from '../../utils/dateUtils';

interface HoverCardProps {
  territory: PolityTerritory;
  polity: Polity;
  currentYear: number;
  position: { x: number; y: number };
  onExplore: (polity: Polity) => void;
  onClose?: () => void;
}

export const HoverCard: React.FC<HoverCardProps> = ({
  territory,
  polity,
  currentYear,
  position,
  onExplore,
  onClose
}) => {
  // Find active ruler for this territory in this year
  const ruler = Object.values(RULERS).find(
    r => r.polityId === polity.id && currentYear >= r.reignStart && currentYear <= r.reignEnd
  ) || (polity.rulers.length > 0 ? RULERS[polity.rulers[0]] : null);

  // Relevant battles for this entity near this year
  const relevantBattles = polity.battles
    .map(bId => BATTLES[bId])
    .filter(Boolean)
    .slice(0, 2);

  // Relevant event
  const relevantEvent = polity.events.length > 0 ? EVENTS[polity.events[0]] : null;

  // Active war if any
  const activeWar = polity.wars.length > 0 ? WARS[polity.wars[0]] : null;

  // Position card safely on screen
  const screenW = window.innerWidth;
  const screenH = window.innerHeight;
  const cardW = 320;
  const cardH = 380;

  let left = position.x + 20;
  let top = position.y - 40;

  if (left + cardW > screenW - 20) left = position.x - cardW - 20;
  if (top + cardH > screenH - 100) top = screenH - cardH - 110;
  if (top < 70) top = 75;

  return (
    <div
      style={{ left: `${left}px`, top: `${top}px` }}
      onMouseLeave={onClose}
      className="fixed z-40 w-80 bg-charcoal-900/95 backdrop-blur-md border border-gold/50 rounded-xl shadow-2xl p-4 pointer-events-auto select-none transition-all duration-100 ease-out animate-fadeIn"
    >
      {/* Top Banner / Historical Symbol */}
      <div className="flex items-center justify-between border-b border-charcoal-700 pb-2.5 mb-2.5">
        <div className="flex items-center space-x-2.5">
          {/* Symbol Preview Badge */}
          <div 
            className="w-8 h-8 rounded border border-gold/60 flex items-center justify-center shadow"
            style={{ 
              backgroundColor: polity.symbol.colors[0] || '#1a1f2c',
              borderColor: polity.symbol.colors[1] || '#d4af37' 
            }}
            title={`${polity.symbol.label} (${polity.symbol.authenticityNote})`}
          >
            <span className="text-gold font-serif text-xs font-black">
              {polity.name.charAt(0)}
            </span>
          </div>

          <div>
            <h3 className="font-serif font-black text-sm text-white leading-tight">
              {polity.name}
            </h3>
            <span className="text-[10px] uppercase tracking-wider text-gold/80 font-serif">
              {polity.type} • {territory.controlType.toUpperCase()}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Certainty badge */}
          <span className="text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-charcoal-800 text-parchment-300 border border-charcoal-700">
            {territory.certainty.replace('_', ' ')}
          </span>

          {/* Quick close button */}
          {onClose && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              title="Close explanation box"
              className="p-1 rounded-md hover:bg-charcoal-800 text-parchment-400 hover:text-parchment-100 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Grid of Key Info */}
      <div className="grid grid-cols-2 gap-2 text-xs mb-3 bg-charcoal-950/60 p-2 rounded-lg border border-charcoal-800">
        <div>
          <div className="text-[10px] text-parchment-400/80 uppercase font-serif">Ruler</div>
          <div className="font-medium text-parchment-100 truncate">
            {ruler?.name || 'Evidence uncertain'}
          </div>
        </div>

        <div>
          <div className="text-[10px] text-parchment-400/80 uppercase font-serif">Period</div>
          <div className="font-medium text-parchment-100 truncate">
            {polity.displayPeriod || `${astroToYearString(polity.startDate)} – ${astroToYearString(polity.endDate)}`}
          </div>
        </div>

        <div>
          <div className="text-[10px] text-parchment-400/80 uppercase font-serif">Capital</div>
          <div className="font-medium text-parchment-100 truncate flex items-center gap-1">
            <Landmark className="w-3 h-3 text-gold/70" />
            <span>{polity.capitalName.split(' ')[0]}</span>
          </div>
        </div>

        <div>
          <div className="text-[10px] text-parchment-400/80 uppercase font-serif">Region</div>
          <div className="font-medium text-parchment-100 truncate capitalize">
            {polity.region.replace('_', ' ')}
          </div>
        </div>
      </div>

      {/* Conflicts & Battles */}
      {relevantBattles.length > 0 && (
        <div className="mb-2 text-xs">
          <div className="text-[10px] text-red-400 uppercase font-serif font-bold flex items-center gap-1 mb-1">
            <Swords className="w-3 h-3" />
            <span>Major Battles</span>
          </div>
          <ul className="text-[11px] text-parchment-200 space-y-0.5 pl-3 list-disc">
            {relevantBattles.map(b => (
              <li key={b.id} className="truncate">
                {b.name} ({b.dateString})
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Major Event */}
      {relevantEvent && (
        <div className="mb-2 text-xs">
          <div className="text-[10px] text-[#E6EAF0] uppercase font-serif font-bold flex items-center gap-1 mb-0.5">
            <Star className="w-3 h-3 text-gold" />
            <span>Key Event</span>
          </div>
          <div className="text-[11px] text-parchment-200 truncate">
            {relevantEvent.name} ({relevantEvent.dateString})
          </div>
        </div>
      )}

      {/* Short Summary */}
      <p className="text-[11px] text-parchment-300/80 line-clamp-2 leading-relaxed mb-3">
        {polity.overview}
      </p>

      {/* Explore Button */}
      <button
        onClick={() => onExplore(polity)}
        className="w-full py-1.5 rounded-lg bg-gold hover:bg-gold-light text-charcoal-950 font-serif font-bold text-xs flex items-center justify-center gap-1.5 transition-colors shadow"
      >
        <span>Explore Full History</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
