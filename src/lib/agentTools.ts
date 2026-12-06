import type Anthropic from '@anthropic-ai/sdk';
import type { Stop, Transport, TravelStyle, Trip } from '../types';
import { TRANSPORT_LABELS } from '../types';
import { CATALOG, guessRegion } from '../data/places';
import { calcTrip, CATEGORIES } from './calc';
import { baseCost } from './estimate';
import { uid } from './id';
import { climateFor, CLIMATE_COUNTRIES } from '../data/climate';
import { bestMonths, MONTHS_SHORT, RAIN_LABEL, SEASON_LABEL, weatherLine } from './weather';

/**
 * Værktøjer AI-assistenten kan bruge. Hver handler tager den nuværende tur og
 * returnerer en (evt.) ændret tur, et svar til modellen og en kort tekst til brugeren.
 */

const TRANSPORTS = Object.keys(TRANSPORT_LABELS) as Transport[];
const STYLES: TravelStyle[] = ['budget', 'mellem', 'komfort'];

export const AGENT_TOOLS: Anthropic.Tool[] = [
  {
    name: 'get_trip',
    description: 'Hent hele den nuværende tur: stop i rækkefølge med nætter, datoer, transport, priser og totaler.',
    input_schema: { type: 'object', properties: {} },
  },
  {
    name: 'search_places',
    description:
      'Søg efter en by eller et land. Returnerer kandidater med navn, land, verdensdel, koordinater og prisniveau. Brug den før add_stop, når byen ikke er en kendt storby, så du har koordinaterne.',
    input_schema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'By eller land, fx "Hoi An" eller "Peru"' },
      },
      required: ['query'],
    },
  },
  {
    name: 'add_stop',
    description:
      'Tilføj et stop til ruten. Priser for transport, overnatning, mad og oplevelser beregnes automatisk, så angiv dem ikke. Kendte byer findes ud fra navnet; ellers skal country, lat og lng med (fra search_places).',
    input_schema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Byens navn' },
        country: { type: 'string', description: 'Land på dansk, fx "Thailand"' },
        lat: { type: 'number' },
        lng: { type: 'number' },
        nights: { type: 'integer', minimum: 1, description: 'Antal nætter' },
        position: {
          type: 'integer',
          minimum: 1,
          description: 'Placering i ruten (1 = første stop). Udelad for at tilføje sidst.',
        },
        transport: { type: 'string', enum: TRANSPORTS, description: 'Transport TIL stoppet. Udelad for automatisk forslag.' },
        notes: { type: 'string', description: 'Kort note, fx oplevelser' },
      },
      required: ['name', 'nights'],
    },
  },
  {
    name: 'update_stop',
    description:
      'Ret et stop. Angiv kun felter der skal ændres. Pris-felter sættes kun, hvis brugeren har nævnt en konkret pris – ellers beregnes de automatisk.',
    input_schema: {
      type: 'object',
      properties: {
        stop: { type: 'string', description: 'Stoppets nummer i ruten (fx "3") eller navn' },
        nights: { type: 'integer', minimum: 1 },
        transport: { type: 'string', enum: TRANSPORTS },
        notes: { type: 'string' },
        transport_cost: { type: 'number', minimum: 0 },
        accommodation_per_night: { type: 'number', minimum: 0 },
        daily_spend: { type: 'number', minimum: 0 },
        activities_cost: { type: 'number', minimum: 0 },
      },
      required: ['stop'],
    },
  },
  {
    name: 'remove_stop',
    description: 'Fjern et stop fra ruten.',
    input_schema: {
      type: 'object',
      properties: { stop: { type: 'string', description: 'Stoppets nummer eller navn' } },
      required: ['stop'],
    },
  },
  {
    name: 'move_stop',
    description: 'Flyt et stop til en ny plads i ruten.',
    input_schema: {
      type: 'object',
      properties: {
        stop: { type: 'string', description: 'Stoppets nummer eller navn' },
        position: { type: 'integer', minimum: 1, description: 'Ny plads (1 = første)' },
      },
      required: ['stop', 'position'],
    },
  },
  {
    name: 'update_trip',
    description: 'Ret turens navn, afrejsedato, budget eller rejsestil.',
    input_schema: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        start_date: { type: 'string', description: 'Afrejsedato som ÅÅÅÅ-MM-DD' },
        budget: { type: 'number', minimum: 0, description: 'Samlet budget i kr.' },
        style: { type: 'string', enum: STYLES, description: 'budget = backpacker, mellem, komfort' },
      },
    },
  },
  {
    name: 'get_climate',
    description:
      'Hent vejr og sæson måned for måned for et stop, en by eller et land: temperatur, regn, høj-/lavsæson, advarsler (monsun, orkaner, hede) og bedste rejsetid. Brug den, når brugeren spørger om vejr eller vil undgå regntid, og før du foreslår at flytte stop af hensyn til vejret.',
    input_schema: {
      type: 'object',
      properties: {
        place: { type: 'string', description: 'Stoppets nummer eller navn, en by i kataloget eller et land på dansk, fx "3", "Hanoi" eller "Peru"' },
      },
      required: ['place'],
    },
  },
  {
    name: 'set_fixed_cost',
    description: 'Tilføj eller ret en fast udgift (fx forsikring, visum, udstyr). Beløb 0 fjerner udgiften.',
    input_schema: {
      type: 'object',
      properties: {
        label: { type: 'string' },
        amount: { type: 'number', minimum: 0 },
      },
      required: ['label', 'amount'],
    },
  },
];

