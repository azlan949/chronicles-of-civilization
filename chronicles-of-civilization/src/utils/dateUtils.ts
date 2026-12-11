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

export const CHECKPOINT_YEARS = [
  { astroYear: -499, display: '500 BCE', label: 'Classical Antiquity Dawn', era: 'Classical' },
  { astroYear: -330, display: '331 BCE', label: 'Alexander & Gaugamela', era: 'Classical' },
  { astroYear: 1, display: '1 CE', label: 'Pax Romana & Han China', era: 'Classical' },
  { astroYear: 476, display: '476 CE', label: 'Fall of Western Rome', era: 'Late Antiquity' },
  { astroYear: 622, display: '622 CE', label: 'The Hijra & Arab Expansion', era: 'Early Medieval' },
  { astroYear: 750, display: '750 CE', label: 'Abbasid & Tang Dynasties', era: 'Early Medieval' },
  { astroYear: 1000, display: '1000 CE', label: 'Millennium Turn & Song Empire', era: 'High Medieval' },
  { astroYear: 1200, display: '1200 CE', label: 'Mongol Rise & Crusades', era: 'High Medieval' },
  { astroYear: 1453, display: '1453 CE', label: 'Fall of Constantinople', era: 'Late Medieval' },
  { astroYear: 1500, display: '1500 CE', label: 'Age of Discovery & Safavids', era: 'Early Modern' },
  { astroYear: 1600, display: '1600 CE', label: 'Gunpowder Empires & Tokugawa', era: 'Early Modern' },
  { astroYear: 1700, display: '1700 CE', label: 'Qing, Russian & French Peaks', era: 'Early Modern' },
  { astroYear: 1800, display: '1800 CE', label: 'Napoleonic Era & Industrial Rise', era: 'Industrial' },
  { astroYear: 1900, display: '1900 CE', label: 'Imperial Height & Belle Époque', era: 'Industrial' },
  { astroYear: 1945, display: '1945 CE', label: 'End of WWII & Cold War Dawn', era: 'Modern' },
  { astroYear: 2000, display: '2000 CE', label: '21st Century Globalization', era: 'Modern' },
];
