import React, { useState, useEffect, useRef } from 'react';
import {
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  Calendar,
  Zap,
  Crosshair,
} from 'lucide-react';
import {
  astroToYearString,
  parseYearInput,
  CHECKPOINT_YEARS,
} from '../../utils/dateUtils';
import { HistoricalClockControls } from '../../services/historicalClock';

const MIN_YEAR = -3400;
const MAX_YEAR = 2024;

interface HistoricalTimelineProps {
  currentYear: number;
  onYearChange: (year: number) => void;
  snapshotYears?: number[];
  clock?: HistoricalClockControls;
  onFlyToCheckpoint?: (coords: [number, number], zoom: number) => void;
}

function pct(year: number): number {
  return Math.max(0, Math.min(100, ((year - MIN_YEAR) / (MAX_YEAR - MIN_YEAR)) * 100));
}

export const HistoricalTimeline: React.FC<HistoricalTimelineProps> = ({
  currentYear,
  onYearChange,
  snapshotYears,
  clock,
  onFlyToCheckpoint,
}) => {
  const [localPlaying, setLocalPlaying] = useState(false);
  const [localSpeed, setLocalSpeed] = useState<number>(10);
  const [autoFocusCheckpoints, setAutoFocusCheckpoints] = useState<boolean>(true);
  const [customYearText, setCustomYearText] = useState('');

  const isPlaying = clock ? clock.isPlaying : localPlaying;
  const stepSpeed = clock ? clock.speedYps : localSpeed;
  const setIsPlaying = clock ? clock.setIsPlaying : setLocalPlaying;
  const setStepSpeed = clock ? clock.setSpeedYps : setLocalSpeed;

  const playTimerRef = useRef<number | null>(null);
  const wheelAccumRef = useRef(0);
  const footerRef = useRef<HTMLElement>(null);
  const yearRef = useRef(currentYear);
  const onYearChangeRef = useRef(onYearChange);

  useEffect(() => {
    yearRef.current = currentYear;
    onYearChangeRef.current = onYearChange;
  }, [currentYear, onYearChange]);

  // Keyboard shortcut listener (Space = play/pause, Left = step back, Right = step forward)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName)) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((prev) => !prev);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        onYearChange(Math.max(MIN_YEAR, currentYear - stepSpeed));
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        onYearChange(Math.min(MAX_YEAR, currentYear + stepSpeed));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentYear, stepSpeed, onYearChange, setIsPlaying]);

  // Non-passive mousewheel scrubbing over the timeline bar
  useEffect(() => {
    const el = footerRef.current;
    if (!el) return;
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      wheelAccumRef.current += e.deltaY;
      if (Math.abs(wheelAccumRef.current) > 14) {
        const dir = wheelAccumRef.current > 0 ? 1 : -1;
        wheelAccumRef.current = 0;
        const next = Math.max(MIN_YEAR, Math.min(MAX_YEAR, yearRef.current + dir * 5));
        onYearChangeRef.current(next);
      }
    };
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, []);

  // Fallback interval only if centralized clock is not passed
  useEffect(() => {
    if (clock) return;
    if (localPlaying) {
      playTimerRef.current = window.setInterval(() => {
        const next = yearRef.current + localSpeed;
        if (next >= MAX_YEAR) {
          setLocalPlaying(false);
          onYearChangeRef.current(MAX_YEAR);
        } else {
          onYearChangeRef.current(next);
        }
      }, 1000);
    } else if (playTimerRef.current) {
      clearInterval(playTimerRef.current);
      playTimerRef.current = null;
    }
    return () => {
      if (playTimerRef.current) clearInterval(playTimerRef.current);
    };
  }, [clock, localPlaying, localSpeed]);

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseInt(e.target.value, 10);
    onYearChange(val);
  };

  const handleCustomYearSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseYearInput(customYearText);
    if (parsed !== null) {
      onYearChange(Math.max(MIN_YEAR, Math.min(MAX_YEAR, parsed)));
      setCustomYearText('');
    }
  };

  const tickYears =
    snapshotYears && snapshotYears.length > 0
      ? snapshotYears.filter((_, i) => i % 4 === 0)
      : CHECKPOINT_YEARS.map((c) => c.astroYear);

  return (
    <footer
      ref={footerRef}
      data-tour="timeline"
      className="h-24 bg-charcoal-900 border-t border-gold/25 px-3 sm:px-4 py-2 flex flex-col justify-between z-30 select-none shadow-museum relative shrink-0"
    >
      {/* Top row: Checkpoints & Optional Auto-Focus */}
      <div className="flex items-center justify-between text-[11px] text-parchment-400 font-serif border-b border-charcoal-800 pb-1 overflow-x-auto no-scrollbar gap-2">
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[10px] text-[#E6EAF0] uppercase tracking-widest font-bold">
            Checkpoints:
          </span>
          {onFlyToCheckpoint && (
            <button
              type="button"
              onClick={() => setAutoFocusCheckpoints((v) => !v)}
              title="Automatically glide 3D camera toward checkpoint historical theater"
              className={`px-1.5 py-0.5 rounded text-[9px] border flex items-center gap-1 transition-colors ${
                autoFocusCheckpoints
                  ? 'bg-gold/15 border-gold/40 text-gold'
                  : 'bg-charcoal-950 border-charcoal-700 text-parchment-400'
              }`}
            >
              <Crosshair className="w-2.5 h-2.5" />
              <span className="hidden md:inline">Auto-Focus</span>
            </button>
          )}
        </div>
        <div className="flex items-center space-x-1.5 md:space-x-2.5 shrink-0">
          {CHECKPOINT_YEARS.map((chk) => {
            const isCurrent = Math.abs(currentYear - chk.astroYear) < 15;
            return (
              <button
                key={chk.astroYear}
                onClick={() => {
                  onYearChange(chk.astroYear);
                  if (autoFocusCheckpoints && onFlyToCheckpoint && chk.focusCoords) {
                    onFlyToCheckpoint(chk.focusCoords, chk.focusZoom || 3.4);
                  }
                }}
                title={`${chk.display}: ${chk.label}`}
                className={`px-2 py-0.5 rounded transition-all text-[11px] flex items-center gap-1 ${
                  isCurrent
                    ? 'bg-gold text-charcoal-950 font-black shadow-glow-gold'
                    : 'text-parchment-300 hover:text-gold hover:bg-charcoal-800'
                }`}
              >
                <span>{chk.display}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Slider & Synchronized Playback Controls */}
      <div className="flex items-center space-x-2 sm:space-x-4">
        <div className="flex items-center space-x-1">
          <button
            onClick={() => onYearChange(Math.max(MIN_YEAR, currentYear - stepSpeed))}
            title="Step Backward (Left Arrow)"
            className="p-1.5 rounded bg-charcoal-800 hover:bg-charcoal-700 text-parchment-300 hover:text-gold transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            onClick={() => setIsPlaying(!isPlaying)}
            title={isPlaying ? 'Pause History (Space)' : 'Play History Synchronized (Space)'}
            aria-label={isPlaying ? 'Pause History' : 'Play History'}
            className={`p-2 rounded-lg transition-all ${
              isPlaying
                ? 'bg-red-900 text-red-100 border border-red-500 shadow-glow-gold'
                : 'bg-gold hover:bg-gold-light text-charcoal-950 font-bold shadow-glow-gold'
            }`}
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" />
            )}
          </button>

          <button
            onClick={() => onYearChange(Math.min(MAX_YEAR, currentYear + stepSpeed))}
            title="Step Forward (Right Arrow)"
            className="p-1.5 rounded bg-charcoal-800 hover:bg-charcoal-700 text-parchment-300 hover:text-gold transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="hidden sm:flex items-center space-x-1 text-xs text-parchment-300">
          <Zap className="w-3.5 h-3.5 text-gold/80" />
          <select
            value={stepSpeed}
            onChange={(e) => setStepSpeed(parseInt(e.target.value, 10))}
            aria-label="Playback speed"
            className="bg-charcoal-800 border border-charcoal-700 rounded px-1.5 py-0.5 text-[11px] text-parchment-200 focus:outline-none focus:border-gold"
          >
            <option value={1}>1 yr / s</option>
            <option value={5}>5 yrs / s</option>
            <option value={10}>10 yrs / s</option>
            <option value={25}>25 yrs / s</option>
            <option value={50}>50 yrs / s</option>
            <option value={100}>100 yrs / s</option>
          </select>
        </div>

        <div className="flex-1 relative flex items-center h-6">
          <div className="absolute inset-x-0 h-[3px] rounded-full bg-charcoal-700 pointer-events-none" />
          <div
            className="absolute h-[3px] rounded-full bg-gold/60 pointer-events-none"
            style={{ width: `${pct(currentYear)}%` }}
          />
          <div className="absolute inset-x-0 h-5 pointer-events-none">
            {tickYears.map((ty) => (
              <div
                key={ty}
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-[1.5px] h-[8px] rounded-full bg-gold/30"
                style={{ left: `${pct(ty)}%` }}
              />
            ))}
          </div>
          <input
            type="range"
            aria-label="Historical Year Slider"
            min={MIN_YEAR}
            max={MAX_YEAR}
            step={1}
            value={Math.max(MIN_YEAR, Math.min(MAX_YEAR, currentYear))}
            onChange={handleSliderChange}
            className="relative z-10 w-full h-2 bg-transparent rounded-lg appearance-none cursor-pointer accent-gold"
          />
        </div>

        <form onSubmit={handleCustomYearSubmit} className="flex items-center space-x-1 shrink-0">
          <div className="flex items-center bg-charcoal-950 border border-charcoal-700 rounded px-2 py-0.5 focus-within:border-gold">
            <Calendar className="w-3.5 h-3.5 text-parchment-400 mr-1 sm:mr-1.5" />
            <input
              type="text"
              value={customYearText}
              onChange={(e) => setCustomYearText(e.target.value)}
              placeholder="e.g. 44 BCE"
              aria-label="Enter historical year"
              className="bg-transparent border-none text-xs text-parchment-100 placeholder-parchment-500 w-16 sm:w-20 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="px-2 py-1 rounded bg-charcoal-800 hover:bg-gold hover:text-charcoal-950 text-[11px] text-parchment-200 transition-colors font-serif"
          >
            Go
          </button>
        </form>

        <div className="hidden md:flex items-center justify-center min-w-[100px] px-3 py-1 rounded bg-charcoal-950 border border-gold/40 text-gold font-serif font-black text-sm shadow">
          {astroToYearString(currentYear)}
        </div>
      </div>
    </footer>
  );
};
