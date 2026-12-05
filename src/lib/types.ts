export interface Flight {
  id: string;
  callsign: string;
  origin: string;
  destination: string;
}

export type GlobeMode = 'globe3d' | 'routes' | 'flat';

export type FlightStatus =
  | 'scheduled'
  | 'airborne'
  | 'landed'
  | 'delayed'
  | 'cancelled';

export interface Filters {
  from: string;
  to: string;
  query: string;
  airline: string;
  status: FlightStatus | 'all';
}

export const defaultFilters: Filters = {
  from: '',
  to: '',
  query: '',
  airline: 'all',
  status: 'all',
};
