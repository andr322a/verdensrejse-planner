import { useCallback, useEffect, useMemo, useState } from 'react';
import type { SavedState, Stop, Trip } from './types';
import type { CatalogPlace } from './data/places';
import { createEmptyTrip } from './data/sample';
import { calcTrip } from './lib/calc';
import { exportTrip, importTrip, loadState, saveState } from './lib/storage';
import { uid } from './lib/id';
import { TripBar } from './components/TripBar';
import { Kpis } from './components/Kpis';
import { MapView } from './components/MapView';
import { StopList } from './components/StopList';
import { AddStop } from './components/AddStop';
import { Budget } from './components/Budget';
import { Timeline } from './components/Timeline';
import { TripSettings } from './components/TripSettings';

type Theme = 'auto' | 'light' | 'dark';

function readTheme(): Theme {
  try {
    const t = localStorage.getItem('verdensrejse.theme');
    if (t === 'light' || t === 'dark') return t;
  } catch {
    /* ignore */
  }
  return 'auto';
}

function useSystemDark() {
  const [dark, setDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const on = () => setDark(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return dark;
}

export default function App() {
  const [state, setState] = useState<SavedState>(loadState);
  const [saved, setSaved] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [theme, setTheme] = useState<Theme>(readTheme);
  const systemDark = useSystemDark();
  const dark = theme === 'dark' || (theme === 'auto' && systemDark);

  const trip = state.trips.find((t) => t.id === state.activeTripId) ?? state.trips[0];
  const calc = useMemo(() => calcTrip(trip), [trip]);

  useEffect(() => {
    setSaved(saveState(state));
  }, [state]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'auto') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('verdensrejse.theme', theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  const updateTrip = useCallback((patch: Partial<Trip> | ((t: Trip) => Partial<Trip>)) => {
    setState((s) => ({
      ...s,
      trips: s.trips.map((t) =>
        t.id === (s.activeTripId ?? s.trips[0].id)
          ? { ...t, ...(typeof patch === 'function' ? patch(t) : patch), updatedAt: new Date().toISOString() }
          : t,
      ),
    }));
  }, []);

  const updateStop = (id: string, patch: Partial<Stop>) =>
    updateTrip((t) => ({ stops: t.stops.map((s) => (s.id === id ? { ...s, ...patch } : s)) }));

  const moveStop = (from: number, to: number) =>
    updateTrip((t) => {
      if (to < 0 || to >= t.stops.length) return {};
      const stops = [...t.stops];
      const [m] = stops.splice(from, 1);
      stops.splice(to, 0, m);
      return { stops };
    });

  const addStop = (p: CatalogPlace) => {
    const stop: Stop = {
      id: uid(),
      name: p.name,
      country: p.country,
      region: p.region,
      lat: p.lat,
      lng: p.lng,
      nights: 4,
      transport: 'fly',
      transportCost: 1500,
      accommodationPerNight: p.bed,
      dailySpend: p.day,
      activitiesCost: 500,
      notes: '',
    };
    // Indsæt efter valgt stop, ellers sidst
    updateTrip((t) => {
      const idx = selectedId ? t.stops.findIndex((s) => s.id === selectedId) : -1;
      const stops = [...t.stops];
      stops.splice(idx >= 0 ? idx + 1 : stops.length, 0, stop);
      return { stops };
    });
    setSelectedId(stop.id);
    setAdding(false);
    setTimeout(() => document.getElementById(`stop-${stop.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
  };

  const addTrip = (t: Trip) => {
    setState((s) => ({ ...s, trips: [...s.trips, t], activeTripId: t.id }));
    setSelectedId(null);
  };

  const selectFromMap = useCallback((id: string) => {
    setSelectedId(id);
    setTimeout(() => document.getElementById(`stop-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
  }, []);

  return (
    <div className="app">
      <TripBar
        trips={state.trips}
        activeId={trip.id}
        saved={saved}
        theme={theme}
        onTheme={() => setTheme((t) => (t === 'auto' ? 'light' : t === 'light' ? 'dark' : 'auto'))}
        onSelect={(id) => {
          setState((s) => ({ ...s, activeTripId: id }));
          setSelectedId(null);
        }}
        onNew={() => {
          const name = prompt('Hvad skal den nye tur hedde?', 'Min jordomrejse');
          if (name !== null) addTrip(createEmptyTrip(name.trim() || 'Ny tur'));
        }}
        onDuplicate={() => {
          const now = new Date().toISOString();
          addTrip({
            ...trip,
            id: uid(),
            name: `${trip.name} (kopi)`,
            stops: trip.stops.map((s) => ({ ...s, id: uid() })),
            fixedCosts: trip.fixedCosts.map((c) => ({ ...c, id: uid() })),
            createdAt: now,
            updatedAt: now,
          });
        }}
        onDelete={() => {
          if (!confirm(`Slet "${trip.name}"? Det kan ikke fortrydes (medmindre du har eksporteret den).`)) return;
          setState((s) => {
            const rest = s.trips.filter((t) => t.id !== trip.id);
            const trips = rest.length ? rest : [createEmptyTrip('Min jordomrejse')];
            return { ...s, trips, activeTripId: trips[0].id };
          });
          setSelectedId(null);
        }}
        onExport={() => exportTrip(trip)}
        onImport={async (file) => {
          try {
            addTrip(await importTrip(file));
          } catch (e) {
            alert(e instanceof Error ? e.message : 'Kunne ikke importere filen.');
          }
        }}
      />

      <main className="content">
        <Kpis trip={trip} calc={calc} />

        <div className="main-grid">
          <section className="card map-card" aria-label="Kort">
            <MapView trip={trip} selectedId={selectedId} onSelect={selectFromMap} dark={dark} />
            <div className="map-legend">
              <span><i className="line dashed" /> Fly</span>
              <span><i className="line" /> Bus/tog/båd</span>
              <span><i className="line faded" /> Hjemrejse</span>
            </div>
          </section>
          <section className="card stops-card">
            <div className="card-head">
              <h2>Ruten</h2>
              <span className="muted small">
                {trip.stops.length} stop · {calc.nights} nætter
              </span>
            </div>
            <div className="home-row">⌂ Afrejse fra {trip.home.name}</div>
            <StopList
              calc={calc}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onUpdate={updateStop}
              onRemove={(id) => {
                updateTrip((t) => ({ stops: t.stops.filter((s) => s.id !== id) }));
                setSelectedId(null);
              }}
              onMove={moveStop}
              onAdd={() => setAdding(true)}
            />
            {trip.stops.length > 0 && (
              <div className="home-row">⌂ Hjem til {trip.home.name} · {Math.round(calc.returnKm).toLocaleString('da-DK')} km</div>
            )}
          </section>
        </div>

        <Timeline calc={calc} selectedId={selectedId} onSelect={selectFromMap} />

        <div className="bottom-grid">
          <Budget trip={trip} calc={calc} />
          <TripSettings trip={trip} onChange={updateTrip} />
        </div>

        <footer className="foot muted small">
          Priser er vejledende skøn for en budget-rejsende – ret dem til, når du kender de rigtige priser. Dine ture gemmes kun i denne browser; brug
          “Eksportér” for at tage backup eller dele en tur.
        </footer>
      </main>

      {adding && <AddStop onAdd={addStop} onClose={() => setAdding(false)} />}
    </div>
  );
}
