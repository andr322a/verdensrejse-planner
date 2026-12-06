import type { FixedCost, Transport, Trip } from '../types';
import { TRANSPORT_LABELS } from '../types';
import { CATALOG } from '../data/places';
import { uid } from '../lib/id';
import { fmtKr } from '../lib/format';
import { NumField, TextField } from './fields';

interface Props {
  trip: Trip;
  onChange: (patch: Partial<Trip>) => void;
}

export function TripSettings({ trip, onChange }: Props) {
  const updateCost = (id: string, patch: Partial<FixedCost>) =>
    onChange({ fixedCosts: trip.fixedCosts.map((c) => (c.id === id ? { ...c, ...patch } : c)) });

  const homeOptions = CATALOG.filter((p) => p.region === 'Europa');
  const fixedTotal = trip.fixedCosts.reduce((s, c) => s + c.amount, 0);

  return (
    <section className="card settings">
      <div className="card-head">
        <h2>Turens indstillinger</h2>
      </div>
      <div className="grid-2">
        <TextField label="Turens navn" value={trip.name} onChange={(v) => onChange({ name: v })} />
        <TextField label="Afrejse" type="date" value={trip.startDate} onChange={(v) => v && onChange({ startDate: v })} />
        <NumField label="Budget" suffix="kr." step={1000} value={trip.budget} onChange={(v) => onChange({ budget: v })} />
        <label className="field">
          <span>Rejser fra / hjem til</span>
          <select
            value={trip.home.name}
            onChange={(e) => {
              const p = homeOptions.find((x) => x.name === e.target.value);
              if (p) onChange({ home: { name: p.name, country: p.country, region: p.region, lat: p.lat, lng: p.lng } });
            }}
          >
            {!homeOptions.some((p) => p.name === trip.home.name) && <option>{trip.home.name}</option>}
            {homeOptions.map((p) => (
              <option key={p.name}>{p.name}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Hjemrejse med</span>
          <select value={trip.returnTransport} onChange={(e) => onChange({ returnTransport: e.target.value as Transport })}>
            {Object.entries(TRANSPORT_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <NumField label="Pris for hjemrejse" suffix="kr." value={trip.returnCost} onChange={(v) => onChange({ returnCost: v })} />
      </div>

      <h3 className="sub">
        Faste udgifter <span className="muted">· {fmtKr(fixedTotal)}</span>
      </h3>
      <ul className="fixed-list">
        {trip.fixedCosts.map((c) => (
          <li key={c.id}>
            <input aria-label="Beskrivelse" value={c.label} onChange={(e) => updateCost(c.id, { label: e.target.value })} />
            <div className="input-wrap">
              <input
                aria-label={`Beløb for ${c.label}`}
                type="number"
                min={0}
                value={c.amount}
                onChange={(e) => updateCost(c.id, { amount: Math.max(0, Number(e.target.value) || 0) })}
              />
              <em>kr.</em>
            </div>
            <button
              className="icon-btn"
              aria-label={`Fjern ${c.label}`}
              onClick={() => onChange({ fixedCosts: trip.fixedCosts.filter((x) => x.id !== c.id) })}
            >
              ✕
            </button>
          </li>
        ))}
      </ul>
      <button
        className="btn ghost small"
        onClick={() => onChange({ fixedCosts: [...trip.fixedCosts, { id: uid(), label: 'Ny udgift', amount: 0 }] })}
      >
        + Tilføj udgift
      </button>
    </section>
  );
}
