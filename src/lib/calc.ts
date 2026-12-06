import type { Stop, Trip } from '../types';
import { addDays, parseDate } from './format';
import { distanceKm } from './geo';

export const CATEGORIES = [
  { key: 'transport', label: 'Transport' },
  { key: 'accommodation', label: 'Overnatning' },
  { key: 'daily', label: 'Mad & dagligt' },
  { key: 'activities', label: 'Oplevelser' },
  { key: 'fixed', label: 'Faste udgifter' },
] as const;

export type CategoryKey = (typeof CATEGORIES)[number]['key'];

export interface StopCalc {
  stop: Stop;
  index: number;
  arrival: Date;
  departure: Date;
  legKm: number;
  accommodation: number;
  daily: number;
  total: number;
}

export interface TripCalc {
  stops: StopCalc[];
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
  const startDate = parseDate(trip.startDate);
  let cursor = startDate;
  let prev: [number, number] = [trip.home.lat, trip.home.lng];
  let totalKm = 0;

  const byCategory: Record<CategoryKey, number> = {
    transport: 0,
    accommodation: 0,
    daily: 0,
    activities: 0,
    fixed: 0,
  };

  const stops: StopCalc[] = trip.stops.map((stop, index) => {
    const here: [number, number] = [stop.lat, stop.lng];
    const legKm = distanceKm(prev, here);
    totalKm += legKm;
    prev = here;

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
      legKm,
      accommodation,
      daily,
      total: stop.transportCost + accommodation + daily + stop.activitiesCost,
    };
  });

  const returnKm = trip.stops.length ? distanceKm(prev, [trip.home.lat, trip.home.lng]) : 0;
  totalKm += returnKm;
  if (trip.stops.length) byCategory.transport += trip.returnCost;
  byCategory.fixed = trip.fixedCosts.reduce((s, c) => s + c.amount, 0);

  const nights = trip.stops.reduce((s, x) => s + x.nights, 0);
  const total = Object.values(byCategory).reduce((s, v) => s + v, 0);
  const days = nights + (trip.stops.length ? 1 : 0);

  return {
    stops,
    startDate,
    endDate: cursor,
    days,
    nights,
    totalKm,
    returnKm,
    countries: [...new Set(trip.stops.map((s) => s.country))],
    regions: [...new Set(trip.stops.map((s) => s.region))],
    byCategory,
    total,
    remaining: trip.budget - total,
    perDay: days ? total / days : 0,
  };
}
