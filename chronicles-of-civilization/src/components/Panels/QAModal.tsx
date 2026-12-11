import React, { useState, useEffect } from 'react';
import { X, ShieldCheck, AlertTriangle, CheckCircle2, RefreshCw } from 'lucide-react';
import { runHistoricalDataQA, QAValidationIssue } from '../../services/historyEngine';
import { POLITIES } from '../../data/polities';
import { RULERS } from '../../data/rulers';
import { WARS } from '../../data/wars';
import { BATTLES } from '../../data/battles';
import { POLITY_TERRITORIES } from '../../data/territoriesGeoJson';

interface QAModalProps {
  onClose: () => void;
}

export const QAModal: React.FC<QAModalProps> = ({ onClose }) => {
  const [issues, setIssues] = useState<QAValidationIssue[]>([]);
  const [isValidating, setIsValidating] = useState(false);

  useEffect(() => {
    executeQA();
  }, []);

  const executeQA = () => {
    setIsValidating(true);
    setTimeout(() => {
      const results = runHistoricalDataQA();
      setIssues(results);
      setIsValidating(false);
    }, 200);
  };

  const errorCount = issues.filter(i => i.severity === 'error').length;
  const warningCount = issues.filter(i => i.severity === 'warning').length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md animate-fadeIn select-none">
      <div className="w-full max-w-3xl max-h-[88vh] bg-charcoal-900 border border-emerald-500/40 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-charcoal-700 bg-charcoal-950 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-950 border border-emerald-500/50 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h3 className="font-serif font-bold text-lg text-parchment-50">
                Historical Data Integrity & QA Validator
              </h3>
              <p className="text-xs text-parchment-400">
                Automated validation of temporal chronological boundaries, foreign keys, coordinates, and academic sources.
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={executeQA}
              disabled={isValidating}
              className="p-1.5 rounded bg-charcoal-800 hover:bg-charcoal-700 text-parchment-300 transition-colors"
              title="Re-run QA Integrity Scan"
            >
              <RefreshCw className={`w-4 h-4 ${isValidating ? 'animate-spin text-emerald-400' : ''}`} />
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-parchment-400 hover:text-parchment-50 hover:bg-charcoal-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Database Inventory Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-4 bg-charcoal-950/60 border-b border-charcoal-800 text-xs text-center">
          <div className="p-2 rounded bg-charcoal-900 border border-charcoal-800">
            <div className="text-lg font-serif font-bold text-gold">{Object.keys(POLITIES).length}</div>
            <div className="text-[10px] text-parchment-400 uppercase">Polity Entities</div>
          </div>
          <div className="p-2 rounded bg-charcoal-900 border border-charcoal-800">
            <div className="text-lg font-serif font-bold text-parchment-100">{Object.keys(RULERS).length}</div>
            <div className="text-[10px] text-parchment-400 uppercase">Documented Rulers</div>
          </div>
          <div className="p-2 rounded bg-charcoal-900 border border-charcoal-800">
            <div className="text-lg font-serif font-bold text-red-400">{Object.keys(WARS).length} / {Object.keys(BATTLES).length}</div>
            <div className="text-[10px] text-parchment-400 uppercase">Wars / Battles</div>
          </div>
          <div className="p-2 rounded bg-charcoal-900 border border-charcoal-800">
            <div className="text-lg font-serif font-bold text-sky-400">{POLITY_TERRITORIES.length}</div>
            <div className="text-[10px] text-parchment-400 uppercase">GIS Polygons</div>
          </div>
        </div>

        {/* QA Results Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          <div className="flex items-center space-x-3 text-xs">
            <div className={`px-2.5 py-1 rounded font-serif font-bold flex items-center gap-1.5 ${
              errorCount === 0 ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40' : 'bg-red-950 text-red-300 border border-red-500'
            }`}>
              {errorCount === 0 ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
              <span>{errorCount} Critical Errors</span>
            </div>

            <div className="px-2.5 py-1 rounded font-serif font-bold bg-amber-950/60 text-amber-300 border border-amber-500/40 flex items-center gap-1.5">
              <span>{warningCount} Historiographical Warnings</span>
            </div>
          </div>

          {issues.length === 0 ? (
            <div className="p-6 rounded-xl bg-charcoal-950 border border-emerald-500/40 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
              <div className="font-serif font-bold text-parchment-100 text-sm">
                All Database Integrity Checks Passed
              </div>
              <p className="text-xs text-parchment-300/80 max-w-md mx-auto leading-relaxed">
                All ruler reigns align with polity durations, all battles fall within declared war periods, all entities reference valid academic citations, and all GIS boundaries satisfy geodetic standards.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {issues.map((iss, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-lg border text-xs flex items-start space-x-3 ${
                    iss.severity === 'error'
                      ? 'bg-red-950/30 border-red-500/60 text-red-200'
                      : 'bg-amber-950/30 border-amber-500/50 text-amber-200'
                  }`}
                >
                  <AlertTriangle className={`w-4 h-4 shrink-0 mt-0.5 ${iss.severity === 'error' ? 'text-red-400' : 'text-amber-400'}`} />
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="font-serif font-bold uppercase tracking-wider text-[10px]">
                        [{iss.category}]
                      </span>
                      <span className="text-[10px] text-parchment-400">Ref: {iss.entityId}</span>
                    </div>
                    <div className="text-parchment-100 mt-0.5">{iss.message}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
