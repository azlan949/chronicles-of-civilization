import React, { useEffect, useState, useCallback } from 'react';
import { ChevronLeft, ChevronRight, X, Compass, Sparkles } from 'lucide-react';
import { resolveAssetUrl } from '../../utils/assetUrl';

export interface TourStep {
  id: string;
  targetSelector: string;
  title: string;
  subtitle: string;
  description: string;
  previewKind:
    | 'globe'
    | 'ancient_civs'
    | 'timeline'
    | 'sidebar_polities'
    | 'rulers'
    | 'wars_battles'
    | 'war_zone'
    | 'study_tools';
}

export const DISCOVERY_TOUR_STEPS: TourStep[] = [
  {
    id: 'ancient-civs',
    targetSelector: '[data-tour="ancient-civilizations"]',
    title: 'Ancient Civilizations Encyclopedia',
    subtitle: 'NEW GLOBAL MODULE',
    description:
      'Explore comprehensive, source-backed profiles of ancient societies across all 9 world regions — including Nubia, Mesopotamia, Indus Valley, Han China, Maya, Inca, and Oceania, complete with archaeological photos and museum artefacts.',
    previewKind: 'ancient_civs',
  },
  {
    id: 'earth-view',
    targetSelector: '[data-tour="view-toggle"]',
    title: '3D Earth Globe & Historical 2D Atlas',
    subtitle: 'INTERACTIVE CARTOGRAPHY',
    description:
      'Switch seamlessly between the 3D topographic Earth globe and 2D historical atlas map. Explore natural terrain relief alongside authentic Cliopatria empire territories and historical boundaries.',
    previewKind: 'globe',
  },
  {
    id: 'timeline',
    targetSelector: '[data-tour="timeline"]',
    title: 'Continuous Historical Timeline',
    subtitle: '3500 BCE – PRESENT',
    description:
      'Scrub across millennia or jump straight to major civilizational turning points. Territories, rulers, ancient sites, and wars update smoothly without resetting your map view.',
    previewKind: 'timeline',
  },
  {
    id: 'polities-rulers',
    targetSelector: '[data-tour="sidebar-tabs"]',
    title: 'Polities, Rulers, Places & Wars Sidebar',
    subtitle: 'CURATED KNOWLEDGE INDEX',
    description:
      'Browse empires with authentic historical emblems, verified rulers and dynasties, Pleiades ancient cities, and documented global battles — all cross-linked directly into detailed dossiers.',
    previewKind: 'sidebar_polities',
  },
  {
    id: 'war-zone',
    targetSelector: '[data-tour="war-zone"]',
    title: 'War Zone — 3D Replay & Sandbox',
    subtitle: 'TACTICAL SIMULATION',
    description:
      'Watch source-grounded 3D reconstructions of historic engagements in the Historical War Archive, or deploy unlimited or custom-budgeted armies across fortified and coastal theaters in Strategy Sandbox.',
    previewKind: 'war_zone',
  },
  {
    id: 'study-tools',
    targetSelector: '[data-tour="study-tools"]',
    title: 'Learn Mode, Map Archive & Compare',
    subtitle: 'HISTORICAL STUDY TOOLS',
    description:
      'Launch structured guided lessons in Learn Mode, inspect primary historical atlases in Map Archive, or compare empires side by side across eras.',
    previewKind: 'study_tools',
  },
];

export const TOUR_DISMISSED_KEY = 'chronicles_discovery_tour_dismissed_v1';

interface ContextualDiscoveryTourProps {
  isOpen: boolean;
  onClose: () => void;
}

