import React, { useState } from 'react';
import { 
  Hourglass, 
  Crown, 
  Castle, 
  Swords, 
  Compass, 
  Calendar, 
  ChevronRight, 
  ChevronDown, 
  Filter,
  Eye,
  Database,
  PanelLeftClose,
  PanelLeftOpen
} from 'lucide-react';
import { POLITIES } from '../../data/polities';
import { RULERS } from '../../data/rulers';
import { WARS } from '../../data/wars';
import { COW_WARS } from '../../data/cowWars';
import { EVENTS } from '../../data/events';
import { HistoricalRegion, PolityType } from '../../types';
import { astroToYearString, CHECKPOINT_YEARS } from '../../utils/dateUtils';
import { SeshatPolityRecord } from '../../services/seshatApi';

interface HistoricalSidebarProps {
  currentYear: number;
  onYearSelect: (year: number) => void;
  onSelectEntity: (polityId: string) => void;
  onSelectRuler: (rulerId: string) => void;
  onSelectWar: (warId: string) => void;
  onSelectCOWWar: (warId: number) => void;
  seshatPolities: SeshatPolityRecord[];
  onSelectSeshatPolity: (polity: SeshatPolityRecord) => void;
  onSelectEvent: (eventId: string) => void;
  onFlyTo: (coords: [number, number], zoom?: number) => void;
  selectedRegion: HistoricalRegion | 'all';
  onSelectRegion: (region: HistoricalRegion | 'all') => void;
}

type TabType = 'eras' | 'rulers' | 'empires' | 'wars' | 'events' | 'regions' | 'seshat';

