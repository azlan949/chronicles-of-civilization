import React, { useState } from 'react';
import { X, BookOpen, ChevronRight, ChevronLeft, CheckCircle, Compass, Sparkles } from 'lucide-react';
import { LEARN_MODULES } from '../../data/learnModules';
import { LearnModule } from '../../types';
import { astroToYearString } from '../../utils/dateUtils';

interface LearnModeModalProps {
  onClose: () => void;
  onApplyStep: (year: number, coords?: [number, number], zoom?: number, polityIds?: string[]) => void;
}

export const LearnModeModal: React.FC<LearnModeModalProps> = ({
  onClose,
  onApplyStep
}) => {
  const [selectedModule, setSelectedModule] = useState<LearnModule>(LEARN_MODULES[0]);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);

  const step = selectedModule.steps[currentStepIndex];

  const handleStepChange = (index: number) => {
    setCurrentStepIndex(index);
    const targetStep = selectedModule.steps[index];
    if (targetStep) {
      onApplyStep(
        targetStep.year,
        targetStep.targetCoords,
        targetStep.zoom,
        targetStep.highlightPolities
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-fadeIn select-none">
      <div className="w-full max-w-4xl max-h-[90vh] bg-charcoal-900 border border-gold/40 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-charcoal-700 bg-charcoal-950 flex items-start justify-between">
          <div className="flex items-start space-x-3">
            <div className="w-10 h-10 rounded-lg bg-gold/15 border border-gold/40 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5 text-gold" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase font-serif tracking-widest text-gold px-2 py-0.5 rounded bg-charcoal-800 border border-gold/20">
                  Interactive Historical Masterclass
                </span>
                <span className="text-xs text-parchment-400">
                  {selectedModule.estimatedMinutes} min walkthrough
                </span>
              </div>
              <h3 className="font-serif font-bold text-lg text-parchment-50 mt-1">
                {selectedModule.title}
              </h3>
              <p className="text-xs text-parchment-300 mt-0.5">
                {selectedModule.subtitle}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1 rounded text-parchment-400 hover:text-parchment-100 hover:bg-charcoal-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Module Switcher Bar */}
        <div className="flex border-b border-charcoal-700 bg-charcoal-950/60 p-2 gap-2 overflow-x-auto text-xs">
          {LEARN_MODULES.map(mod => (
            <button
              key={mod.id}
              onClick={() => {
                setSelectedModule(mod);
                setCurrentStepIndex(0);
                const s1 = mod.steps[0];
                onApplyStep(s1.year, s1.targetCoords, s1.zoom, s1.highlightPolities);
              }}
              className={`px-3 py-1.5 rounded-lg whitespace-nowrap font-serif transition-all ${
                selectedModule.id === mod.id
                  ? 'bg-gold text-charcoal-950 font-bold shadow'
                  : 'bg-charcoal-800 text-parchment-300 hover:text-parchment-100'
              }`}
            >
              {mod.title}
            </button>
          ))}
        </div>

        {/* Step Progress Bar */}
        <div className="px-6 pt-4 pb-2 border-b border-charcoal-800 flex items-center justify-between text-xs">
          <div className="flex items-center space-x-2">
            {selectedModule.steps.map((s, idx) => (
              <button
                key={idx}
                onClick={() => handleStepChange(idx)}
                className={`w-7 h-7 rounded-full flex items-center justify-center font-serif text-xs font-bold transition-all ${
                  currentStepIndex === idx
                    ? 'bg-gold text-charcoal-950 shadow-glow-gold'
                    : currentStepIndex > idx
                    ? 'bg-emerald-950 text-emerald-400 border border-emerald-500/40'
                    : 'bg-charcoal-800 text-parchment-400'
                }`}
              >
                {idx + 1}
              </button>
            ))}
          </div>

          <div className="text-xs text-gold font-serif">
            Step {currentStepIndex + 1} of {selectedModule.steps.length} • {astroToYearString(step.year)}
          </div>
        </div>

        {/* Step Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          <h4 className="font-serif font-bold text-base text-parchment-100">
            {step.title}
          </h4>

          <p className="text-sm text-parchment-200 leading-relaxed">
            {step.narrativeText}
          </p>

          {/* Key Historical Insights */}
          <div className="p-4 rounded-xl bg-charcoal-950 border border-gold/30 space-y-2">
            <div className="text-xs font-serif font-bold text-gold uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-gold" />
              <span>Core Historical Takeaways</span>
            </div>
            <ul className="text-xs text-parchment-300 space-y-1.5 pl-4 list-disc">
              {step.keyInsights.map((ki, i) => (
                <li key={i} className="leading-relaxed">{ki}</li>
              ))}
            </ul>
          </div>

          {/* Academic Sourcing Reference */}
          <div className="text-xs text-parchment-400 italic">
            <strong>Source Citation:</strong> {step.sourceReference}
          </div>
        </div>

        {/* Step Navigation Footer */}
        <div className="p-4 border-t border-charcoal-700 bg-charcoal-950 flex items-center justify-between">
          <button
            disabled={currentStepIndex === 0}
            onClick={() => handleStepChange(currentStepIndex - 1)}
            className="px-3.5 py-1.5 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 disabled:opacity-40 disabled:pointer-events-none text-xs text-parchment-200 font-serif flex items-center gap-1"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Previous Step</span>
          </button>

          <button
            onClick={() => {
              if (currentStepIndex < selectedModule.steps.length - 1) {
                handleStepChange(currentStepIndex + 1);
              } else {
                onClose();
              }
            }}
            className="px-4 py-1.5 rounded-lg bg-gold hover:bg-gold-light text-charcoal-950 text-xs font-serif font-bold flex items-center gap-1 shadow"
          >
            <span>{currentStepIndex < selectedModule.steps.length - 1 ? 'Next Step' : 'Complete Exploration'}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
