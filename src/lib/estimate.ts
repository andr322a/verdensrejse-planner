import type { Place, Transport, TravelStyle } from '../types';
import { CATALOG, REGION_DEFAULTS } from '../data/places';
import { COUNTRY_COSTS } from '../data/countries';
import { distanceKm } from './geo';

/** Hvor meget dyrere de forskellige rejsestile er end budget-backpacking. */
export const STYLES: Record<TravelStyle, { label: string; icon: string; desc: string; bed: number; day: number; flight: number; ground: number; activities: number }> = {
  budget: { label: 'Backpacker', icon: '🎒', desc: 'Hostels, street food, bus og lavprisfly', bed: 1, day: 1, flight: 1, ground: 1, activities: 1 },
  mellem: { label: 'Mellem', icon: '🏨', desc: 'Billige hoteller/eget værelse, restauranter af og til', bed: 2.2, day: 1.5, flight: 1.15, ground: 1.3, activities: 1.4 },
  komfort: { label: 'Komfort', icon: '✨', desc: 'Gode hoteller, restauranter, fly med bagage', bed: 4, day: 2.3, flight: 1.5, ground: 2, activities: 2 },
};

export type PriceSource = 'by' | 'land' | 'region';

export interface PlaceCost {
  bed: number;
  day: number;
  source: PriceSource;
}

/** Basispris (budget) for et sted: by-katalog → land → verdensdel. */
export function baseCost(p: Pick<Place, 'name' | 'country' | 'region'>): PlaceCost {
  const city = CATALOG.find((c) => c.name === p.name && c.country === p.country);
  if (city) return { bed: city.bed, day: city.day, source: 'by' };
  const country = COUNTRY_COSTS[p.country];
  if (country) return { ...country, source: 'land' };
  const reg = REGION_DEFAULTS[p.region] ?? REGION_DEFAULTS.Andet;
  return { ...reg, source: 'region' };
}

/** Fly: fast startpris + pris pr. km, justeret for hvor i verden man flyver. */
function flightRegionFactor(a: string, b: string): { factor: number; why: string } {
  if (a === b) {
    if (a === 'Asien') return { factor: 0.8, why: 'lavprisfly i Asien' };
    if (a === 'Europa') return { factor: 0.75, why: 'lavprisfly i Europa' };
    if (a === 'Nordamerika') return { factor: 0.9, why: 'indenrigsfly' };
    return { factor: 1, why: '' };
  }
  const pair = new Set([a, b]);
  if (pair.has('Afrika')) return { factor: 1.2, why: 'få ruter til/fra Afrika' };
  if (pair.has('Oceanien') && (pair.has('Sydamerika') || pair.has('Mellemamerika'))) return { factor: 1.15, why: 'lang rute over Stillehavet' };
  if (pair.has('Sydamerika') && !pair.has('Mellemamerika') && !pair.has('Nordamerika')) return { factor: 1.1, why: 'langdistance til Sydamerika' };
  return { factor: 1, why: '' };
}

/** Kr. pr. km for bus/tog i hver verdensdel (budget). */
const GROUND_RATE: Record<string, number> = {
  Asien: 0.2,
  Sydamerika: 0.35,
  Mellemamerika: 0.3,
  Afrika: 0.3,
  Mellemøsten: 0.35,
  Europa: 0.7,
  Oceanien: 0.6,
  Nordamerika: 0.5,
  Andet: 0.5,
};

const round50 = (n: number) => Math.max(50, Math.round(n / 50) * 50);
const round10 = (n: number) => Math.max(10, Math.round(n / 10) * 10);

export interface TransportEstimate {
  cost: number;
  km: number;
  explain: string;
}

export function estimateTransport(from: Place, to: Place, mode: Transport, style: TravelStyle): TransportEstimate {
  const km = distanceKm([from.lat, from.lng], [to.lat, to.lng]);
  const s = STYLES[style];
  if (mode === 'fly') {
    const { factor, why } = flightRegionFactor(from.region, to.region);
    const cost = round50((300 + 0.45 * km) * factor * s.flight);
    return { cost, km, explain: `Fly ${Math.round(km).toLocaleString('da-DK')} km${why ? ` · ${why}` : ''}` };
  }
  const rate = GROUND_RATE[to.region] ?? GROUND_RATE.Andet;
  const modeFactor = mode === 'baad' ? 1.5 : mode === 'bil' ? 2 : mode === 'tog' ? 1.2 : 1;
  const cost = round50(Math.max(60, km * rate * modeFactor) * s.ground);
  return { cost, km, explain: `${Math.round(km).toLocaleString('da-DK')} km à ca. ${(rate * modeFactor).toFixed(2).replace('.', ',')} kr./km` };
}

/** Foreslå transportform: kort afstand i samme verdensdel → bus/tog, ellers fly. */
export function suggestTransport(from: Place, to: Place): Transport {
  const km = distanceKm([from.lat, from.lng], [to.lat, to.lng]);
  if (from.region === to.region && km <= 750) {
    return to.region === 'Europa' ? 'tog' : 'bus';
  }
  return 'fly';
}

export interface StayEstimate {
  accommodationPerNight: number;
  dailySpend: number;
  activitiesCost: number;
  source: PriceSource;
}

/** seasonFactor: højsæson gør overnatning lidt dyrere, lavsæson lidt billigere (se lib/weather.ts). */
export function estimateStay(p: Place, nights: number, style: TravelStyle, seasonFactor = 1): StayEstimate {
  const base = baseCost(p);
  const s = STYLES[style];
  return {
    accommodationPerNight: round10(base.bed * s.bed * seasonFactor),
    dailySpend: round10(base.day * s.day),
    // Oplevelser: ca. 35 % af det daglige forbrug pr. dag
    activitiesCost: round50(base.day * 0.35 * nights * s.activities),
    source: base.source,
  };
}

/** Prisniveau i forhold til gennemsnittet – til en lille "billig/dyr"-markør. */
export function priceLevel(p: Place): 1 | 2 | 3 {
  const b = baseCost(p);
  const total = b.bed + b.day;
  if (total < 280) return 1;
  if (total < 480) return 2;
  return 3;
}

export const SOURCE_LABEL: Record<PriceSource, string> = {
  by: 'byens prisniveau',
  land: 'landets prisniveau',
  region: 'verdensdelens prisniveau',
};
