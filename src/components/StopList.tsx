import { useState } from 'react';
import type { AutoField, Stop, Transport } from '../types';
import { TRANSPORT_LABELS } from '../types';
import type { TripCalc } from '../lib/calc';
import { fmtDate, fmtKr, fmtNum } from '../lib/format';
import { AutoTag, NumField, TextField } from './fields';
import { SOURCE_LABEL, priceLevel } from '../lib/estimate';
import { flag } from '../data/countryInfo';
import { RAIN_ICON, RAIN_LABEL, SEASON_LABEL, type StopWeather } from '../lib/weather';

/** "højsæson +15 %" – vises ved den beregnede pris for overnatning */
function seasonNote(w: StopWeather | null) {
  if (!w || w.priceFactor === 1) return '';
  const pct = Math.round((w.priceFactor - 1) * 100);
  return ` · ${SEASON_LABEL[w.season]} ${pct > 0 ? '+' : '−'}${Math.abs(pct)} %`;
}

function WeatherBox({ w }: { w: StopWeather | null }) {
  if (!w) return <p className="weather-box muted small">Ingen vejrdata for dette sted endnu.</p>;
  return (
    <div className={`weather-box q-${w.quality}`}>
      <div>
        <strong>
          {RAIN_ICON[w.rain]} Vejret i {w.period}: ca. {w.temp}° · {RAIN_LABEL[w.rain]} · {SEASON_LABEL[w.season]}
        </strong>
      </div>
      {w.warnings.map((t) => (
        <div key={t} className="weather-warn">
          ⚠️ {t}
        </div>
      ))}
      {w.best && <div className="muted small">Bedste tid at tage hertil: {w.best}</div>}
    </div>
  );
}

interface Props {
  calc: TripCalc;
  /** Delt tur: kun læsning */
  readOnly?: boolean;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onUpdate: (id: string, patch: Partial<Stop>) => void;
  onReset: (id: string, field: AutoField) => void;
  onRemove: (id: string) => void;
  onMove: (from: number, to: number) => void;
  onAdd: () => void;
}