const TourThumbnail: React.FC<{ kind: TourStep['previewKind'] }> = ({ kind }) => {
  switch (kind) {
    case 'ancient_civs':
      return (
        <div className="w-20 h-14 rounded-lg overflow-hidden border border-amber-700/60 bg-charcoal-950 shrink-0 relative">
          <img
            src={resolveAssetUrl('/images/chronicles-logo-banner.jpg')}
            alt="Ancient Civilizations Preview"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
        </div>
      );
    case 'globe':
      return (
        <div className="w-20 h-14 rounded-lg border border-amber-700/50 bg-[#0b1826] flex items-center justify-center shrink-0 overflow-hidden">
          <svg viewBox="0 0 80 56" className="w-full h-full">
            <circle cx="40" cy="28" r="20" fill="#173854" stroke="#d4af37" strokeWidth="1.2" />
            <path d="M30,17 Q42,14 48,22 Q52,32 41,38 Q30,36 28,25 Z" fill="#5e7d52" opacity="0.85" />
            <path d="M20,28 Q40,20 60,28" fill="none" stroke="#93c5fd" strokeWidth="0.6" strokeDasharray="2 2" />
          </svg>
        </div>
      );
    case 'timeline':
      return (
        <div className="w-20 h-14 rounded-lg border border-amber-700/50 bg-charcoal-950 flex flex-col justify-center px-2 gap-1.5 shrink-0">
          <div className="flex justify-between text-[7px] text-amber-300 font-mono">
            <span>2000 BCE</span>
            <span>500 CE</span>
          </div>
          <div className="h-1.5 rounded-full bg-charcoal-800 relative">
            <div className="h-full w-3/5 rounded-full bg-gold" />
            <div className="w-2.5 h-2.5 rounded-full bg-amber-200 border border-charcoal-950 absolute top-1/2 left-[58%] -translate-y-1/2" />
          </div>
        </div>
      );
    case 'war_zone':
      return (
        <div className="w-20 h-14 rounded-lg border border-red-800/60 bg-[#1a1312] flex items-center justify-center shrink-0">
          <svg viewBox="0 0 80 56" className="w-full h-full">
            <polygon points="8,46 30,26 52,38 72,18 72,46" fill="#2d3a2c" opacity="0.7" />
            <circle cx="26" cy="34" r="3" fill="#3b82f6" />
            <circle cx="34" cy="37" r="3" fill="#3b82f6" />
            <circle cx="52" cy="28" r="3" fill="#ef4444" />
            <circle cx="60" cy="31" r="3" fill="#ef4444" />
            <path d="M32,33 L49,29" stroke="#fbbf24" strokeWidth="1.2" strokeDasharray="2 1" />
          </svg>
        </div>
      );
    case 'study_tools':
      return (
        <div className="w-20 h-14 rounded-lg border border-amber-700/50 bg-charcoal-950 flex flex-col items-center justify-center gap-1 shrink-0 px-2">
          <div className="w-full h-3 rounded bg-charcoal-800 border border-gold/40 flex items-center px-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mr-1" />
            <span className="text-[7px] text-parchment-200">Compare</span>
          </div>
          <div className="w-full h-3 rounded bg-charcoal-800 border border-charcoal-700 flex items-center px-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 mr-1" />
            <span className="text-[7px] text-parchment-200">Learn · Archive</span>
          </div>
        </div>
      );
    default:
      return (
        <div className="w-20 h-14 rounded-lg border border-amber-700/50 bg-charcoal-950 flex flex-col justify-center gap-1 px-2 shrink-0">
          <div className="h-2 w-full rounded bg-amber-900/50 border border-gold/40" />
          <div className="h-2 w-4/5 rounded bg-charcoal-800" />
          <div className="h-2 w-3/4 rounded bg-charcoal-800" />
        </div>
      );
  }
};

