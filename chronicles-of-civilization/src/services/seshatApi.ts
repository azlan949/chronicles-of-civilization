type JsonRecord = Record<string, unknown>;
type Position = [number, number];

type SeshatGeometry =
  | { type: 'Polygon'; coordinates: Position[][] }
  | { type: 'MultiPolygon'; coordinates: Position[][][] };

export interface SeshatPolityRecord {
  id: number;
  name: string;
  long_name: string | null;
  start_year: number | null;
  end_year: number | null;
  general_description: string | null;
  home_nga: {
    name: string | null;
    latitude: number | null;
    longitude: number | null;
  } | null;
}

export interface SeshatTerritoryRecord {
  id: number;
  name: string;
  geom: SeshatGeometry;
  start_year: number | null;
  end_year: number | null;
  wikipedia_name: string | null;
  area: number | null;
  colour: string | null;
}

interface ApiPage {
  count: number;
  results: unknown[];
}

const API_BASE = '/seshat-api';
const PAGE_SIZE = 100;
let polityRecordsPromise: Promise<SeshatPolityRecord[]> | null = null;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requiredNumber(value: unknown, field: string): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(parsed)) {
    throw new Error(`Seshat API returned an invalid ${field}.`);
  }
  return parsed;
}

function optionalNumber(value: unknown, field: string): number | null {
  if (value === null || value === undefined || value === '') return null;
  return requiredNumber(value, field);
}

function optionalString(value: unknown, field: string): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') {
    throw new Error(`Seshat API returned an invalid ${field}.`);
  }
  return value;
}

async function fetchPage(endpoint: string, page: number): Promise<ApiPage> {
  const url = new URL(`${API_BASE}/${endpoint}`, window.location.origin);
  url.searchParams.set('page_size', String(PAGE_SIZE));
  url.searchParams.set('page', String(page));

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Seshat API request failed (${response.status} ${response.statusText}).`);
  }

  const payload: unknown = await response.json();
  if (!isRecord(payload) || !Array.isArray(payload.results)) {
    throw new Error('Seshat API returned an invalid page.');
  }

  return {
    count: requiredNumber(payload.count, 'record count'),
    results: payload.results
  };
}

async function fetchAllPages(endpoint: string): Promise<unknown[]> {
  const firstPage = await fetchPage(endpoint, 1);
  const pageCount = Math.ceil(firstPage.count / PAGE_SIZE);
  if (pageCount <= 1) return firstPage.results;

  const remainingPages = await Promise.all(
    Array.from({ length: pageCount - 1 }, (_, index) => fetchPage(endpoint, index + 2))
  );
  return firstPage.results.concat(...remainingPages.map(page => page.results));
}

function toPolityRecord(value: unknown): SeshatPolityRecord {
  if (!isRecord(value) || typeof value.name !== 'string') {
    throw new Error('Seshat API returned an invalid polity record.');
  }

  const homeNga = isRecord(value.home_nga) ? value.home_nga : null;
  return {
    id: requiredNumber(value.id, 'polity ID'),
    name: value.name,
    long_name: optionalString(value.long_name, 'polity long name'),
    start_year: optionalNumber(value.start_year, 'polity start year'),
    end_year: optionalNumber(value.end_year, 'polity end year'),
    general_description: optionalString(value.general_description, 'polity description'),
    home_nga: homeNga
      ? {
          name: optionalString(homeNga.name, 'NGA name'),
          latitude: optionalNumber(homeNga.latitude, 'NGA latitude'),
          longitude: optionalNumber(homeNga.longitude, 'NGA longitude')
        }
      : null
  };
}

function toPosition(value: unknown): Position {
  if (!Array.isArray(value) || value.length < 2) {
    throw new Error('Seshat API returned an invalid territory coordinate.');
  }
  return [
    requiredNumber(value[0], 'territory longitude'),
    requiredNumber(value[1], 'territory latitude')
  ];
}

function toRing(value: unknown): Position[] {
  if (!Array.isArray(value)) {
    throw new Error('Seshat API returned an invalid territory ring.');
  }
  return value.map(toPosition);
}

function toPolygon(value: unknown): Position[][] {
  if (!Array.isArray(value)) {
    throw new Error('Seshat API returned invalid territory polygon coordinates.');
  }
  return value.map(toRing);
}

function toGeometry(value: unknown): SeshatGeometry {
  if (!isRecord(value) || !Array.isArray(value.coordinates)) {
    throw new Error('Seshat API returned invalid territory geometry.');
  }

  if (value.type === 'Polygon') {
    return { type: 'Polygon', coordinates: toPolygon(value.coordinates) };
  }
  if (value.type === 'MultiPolygon') {
    return {
      type: 'MultiPolygon',
      coordinates: value.coordinates.map(toPolygon)
    };
  }
  throw new Error('Seshat API returned an unsupported territory geometry.');
}

function toTerritoryRecord(value: unknown): SeshatTerritoryRecord {
  if (!isRecord(value) || typeof value.name !== 'string') {
    throw new Error('Seshat API returned an invalid territory record.');
  }

  return {
    id: requiredNumber(value.id, 'territory ID'),
    name: value.name,
    geom: toGeometry(value.geom),
    start_year: optionalNumber(value.start_year, 'territory start year'),
    end_year: optionalNumber(value.end_year, 'territory end year'),
    wikipedia_name: optionalString(value.wikipedia_name, 'territory Wikipedia name'),
    area: optionalNumber(value.area, 'territory area'),
    colour: optionalString(value.colour, 'territory colour')
  };
}

function loadPolityRecords(): Promise<SeshatPolityRecord[]> {
  if (!polityRecordsPromise) {
    polityRecordsPromise = fetchAllPages('core/polities/').then(records =>
      records.map(toPolityRecord)
    ).catch(error => {
      polityRecordsPromise = null;
      throw error;
    });
  }
  return polityRecordsPromise;
}

export async function getSeshatPolitiesForYear(year: number): Promise<SeshatPolityRecord[]> {
  const records = await loadPolityRecords();
  return records.filter(polity =>
    (polity.start_year === null || polity.start_year <= year) &&
    (polity.end_year === null || polity.end_year >= year)
  );
}

export async function getSeshatTerritoriesForYear(year: number): Promise<SeshatTerritoryRecord[]> {
  const params = new URLSearchParams({
    'start_year__lte': String(year),
    'end_year__gte': String(year)
  });
  const records = await fetchAllPages(`core/cliopatria-shapefiles/?${params}`);
  return records.map(toTerritoryRecord);
}
