import { HistoricalEra } from '../types';

/**
 * Astronomical Year Representation:
 * 1 CE  = 1
 * 1 BCE = 0
 * 2 BCE = -1
 * 331 BCE = -330
 * 500 BCE = -499
 */

export function astroToYearString(astroYear: number): string {
  if (astroYear > 0) {
    return `${astroYear} CE`;
  }
  const bceYear = 1 - astroYear;
  return `${bceYear} BCE`;
}

export function astroToShortString(astroYear: number): string {
  if (astroYear > 0) {
    return `${astroYear}`;
  }
  return `${1 - astroYear} BCE`;
}

export function parseYearInput(input: string): number | null {
  const trimmed = input.trim().toUpperCase();
  if (!trimmed) return null;

  const bceMatch = trimmed.match(/^(\d+)\s*(BCE|BC)$/);
  if (bceMatch) {
    const val = parseInt(bceMatch[1], 10);
    if (isNaN(val) || val <= 0) return null;
    return 1 - val; // 500 BCE -> -499
  }

  const ceMatch = trimmed.match(/^(\d+)\s*(CE|AD)?$/);
  if (ceMatch) {
    const val = parseInt(ceMatch[1], 10);
    if (isNaN(val)) return null;
    return val;
  }

  // Handle negative input directly (e.g. -500)
  if (/^-\d+$/.test(trimmed)) {
    const val = parseInt(trimmed, 10);
    return val;
  }

  return null;
}

export function getEraFromAstroYear(year: number): { era: HistoricalEra; label: string; periodLabel: string } {
  const bce = year <= 0 ? 1 - year : 0;
  
  if (year < -2999) {
    return { era: 'prehistoric', label: 'PREHISTORIC ERA', periodLabel: 'Bronze Age / Early Civilization' };
  }
  if (year < -499) {
    return { era: 'ancient', label: 'ANCIENT WORLD', periodLabel: 'Archaic Antiquity & Bronze Age Collapse' };
  }
  if (year < 284) {
    return { era: 'classical', label: 'CLASSICAL ANTIQUITY', periodLabel: year < 0 ? 'Hellenistic & Republican Rome' : 'High Roman & Han Golden Age' };
  }
  if (year < 600) {
    return { era: 'late_antiquity', label: 'LATE ANTIQUITY', periodLabel: 'Migration Period & Western Roman Collapse' };
  }
  if (year < 1453) {
    if (year < 1000) return { era: 'medieval', label: 'EARLY MIDDLE AGES', periodLabel: 'Carolingian, Tang & Abbasid Golden Age' };
    if (year < 1300) return { era: 'medieval', label: 'HIGH MIDDLE AGES', periodLabel: 'Crusades, Song China & Mongol Expansion' };
    return { era: 'medieval', label: 'LATE MIDDLE AGES', periodLabel: 'Pax Mongolica, Black Death & Renaissance Dawn' };
  }
  if (year < 1789) {
    return { era: 'early_modern', label: 'EARLY MODERN ERA', periodLabel: 'Age of Discovery, Gunpowder Empires & Enlightenment' };
  }
  if (year < 1914) {
    return { era: 'industrial', label: 'AGE OF REVOLUTIONS & INDUSTRY', periodLabel: 'Napoleonic Era, Industrialization & Imperialism' };
  }
  return { era: 'modern', label: 'CONTEMPORARY WORLD', periodLabel: year < 1946 ? 'World Wars & Total Conflict' : year < 1991 ? 'Cold War Era' : 'Globalized Modern World' };
}

export interface CheckpointYearEntry {
  astroYear: number;
  display: string;
  label: string;
  era: string;
  focusCoords?: [number, number];
  focusZoom?: number;
}

export const CHECKPOINT_YEARS: CheckpointYearEntry[] = [
  { astroYear: -2999, display: '3000 BCE', label: 'Early Bronze Age & Sumer', era: 'Ancient', focusCoords: [31.2, 44.5], focusZoom: 4.0 },
  { astroYear: -1499, display: '1500 BCE', label: 'New Kingdom Egypt & Shang', era: 'Ancient', focusCoords: [26.8, 32.0], focusZoom: 3.8 },
  { astroYear: -999, display: '1000 BCE', label: 'Iron Age & Zhou Dynasty', era: 'Ancient', focusCoords: [34.2, 68.0], focusZoom: 2.8 },
  { astroYear: -499, display: '500 BCE', label: 'Classical Antiquity Dawn', era: 'Classical', focusCoords: [36.0, 38.0], focusZoom: 3.4 },
  { astroYear: -330, display: '331 BCE', label: 'Alexander & Gaugamela', era: 'Classical', focusCoords: [36.36, 43.15], focusZoom: 4.2 },
  { astroYear: 1, display: '1 CE', label: 'Pax Romana & Han China', era: 'Classical', focusCoords: [41.9, 12.5], focusZoom: 3.5 },
  { astroYear: 476, display: '476 CE', label: 'Fall of Western Rome', era: 'Late Antiquity', focusCoords: [42.5, 13.5], focusZoom: 3.8 },
  { astroYear: 622, display: '622 CE', label: 'The Hijra & Arab Expansion', era: 'Early Medieval', focusCoords: [24.47, 39.61], focusZoom: 4.2 },
  { astroYear: 750, display: '750 CE', label: 'Abbasid & Tang Dynasties', era: 'Early Medieval', focusCoords: [33.3, 55.0], focusZoom: 3.2 },
  { astroYear: 1000, display: '1000 CE', label: 'Millennium Turn & Song Empire', era: 'High Medieval', focusCoords: [35.0, 48.0], focusZoom: 2.6 },
  { astroYear: 1200, display: '1200 CE', label: 'Mongol Rise & Crusades', era: 'High Medieval', focusCoords: [41.0, 62.0], focusZoom: 2.6 },
  { astroYear: 1453, display: '1453 CE', label: 'Fall of Constantinople', era: 'Late Medieval', focusCoords: [41.01, 28.98], focusZoom: 4.5 },
  { astroYear: 1500, display: '1500 CE', label: 'Age of Discovery & Safavids', era: 'Early Modern', focusCoords: [32.0, 22.0], focusZoom: 2.4 },
  { astroYear: 1600, display: '1600 CE', label: 'Gunpowder Empires & Tokugawa', era: 'Early Modern', focusCoords: [34.0, 62.0], focusZoom: 2.5 },
  { astroYear: 1700, display: '1700 CE', label: 'Qing, Russian & French Peaks', era: 'Early Modern', focusCoords: [45.0, 45.0], focusZoom: 2.4 },
  { astroYear: 1800, display: '1800 CE', label: 'Napoleonic Era & Industrial Rise', era: 'Industrial', focusCoords: [48.5, 10.0], focusZoom: 3.5 },
  { astroYear: 1900, display: '1900 CE', label: 'Imperial Height & Belle Époque', era: 'Industrial', focusCoords: [36.0, 24.0], focusZoom: 2.2 },
  { astroYear: 1945, display: '1945 CE', label: 'End of WWII & Cold War Dawn', era: 'Modern', focusCoords: [46.0, 18.0], focusZoom: 2.6 },
  { astroYear: 2000, display: '2000 CE', label: '21st Century Globalization', era: 'Modern', focusCoords: [28.0, 20.0], focusZoom: 2.0 },
];