const kr = (n: number) => `${Math.round(n).toLocaleString('da-DK')} kr`;
const d = (x: Date) => `${x.getDate()}/${x.getMonth() + 1}`;

/** Kompakt tekst-oversigt over turen til modellen. */
export function tripSummary(trip: Trip): string {
  const c = calcTrip(trip);
  const lines: string[] = [];
  lines.push(
    `Tur: "${trip.name}" · afrejse ${trip.startDate} · hjem ${d(c.endDate)}/${c.endDate.getFullYear()} · ${c.days} dage · rejsestil ${trip.style ?? 'budget'}`,
  );
  lines.push(
    `Budget ${kr(trip.budget)} · samlet pris ${kr(c.total)} · ${c.remaining >= 0 ? `${kr(c.remaining)} tilbage` : `${kr(-c.remaining)} OVER budget`} · ${kr(c.perDay)}/dag`,
  );
  lines.push(`Hjemby: ${trip.home.name}, ${trip.home.country}`);
  if (!c.stops.length) lines.push('Stop: (ingen endnu)');
  for (const s of c.stops) {
    const st = s.stop;
    lines.push(
      `${s.index + 1}. ${st.name}, ${st.country} (${st.region}) · ${st.nights} nætter ${d(s.arrival)}–${d(s.departure)} · ${st.transport} hertil ${Math.round(s.legKm)} km ${kr(st.transportCost)} · bolig ${kr(st.accommodationPerNight)}/nat · dagligt ${kr(st.dailySpend)}/dag · oplevelser ${kr(st.activitiesCost)} · i alt ${kr(s.total)}${s.weather ? ` · vejr: ${weatherLine(s.weather)}${s.weather.warnings.length ? ` · ADVARSEL: ${s.weather.warnings.join('; ')}` : ''}` : ''}${st.notes ? ` · note: ${st.notes}` : ''}`,
    );
  }
  if (c.stops.length) lines.push(`Hjemrejse: ${c.ret.transport} ${Math.round(c.ret.km)} km ${kr(c.ret.cost)}`);
  lines.push(`Faste udgifter: ${trip.fixedCosts.map((f) => `${f.label} ${kr(f.amount)}`).join(', ') || 'ingen'}`);
  lines.push(`Fordeling: ${CATEGORIES.map((k) => `${k.label} ${kr(c.byCategory[k.key])}`).join(', ')}`);
  return lines.join('\n');
}

export interface ToolOutcome {
  trip: Trip;
  result: string;
  isError?: boolean;
  /** Kort beskrivelse til brugeren, når turen blev ændret */
  action?: string;
}

class ToolError extends Error {}

