import type { SavedState, Trip } from '../types';
import { createSampleTrip } from '../data/sample';
import { uid } from './id';

const KEY = 'verdensrejse.v1';

export function loadState(): SavedState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SavedState;
      if (parsed && Array.isArray(parsed.trips) && parsed.trips.length) {
        return { ...parsed, trips: parsed.trips.map(migrateTrip) };
      }
    }
  } catch {
    /* tom eller blokeret storage – start forfra */
  }
  const sample = createSampleTrip();
  return { version: 1, trips: [sample], activeTripId: sample.id };
}

/** Ture gemt før den automatiske prisberegning fik rejsestil og manuelle felter. */
function migrateTrip(t: Trip): Trip {
  return {
    ...t,
    style: t.style ?? 'budget',
    // Behold valgt transportform og oplevelser; priser beregnes nu automatisk
    stops: t.stops.map((s) => (s.manual ? s : { ...s, manual: { transport: true, activitiesCost: true } })),
    manualReturn: t.manualReturn ?? (t.style ? {} : { transport: true }),
  };
}

export function saveState(state: SavedState): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function exportTrip(trip: Trip) {
  const blob = new Blob([JSON.stringify({ app: 'verdensrejse-planner', version: 1, trip }, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${trip.name.replace(/[^\wæøåÆØÅ -]/g, '').trim() || 'tur'}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Læser en eksporteret fil. Giver turen nyt id, så den ikke overskriver en eksisterende. */
export async function importTrip(file: File): Promise<Trip> {
  const text = await file.text();
  const data = JSON.parse(text);
  const trip: Trip | undefined = data?.trip ?? data;
  if (!trip || !Array.isArray(trip.stops) || typeof trip.name !== 'string') {
    throw new Error('Filen ligner ikke en eksporteret tur.');
  }
  const now = new Date().toISOString();
  return {
    ...migrateTrip(trip),
    id: uid(),
    stops: trip.stops.map((s) => ({ ...s, id: uid() })),
    fixedCosts: (trip.fixedCosts ?? []).map((c) => ({ ...c, id: uid() })),
    updatedAt: now,
  };
}
