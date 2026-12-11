import cowWarLocationsData from './warLocations.json';

export interface COWWarLocationRecord {
  disputeId: number;
  incidentId: number;
  year: number;
  month: number;
  day: number;
  location: string | null;
  measuringPoint: string;
  latitude: number;
  longitude: number;
  precision: number;
  onset: number;
  source: string;
}

export const COW_WAR_LOCATIONS: COWWarLocationRecord[] = cowWarLocationsData;