const norm = (s: string) => s.toLocaleLowerCase('da').normalize('NFD').replace(/[̀-ͯ]/g, '').trim();

function findStop(trip: Trip, ref: unknown): number {
  const r = String(ref ?? '').trim();
  if (/^\d+$/.test(r)) {
    const i = Number(r) - 1;
    if (i >= 0 && i < trip.stops.length) return i;
    throw new ToolError(`Der er ikke et stop nummer ${r}. Turen har ${trip.stops.length} stop.`);
  }
  const i = trip.stops.findIndex((s) => norm(s.name) === norm(r));
  if (i >= 0) return i;
  const j = trip.stops.findIndex((s) => norm(s.name).includes(norm(r)));
  if (j >= 0 && r) return j;
  throw new ToolError(`Fandt ikke stoppet "${r}". Brug nummeret fra get_trip.`);
}

const num = (v: unknown, name: string, min = 0): number | undefined => {
  if (v === undefined || v === null) return undefined;
  const n = Number(v);
  if (!Number.isFinite(n) || n < min) throw new ToolError(`${name} skal være et tal ≥ ${min}.`);
  return n;
};

const transport = (v: unknown): Transport | undefined => {
  if (v === undefined || v === null) return undefined;
  if (!TRANSPORTS.includes(v as Transport)) throw new ToolError(`transport skal være en af: ${TRANSPORTS.join(', ')}`);
  return v as Transport;
};

const clampPos = (p: number | undefined, len: number) => (p === undefined ? len : Math.min(Math.max(1, Math.round(p)), len + 1) - 1);

