export type Transport = 'fly' | 'bus' | 'tog' | 'baad' | 'bil' | 'andet';

export const TRANSPORT_LABELS: Record<Transport, string> = {
  fly: '✈️ Fly',
  bus: '🚌 Bus',
  tog: '🚆 Tog',
  baad: '⛴️ Båd',
  bil: '🚗 Bil',
  andet: '🧭 Andet',
};

export type TravelStyle = 'budget' | 'mellem' | 'komfort';

/** Felter der kan beregnes automatisk. Står et felt som manuelt, bruges brugerens eget tal. */
export type AutoField = 'transport' | 'transportCost' | 'accommodationPerNight' | 'dailySpend' | 'activitiesCost';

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
  /** Felter brugeren selv har sat. Alle andre beregnes ud fra sted, afstand og rejsestil. */
  manual?: Partial<Record<AutoField, boolean>>;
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
  style: TravelStyle;
  returnTransport: Transport;
  returnCost: number;
  manualReturn?: { transport?: boolean; cost?: boolean };
  stops: Stop[];
  fixedCosts: FixedCost[];
  createdAt: string;
  updatedAt: string;
}

export interface SavedState {
  version: 1;
  trips: Trip[];
  activeTripId: string | null;
  /** Sat når standardplanerne (Tur 1–4) er lagt ind, så de kun tilføjes én gang */
  plansAdded?: boolean;
}
