import type { AutoField, Place, Stop, Transport, Trip } from '../types';
import { addDays, parseDate } from './format';
import { stopWeather, type StopWeather } from './weather';
import { estimateStay, estimateTransport, suggestTransport, type PriceSource, type TransportEstimate } from './estimate';

export const CATEGORIES = [
  { key: 'transport', label: 'Transport' },
  { key: 'accommodation', label: 'Overnatning' },
  { key: 'daily', label: 'Mad & dagligt' },
  { key: 'activities', label: 'Oplevelser' },
  { key: 'fixed', label: 'Faste udgifter' },
] as const;

export type CategoryKey = (typeof CATEGORIES)[number]['key'];

export interface StopCalc {
  /** Stoppet med de værdier der faktisk bruges (beregnede eller manuelle). */
  stop: Stop;
  index: number;
  arrival: Date;
  departure: Date;
  legKm: number;
  accommodation: number;
  daily: number;
  total: number;
  /** Hvad beregneren foreslår for hvert felt – vises som hjælpetekst. */
  estimate: Record<AutoField, number | Transport>;
  transportExplain: string;
  priceSource: PriceSource;
  /** Vejr og sæson i perioden – null hvis vi ikke har klimadata for stedet */
  weather: StopWeather | null;
  isAuto: (f: AutoField) => boolean;
}

export interface TripCalc {
  stops: StopCalc[];
  /** Turen med effektive værdier – bruges af kort og globus. */
  trip: Trip;
  ret: { transport: Transport; cost: number; km: number; explain: string; autoTransport: boolean; autoCost: boolean };
  startDate: Date;
  endDate: Date;
  days: number;
  nights: number;
  totalKm: number;
  returnKm: number;
  countries: string[];
  regions: string[];
  byCategory: Record<CategoryKey, number>;
  total: number;
  remaining: number;
  perDay: number;
}

export function calcTrip(trip: Trip): TripCalc {
  const style = trip.style ?? 'budget';
  const startDate = parseDate(trip.startDate);
  let cursor = startDate;
  let prev: Place = trip.home;
  let totalKm = 0;

  const byCategory: Record<CategoryKey, number> = { transport: 0, accommodation: 0, daily: 0, activities: 0, fixed: 0 };

  const stops: StopCalc[] = trip.stops.map((raw, index) => {
    const m = raw.manual ?? {};
    const isAuto = (f: AutoField) => !m[f];

    const sugTransport = suggestTransport(prev, raw);
    const transport = isAuto('transport') ? sugTransport : raw.transport;
    const tEst: TransportEstimate = estimateTransport(prev, raw, transport, style);
    const weather = stopWeather(raw.name, raw.country, cursor, raw.nights);
    const stay = estimateStay(raw, raw.nights, style, weather?.priceFactor ?? 1);

    const stop: Stop = {
      ...raw,
      transport,
      transportCost: isAuto('transportCost') ? tEst.cost : raw.transportCost,
      accommodationPerNight: isAuto('accommodationPerNight') ? stay.accommodationPerNight : raw.accommodationPerNight,
      dailySpend: isAuto('dailySpend') ? stay.dailySpend : raw.dailySpend,
      activitiesCost: isAuto('activitiesCost') ? stay.activitiesCost : raw.activitiesCost,
    };

    totalKm += tEst.km;
    prev = raw;

    const arrival = cursor;
    const departure = addDays(cursor, stop.nights);
    cursor = departure;

    const accommodation = stop.nights * stop.accommodationPerNight;
    const daily = stop.nights * stop.dailySpend;
    byCategory.transport += stop.transportCost;
    byCategory.accommodation += accommodation;
    byCategory.daily += daily;
    byCategory.activities += stop.activitiesCost;

    return {
      stop,
      index,
      arrival,
      departure,
      legKm: tEst.km,
      accommodation,
      daily,
      total: stop.transportCost + accommodation + daily + stop.activitiesCost,
      estimate: {
        transport: sugTransport,
        transportCost: tEst.cost,
        accommodationPerNight: stay.accommodationPerNight,
        dailySpend: stay.dailySpend,
        activitiesCost: stay.activitiesCost,
      },
      transportExplain: tEst.explain,
      priceSource: stay.source,
      weather,
      isAuto,
    };
  });

  // Hjemrejse
  const mr = trip.manualReturn ?? {};
  const retTransport: Transport = trip.stops.length ? (mr.transport ? trip.returnTransport : suggestTransport(prev, trip.home)) : 'fly';
  const retEst = trip.stops.length ? estimateTransport(prev, trip.home, retTransport, style) : { cost: 0, km: 0, explain: '' };
  const retCost = trip.stops.length ? (mr.cost ? trip.returnCost : retEst.cost) : 0;
  totalKm += retEst.km;
  byCategory.transport += retCost;
  byCategory.fixed = trip.fixedCosts.reduce((s, c) => s + c.amount, 0);

  const nights = trip.stops.reduce((s, x) => s + x.nights, 0);
  const total = Object.values(byCategory).reduce((s, v) => s + v, 0);
  const days = nights + (trip.stops.length ? 1 : 0);

  return {
    stops,
    trip: { ...trip, stops: stops.map((s) => s.stop), returnTransport: retTransport, returnCost: retCost },
    ret: { transport: retTransport, cost: retCost, km: retEst.km, explain: retEst.explain, autoTransport: !mr.transport, autoCost: !mr.cost },
    startDate,
    endDate: cursor,
    days,
    nights,
    totalKm,
    returnKm: retEst.km,
    countries: [...new Set(trip.stops.map((s) => s.country))],
    regions: [...new Set(trip.stops.map((s) => s.region))],
    byCategory,
    total,
    remaining: trip.budget - total,
    perDay: days ? total / days : 0,
  };
}