async function searchPlaces(query: string): Promise<string> {
  const q = norm(query);
  const local = CATALOG.filter((p) => norm(p.name).includes(q) || norm(p.country).includes(q)).slice(0, 8);
  const out = local.map((p) => ({ name: p.name, country: p.country, region: p.region, lat: p.lat, lng: p.lng, kr_pr_nat: p.bed, kr_pr_dag: p.day, kilde: 'katalog' }));
  if (out.length < 3) {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=5&accept-language=da&q=${encodeURIComponent(query)}`,
      );
      if (res.ok) {
        const data: { name?: string; display_name: string; lat: string; lon: string; address?: { country?: string } }[] = await res.json();
        for (const r of data) {
          const lat = Number(r.lat);
          const lng = Number(r.lon);
          const region = guessRegion(lat, lng);
          const name = r.name || r.display_name.split(',')[0];
          const country = r.address?.country ?? '';
          const b = baseCost({ name, country, region });
          out.push({ name, country, region, lat, lng, kr_pr_nat: b.bed, kr_pr_dag: b.day, kilde: 'openstreetmap' });
        }
      }
    } catch {
      /* offline – brug kun kataloget */
    }
  }
  return out.length ? JSON.stringify(out) : `Ingen resultater for "${query}".`;
}

function climateText(trip: Trip, ref: string): string {
  const q = norm(ref);
  let name = '';
  let country = '';
  if (/^\d+$/.test(ref.trim())) {
    const st = trip.stops[findStop(trip, ref)];
    [name, country] = [st.name, st.country];
  } else {
    const st = trip.stops.find((x) => norm(x.name) === q);
    const cat = CATALOG.find((p) => norm(p.name) === q) ?? CATALOG.find((p) => norm(p.name).startsWith(q));
    const land = CLIMATE_COUNTRIES.find((c) => norm(c) === q);
    if (st) [name, country] = [st.name, st.country];
    else if (cat) [name, country] = [cat.name, cat.country];
    else if (land) [name, country] = ['', land];
    else throw new ToolError(`Har ingen klimadata for "${ref}". Prøv landets danske navn. Lande med data: ${CLIMATE_COUNTRIES.join(', ')}.`);
  }
  const c = climateFor(name, country);
  if (!c) throw new ToolError(`Har ingen klimadata for ${name || country}.`);
  const rows = MONTHS_SHORT.map(
    (m, i) => `${m}: ${c.temp[i]}° · ${RAIN_LABEL[c.rain[i]]} · ${SEASON_LABEL[c.season[i]]}${c.hazard?.months[i] ? ` · ${c.hazard.text}` : ''}`,
  );
  return [`Klima for ${name ? `${name}, ` : ''}${country} (dagtemperatur, groft skøn):`, ...rows, `Bedste tid: ${bestMonths(c) || 'ingen tydelig'}`].join('\n');
}

export async function runTool(name: string, rawInput: unknown, trip: Trip): Promise<ToolOutcome> {
  const input = (rawInput && typeof rawInput === 'object' ? rawInput : {}) as Record<string, unknown>;
  try {
    switch (name) {
      case 'get_trip':
        return { trip, result: tripSummary(trip) };

      case 'search_places': {
        if (typeof input.query !== 'string' || !input.query.trim()) throw new ToolError('query mangler.');
        return { trip, result: await searchPlaces(input.query) };
      }

      case 'add_stop': {
        if (typeof input.name !== 'string' || !input.name.trim()) throw new ToolError('name mangler.');
        const nights = num(input.nights, 'nights', 1) ?? 3;
        const cat = CATALOG.find((p) => norm(p.name) === norm(input.name as string)) ??
          CATALOG.find((p) => norm(p.name).startsWith(norm(input.name as string)));
        let place;
        if (cat && (input.lat === undefined || typeof input.country !== 'string' || norm(input.country) === norm(cat.country))) {
          place = { name: cat.name, country: cat.country, region: cat.region, lat: cat.lat, lng: cat.lng };
        } else {
          const lat = num(input.lat, 'lat', -90);
          const lng = num(input.lng, 'lng', -180);
          if (lat === undefined || lng === undefined || typeof input.country !== 'string') {
            throw new ToolError(`"${input.name}" er ikke i kataloget. Kald search_places først og send country, lat og lng med.`);
          }
          place = { name: input.name.trim(), country: input.country.trim(), region: guessRegion(lat, lng), lat, lng };
        }
        const t = transport(input.transport);
        const stop: Stop = {
          id: uid(),
          ...place,
          nights: Math.round(nights),
          transport: t ?? 'fly',
          transportCost: 0,
          accommodationPerNight: 0,
          dailySpend: 0,
          activitiesCost: 0,
          notes: typeof input.notes === 'string' ? input.notes : '',
          manual: t ? { transport: true } : {},
        };
        const pos = clampPos(num(input.position, 'position', 1), trip.stops.length);
        const stops = [...trip.stops];
        stops.splice(pos, 0, stop);
        const next = { ...trip, stops };
        return {
          trip: next,
          result: `Tilføjede ${stop.name} som stop ${pos + 1}.\n\n${tripSummary(next)}`,
          action: `➕ Tilføjede ${stop.name} (${stop.nights} nætter) som stop ${pos + 1}`,
        };
      }

      case 'update_stop': {
        const i = findStop(trip, input.stop);
        const s = trip.stops[i];
        const patch: Partial<Stop> = {};
        const manual = { ...s.manual };
        const changes: string[] = [];
        const n = num(input.nights, 'nights', 1);
        if (n !== undefined) { patch.nights = Math.round(n); changes.push(`${patch.nights} nætter`); }
        const t = transport(input.transport);
        if (t) { patch.transport = t; manual.transport = true; changes.push(TRANSPORT_LABELS[t]); }
        if (typeof input.notes === 'string') { patch.notes = input.notes; changes.push('note'); }
        const prices: [string, keyof Stop & ('transportCost' | 'accommodationPerNight' | 'dailySpend' | 'activitiesCost'), string][] = [
          ['transport_cost', 'transportCost', 'transportpris'],
          ['accommodation_per_night', 'accommodationPerNight', 'overnatning'],
          ['daily_spend', 'dailySpend', 'dagligt forbrug'],
          ['activities_cost', 'activitiesCost', 'oplevelser'],
        ];
        for (const [key, field, label] of prices) {
          const v = num(input[key], key);
          if (v !== undefined) { patch[field] = v; manual[field] = true; changes.push(`${label} ${kr(v)}`); }
        }
        if (!changes.length) throw new ToolError('Ingen felter at ændre.');
        const stops = trip.stops.map((x, k) => (k === i ? { ...x, ...patch, manual } : x));
        const next = { ...trip, stops };
        return {
          trip: next,
          result: `Opdaterede ${s.name}.\n\n${tripSummary(next)}`,
          action: `✏️ ${s.name}: ${changes.join(', ')}`,
        };
      }

      case 'remove_stop': {
        const i = findStop(trip, input.stop);
        const s = trip.stops[i];
        const next = { ...trip, stops: trip.stops.filter((_, k) => k !== i) };
        return { trip: next, result: `Fjernede ${s.name}.\n\n${tripSummary(next)}`, action: `➖ Fjernede ${s.name}` };
      }

      case 'move_stop': {
        const i = findStop(trip, input.stop);
        const to = clampPos(num(input.position, 'position', 1), trip.stops.length - 1);
        const stops = [...trip.stops];
        const [m] = stops.splice(i, 1);
        stops.splice(to, 0, m);
        const next = { ...trip, stops };
        return { trip: next, result: `Flyttede ${m.name} til plads ${to + 1}.\n\n${tripSummary(next)}`, action: `↕️ Flyttede ${m.name} til plads ${to + 1}` };
      }

      case 'update_trip': {
        const patch: Partial<Trip> = {};
        const changes: string[] = [];
        if (typeof input.name === 'string' && input.name.trim()) { patch.name = input.name.trim(); changes.push(`navn "${patch.name}"`); }
        if (input.start_date !== undefined) {
          if (typeof input.start_date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(input.start_date)) throw new ToolError('start_date skal være ÅÅÅÅ-MM-DD.');
          patch.startDate = input.start_date; changes.push(`afrejse ${input.start_date}`);
        }
        const b = num(input.budget, 'budget');
        if (b !== undefined) { patch.budget = b; changes.push(`budget ${kr(b)}`); }
        if (input.style !== undefined) {
          if (!STYLES.includes(input.style as TravelStyle)) throw new ToolError('style skal være budget, mellem eller komfort.');
          patch.style = input.style as TravelStyle; changes.push(`rejsestil ${input.style}`);
        }
        if (!changes.length) throw new ToolError('Ingen felter at ændre.');
        const next = { ...trip, ...patch };
        return { trip: next, result: `Opdaterede turen.\n\n${tripSummary(next)}`, action: `⚙️ Turen: ${changes.join(', ')}` };
      }

      case 'get_climate': {
        if (typeof input.place !== 'string' || !input.place.trim()) throw new ToolError('place mangler.');
        return { trip, result: climateText(trip, input.place) };
      }

      case 'set_fixed_cost': {
        if (typeof input.label !== 'string' || !input.label.trim()) throw new ToolError('label mangler.');
        const amount = num(input.amount, 'amount') ?? 0;
        const label = input.label.trim();
        const idx = trip.fixedCosts.findIndex((f) => norm(f.label).includes(norm(label)) || norm(label).includes(norm(f.label)));
        let fixedCosts = [...trip.fixedCosts];
        let action: string;
        if (amount === 0) {
          if (idx < 0) throw new ToolError(`Fandt ingen fast udgift "${label}".`);
          action = `➖ Fjernede udgiften ${fixedCosts[idx].label}`;
          fixedCosts.splice(idx, 1);
        } else if (idx >= 0) {
          action = `✏️ ${fixedCosts[idx].label}: ${kr(amount)}`;
          fixedCosts[idx] = { ...fixedCosts[idx], amount };
        } else {
          fixedCosts = [...fixedCosts, { id: uid(), label, amount }];
          action = `➕ Ny udgift: ${label} ${kr(amount)}`;
        }
        const next = { ...trip, fixedCosts };
        return { trip: next, result: `${action}\n\n${tripSummary(next)}`, action };
      }

      default:
        return { trip, result: `Ukendt værktøj: ${name}`, isError: true };
    }
  } catch (e) {
    if (e instanceof ToolError) return { trip, result: e.message, isError: true };
    throw e;
  }
}
