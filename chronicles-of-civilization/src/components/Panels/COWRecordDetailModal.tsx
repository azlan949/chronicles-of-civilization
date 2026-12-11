import React from 'react';
import { Calendar, MapPin, Users, X, Database } from 'lucide-react';
import { COWWarRecord } from '../../data/cowWars';
import { COWWarLocationRecord } from '../../data/cowWarLocations';

type COWRecordDetailModalProps =
  | { kind: 'war'; record: COWWarRecord; onClose: () => void }
  | { kind: 'incident'; record: COWWarLocationRecord; onClose: () => void };

const formatWarYears = (startYear: number, endYear: number) =>
  startYear === endYear ? `${startYear}` : `${startYear}–${endYear}`;

const formatIncidentDate = (record: COWWarLocationRecord) => {
  const month = record.month >= 1 && record.month <= 12
    ? new Date(Date.UTC(2000, record.month - 1, 1)).toLocaleString('en', { month: 'long', timeZone: 'UTC' })
    : null;

  if (month && record.day > 0) return `${month} ${record.day}, ${record.year}`;
  if (month) return `${month} ${record.year}`;
  return `${record.year}`;
};

const DataField: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="rounded-lg bg-charcoal-900 border border-charcoal-800 p-3">
    <div className="text-[10px] uppercase tracking-wider text-parchment-400">{label}</div>
    <div className="text-sm text-parchment-100 mt-1">{children}</div>
  </div>
);

export const COWRecordDetailModal: React.FC<COWRecordDetailModalProps> = (props) => {
  const title = props.kind === 'war'
    ? props.record.name
    : props.record.location || props.record.measuringPoint;
  const date = props.kind === 'war'
    ? formatWarYears(props.record.startYear, props.record.endYear)
    : formatIncidentDate(props.record);
  const source = props.record.source;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-fadeIn select-none">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="cow-record-title"
        className="w-full max-w-2xl max-h-[85vh] bg-charcoal-900 border border-sky-500/40 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        <header className="p-4 sm:p-5 border-b border-charcoal-700 bg-charcoal-950 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-sky-500/15 border border-sky-500/40 flex items-center justify-center shrink-0">
              {props.kind === 'war'
                ? <span className="text-sky-300 text-xl" aria-hidden="true">⚔</span>
                : <MapPin className="w-5 h-5 text-sky-300" />}
            </div>
            <div>
              <span className="text-[10px] uppercase font-serif tracking-widest text-sky-300 px-2 py-0.5 rounded bg-charcoal-800 border border-sky-500/20">
                Correlates of War {props.kind === 'war' ? 'Inter-State War' : 'Dispute Location'}
              </span>
              <h2 id="cow-record-title" className="font-serif font-bold text-lg text-parchment-50 mt-1">
                {title}
              </h2>
              <div className="flex items-center gap-1.5 text-xs text-parchment-300 mt-1">
                <Calendar className="w-3.5 h-3.5 text-sky-300" />
                <span>{date}</span>
              </div>
            </div>
          </div>
          <button
            onClick={props.onClose}
            aria-label="Close record details"
            className="p-1 rounded text-parchment-400 hover:text-parchment-100 hover:bg-charcoal-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 text-xs sm:text-sm text-parchment-200">
          {props.kind === 'war' ? (
            <>
              <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
                <h3 className="font-serif font-bold text-xs uppercase text-sky-300 tracking-wider mb-2 flex items-center gap-1.5">
                  <Users className="w-4 h-4" /> Participants
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {props.record.participants.map((participant) => (
                    <span key={participant} className="px-2 py-1 rounded bg-charcoal-900 border border-charcoal-700 text-xs text-parchment-100">
                      {participant}
                    </span>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <DataField label="COW record ID">{props.record.id}</DataField>
                <DataField label="Battle deaths">{props.record.battleDeaths.toLocaleString()}</DataField>
                <DataField label="War type code">{props.record.type}</DataField>
                <DataField label="Theater code">{props.record.whereFoughtCode}</DataField>
                <DataField label="Initiator code">{props.record.initiatorCode}</DataField>
                <DataField label="Outcome code">{props.record.outcomeCode}</DataField>
              </div>
              <p className="text-[11px] leading-relaxed text-parchment-400">
                Type, theater, initiator, and outcome values are source dataset codes; they are shown as recorded and are not interpreted here.
              </p>
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2">
                <DataField label="Dispute ID">{props.record.disputeId}</DataField>
                <DataField label="Incident ID">{props.record.incidentId}</DataField>
                <DataField label="Location">{props.record.location || 'Not specified in source'}</DataField>
                <DataField label="Reference point">{props.record.measuringPoint}</DataField>
                <DataField label="Coordinates">
                  {props.record.latitude.toFixed(4)}, {props.record.longitude.toFixed(4)}
                </DataField>
                <DataField label="Location precision code">{props.record.precision}</DataField>
                <DataField label="Onset code">{props.record.onset}</DataField>
              </div>
              <p className="text-[11px] leading-relaxed text-parchment-400">
                This is a geocoded location associated with a militarized interstate dispute, not a battle location. Date fields are displayed at the precision supplied by the dataset.
              </p>
            </>
          )}

          <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-700">
            <h3 className="font-serif font-bold text-xs uppercase text-sky-300 tracking-wider mb-1.5 flex items-center gap-1.5">
              <Database className="w-4 h-4" /> Source
            </h3>
            <p className="text-xs text-parchment-300">{source}</p>
          </div>
        </div>
      </section>
    </div>
  );
};
