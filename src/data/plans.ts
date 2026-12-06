import type { Stop, Trip } from '../types';
import { CATALOG } from './places';
import { HOME, defaultFixedCosts } from './sample';
import { uid } from '../lib/id';

/**
 * Standardplanerne fra regnearket (Tur 1, 2, 2B, 3 og 4). Afrejse 1. august 2027.
 * Hver blok svarer til en eller flere måneder i arket; nætterne fordeles på byerne efter andel,
 * så hver blok fylder præcis de dage, der er i månederne.
 */

const START = '2027-08-01';

type Block = { months: number; stops: [name: string, share: number, notes?: string][]; home?: boolean };

const GROUP = 'Grupperejse – ret priserne til pakkeprisen, når I kender den.';

// Genbrugte blokke
const INDONESIEN: Block = { months: 1, stops: [['Canggu, Bali', 0.4, 'Surf og strand.'], ['Ubud, Bali', 0.3, 'Rismarker og templer.'], ['Gili Trawangan', 0.3, 'Snorkling med skildpadder.']] };
const AUSTRALIEN: Block = { months: 2, stops: [['Cairns', 0.25, 'Great Barrier Reef.'], ['Brisbane', 0.2], ['Sydney', 0.3], ['Melbourne', 0.25, 'Great Ocean Road.']] };
const NZ_GALAPAGOS: Block = { months: 1, stops: [['Auckland', 0.25], ['Queenstown', 0.35, 'Bungee + Milford Sound.'], ['Galápagos', 0.4, 'Bådtur mellem øerne.']] };
const GALAPAGOS_NZ: Block = { months: 1, stops: [['Galápagos', 0.4, 'Bådtur mellem øerne.'], ['Auckland', 0.25], ['Queenstown', 0.35, 'Bungee + Milford Sound.']] };
const FILIPPINERNE: Block = { months: 1, stops: [['Manila', 0.15], ['El Nido', 0.45, 'Ø-hop i Bacuit Bay.'], ['Siargao', 0.4, 'Surf.']] };
const VIETNAM: Block = { months: 1, stops: [['Hanoi', 0.35, 'Ha Long Bay.'], ['Hoi An', 0.3], ['Ho Chi Minh-byen', 0.35]] };
const THAILAND: Block = { months: 1, stops: [['Bangkok', 0.25], ['Chiang Mai', 0.35], ['Krabi', 0.4]] };
const SRI_LANKA: Block = { months: 1, stops: [['Colombo', 0.12], ['Kandy', 0.25], ['Ella', 0.25, 'Togturen fra Kandy.'], ['Mirissa', 0.38, 'Hvaler og strand.']] };
const MELLEMAMERIKA: Block = {
  months: 2,
  stops: [
    ['San José', 0.1],
    ['La Fortuna', 0.15, 'Vulkanen Arenal.'],
    ['Puerto Viejo', 0.15],
    ['Antigua', 0.17],
    ['Lake Atitlán', 0.18],
    ['Caye Caulker', 0.25, 'Dykning ved Blue Hole.'],
  ],
};
const VIETNAM_THAILAND_SRILANKA: Block = {
  months: 2,
  stops: [
    ['Hanoi', 0.12, 'Ha Long Bay.'],
    ['Hoi An', 0.1],
    ['Ho Chi Minh-byen', 0.1],
    ['Bangkok', 0.1],
    ['Chiang Mai', 0.12],
    ['Krabi', 0.14],
    ['Colombo', 0.05],
    ['Kandy', 0.09],
    ['Ella', 0.08],
    ['Mirissa', 0.1],
  ],
};
/** Sydamerika fra nord mod syd (når man kommer fra Asien eller Mellemamerika) */
const SYDAMERIKA_NS: Block = {
  months: 3,
  stops: [
    ['Lima', 0.08, GROUP],
    ['Cusco', 0.17, 'Machu Picchu.'],
    ['La Paz', 0.08],
    ['Uyuni', 0.07, 'Saltsletten.'],
    ['Santiago', 0.1],
    ['El Calafate', 0.12, 'Perito Moreno-gletsjeren.'],
    ['Buenos Aires', 0.15],
    ['Rio de Janeiro', 0.23],
  ],
};
/** Samme grupperejse fra syd mod nord (når man starter hjemmefra) */
const SYDAMERIKA_SN: Block = {
  months: 3,
  stops: [
    ['Rio de Janeiro', 0.23, GROUP],
    ['Buenos Aires', 0.15],
    ['El Calafate', 0.12, 'Perito Moreno-gletsjeren.'],
    ['Santiago', 0.1],
    ['Uyuni', 0.07, 'Saltsletten.'],
    ['La Paz', 0.08],
    ['Cusco', 0.17, 'Machu Picchu.'],
    ['Lima', 0.08],
  ],
};

