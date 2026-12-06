import type { Stop, Transport, Trip } from '../types';
import { CATALOG } from './places';
import { uid } from '../lib/id';

/**
 * Eksempel-stop: transportform og oplevelser er valgt med vilje (manuelle),
 * mens priser for transport, overnatning og mad beregnes automatisk.
 */
function stop(name: string, nights: number, transport: Transport, activitiesCost: number, notes = ''): Stop {
  const p = CATALOG.find((c) => c.name === name);
  if (!p) throw new Error(`Ukendt by i eksempel: ${name}`);
  return {
    id: uid(),
    name: p.name,
    country: p.country,
    region: p.region,
    lat: p.lat,
    lng: p.lng,
    nights,
    transport,
    transportCost: 0,
    accommodationPerNight: p.bed,
    dailySpend: p.day,
    activitiesCost,
    notes,
    manual: { transport: true, activitiesCost: true },
  };
}

export const HOME = { name: 'København', country: 'Danmark', region: 'Europa', lat: 55.676, lng: 12.568 };

export function defaultFixedCosts() {
  return [
    { id: uid(), label: 'Rejseforsikring (hele turen)', amount: 9000 },
    { id: uid(), label: 'Vaccinationer', amount: 3000 },
    { id: uid(), label: 'Udstyr (rygsæk, sko m.m.)', amount: 4000 },
    { id: uid(), label: 'Visum', amount: 2500 },
  ];
}

export function createSampleTrip(): Trip {
  const now = new Date().toISOString();
  return {
    id: uid(),
    name: 'Eksempel: Jorden rundt 2027',
    startDate: '2027-01-15',
    budget: 150000,
    currency: 'DKK',
    home: HOME,
    style: 'budget',
    returnTransport: 'fly',
    returnCost: 0,
    stops: [
      stop('Bangkok', 5, 'fly', 600, 'Khao San Road, templer og street food.'),
      stop('Chiang Mai', 6, 'tog', 900, 'Nattog fra Bangkok. Kokkeskole + elefant-reservat.'),
      stop('Luang Prabang', 4, 'baad', 500, 'Slow boat ned ad Mekong (2 dage).'),
      stop('Hanoi', 4, 'fly', 1200, 'Ha Long Bay-tur.'),
      stop('Hoi An', 5, 'tog', 400),
      stop('Ho Chi Minh-byen', 3, 'fly', 300),
      stop('Canggu, Bali', 10, 'fly', 1000, 'Surfkursus.'),
      stop('Sydney', 7, 'fly', 800),
      stop('Melbourne', 5, 'fly', 1500, 'Great Ocean Road.'),
      stop('Auckland', 4, 'fly', 300),
      stop('Queenstown', 6, 'bus', 2500, 'Bungee + Milford Sound.'),
      stop('Santiago', 4, 'fly', 300),
      stop('Cusco', 7, 'fly', 2500, 'Machu Picchu – book billetter i god tid!'),
      stop('Mexico City', 6, 'fly', 500),
      stop('Tulum', 6, 'bus', 700, 'Cenoter og ruiner.'),
      stop('New York', 5, 'fly', 900),
    ],
    fixedCosts: defaultFixedCosts(),
    createdAt: now,
    updatedAt: now,
  };
}

export function createEmptyTrip(name = 'Ny tur'): Trip {
  const now = new Date().toISOString();
  return {
    id: uid(),
    name,
    startDate: '2027-01-15',
    budget: 120000,
    currency: 'DKK',
    home: HOME,
    style: 'budget',
    returnTransport: 'fly',
    returnCost: 0,
    stops: [],
    fixedCosts: defaultFixedCosts(),
    createdAt: now,
    updatedAt: now,
  };
}
