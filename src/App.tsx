import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AutoField, SavedState, Stop, Trip } from './types';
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
import { StyleSwitch } from './components/StyleSwitch';
import { STYLES } from './lib/estimate';
import { AgentPanel } from './components/AgentPanel';
import type { AgentHost } from './lib/agent';
import { ShareDialog, SharedBar } from './components/Share';
import { clearShareHash, readSharedTrip } from './lib/share';
import { useFeedback } from './components/Feedback';

// Globussen (three.js) indlæses først når den skal vises
const GlobeView = lazy(() => import('./components/GlobeView'));

type Theme = 'auto' | 'light' | 'dark';
type View = 'globe' | 'map';

const HAS_WEBGL = (() => {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
})();

function readView(): View {
  try {
    if (localStorage.getItem('verdensrejse.view') === 'map') return 'map';
  } catch {
    /* ignore */
  }
  return HAS_WEBGL ? 'globe' : 'map';
}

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
  const fb = useFeedback();
  const [state, setState] = useState<SavedState>(loadState);
  const [saved, setSaved] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [theme, setTheme] = useState<Theme>(readTheme);
  const [view, setView] = useState<View>(readView);
  // Delt tur fra et link (#tur=…): vises skrivebeskyttet og gemmes ikke, før man selv vælger det
  const [shared, setShared] = useState<Trip | null>(null);
  const [sharing, setSharing] = useState(false);
  const [aiAsk, setAiAsk] = useState<{ text: string; n: number }>();
  useEffect(() => {
    const read = () => {
      readSharedTrip(location.hash)
        .then((t) => {
          if (t) {
            setShared(t);
            setSelectedId(null);
            window.scrollTo(0, 0);
          }
        })
        .catch((e: Error) => {
          fb.toast(e.message, { kind: 'error' });
          clearShareHash();
        });
    };
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem('verdensrejse.view', view);
    } catch {
      /* ignore */
    }
  }, [view]);
  const systemDark = useSystemDark();
  const dark = theme === 'dark' || (theme === 'auto' && systemDark);

  const ownTrip = state.trips.find((t) => t.id === state.activeTripId) ?? state.trips[0];
  const trip = shared ?? ownTrip;
  const readOnly = shared !== null;
  const calc = useMemo(() => calcTrip(trip), [trip]);

  // AI-assistenten ændrer turen flere gange i træk inden næste render – derfor en ref med den nyeste udgave
  const tripRef = useRef(ownTrip);
  tripRef.current = ownTrip;
  const agentHost = useMemo<AgentHost>(
    () => ({
      getTrip: () => tripRef.current,
      setTrip: (t) => {
        tripRef.current = t;
        setState((s) => ({ ...s, trips: s.trips.map((x) => (x.id === t.id ? { ...t, updatedAt: new Date().toISOString() } : x)) }));
      },
    }),
    [],
  );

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

  // En delt tur må aldrig ændre brugerens egne ture
  const readOnlyRef = useRef(readOnly);
  readOnlyRef.current = readOnly;
  const updateTrip = useCallback((patch: Partial<Trip> | ((t: Trip) => Partial<Trip>)) => {
    if (readOnlyRef.current) return;
    setState((s) => ({
      ...s,
      trips: s.trips.map((t) =>
        t.id === (s.activeTripId ?? s.trips[0].id)
          ? { ...t, ...(typeof patch === 'function' ? patch(t) : patch), updatedAt: new Date().toISOString() }
          : t,
      ),
    }));
  }, []);

  // Når brugeren selv retter et beregnet felt, bliver det "manuelt" og holder sin værdi
  const AUTO_FIELDS: AutoField[] = ['transport', 'transportCost', 'accommodationPerNight', 'dailySpend', 'activitiesCost'];
  const updateStop = (id: string, patch: Partial<Stop>) =>
    updateTrip((t) => ({
      stops: t.stops.map((s) => {
        if (s.id !== id) return s;
        const manual = { ...s.manual };
        for (const f of AUTO_FIELDS) if (f in patch) manual[f] = true;
        return { ...s, ...patch, manual };
      }),
    }));

  /** Ændring der kan fortrydes fra beskeden nederst på skærmen (i stedet for "Er du sikker?") */
  const withUndo = (text: string, change: (s: SavedState) => SavedState) => {
    if (readOnly) return;
    const snapshot = state;
    setState(change(state));
    fb.toast(text, { undo: () => setState(snapshot) });
  };
  const changeTripWithUndo = (text: string, patch: Partial<Trip>) =>
    withUndo(text, (s) => ({
      ...s,
      trips: s.trips.map((t) => (t.id === ownTrip.id ? { ...t, ...patch, updatedAt: new Date().toISOString() } : t)),
    }));

  const resetField = (id: string, field: AutoField) =>
    updateTrip((t) => ({
      stops: t.stops.map((s) => (s.id === id ? { ...s, manual: { ...s.manual, [field]: false } } : s)),
    }));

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
      transportCost: 0,
      accommodationPerNight: p.bed,
      dailySpend: p.day,
      activitiesCost: 0,
      notes: '',
      manual: {}, // alt beregnes automatisk, indtil han selv retter et tal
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

  const leaveShared = () => {
    clearShareHash();
    setShared(null);
    setSelectedId(null);
  };

  return (
    <div className={`app${readOnly ? ' read-only' : ''}`}>
      {shared ? (
        <SharedBar
          trip={shared}
          onClose={leaveShared}
          onSave={() => {
            addTrip({ ...shared, id: uid(), stops: shared.stops.map((s) => ({ ...s, id: uid() })) });
            clearShareHash();
            setShared(null);
          }}
        />
      ) : (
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
        onNew={async () => {
          const name = await fb.prompt({ title: 'Ny tur', label: 'Hvad skal turen hedde?', value: 'Min jordomrejse', okLabel: 'Opret tur' });
          if (name !== null) addTrip(createEmptyTrip(name || 'Ny tur'));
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
          withUndo(`🗑 "${trip.name}" er slettet`, (s) => {
            const rest = s.trips.filter((t) => t.id !== trip.id);
            const trips = rest.length ? rest : [createEmptyTrip('Min jordomrejse')];
            return { ...s, trips, activeTripId: trips[0].id };
          });
          setSelectedId(null);
        }}
        onShare={() => setSharing(true)}
        onExport={() => exportTrip(trip)}
        onImport={async (file) => {
          try {
            addTrip(await importTrip(file));
          } catch (e) {
            fb.toast(e instanceof Error ? e.message : 'Kunne ikke importere filen.', { kind: 'error' });
          }
        }}
      />
      )}

      <main className="content">
        <Kpis trip={trip} calc={calc} />

        <div className="main-grid">
          <section className={`card map-card${view === 'globe' ? ' is-globe' : ''}`} aria-label="Kort">
            <div className="view-switch" role="tablist" aria-label="Visning">
              <button role="tab" aria-selected={view === 'globe'} className={view === 'globe' ? 'active' : ''} onClick={() => setView('globe')} disabled={!HAS_WEBGL}>
                🌍 Globus
              </button>
              <button role="tab" aria-selected={view === 'map'} className={view === 'map' ? 'active' : ''} onClick={() => setView('map')}>
                🗺️ Kort
              </button>
            </div>
            {view === 'globe' ? (
              <Suspense fallback={<div className="globe globe-loading">Henter globussen…</div>}>
                <GlobeView
                  trip={calc.trip}
                  calc={calc}
                  selectedId={selectedId}
                  onSelect={selectFromMap}
                  onAddPlace={
                    readOnly
                      ? undefined
                      : (p) => {
                          const snapshot = state;
                          addStop(p);
                          fb.toast(`➕ ${p.name} er tilføjet til turen`, { undo: () => setState(snapshot) });
                        }
                  }
                />
              </Suspense>
            ) : (
              <MapView trip={calc.trip} selectedId={selectedId} onSelect={selectFromMap} dark={dark} />
            )}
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
            <StyleSwitch value={trip.style ?? 'budget'} onChange={(style) => updateTrip({ style })} disabled={readOnly} />
            <p className="style-desc muted small">
              {STYLES[trip.style ?? 'budget'].desc}. Priser markeret <em className="auto-tag">auto</em> beregnes ud fra sted, afstand og rejsestil.
            </p>
            <div className="home-row">⌂ Afrejse fra {trip.home.name}</div>
            <StopList
              calc={calc}
              readOnly={readOnly}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onUpdate={updateStop}
              onReset={resetField}
              onRemove={(id) => {
                const s = trip.stops.find((x) => x.id === id);
                changeTripWithUndo(`${s?.name ?? 'Stoppet'} er fjernet fra turen`, { stops: trip.stops.filter((x) => x.id !== id) });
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
          <Budget
            trip={trip}
            calc={calc}
            onApply={readOnly ? undefined : changeTripWithUndo}
            onAskAI={readOnly ? undefined : (text) => setAiAsk((a) => ({ text, n: (a?.n ?? 0) + 1 }))}
          />
          <TripSettings trip={trip} calc={calc} onChange={updateTrip} onUndoable={changeTripWithUndo} readOnly={readOnly} />
        </div>

        <footer className="foot muted small">
          Priser og vejr er vejledende skøn – ret priserne til, når du kender de rigtige. Dine ture gemmes kun i denne browser; brug “🔗 Del” for at
          sende turen til andre og “Eksportér” for at tage backup.
        </footer>
      </main>

      {adding && !readOnly && <AddStop onAdd={addStop} onClose={() => setAdding(false)} />}
      {sharing && <ShareDialog trip={ownTrip} onClose={() => setSharing(false)} />}
      {!readOnly && <AgentPanel trip={ownTrip} host={agentHost} onRestore={(t) => agentHost.setTrip(t)} ask={aiAsk} />}
    </div>
  );
}