export const HistoricalSidebar: React.FC<HistoricalSidebarProps> = ({
  currentYear,
  onYearSelect,
  onSelectEntity,
  onSelectRuler,
  onSelectWar,
  onSelectCOWWar,
  seshatPolities,
  onSelectSeshatPolity,
  onSelectEvent,
  onFlyTo,
  selectedRegion,
  onSelectRegion
}) => {
  const [activeTab, setActiveTab] = useState<TabType>('empires');
  const [isOpen, setIsOpen] = useState(true);
  const [polityTypeFilter, setPolityTypeFilter] = useState<PolityType | 'all'>('all');
  const [expandedEra, setExpandedEra] = useState<string | null>('medieval');

  const politiesList = Object.values(POLITIES).filter(p => {
    if (selectedRegion !== 'all' && p.region !== selectedRegion) return false;
    if (polityTypeFilter !== 'all' && p.type !== polityTypeFilter) return false;
    return true;
  });

  const rulersList = Object.values(RULERS);
  const warsList = Object.values(WARS);
  const cowWarsList = COW_WARS;
  const eventsList = Object.values(EVENTS);

  if (!isOpen) {
    return (
      <div className="absolute top-20 left-3 z-[150]">
        <button
          onClick={() => setIsOpen(true)}
          className="p-2.5 rounded-lg bg-charcoal-900/90 text-gold border border-gold/40 shadow-museum hover:bg-charcoal-800 transition-colors flex items-center gap-1.5"
          title="Open Historical Archives Navigation"
        >
          <PanelLeftOpen className="w-5 h-5" />
          <span className="text-xs font-serif hidden sm:inline">Archives</span>
        </button>
      </div>
    );
  }

  return (
    <aside className="w-80 md:w-96 bg-charcoal-900/95 backdrop-blur-md border-r border-gold/25 flex flex-col h-full z-[150] shadow-museum select-none shrink-0 relative transition-all max-sm:absolute max-sm:inset-y-0 max-sm:left-0 max-sm:h-auto max-sm:w-[min(20rem,85vw)]">
      {/* Sidebar Header & Close Toggle */}
      <div className="p-3 border-b border-charcoal-700 flex items-center justify-between bg-charcoal-950/80">
        <div className="flex items-center space-x-2">
          <Castle className="w-4 h-4 text-gold" />
          <span className="text-xs font-serif font-bold text-parchment-100 tracking-wider uppercase">
            Historical Chronicles
          </span>
        </div>
        <button
          onClick={() => setIsOpen(false)}
          className="p-1 rounded text-parchment-400 hover:text-gold hover:bg-charcoal-800 transition-colors"
          title="Collapse Navigation"
        >
          <PanelLeftClose className="w-4 h-4" />
        </button>
      </div>

      {/* Tabs Navigation */}
      <div className="grid grid-cols-7 border-b border-charcoal-700 bg-charcoal-950 text-center text-[10px] font-serif uppercase tracking-wider">
        {[
          { key: 'eras', label: 'Eras', icon: Hourglass },
          { key: 'empires', label: 'Polities', icon: Castle },
          { key: 'rulers', label: 'Rulers', icon: Crown },
          { key: 'wars', label: 'Wars', icon: Swords },
          { key: 'events', label: 'Events', icon: Calendar },
          { key: 'regions', label: 'Regions', icon: Compass },
          { key: 'seshat', label: 'Seshat', icon: Database },
        ].map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setActiveTab(key as TabType)}
            className={`py-2 px-1 flex flex-col items-center justify-center gap-1 transition-all ${
              activeTab === key
                ? 'border-b-2 border-gold text-gold font-bold bg-charcoal-900'
                : 'text-parchment-400 hover:text-parchment-100 hover:bg-charcoal-850'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Tab Contents */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {/* 1. ERAS & PERIODS */}
        {activeTab === 'eras' && (
          <div className="space-y-2">
            <div className="text-[10px] uppercase tracking-wider text-gold/70 font-serif font-bold">
              Civilizational Epochs
            </div>
            {[
              { id: 'ancient', title: 'Ancient World', range: 'c. 3000 – 500 BCE', year: -500, checkpoints: ['500 BCE'] },
              { id: 'classical', title: 'Classical Antiquity', range: '500 BCE – 284 CE', year: -330, checkpoints: ['331 BCE', '1 CE'] },
              { id: 'late_antiquity', title: 'Late Antiquity', range: '284 – 600 CE', year: 476, checkpoints: ['476 CE'] },
              { id: 'medieval', title: 'Middle Ages', range: '600 – 1453 CE', year: 1200, checkpoints: ['622 CE', '750 CE', '1000 CE', '1200 CE', '1453 CE'] },
              { id: 'early_modern', title: 'Early Modern Era', range: '1453 – 1789 CE', year: 1600, checkpoints: ['1500 CE', '1600 CE', '1700 CE'] },
              { id: 'industrial', title: 'Age of Revolutions', range: '1789 – 1914 CE', year: 1800, checkpoints: ['1800 CE', '1900 CE'] },
              { id: 'modern', title: 'Modern & Contemporary', range: '1914 – Present', year: 1945, checkpoints: ['1945 CE', '2000 CE'] },
            ].map(era => {
              const isExpanded = expandedEra === era.id;
              return (
                <div key={era.id} className="rounded-lg bg-charcoal-950 border border-charcoal-700 overflow-hidden">
                  <div 
                    onClick={() => setExpandedEra(isExpanded ? null : era.id)}
                    className="p-2.5 flex items-center justify-between cursor-pointer hover:bg-charcoal-800 transition-colors"
                  >
                    <div>
                      <div className="font-serif font-bold text-xs text-parchment-100">{era.title}</div>
                      <div className="text-[10px] text-parchment-400">{era.range}</div>
                    </div>
                    {isExpanded ? <ChevronDown className="w-4 h-4 text-gold" /> : <ChevronRight className="w-4 h-4 text-parchment-400" />}
                  </div>

                  {isExpanded && (
                    <div className="p-2.5 pt-0 border-t border-charcoal-800 bg-charcoal-900/60 space-y-2 mt-1">
                      <div className="text-[10px] text-parchment-300">Jump to epoch checkpoint:</div>
                      <div className="flex flex-wrap gap-1.5">
                        {era.checkpoints.map(cp => {
                          const item = CHECKPOINT_YEARS.find(c => c.display === cp);
                          return (
                            <button
                              key={cp}
                              onClick={() => item && onYearSelect(item.astroYear)}
                              className="px-2 py-1 rounded bg-charcoal-800 hover:bg-gold hover:text-charcoal-950 text-xs font-serif text-parchment-200 border border-charcoal-700 transition-all"
                            >
                              {cp}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'seshat' && (
          <div className="space-y-2">
            <div className="text-[10px] uppercase tracking-wider text-sky-300 font-serif font-bold">
              Seshat Polities Active in {astroToYearString(currentYear)}
            </div>
            <div className="text-[10px] text-parchment-400">
              {seshatPolities.length} records · Seshat Global History Databank
            </div>
            {seshatPolities.map(polity => (
              <button
                key={polity.id}
                onClick={() => onSelectSeshatPolity(polity)}
                className="w-full p-2.5 rounded-lg bg-charcoal-950/70 border border-charcoal-700 hover:border-sky-400/50 text-left transition-colors"
              >
                <span className="block font-serif font-bold text-xs text-parchment-100">
                  {polity.long_name || polity.name}
                </span>
                {polity.long_name && polity.long_name !== polity.name && (
                  <span className="block text-[10px] text-parchment-400 mt-0.5">{polity.name}</span>
                )}
                <span className="block text-[10px] text-parchment-400 mt-1">
                  {polity.start_year === null ? 'Unknown start' : astroToYearString(polity.start_year)}
                  {' – '}
                  {polity.end_year === null ? 'Present / unknown end' : astroToYearString(polity.end_year)}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* 2. EMPIRES & POLITIES */}
        {activeTab === 'empires' && (
          <div className="space-y-3">
            {/* Filter by Polity Type */}
            <div className="flex items-center space-x-1 overflow-x-auto pb-1 text-[10px]">
              {['all', 'empire', 'kingdom', 'monarchy', 'caliphate', 'dynasty'].map(t => (
                <button
                  key={t}
                  onClick={() => setPolityTypeFilter(t as any)}
                  className={`px-2 py-0.5 rounded capitalize shrink-0 font-serif ${
                    polityTypeFilter === t
                      ? 'bg-gold text-charcoal-950 font-bold'
                      : 'bg-charcoal-800 text-parchment-300 hover:text-parchment-50'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className="text-[10px] text-parchment-400 uppercase font-serif">
              Showing {politiesList.length} Historical Polities
            </div>

            <div className="space-y-2">
              {politiesList.map(polity => {
                const isActive = currentYear >= polity.startDate && currentYear <= polity.endDate;
                return (
                  <div
                    key={polity.id}
                    onClick={() => {
                      onSelectEntity(polity.id);
                      if (polity.capitalCoords) onFlyTo(polity.capitalCoords, 4.5);
                    }}
                    className={`p-2.5 rounded-lg border cursor-pointer transition-all ${
                      isActive
                        ? 'bg-charcoal-950 border-gold shadow-glow-gold'
                        : 'bg-charcoal-950/60 border-charcoal-700 hover:border-gold/40'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <span 
                          className="w-3 h-3 rounded-full shrink-0 border border-black/40"
                          style={{ backgroundColor: polity.color }}
                        />
                        <span className="font-serif font-bold text-xs text-parchment-100">{polity.name}</span>
                      </div>
                      <span className="text-[9px] uppercase tracking-wider px-1.5 py-0.2 rounded bg-charcoal-800 text-gold/80 font-serif">
                        {polity.type}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-parchment-400 mt-1">
                      <span>{polity.displayPeriod || `${polity.startDate} – ${polity.endDate}`}</span>
                      <span>Capital: {polity.capitalName.split(' ')[0]}</span>
                    </div>

                    {isActive && (
                      <div className="mt-2 pt-1.5 border-t border-charcoal-800 flex items-center justify-between text-[10px] text-emerald-400">
                        <span className="flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                          Currently Active in {astroToYearString(currentYear)}
                        </span>
                        <span className="text-gold font-serif">Inspect →</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 3. RULERS */}
        {activeTab === 'rulers' && (
          <div className="space-y-2">
            <div className="text-[10px] uppercase tracking-wider text-gold/70 font-serif font-bold">
              Historical Sovereigns & Commanders
            </div>
            {rulersList.map(ruler => {
              const isReigning = currentYear >= ruler.reignStart && currentYear <= ruler.reignEnd;
              const polity = POLITIES[ruler.polityId];
              return (
                <div
                  key={ruler.id}
                  onClick={() => {
                    onSelectRuler(ruler.id);
                    onYearSelect(ruler.reignStart);
                    if (polity?.capitalCoords) onFlyTo(polity.capitalCoords, 5);
                  }}
                  className={`p-2.5 rounded-lg border cursor-pointer transition-all ${
                    isReigning
                      ? 'bg-charcoal-950 border-gold shadow-glow-gold'
                      : 'bg-charcoal-950/60 border-charcoal-700 hover:border-gold/40'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-serif font-bold text-xs text-parchment-100">{ruler.name}</span>
                    <Crown className="w-3.5 h-3.5 text-gold shrink-0" />
                  </div>
                  <div className="text-[10px] text-parchment-300 mt-0.5">
                    {polity?.name} • {ruler.dynasty}
                  </div>
                  <div className="text-[10px] text-parchment-400 mt-0.5">
                    Reign: {ruler.reignStart < 0 ? `${1 - ruler.reignStart} BCE` : `${ruler.reignStart} CE`} – {ruler.reignEnd < 0 ? `${1 - ruler.reignEnd} BCE` : `${ruler.reignEnd} CE`}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* 4. WARS & CONFLICTS */}
        {activeTab === 'wars' && (
          <div className="space-y-2">
            <div className="text-[10px] uppercase tracking-wider text-red-400 font-serif font-bold flex items-center gap-1.5">
              <Swords className="w-3.5 h-3.5" />
              <span>Historical Wars & Invasions</span>
            </div>
            {warsList.map(war => {
              const isOngoing = currentYear >= war.startDate && currentYear <= war.endDate;
              return (
                <div
                  key={war.id}
                  onClick={() => {
                    onSelectWar(war.id);
                    onYearSelect(war.startDate);
                  }}
                  className={`p-2.5 rounded-lg border cursor-pointer transition-all ${
                    isOngoing
                      ? 'bg-red-950/30 border-red-500 shadow-glow-gold'
                      : 'bg-charcoal-950/60 border-charcoal-700 hover:border-red-400/40'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-serif font-bold text-xs text-parchment-100">{war.name}</span>
                    <span className="text-[9px] uppercase px-1.5 py-0.2 rounded bg-charcoal-800 text-red-300">
                      {war.region}
                    </span>
                  </div>
                  <div className="text-[10px] text-parchment-400 mt-0.5">
                    Duration: {war.startDate < 0 ? `${1 - war.startDate} BCE` : `${war.startDate} CE`} – {war.endDate < 0 ? `${1 - war.endDate} BCE` : `${war.endDate} CE`}
                  </div>
                  <p className="text-[10px] text-parchment-300/80 mt-1 line-clamp-2">
                    {war.outcome}
                  </p>
                </div>
              );
            })}
            <div className="pt-3 mt-3 border-t border-charcoal-700">
              <div className="text-[10px] uppercase tracking-wider text-sky-300 font-serif font-bold mb-2">
                Correlates of War · Inter-State War Data
              </div>
              <div className="space-y-2">
                {cowWarsList.map(war => {
                  const isOngoing = currentYear >= war.startYear && currentYear <= war.endYear;
                  return (
                    <div
                      key={war.id}
                      onClick={() => {
                        onSelectCOWWar(war.id);
                        onYearSelect(war.startYear);
                      }}
                      className={`p-2.5 rounded-lg border cursor-pointer transition-all ${
                        isOngoing
                          ? 'bg-sky-950/30 border-sky-500'
                          : 'bg-charcoal-950/60 border-charcoal-700 hover:border-sky-400/40'
                      }`}
                    >
                      <div className="font-serif font-bold text-xs text-parchment-100">{war.name}</div>
                      <div className="text-[10px] text-parchment-400 mt-0.5">
                        {war.startYear}{war.endYear === war.startYear ? '' : `–${war.endYear}`} · {war.participants.join(' vs ')}
                      </div>
                      <div className="text-[10px] text-parchment-300/80 mt-1">
                        {war.battleDeaths.toLocaleString()} recorded battle deaths
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* 5. EVENTS */}
        {activeTab === 'events' && (
          <div className="space-y-2">
            <div className="text-[10px] uppercase tracking-wider text-gold font-serif font-bold flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              <span>Epochal World Events</span>
            </div>
            {eventsList.map(event => (
              <div
                key={event.id}
                onClick={() => {
                  onSelectEvent(event.id);
                  onYearSelect(event.year);
                  if (event.coordinates) onFlyTo(event.coordinates, 5);
                }}
                className="p-2.5 rounded-lg bg-charcoal-950/70 border border-charcoal-700 hover:border-gold/40 cursor-pointer transition-all"
              >
                <div className="flex items-center justify-between">
                  <span className="font-serif font-bold text-xs text-gold">★ {event.name}</span>
                  <span className="text-[9px] uppercase px-1.5 py-0.2 rounded bg-charcoal-800 text-parchment-400">
                    {event.category}
                  </span>
                </div>
                <div className="text-[10px] text-parchment-300 mt-0.5">
                  {event.dateString} • {event.locationName}
                </div>
                <p className="text-[10px] text-parchment-300/70 mt-1 line-clamp-2">
                  {event.description}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* 6. REGIONS */}
        {activeTab === 'regions' && (
          <div className="space-y-2">
            <div className="text-[10px] uppercase tracking-wider text-gold/70 font-serif font-bold">
              Filter by Geographic Theater
            </div>
            {[
              { id: 'all', label: 'Global (All Continents)', coords: [32.0, 35.0], zoom: 3 },
              { id: 'europe', label: 'Europe', coords: [48.0, 15.0], zoom: 4 },
              { id: 'middle_east', label: 'Middle East & Levant', coords: [32.0, 44.0], zoom: 4.5 },
              { id: 'east_asia', label: 'East Asia', coords: [35.0, 110.0], zoom: 4 },
              { id: 'south_asia', label: 'South Asia & India', coords: [22.0, 78.0], zoom: 4.5 },
              { id: 'central_asia', label: 'Central Asia & Steppe', coords: [45.0, 75.0], zoom: 4 },
              { id: 'north_africa', label: 'North Africa & Nile', coords: [28.0, 25.0], zoom: 4 },
              { id: 'south_america', label: 'South America (Andes)', coords: [-14.0, -70.0], zoom: 4 },
              { id: 'central_america', label: 'Central America (Mesoamerica)', coords: [19.0, -98.0], zoom: 5 },
            ].map(reg => (
              <button
                key={reg.id}
                onClick={() => {
                  onSelectRegion(reg.id as any);
                  onFlyTo(reg.coords as [number, number], reg.zoom);
                }}
                className={`w-full p-2 rounded-lg text-left text-xs font-serif transition-all flex items-center justify-between ${
                  selectedRegion === reg.id
                    ? 'bg-gold/20 text-gold font-bold border border-gold/40'
                    : 'bg-charcoal-950 text-parchment-200 border border-charcoal-700 hover:bg-charcoal-800'
                }`}
              >
                <span>{reg.label}</span>
                <ChevronRight className="w-3.5 h-3.5 text-parchment-400" />
              </button>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
};