export function StopList({ calc, readOnly, selectedId, onSelect, onUpdate, onReset, onRemove, onMove, onAdd }: Props) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);

  return (
    <div className="stop-list">
      {calc.stops.length === 0 && (
        <div className="empty">
          <p>Ingen stop endnu.</p>
          <p className="muted">Tilføj den første destination for at se ruten på kortet.</p>
        </div>
      )}
      <ol>
        {calc.stops.map(({ stop: s, index: i, arrival, departure, total, legKm, estimate, transportExplain, priceSource, weather, isAuto }) => {
          const open = s.id === selectedId;
          const level = priceLevel(s);
          const est = (f: AutoField) => `Beregnet: ${fmtKr(estimate[f] as number)}`;
          return (
            <li
              key={s.id}
              id={`stop-${s.id}`}
              className={`stop${open ? ' open' : ''}${overIndex === i && dragIndex !== null && dragIndex !== i ? ' drop-target' : ''}`}
              draggable={!open && !readOnly}
              onDragStart={(e) => {
                setDragIndex(i);
                e.dataTransfer.effectAllowed = 'move';
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setOverIndex(i);
              }}
              onDragEnd={() => {
                setDragIndex(null);
                setOverIndex(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragIndex !== null && dragIndex !== i) onMove(dragIndex, i);
                setDragIndex(null);
                setOverIndex(null);
              }}
            >
              <div className="leg">
                {TRANSPORT_LABELS[s.transport]} · {fmtNum(legKm)} km
                {s.transportCost > 0 && ` · ${fmtKr(s.transportCost)}`}
              </div>
              <button className="stop-head" onClick={() => onSelect(open ? null : s.id)} aria-expanded={open}>
                <span className="num">{i + 1}</span>
                <span className="stop-title">
                  <strong>
                    {flag(s.country) && <span className="flag" aria-hidden>{flag(s.country)} </span>}
                    {s.name}{' '}
                    <span className={`level level-${level}`} title={['', 'Billigt sted', 'Mellem prisniveau', 'Dyrt sted'][level]}>
                      {'$'.repeat(level)}
                    </span>
                  </strong>
                  <small>
                    {s.country} · {fmtDate(arrival)} – {fmtDate(departure)}
                    {weather && (
                      <span className={`wx q-${weather.quality}`} title={weather.warnings.join(' · ') || `${RAIN_LABEL[weather.rain]}, ${SEASON_LABEL[weather.season]}`}>
                        {' · '}
                        {RAIN_ICON[weather.rain]} {weather.temp}°{weather.warnings.length > 0 && ' ⚠️'}
                      </span>
                    )}
                  </small>
                </span>
                <span className="stop-meta">
                  <strong>{fmtKr(total)}</strong>
                  <small>{s.nights} nætter</small>
                </span>
              </button>

              {open && (
                <div className="stop-body">
                  <WeatherBox w={weather} />
                  <fieldset className="plain" disabled={readOnly}>
                  <div className="grid-2">
                    <label className={`field${isAuto('transport') ? ' is-auto' : ''}`}>
                      <span className="field-label">
                        Transport hertil <AutoTag auto={isAuto('transport')} onReset={() => onReset(s.id, 'transport')} />
                      </span>
                      <select value={s.transport} onChange={(e) => onUpdate(s.id, { transport: e.target.value as Transport })}>
                        {Object.entries(TRANSPORT_LABELS).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                            {k === estimate.transport ? ' (foreslået)' : ''}
                          </option>
                        ))}
                      </select>
                    </label>
                    <NumField
                      label="Pris for transport"
                      suffix="kr."
                      value={s.transportCost}
                      onChange={(v) => onUpdate(s.id, { transportCost: v })}
                      auto={isAuto('transportCost')}
                      onReset={() => onReset(s.id, 'transportCost')}
                      hint={isAuto('transportCost') ? transportExplain : est('transportCost')}
                    />
                    <NumField label="Nætter" value={s.nights} onChange={(v) => onUpdate(s.id, { nights: Math.round(v) })} />
                    <NumField
                      label="Overnatning pr. nat"
                      suffix="kr."
                      value={s.accommodationPerNight}
                      onChange={(v) => onUpdate(s.id, { accommodationPerNight: v })}
                      auto={isAuto('accommodationPerNight')}
                      onReset={() => onReset(s.id, 'accommodationPerNight')}
                      hint={isAuto('accommodationPerNight') ? `Ud fra ${SOURCE_LABEL[priceSource]}${seasonNote(weather)}` : est('accommodationPerNight')}
                    />
                    <NumField
                      label="Mad & dagligt pr. dag"
                      suffix="kr."
                      value={s.dailySpend}
                      onChange={(v) => onUpdate(s.id, { dailySpend: v })}
                      auto={isAuto('dailySpend')}
                      onReset={() => onReset(s.id, 'dailySpend')}
                      hint={isAuto('dailySpend') ? `Ud fra ${SOURCE_LABEL[priceSource]}` : est('dailySpend')}
                    />
                    <NumField
                      label="Oplevelser i alt"
                      suffix="kr."
                      value={s.activitiesCost}
                      onChange={(v) => onUpdate(s.id, { activitiesCost: v })}
                      auto={isAuto('activitiesCost')}
                      onReset={() => onReset(s.id, 'activitiesCost')}
                      hint={isAuto('activitiesCost') ? 'Skøn ud fra antal dage' : est('activitiesCost')}
                    />
                  </div>
                  <TextField label="Navn" value={s.name} onChange={(v) => onUpdate(s.id, { name: v })} />
                  <label className="field">
                    <span>Noter</span>
                    <textarea rows={2} value={s.notes} placeholder="Hvad vil du se? Hvor skal du bo?" onChange={(e) => onUpdate(s.id, { notes: e.target.value })} />
                  </label>
                  </fieldset>
                  {!readOnly && <div className="stop-actions">
                    <button className="btn ghost" onClick={() => onMove(i, i - 1)} disabled={i === 0} aria-label="Flyt op">
                      ↑ Op
                    </button>
                    <button className="btn ghost" onClick={() => onMove(i, i + 1)} disabled={i === calc.stops.length - 1} aria-label="Flyt ned">
                      ↓ Ned
                    </button>
                    <span className="spacer" />
                    <button
                      className="btn danger"
                      onClick={() => onRemove(s.id)}
                    >
                      Fjern stop
                    </button>
                  </div>}
                </div>
              )}
              {!open && s.notes && <p className="note">{s.notes}</p>}
            </li>
          );
        })}
      </ol>
      {!readOnly && (
        <button className="btn primary add-btn" onClick={onAdd}>
          + Tilføj destination
        </button>
      )}
    </div>
  );
}
