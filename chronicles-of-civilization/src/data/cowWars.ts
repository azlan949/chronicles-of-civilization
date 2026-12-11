import cowWarsData from './wars.json';

export interface COWWarRecord {
	id: number;
	name: string;
	type: number;
	startYear: number;
	endYear: number;
	participants: string[];
	whereFoughtCode: number;
	initiatorCode: number;
	outcomeCode: number;
	battleDeaths: number;
	source: string;
}

export const COW_WARS: COWWarRecord[] = cowWarsData;