export const ContextualDiscoveryTour: React.FC<ContextualDiscoveryTourProps> = ({
  isOpen,
  onClose,
}) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [dontShowAgain, setDontShowAgain] = useState<boolean>(() => {
    try {
      return localStorage.getItem(TOUR_DISMISSED_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);

  const step = DISCOVERY_TOUR_STEPS[stepIdx] || DISCOVERY_TOUR_STEPS[0];

  const measureTarget = useCallback(() => {
    if (!isOpen) return;
    const el = document.querySelector(step.targetSelector) as HTMLElement | null;
    if (el) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        setTargetRect(r);
        return;
      }
    }
    setTargetRect(null);
  }, [isOpen, step.targetSelector]);

  useEffect(() => {
    if (!isOpen) return;
    measureTarget();
    const timer = window.setTimeout(measureTarget, 120);
    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
    };
  }, [isOpen, stepIdx, measureTarget]);

  const handleClose = (persistPreference?: boolean) => {
    if (persistPreference ?? dontShowAgain) {
      try {
        localStorage.setItem(TOUR_DISMISSED_KEY, 'true');
      } catch {
        // ignore storage errors
      }
    }
    onClose();
  };

  if (!isOpen) return null;

  // Compute safe non-blocking floating card coordinates next to highlighted element
  const cardWidth = Math.min(360, typeof window !== 'undefined' ? window.innerWidth - 24 : 340);
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 720;

  let left = Math.max(12, vw - cardWidth - 24);
  let top = 74;
  let arrowDir: 'up' | 'down' | 'left' | 'none' = 'none';

  if (targetRect) {
    // Place below top controls or above bottom timeline
    if (targetRect.bottom + 250 < vh) {
      top = Math.round(targetRect.bottom + 12);
      left = Math.round(Math.min(Math.max(12, targetRect.left + targetRect.width / 2 - cardWidth / 2), vw - cardWidth - 12));
      arrowDir = 'up';
    } else if (targetRect.top > 260) {
      top = Math.round(targetRect.top - 242);
      left = Math.round(Math.min(Math.max(12, targetRect.left + targetRect.width / 2 - cardWidth / 2), vw - cardWidth - 12));
      arrowDir = 'down';
    } else if (targetRect.right + cardWidth + 24 < vw) {
      left = Math.round(targetRect.right + 14);
      top = Math.round(Math.min(Math.max(68, targetRect.top), vh - 260));
      arrowDir = 'left';
    }
  }

  const isLast = stepIdx === DISCOVERY_TOUR_STEPS.length - 1;

  return (
    <>
      {/* Non-blocking target highlight ring (pointer-events-none so map & buttons stay accessible!) */}
      {targetRect && (
        <div
          className="fixed z-[1700] pointer-events-none rounded-xl border-2 border-gold shadow-[0_0_24px_rgba(212,175,55,0.45)] transition-all duration-300"
          style={{
            left: Math.max(2, targetRect.left - 4),
            top: Math.max(2, targetRect.top - 4),
            width: targetRect.width + 8,
            height: targetRect.height + 8,
          }}
        />
      )}

      {/* Compact non-blocking Contextual Tooltip Card */}
      <div
        role="dialog"
        aria-label="Platform Guide Tooltip"
        data-tour-card="active"
        className="fixed z-[1710] rounded-2xl bg-charcoal-950/95 backdrop-blur-md border border-amber-600/70 shadow-2xl p-4 text-parchment-100 transition-all duration-300"
        style={{ width: cardWidth, left, top }}
      >
        {arrowDir === 'up' && (
          <div className="w-3 h-3 bg-charcoal-950 border-l border-t border-amber-600/70 rotate-45 absolute -top-1.5 left-1/2 -translate-x-1/2" />
        )}
        {arrowDir === 'down' && (
          <div className="w-3 h-3 bg-charcoal-950 border-r border-b border-amber-600/70 rotate-45 absolute -bottom-1.5 left-1/2 -translate-x-1/2" />
        )}

        <div className="flex items-start justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-6 h-6 rounded-full bg-amber-900/60 border border-gold/50 flex items-center justify-center shrink-0">
              <Sparkles className="w-3.5 h-3.5 text-gold" />
            </span>
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#E6EAF0]">
                {step.subtitle} · {stepIdx + 1} / {DISCOVERY_TOUR_STEPS.length}
              </div>
              <h4 className="font-serif font-bold text-sm text-white leading-tight">
                {step.title}
              </h4>
            </div>
          </div>
          <button
            onClick={() => handleClose()}
            aria-label="Close guide tooltip"
            className="p-1 rounded-lg text-parchment-400 hover:text-parchment-100 hover:bg-charcoal-800 transition-colors shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-start gap-3 mb-3">
          <TourThumbnail kind={step.previewKind} />
          <p className="text-xs text-parchment-300 leading-relaxed flex-1">{step.description}</p>
        </div>

        <div className="flex items-center justify-between pt-2.5 border-t border-charcoal-800 gap-2">
          <label className="flex items-center gap-1.5 text-[11px] text-parchment-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={dontShowAgain}
              onChange={(e) => {
                const checked = e.target.checked;
                setDontShowAgain(checked);
                try {
                  localStorage.setItem(TOUR_DISMISSED_KEY, checked ? 'true' : 'false');
                } catch {
                  // ignore
                }
              }}
              className="rounded border-charcoal-600 bg-charcoal-900 text-gold focus:ring-0"
            />
            <span>Don&apos;t show again</span>
          </label>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => handleClose()}
              className="px-2 py-1 rounded text-[11px] text-parchment-400 hover:text-parchment-200 transition-colors"
            >
              Skip
            </button>
            {stepIdx > 0 && (
              <button
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="px-2 py-1 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 text-xs text-parchment-200 flex items-center gap-0.5"
              >
                <ChevronLeft className="w-3 h-3" />
                <span>Prev</span>
              </button>
            )}
            {isLast ? (
              <button
                onClick={() => handleClose(true)}
                className="px-3 py-1 rounded-lg bg-gold hover:bg-amber-400 text-charcoal-950 font-bold text-xs flex items-center gap-1"
              >
                <Compass className="w-3 h-3" />
                <span>Start Exploring</span>
              </button>
            ) : (
              <button
                onClick={() => setStepIdx((i) => Math.min(DISCOVERY_TOUR_STEPS.length - 1, i + 1))}
                className="px-3 py-1 rounded-lg bg-gold hover:bg-amber-400 text-charcoal-950 font-bold text-xs flex items-center gap-0.5"
              >
                <span>Next</span>
                <ChevronRight className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
};
