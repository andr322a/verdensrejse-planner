export type Transport = 'fly' | 'bus' | 'tog' | 'baad' | 'bil' | 'andet';

export const TRANSPORT_LABELS: Record<Transport, string> = {
  fly: '✈️ Fly',
  bus: '🚌 Bus',
  tog: '🚆 Tog',
  baad: '⛴️ Båd',
  bil: '🚗 Bil',
  andet: '🧭 Andet',
};

export interface Place {
  name: string;
  country: string;
  region: string;
  lat: number;
  lng: number;
}

export interface Stop extends Place {
  id: string;
  nights: number;
  /** Transport TIL dette stop (fra forrige stop eller hjemmet) */
  transport: Transport;
  transportCost: number;
  accommodationPerNight: number;
  dailySpend: number;
  activitiesCost: number;
  notes: string;
}

export interface FixedCost {
  id: string;
  label: string;
  amount: number;
}

export interface Trip {
  id: string;
  name: string;
  startDate: string; // YYYY-MM-DD
  budget: number;
  currency: 'DKK';
  home: Place;
  returnTransport: Transport;
  returnCost: number;
  stops: Stop[];
  fixedCosts: FixedCost[];
  createdAt: string;
  updatedAt: string;
}

export interface SavedState {
  version: 1;
  trips: Trip[];
  activeTripId: string | null;
}
