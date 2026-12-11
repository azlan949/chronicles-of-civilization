import React, { useState } from 'react';
import { 
  X, 
  Crown, 
  Landmark, 
  Swords, 
  Calendar, 
  BookOpen, 
  Scroll, 
  Compass, 
  ShieldAlert, 
  Play, 
  ExternalLink,
  ChevronRight
} from 'lucide-react';
import { Polity } from '../../types';
import { RULERS } from '../../data/rulers';
import { WARS } from '../../data/wars';
import { BATTLES } from '../../data/battles';
import { EVENTS } from '../../data/events';
import { HISTORICAL_SOURCES } from '../../data/sources';
import { HISTORICAL_CLAIMS } from '../../data/disputes';
import { astroToYearString } from '../../utils/dateUtils';

interface EntityDetailModalProps {
  polity: Polity;
  onClose: () => void;
  onWatchHistory: (polity: Polity) => void;
  onOpenRuler: (rulerId: string) => void;
  onOpenWar: (warId: string) => void;
  onOpenBattle: (battleId: string) => void;
}

export const EntityDetailModal: React.FC<EntityDetailModalProps> = ({
  polity,
  onClose,
  onWatchHistory,
  onOpenRuler,
  onOpenWar,
  onOpenBattle
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'rulers' | 'military' | 'culture' | 'sources'>('overview');

  const rulers = polity.rulers.map(rId => RULERS[rId]).filter(Boolean);
  const wars = polity.wars.map(wId => WARS[wId]).filter(Boolean);
  const battles = polity.battles.map(bId => BATTLES[bId]).filter(Boolean);
  const events = polity.events.map(eId => EVENTS[eId]).filter(Boolean);
  const sources = polity.sourceIds.map(sId => HISTORICAL_SOURCES[sId]).filter(Boolean);

  // Check if any disputed claims relate to this entity
  const entityDisputes = Object.values(HISTORICAL_CLAIMS).filter(c => c.entityId === polity.id);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-fadeIn select-none">
      <div className="w-full max-w-4xl max-h-[90vh] bg-charcoal-900 border border-gold/40 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header with Historical Banner */}
        <div className="p-4 sm:p-6 border-b border-charcoal-700 bg-charcoal-950 flex items-start justify-between relative">
          <div className="flex items-start space-x-4">
            {/* Symbol Heraldry */}
            <div 
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl border-2 border-gold/70 flex flex-col items-center justify-center p-1 shadow-glow-gold shrink-0"
              style={{ backgroundColor: polity.symbol.colors[0] || '#10141d' }}
            >
              <span className="font-serif font-black text-xl sm:text-2xl text-gold">
                {polity.name.charAt(0)}
              </span>
              <span className="text-[8px] uppercase tracking-wider text-parchment-300 font-serif">
                {polity.symbol.type.replace('_', ' ')}
              </span>
            </div>

            <div>
              <div className="flex items-center space-x-2 flex-wrap">
                <h2 className="text-xl sm:text-2xl font-bold font-serif text-parchment-50 leading-tight">
                  {polity.name}
                </h2>
                <span className="text-xs uppercase tracking-widest px-2 py-0.5 rounded bg-charcoal-800 text-gold font-serif border border-gold/30">
                  {polity.type}
                </span>
              </div>

              {polity.alternativeNames.length > 0 && (
                <div className="text-xs text-parchment-400 mt-0.5">
                  Also known as: {polity.alternativeNames.join(' • ')}
                </div>
              )}

              <div className="flex items-center space-x-4 text-xs text-parchment-300 mt-2">
                <span>
                  <strong>Period:</strong> {polity.displayPeriod || `${astroToYearString(polity.startDate)} – ${astroToYearString(polity.endDate)}`}
                </span>
                <span>
                  <strong>Capital:</strong> {polity.capitalName}
                </span>
                <span className="capitalize">
                  <strong>Theater:</strong> {polity.region.replace('_', ' ')}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {/* Watch History Mode Button (Section 58) */}
            <button
              onClick={() => onWatchHistory(polity)}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gold hover:bg-gold-light text-charcoal-950 text-xs font-serif font-bold transition-all shadow"
              title="Automatically follow this entity across time"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Watch Empire History</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-parchment-400 hover:text-parchment-50 hover:bg-charcoal-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-charcoal-700 bg-charcoal-950/70 text-xs font-serif uppercase tracking-wider px-6 overflow-x-auto">
          {[
            { key: 'overview', label: 'Overview & Lifespan' },
            { key: 'rulers', label: `Rulers (${rulers.length})` },
            { key: 'military', label: `Wars & Battles (${wars.length + battles.length})` },
            { key: 'culture', label: 'Culture & Society' },
            { key: 'sources', label: `Academic Sources (${sources.length})` },
          ].map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setActiveTab(key as any)}
              className={`py-3 px-4 border-b-2 font-bold whitespace-nowrap transition-all ${
                activeTab === key
                  ? 'border-gold text-gold bg-charcoal-900'
                  : 'border-transparent text-parchment-400 hover:text-parchment-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Tab Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 text-sm text-parchment-200">
          {/* TAB 1: OVERVIEW & LIFESPAN */}
          {activeTab === 'overview' && (
            <div className="space-y-5">
              {/* Historical Symbol Documentation Note */}
              <div className="p-3 rounded-lg bg-charcoal-950 border border-gold/30 text-xs flex items-start gap-2.5">
                <Scroll className="w-4 h-4 text-gold shrink-0 mt-0.5" />
                <div>
                  <div className="font-serif font-bold text-gold">Historical Symbol / Heraldic Standard</div>
                  <div className="text-parchment-200 mt-0.5">{polity.symbol.description}</div>
                  <div className="text-[11px] text-parchment-400/80 mt-1 italic">
                    Authentication: {polity.symbol.authenticityNote}
                  </div>
                </div>
              </div>

              {/* General Overview */}
              <div>
                <h4 className="font-serif font-bold text-parchment-50 text-base mb-1.5">
                  Historical Overview
                </h4>
                <p className="leading-relaxed text-parchment-200">
                  {polity.overview}
                </p>
              </div>

              {/* Rise, Expansion, Decline, End */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-3.5 rounded-lg bg-charcoal-950 border border-charcoal-700">
                  <h5 className="font-serif font-bold text-xs text-gold uppercase tracking-wider mb-1">
                    Origins & Rise
                  </h5>
                  <p className="text-xs leading-relaxed text-parchment-300">
                    {polity.rise}
                  </p>
                </div>

                <div className="p-3.5 rounded-lg bg-charcoal-950 border border-charcoal-700">
                  <h5 className="font-serif font-bold text-xs text-gold uppercase tracking-wider mb-1">
                    Territorial Expansion
                  </h5>
                  <p className="text-xs leading-relaxed text-parchment-300">
                    {polity.expansion}
                  </p>
                </div>

                <div className="p-3.5 rounded-lg bg-charcoal-950 border border-charcoal-700">
                  <h5 className="font-serif font-bold text-xs text-amber-400 uppercase tracking-wider mb-1">
                    Internal Strain & Decline
                  </h5>
                  <p className="text-xs leading-relaxed text-parchment-300">
                    {polity.decline}
                  </p>
                </div>

                <div className="p-3.5 rounded-lg bg-charcoal-950 border border-charcoal-700">
                  <h5 className="font-serif font-bold text-xs text-red-400 uppercase tracking-wider mb-1">
                    Dissolution & Legacy
                  </h5>
                  <p className="text-xs leading-relaxed text-parchment-300">
                    {polity.end}
                  </p>
                </div>
              </div>

              {/* Disputed Claims if any */}
              {entityDisputes.length > 0 && (
                <div className="p-4 rounded-xl bg-charcoal-950 border border-amber-500/40 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-serif font-bold text-amber-400">
                    <ShieldAlert className="w-4 h-4" />
                    <span>HISTORICAL SCHOLARLY DISPUTES</span>
                  </div>
                  {entityDisputes.map(disp => (
                    <div key={disp.id} className="text-xs space-y-1 pt-1 border-t border-charcoal-800">
                      <div className="font-semibold text-parchment-100">{disp.topic}</div>
                      <div className="text-parchment-300 pl-2 border-l-2 border-amber-500/50">
                        <strong>Interpretation A:</strong> {disp.claimA.description}
                        <div className="text-[10px] text-parchment-400 italic">Source: {disp.claimA.source}</div>
                      </div>
                      <div className="text-parchment-300 pl-2 border-l-2 border-sky-500/50">
                        <strong>Interpretation B:</strong> {disp.claimB.description}
                        <div className="text-[10px] text-parchment-400 italic">Source: {disp.claimB.source}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: RULERS */}
          {activeTab === 'rulers' && (
            <div className="space-y-3">
              <div className="text-xs text-parchment-400">
                Click any ruler to examine their reign, major campaigns, reforms, and historical legacy.
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {rulers.map(ruler => (
                  <div
                    key={ruler.id}
                    onClick={() => onOpenRuler(ruler.id)}
                    className="p-3.5 rounded-lg bg-charcoal-950 border border-charcoal-700 hover:border-gold/50 cursor-pointer transition-all flex items-center justify-between"
                  >
                    <div>
                      <div className="font-serif font-bold text-sm text-parchment-100 flex items-center gap-1.5">
                        <Crown className="w-4 h-4 text-gold" />
                        <span>{ruler.name}</span>
                      </div>
                      <div className="text-xs text-parchment-300 mt-0.5">
                        {ruler.dynasty || 'Dynasty'}
                      </div>
                      <div className="text-[11px] text-parchment-400 mt-1">
                        Reign: {ruler.reignStart < 0 ? `${1 - ruler.reignStart} BCE` : `${ruler.reignStart} CE`} – {ruler.reignEnd < 0 ? `${1 - ruler.reignEnd} BCE` : `${ruler.reignEnd} CE`}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-parchment-400" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: MILITARY (WARS & BATTLES) */}
          {activeTab === 'military' && (
            <div className="space-y-4">
              {wars.length > 0 && (
                <div>
                  <h4 className="font-serif font-bold text-xs uppercase text-red-400 tracking-wider mb-2 flex items-center gap-1.5">
                    <Swords className="w-4 h-4" />
                    <span>Documented Wars & Campaigns</span>
                  </h4>
                  <div className="space-y-2">
                    {wars.map(war => (
                      <div
                        key={war.id}
                        onClick={() => onOpenWar(war.id)}
                        className="p-3 rounded-lg bg-charcoal-950 border border-charcoal-700 hover:border-red-400/40 cursor-pointer transition-all flex items-center justify-between"
                      >
                        <div>
                          <div className="font-serif font-bold text-sm text-parchment-100">{war.name}</div>
                          <div className="text-xs text-parchment-400">
                            {war.startDate < 0 ? `${1 - war.startDate} BCE` : `${war.startDate} CE`} – {war.endDate < 0 ? `${1 - war.endDate} BCE` : `${war.endDate} CE`}
                          </div>
                          <p className="text-xs text-parchment-300 mt-1 line-clamp-1">{war.outcome}</p>
                        </div>
                        <ChevronRight className="w-4 h-4 text-parchment-400" />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {battles.length > 0 && (
                <div>
                  <h4 className="font-serif font-bold text-xs uppercase text-red-400 tracking-wider mb-2 flex items-center gap-1.5">
                    <span>⚔ Major Decisive Battles</span>
                  </h4>
                  <div className="space-y-2">
                    {battles.map(battle => (
                      <div
                        key={battle.id}
                        onClick={() => onOpenBattle(battle.id)}
                        className="p-3 rounded-lg bg-charcoal-950 border border-charcoal-700 hover:border-gold/40 cursor-pointer transition-all flex items-center justify-between"
                      >
                        <div>
                          <div className="font-serif font-bold text-sm text-parchment-100">{battle.name}</div>
                          <div className="text-xs text-parchment-400">{battle.dateString} • {battle.locationName}</div>
                          <div className="text-xs text-emerald-400/90 mt-0.5 font-medium">{battle.result}</div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-parchment-400" />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: CULTURE & SOCIETY */}
          {activeTab === 'culture' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-3.5 rounded-lg bg-charcoal-950 border border-charcoal-700">
                  <h5 className="font-serif font-bold text-xs text-gold uppercase tracking-wider mb-1">
                    Primary Languages
                  </h5>
                  <ul className="text-xs text-parchment-200 list-disc pl-4 space-y-0.5">
                    {polity.culture.primaryLanguages.map((lang, idx) => (
                      <li key={idx}>{lang}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-3.5 rounded-lg bg-charcoal-950 border border-charcoal-700">
                  <h5 className="font-serif font-bold text-xs text-gold uppercase tracking-wider mb-1">
                    Religions & Faith Traditions
                  </h5>
                  <ul className="text-xs text-parchment-200 list-disc pl-4 space-y-0.5">
                    {polity.culture.religions.map((rel, idx) => (
                      <li key={idx}>{rel}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-charcoal-950 border border-charcoal-700">
                <h5 className="font-serif font-bold text-xs text-gold uppercase tracking-wider mb-1">
                  Architecture & Monumental Engineering
                </h5>
                <p className="text-xs leading-relaxed text-parchment-200">
                  {polity.culture.architecturalStyle}
                </p>
              </div>

              <div className="p-3.5 rounded-lg bg-charcoal-950 border border-charcoal-700">
                <h5 className="font-serif font-bold text-xs text-gold uppercase tracking-wider mb-1">
                  Literature, Philosophy & Fine Arts
                </h5>
                <p className="text-xs leading-relaxed text-parchment-200">
                  {polity.culture.artAndLiterature}
                </p>
              </div>

              <div className="p-3.5 rounded-lg bg-charcoal-950 border border-charcoal-700">
                <h5 className="font-serif font-bold text-xs text-gold uppercase tracking-wider mb-1">
                  Social Structure & Governance Hierarchy
                </h5>
                <p className="text-xs leading-relaxed text-parchment-200">
                  {polity.culture.socialStructure}
                </p>
              </div>
            </div>
          )}

          {/* TAB 5: ACADEMIC SOURCES */}
          {activeTab === 'sources' && (
            <div className="space-y-3">
              <div className="text-xs text-parchment-400">
                Verified academic databases, primary chronicles, and peer-reviewed historical publications referenced for this entity.
              </div>
              <div className="space-y-2">
                {sources.map(src => (
                  <div key={src.id} className="p-3 rounded-lg bg-charcoal-950 border border-charcoal-700 text-xs">
                    <div className="font-serif font-bold text-sm text-gold">{src.title}</div>
                    <div className="text-parchment-300 mt-0.5">
                      <strong>Author / Editor:</strong> {src.author}
                    </div>
                    {src.institution && (
                      <div className="text-parchment-400 mt-0.5">
                        <strong>Institution:</strong> {src.institution}
                      </div>
                    )}
                    {src.doiOrUrl && (
                      <a
                        href={src.doiOrUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-gold hover:underline mt-1.5 text-[11px]"
                      >
                        <span>Access Online Repository</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {src.attributionNote && (
                      <div className="mt-1.5 text-[10px] text-parchment-400/80 italic border-t border-charcoal-800 pt-1">
                        {src.attributionNote}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
