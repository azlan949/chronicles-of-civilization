import React from 'react';
import { Database, MapPin, X } from 'lucide-react';
import { SeshatPolityRecord, SeshatTerritoryRecord } from '../../services/seshatApi';
import { astroToYearString } from '../../utils/dateUtils';

interface SeshatRecordDetailModalProps {
  record: SeshatPolityRecord | SeshatTerritoryRecord;
  onClose: () => void;
}

function isTerritory(record: SeshatPolityRecord | SeshatTerritoryRecord): record is SeshatTerritoryRecord {
  return 'geom' in record;
}

function formatYear(year: number | null | undefined): string {
  return year === null || year === undefined ? 'Unknown' : astroToYearString(year);
}

export const SeshatRecordDetailModal: React.FC<SeshatRecordDetailModalProps> = ({ record, onClose }) => {
  const territory = isTerritory(record);
  const title = territory ? record.name : record.long_name || record.name;
  const startYear = territory ? record.start_year : record.start_year;
  const endYear = territory ? record.end_year : record.end_year;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-fadeIn select-none">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="seshat-record-title"
        className="w-full max-w-xl max-h-[85vh] bg-charcoal-900 border border-sky-500/40 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        <header className="p-4 sm:p-5 border-b border-charcoal-700 bg-charcoal-950 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-sky-500/15 border border-sky-500/40 flex items-center justify-center shrink-0">
              {territory ? <MapPin className="w-5 h-5 text-sky-300" /> : <Database className="w-5 h-5 text-sky-300" />}
            </div>
            <div>
              <span className="text-[10px] uppercase font-serif tracking-widest text-sky-300 px-2 py-0.5 rounded bg-charcoal-800 border border-sky-500/20">
                Seshat {territory ? 'GIS Territory' : 'Polity Record'}
              </span>
              <h2 id="seshat-record-title" className="font-serif font-bold text-lg text-parchment-50 mt-1">
                {title}
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Seshat record details"
            className="p-1 rounded text-parchment-400 hover:text-parchment-100 hover:bg-charcoal-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3 text-xs sm:text-sm text-parchment-200">
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg bg-charcoal-950 border border-charcoal-800 p-3">
              <div className="text-[10px] uppercase tracking-wider text-parchment-400">Record ID</div>
              <div className="text-parchment-100 mt-1">{record.id}</div>
            </div>
            <div className="rounded-lg bg-charcoal-950 border border-charcoal-800 p-3">
              <div className="text-[10px] uppercase tracking-wider text-parchment-400">Period</div>
              <div className="text-parchment-100 mt-1">{formatYear(startYear)} – {formatYear(endYear)}</div>
            </div>
          </div>

          {territory ? (
            <>
              {record.wikipedia_name && (
                <div className="rounded-lg bg-charcoal-950 border border-charcoal-800 p-3">
                  <div className="text-[10px] uppercase tracking-wider text-parchment-400">Related historical region</div>
                  <div className="text-parchment-100 mt-1">{record.wikipedia_name}</div>
                </div>
              )}
              <div className="rounded-lg bg-charcoal-950 border border-charcoal-800 p-3">
                <div className="text-[10px] uppercase tracking-wider text-parchment-400">Geometry</div>
                <div className="text-parchment-100 mt-1">
                  {record.geom.type}{record.area ? ` · ${Math.round(record.area).toLocaleString()} km²` : ''}
                </div>
              </div>
            </>
          ) : (
            <>
              {record.general_description && (
                <div className="rounded-lg bg-charcoal-950 border border-charcoal-800 p-3">
                  <div className="text-[10px] uppercase tracking-wider text-parchment-400">Description</div>
                  <p className="text-parchment-200 mt-1 leading-relaxed">{record.general_description}</p>
                </div>
              )}
              {record.home_nga && (
                <div className="rounded-lg bg-charcoal-950 border border-charcoal-800 p-3">
                  <div className="text-[10px] uppercase tracking-wider text-parchment-400">Associated Seshat region</div>
                  <div className="text-parchment-100 mt-1">
                    {typeof record.home_nga.name === 'string' ? record.home_nga.name : 'Not specified'}
                  </div>
                  {typeof record.home_nga.latitude === 'number' && typeof record.home_nga.longitude === 'number' && (
                    <div className="text-parchment-400 mt-1">
                      {record.home_nga.latitude.toFixed(3)}, {record.home_nga.longitude.toFixed(3)}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
          <p className="text-[10px] text-parchment-400">
            Source: Seshat Global History Databank / Cliopatria GIS.
          </p>
        </div>
      </section>
    </div>
  );
};
