import React, { useState, useEffect, useRef } from 'react';
import { 
  Play, 
  Pause, 
  ChevronLeft, 
  ChevronRight, 
  RotateCcw, 
  Sliders,
  Calendar,
  Zap
} from 'lucide-react';
import { 
  astroToYearString, 
  astroToShortString, 
  parseYearInput, 
  CHECKPOINT_YEARS 
} from '../../utils/dateUtils';

interface HistoricalTimelineProps {
  currentYear: number;
  onYearChange: (year: number) => void;
}

export const HistoricalTimeline: React.FC<HistoricalTimelineProps> = ({
  currentYear,
  onYearChange
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [stepSpeed, setStepSpeed] = useState<number>(25); // years per tick
  const [customYearText, setCustomYearText] = useState('');
  const playTimerRef = useRef<number | null>(null);

  // Keyboard shortcut listener (Space = play/pause, Left = step back, Right = step forward)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept if user is typing in an input
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying(prev => !prev);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        onYearChange(Math.max(-2999, currentYear - stepSpeed));
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        onYearChange(Math.min(2026, currentYear + stepSpeed));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentYear, stepSpeed, onYearChange]);

  // Animation play loop
  useEffect(() => {
    if (isPlaying) {
      playTimerRef.current = window.setInterval(() => {
        const next = currentYear + stepSpeed;
        if (next >= 2026) {
          setIsPlaying(false);
          onYearChange(2026);
        } else {
          onYearChange(next);
        }
      }, 1000);
    } else {
      if (playTimerRef.current) {
        clearInterval(playTimerRef.current);
        playTimerRef.current = null;
      }
    }

    return () => {
      if (playTimerRef.current) clearInterval(playTimerRef.current);
    };
  }, [isPlaying, currentYear, stepSpeed, onYearChange]);

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseInt(e.target.value, 10);
    onYearChange(val);
  };

  const handleCustomYearSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseYearInput(customYearText);
    if (parsed !== null) {
      onYearChange(Math.max(-2999, Math.min(2026, parsed)));
      setCustomYearText('');
    }
  };

  return (
    <footer className="h-24 bg-charcoal-900 border-t border-gold/25 px-4 py-2 flex flex-col justify-between z-[200] select-none shadow-museum relative shrink-0">
      {/* Top row: Checkpoint Dots & Era markers */}
      <div className="flex items-center justify-between text-[11px] text-parchment-400 font-serif border-b border-charcoal-800 pb-1 overflow-x-auto no-scrollbar gap-2">
        <span className="text-[10px] text-gold/70 uppercase tracking-widest font-bold shrink-0">
          Checkpoints:
        </span>
        <div className="flex items-center space-x-1.5 md:space-x-3 shrink-0">
          {CHECKPOINT_YEARS.map(chk => {
            const isCurrent = Math.abs(currentYear - chk.astroYear) < 15;
            return (
              <button
                key={chk.astroYear}
                onClick={() => onYearChange(chk.astroYear)}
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

      {/* Main Slider & Playback Controls */}
      <div className="flex items-center space-x-4">
        {/* Play/Pause & Step Buttons */}
        <div className="flex items-center space-x-1">
          <button
            onClick={() => onYearChange(Math.max(-2999, currentYear - stepSpeed))}
            title="Step Backward (Left Arrow)"
            className="p-1.5 rounded bg-charcoal-800 hover:bg-charcoal-700 text-parchment-300 hover:text-gold transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            onClick={() => setIsPlaying(!isPlaying)}
            title={isPlaying ? 'Pause History (Space)' : 'Play History Automatically (Space)'}
            className={`p-2 rounded-lg transition-all ${
              isPlaying 
                ? 'bg-red-900 text-red-100 border border-red-500 shadow-glow-gold' 
                : 'bg-gold hover:bg-gold-light text-charcoal-950 font-bold shadow-glow-gold'
            }`}
          >
            {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
          </button>

          <button
            onClick={() => onYearChange(Math.min(2026, currentYear + stepSpeed))}
            title="Step Forward (Right Arrow)"
            className="p-1.5 rounded bg-charcoal-800 hover:bg-charcoal-700 text-parchment-300 hover:text-gold transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Step Speed Selector */}
        <div className="hidden sm:flex items-center space-x-1 text-xs text-parchment-300">
          <Zap className="w-3.5 h-3.5 text-gold/80" />
          <select
            value={stepSpeed}
            onChange={(e) => setStepSpeed(parseInt(e.target.value, 10))}
            className="bg-charcoal-800 border border-charcoal-700 rounded px-1.5 py-0.5 text-[11px] text-parchment-200 focus:outline-none focus:border-gold"
          >
            <option value={1}>1 yr / tick</option>
            <option value={5}>5 yrs / tick</option>
            <option value={10}>10 yrs / tick</option>
            <option value={25}>25 yrs / tick</option>
            <option value={50}>50 yrs / tick</option>
            <option value={100}>100 yrs / tick</option>
          </select>
        </div>

        {/* Interactive Slider */}
        <div className="flex-1 relative flex items-center">
          <input
            type="range"
            min={-2999}
            max={2026}
            step={1}
            value={currentYear}
            onChange={handleSliderChange}
            className="w-full h-2 bg-charcoal-800 rounded-lg appearance-none cursor-pointer accent-gold border border-charcoal-700"
          />
        </div>

        {/* Exact Year Direct Input Form */}
        <form onSubmit={handleCustomYearSubmit} className="flex items-center space-x-1 shrink-0">
          <div className="flex items-center bg-charcoal-950 border border-charcoal-700 rounded px-2 py-0.5 focus-within:border-gold">
            <Calendar className="w-3.5 h-3.5 text-parchment-400 mr-1.5" />
            <input
              type="text"
              value={customYearText}
              onChange={(e) => setCustomYearText(e.target.value)}
              placeholder="e.g. 44 BCE"
              className="bg-transparent border-none text-xs text-parchment-100 placeholder-parchment-500 w-20 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="px-2 py-1 rounded bg-charcoal-800 hover:bg-gold hover:text-charcoal-950 text-[11px] text-parchment-200 transition-colors font-serif"
          >
            Go
          </button>
        </form>

        {/* Current Year Badge on Timeline */}
        <div className="hidden md:flex items-center justify-center min-w-[95px] px-3 py-1 rounded bg-charcoal-950 border border-gold/40 text-gold font-serif font-black text-sm shadow">
          {astroToYearString(currentYear)}
        </div>
      </div>
    </footer>
  );
};