const PLANS: { name: string; blocks: Block[] }[] = [
  {
    name: 'Tur 1 – Asien, Japan og Sydamerika',
    blocks: [INDONESIEN, AUSTRALIEN, NZ_GALAPAGOS, FILIPPINERNE, VIETNAM_THAILAND_SRILANKA, { months: 1, stops: [['Tokyo', 0.4], ['Kyoto', 0.33], ['Osaka', 0.27]] }, SYDAMERIKA_NS],
  },
  {
    name: 'Tur 2 – Mellemamerika og Sydamerika',
    blocks: [INDONESIEN, AUSTRALIEN, NZ_GALAPAGOS, MELLEMAMERIKA, SYDAMERIKA_NS],
  },
  {
    name: 'Tur 2B – med sommerferie hjemme',
    blocks: [
      INDONESIEN,
      AUSTRALIEN,
      NZ_GALAPAGOS,
      MELLEMAMERIKA,
      SYDAMERIKA_NS,
      { months: 3, home: true, stops: [['København', 1, 'Hjemme og holde sommerferie.']] },
      { months: 1, stops: [['Marrakech', 0.5, 'Marokko eller Tanzania – eller begge.'], ['Zanzibar', 0.5]] },
      SRI_LANKA,
      THAILAND,
      VIETNAM,
      FILIPPINERNE,
      { months: 1, stops: [['Tahiti (Papeete)', 0.3], ['Moorea', 0.35], ['Bora Bora', 0.35]] },
    ],
  },
  {
    name: 'Tur 3 – Sydamerika først',
    blocks: [SYDAMERIKA_SN, GALAPAGOS_NZ, SRI_LANKA, VIETNAM, FILIPPINERNE, INDONESIEN, AUSTRALIEN],
  },
  {
    name: 'Tur 4 – kort tur (4 måneder)',
    blocks: [INDONESIEN, AUSTRALIEN, NZ_GALAPAGOS],
  },
];

function daysInMonths(year: number, month: number, count: number) {
  let days = 0;
  for (let i = 0; i < count; i++) days += new Date(year, month + i + 1, 0).getDate();
  return days;
}

function buildStops(blocks: Block[]): Stop[] {
  const [y, m] = START.split('-').map(Number);
  let month = m - 1;
  const stops: Stop[] = [];
  for (const b of blocks) {
    const days = daysInMonths(y, month, b.months);
    month += b.months;
    let used = 0;
    b.stops.forEach(([name, share, notes], i) => {
      const nights = i === b.stops.length - 1 ? days - used : Math.round(days * share);
      used += nights;
      const p = CATALOG.find((c) => c.name === name);
      if (!p) throw new Error(`Ukendt by i planerne: ${name}`);
      stops.push({
        id: uid(),
        name: p.name,
        country: p.country,
        region: p.region,
        lat: p.lat,
        lng: p.lng,
        nights,
        transport: 'fly',
        transportCost: 0,
        accommodationPerNight: p.bed,
        dailySpend: p.day,
        activitiesCost: 0,
        notes: notes ?? '',
        // Hjemme: ingen udgifter til bolig, mad eller oplevelser. Alt andet beregnes automatisk.
        manual: b.home ? { accommodationPerNight: true, dailySpend: true, activitiesCost: true } : {},
        ...(b.home ? { accommodationPerNight: 0, dailySpend: 0 } : {}),
      });
    });
  }
  return stops;
}

/** Navnene bruges til at se, om planerne allerede er tilføjet. */
export const PLAN_NAMES = PLANS.map((p) => p.name);

export function createDefaultPlans(): Trip[] {
  const now = new Date().toISOString();
  return PLANS.map((p) => ({
    id: uid(),
    name: p.name,
    startDate: START,
    budget: 200000,
    currency: 'DKK',
    home: HOME,
    style: 'budget',
    returnTransport: 'fly',
    returnCost: 0,
    manualReturn: {},
    stops: buildStops(p.blocks),
    fixedCosts: defaultFixedCosts(),
    createdAt: now,
    updatedAt: now,
  }));
}
