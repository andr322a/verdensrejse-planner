import type { AutoField, Place, Stop, Transport, TravelStyle, Trip } from '../types';
import { TRANSPORT_LABELS } from '../types';
import { uid } from './id';

/**
 * Del-link: hele turen pakkes ind i linkets #-del (komprimeret JSON, base64url).
 * Alt efter # bliver i browseren og sendes aldrig til nogen server.
 */

export const SHARE_PREFIX = '#tur=';
const AUTO_FIELDS: AutoField[] = ['transport', 'transportCost', 'accommodationPerNight', 'dailySpend', 'activitiesCost'];
const FIELD_KEY: Record<AutoField, string> = { transport: 't', transportCost: 'tc', accommodationPerNight: 'a', dailySpend: 'd', activitiesCost: 'x' };

// ---- base64url + komprimering ----

function toB64url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64url(s: string): Uint8Array {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Response(new Blob([bytes]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}

const canCompress = typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';

// ---- kompakt format ----

/** Kun det der skal til for at genskabe turen: beregnede priser udelades, de regnes ud igen. */
function pack(trip: Trip) {
  const place = (p: Place) => [p.name, p.country, p.region, +p.lat.toFixed(3), +p.lng.toFixed(3)];
  return {
    v: 1,
    n: trip.name,
    sd: trip.startDate,
    b: trip.budget,
    st: trip.style ?? 'budget',
    h: place(trip.home),
    rt: trip.manualReturn?.transport ? trip.returnTransport : undefined,
    rc: trip.manualReturn?.cost ? trip.returnCost : undefined,
    s: trip.stops.map((s) => {
      const m: Record<string, string | number> = {};
      for (const f of AUTO_FIELDS) if (s.manual?.[f]) m[FIELD_KEY[f]] = s[f];
      return [...place(s), s.nights, s.notes || '', m];
    }),
    f: trip.fixedCosts.map((c) => [c.label, c.amount]),
  };
}

const str = (v: unknown, max = 300) => (typeof v === 'string' ? v.slice(0, max) : '');
const num = (v: unknown, min: number, max: number, def: number) => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
};
const transport = (v: unknown): Transport | undefined => (typeof v === 'string' && v in TRANSPORT_LABELS ? (v as Transport) : undefined);

function unpackPlace(a: unknown): Place {
  const p = Array.isArray(a) ? a : [];
  return { name: str(p[0], 120) || 'Ukendt sted', country: str(p[1], 80), region: str(p[2], 40) || 'Andet', lat: num(p[3], -90, 90, 0), lng: num(p[4], -180, 180, 0) };
}

/** Læser og renser en delt tur – data fra et link stoles der ikke på. */
function unpack(data: unknown): Trip {
  const o = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
  if (o.v !== 1 || !Array.isArray(o.s)) throw new Error('Linket indeholder ikke en tur.');
  const now = new Date().toISOString();
  const style: TravelStyle = o.st === 'mellem' || o.st === 'komfort' ? o.st : 'budget';
  const sd = str(o.sd, 10);
  const stops: Stop[] = o.s.slice(0, 200).map((row) => {
    const r = Array.isArray(row) ? row : [];
    const m = (r[7] && typeof r[7] === 'object' ? r[7] : {}) as Record<string, unknown>;
    const manual: Stop['manual'] = {};
    const val = (f: AutoField) => m[FIELD_KEY[f]];
    const t = transport(val('transport'));
    if (t) manual.transport = true;
    const money = (f: AutoField) => {
      if (val(f) === undefined) return 0;
      manual[f] = true;
      return num(val(f), 0, 10_000_000, 0);
    };
    return {
      id: uid(),
      ...unpackPlace(r),
      nights: Math.round(num(r[5], 0, 365, 1)),
      notes: str(r[6], 1000),
      transport: t ?? 'fly',
      transportCost: money('transportCost'),
      accommodationPerNight: money('accommodationPerNight'),
      dailySpend: money('dailySpend'),
      activitiesCost: money('activitiesCost'),
      manual,
    };
  });
  const rt = transport(o.rt);
  return {
    id: uid(),
    name: str(o.n, 120) || 'Delt tur',
    startDate: /^\d{4}-\d{2}-\d{2}$/.test(sd) ? sd : new Date().toISOString().slice(0, 10),
    budget: num(o.b, 0, 100_000_000, 0),
    currency: 'DKK',
    home: unpackPlace(o.h),
    style,
    returnTransport: rt ?? 'fly',
    returnCost: num(o.rc, 0, 10_000_000, 0),
    manualReturn: { transport: !!rt, cost: o.rc !== undefined },
    stops,
    fixedCosts: (Array.isArray(o.f) ? o.f : []).slice(0, 100).map((c) => {
      const a = Array.isArray(c) ? c : [];
      return { id: uid(), label: str(a[0], 120) || 'Udgift', amount: num(a[1], 0, 100_000_000, 0) };
    }),
    createdAt: now,
    updatedAt: now,
  };
}

// ---- offentlige funktioner ----

/** Lav et del-link til turen. "z" = komprimeret, "j" = ren JSON (ældre browsere). */
export async function shareLink(trip: Trip): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(pack(trip)));
  const payload = canCompress ? `z${toB64url(await pipe(bytes, new CompressionStream('deflate-raw')))}` : `j${toB64url(bytes)}`;
  return `${location.origin}${location.pathname}${SHARE_PREFIX}${payload}`;
}

/** Læs en tur fra location.hash. null hvis linket ikke er et del-link. */
export async function readSharedTrip(hash: string): Promise<Trip | null> {
  if (!hash.startsWith(SHARE_PREFIX)) return null;
  const payload = hash.slice(SHARE_PREFIX.length);
  try {
    let bytes = fromB64url(payload.slice(1));
    if (payload[0] === 'z') {
      if (!canCompress) throw new Error('Din browser er for gammel til at åbne linket.');
      bytes = await pipe(bytes, new DecompressionStream('deflate-raw'));
    } else if (payload[0] !== 'j') throw new Error('Ukendt linkformat.');
    return unpack(JSON.parse(new TextDecoder().decode(bytes)));
  } catch (e) {
    throw new Error(e instanceof Error && e.message.startsWith('Din') ? e.message : 'Linket er ødelagt eller ufuldstændigt. Bed om et nyt link.');
  }
}

export function clearShareHash() {
  history.replaceState(null, '', location.pathname + location.search);
}
