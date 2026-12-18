import { useCallback, useEffect, useRef, useState } from 'react';

export interface HistoricalClockControls {
  isPlaying: boolean;
  setIsPlaying: React.Dispatch<React.SetStateAction<boolean>>;
  speedYps: number;
  setSpeedYps: (speed: number) => void;
  isRangePlayback: boolean;
  startRangePlayback: (startYear: number, endYear: number, onComplete?: () => void) => void;
  stopPlayback: () => void;
  stepBy: (deltaYears: number) => void;
}

/**
 * Centralized requestAnimationFrame historical time engine.
 * Replaces fragmented setInterval loops across timeline and empire-lifespan playback
 * with one delta-time accumulated clock updating year transitions smoothly.
 */
export function useSynchronizedHistoricalClock(
  currentYear: number,
  onYearChange: (year: number) => void,
  minYear = -3400,
  maxYear = 2024
): HistoricalClockControls {
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedYps, setSpeedYps] = useState<number>(10);
  const [isRangePlayback, setIsRangePlayback] = useState(false);

  const yearRef = useRef(currentYear);
  yearRef.current = currentYear;
  const speedRef = useRef(speedYps);
  speedRef.current = speedYps;
  const onYearChangeRef = useRef(onYearChange);
  onYearChangeRef.current = onYearChange;

  const fractionalAccumRef = useRef(0);
  const rangeEndRef = useRef<number | null>(null);
  const rangeCallbackRef = useRef<(() => void) | undefined>(undefined);

  const stopPlayback = useCallback(() => {
    setIsPlaying(false);
    setIsRangePlayback(false);
    rangeEndRef.current = null;
    rangeCallbackRef.current = undefined;
    fractionalAccumRef.current = 0;
  }, []);

  const stepBy = useCallback(
    (deltaYears: number) => {
      const next = Math.max(minYear, Math.min(maxYear, yearRef.current + deltaYears));
      onYearChangeRef.current(next);
    },
    [minYear, maxYear]
  );

  const startRangePlayback = useCallback(
    (startYear: number, endYear: number, onComplete?: () => void) => {
      const clampedStart = Math.max(minYear, Math.min(maxYear, startYear));
      const clampedEnd = Math.max(clampedStart, Math.min(maxYear, endYear));
      const span = Math.max(10, clampedEnd - clampedStart);
      // Pace empire lifespan comfortably over ~18 seconds
      const autoSpeed = Math.max(3, Math.min(120, Math.round(span / 18)));
      setSpeedYps(autoSpeed);
      speedRef.current = autoSpeed;
      rangeEndRef.current = clampedEnd;
      rangeCallbackRef.current = onComplete;
      fractionalAccumRef.current = 0;
      onYearChangeRef.current(clampedStart);
      setIsRangePlayback(true);
      setIsPlaying(true);
    },
    [minYear, maxYear]
  );

  useEffect(() => {
    if (!isPlaying) return;

    let rafId = 0;
    let lastTs = performance.now();

    const stepFrame = (now: number) => {
      const dtSec = Math.min(0.1, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      fractionalAccumRef.current += dtSec * speedRef.current;

      if (fractionalAccumRef.current >= 1) {
        const wholeYears = Math.floor(fractionalAccumRef.current);
        fractionalAccumRef.current -= wholeYears;
        const limit = rangeEndRef.current !== null ? Math.min(maxYear, rangeEndRef.current) : maxYear;
        const nextYear = yearRef.current + wholeYears;

        if (nextYear >= limit) {
          onYearChangeRef.current(limit);
          const cb = rangeCallbackRef.current;
          stopPlayback();
          cb?.();
          return;
        }
        onYearChangeRef.current(nextYear);
      }

      rafId = requestAnimationFrame(stepFrame);
    };

    rafId = requestAnimationFrame(stepFrame);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, maxYear, stopPlayback]);

  return {
    isPlaying,
    setIsPlaying: (val) => {
      setIsPlaying((prev) => {
        const next = typeof val === 'function' ? val(prev) : val;
        if (!next) {
          setIsRangePlayback(false);
          rangeEndRef.current = null;
          fractionalAccumRef.current = 0;
        }
        return next;
      });
    },
    speedYps,
    setSpeedYps,
    isRangePlayback,
    startRangePlayback,
    stopPlayback,
    stepBy,
  };
}
