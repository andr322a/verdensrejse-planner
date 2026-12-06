import { useState } from 'react';
import type { TripCalc } from '../lib/calc';
import { addDays, fmtDate } from '../lib/format';
import { flag } from '../data/countryInfo';
import { QUALITY_LABEL, RAIN_ICON, weatherLine } from '../lib/weather';

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];

export function Timeline({ calc, selectedId, onSelect }: { calc: TripCalc; selectedId: string | null; onSelect: (id: string) => void }) {
  const [hover, setHover] = useState<number | null>(null);
  const total = Math.max(1, calc.nights);

  // Månedsmarkeringer
  const ticks: { pos: number; label: string }[] = [];
  const d = new Date(calc.startDate.getFullYear(), calc.startDate.getMonth() + 1, 1);
  while (d < calc.endDate) {
    const days = Math.round((d.getTime() - calc.startDate.getTime()) / 86400000);
    ticks.push({ pos: (days / total) * 100, label: MONTHS[d.getMonth()] + (d.getMonth() === 0 ? ` ${d.getFullYear()}` : '') });
    d.setMonth(d.getMonth() + 1);
  }

  const h = hover !== null ? calc.stops[hover] : null;

  return (
    <section className="card timeline">
      <div className="card-head">
        <h2>Tidslinje</h2>
        <span className="muted small">
          {calc.stops.length ? `${fmtDate(calc.startDate)} → ${fmtDate(addDays(calc.endDate, 0))}` : ''}
        </span>
      </div>
      {calc.stops.length === 0 ? (
        <p className="muted">Tidslinjen vises, når du har tilføjet stop.</p>
      ) : (
        <>
          <div className="tl-track" onMouseLeave={() => setHover(null)}>
            {calc.stops.map((s, i) => (
              <button
                key={s.stop.id}
                className={`tl-seg${s.stop.id === selectedId ? ' selected' : ''}${i % 2 ? ' alt' : ''}`}
                style={{ flexGrow: Math.max(s.stop.nights, 0.3) }}
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onClick={() => onSelect(s.stop.id)}
                aria-label={`${i + 1}. ${s.stop.name}, ${fmtDate(s.arrival)} til ${fmtDate(s.departure)}`}
              >
                {s.stop.nights >= 7 && flag(s.stop.country) ? <><span className="tl-flag">{flag(s.stop.country)}</span>{i + 1}</> : s.stop.nights >= 3 ? i + 1 : ''}
              </button>
            ))}
          </div>
          <div className="tl-wx" aria-hidden>
            {calc.stops.map((s) => (
              <span
                key={s.stop.id}
                className={`q-${s.weather?.quality ?? 'none'}`}
                style={{ flexGrow: Math.max(s.stop.nights, 0.3) }}
                title={s.weather ? `${s.stop.name}: ${weatherLine(s.weather)}` : `${s.stop.name}: ingen vejrdata`}
              >
                {s.weather && s.stop.nights >= 4 ? RAIN_ICON[s.weather.rain] : ''}
              </span>
            ))}
          </div>
          <div className="tl-axis">
            {ticks.map((t) => (
              <span key={t.pos} style={{ left: `${t.pos}%` }}>
                {t.label}
              </span>
            ))}
          </div>
          <p className="tl-detail" aria-live="polite">
            {h
              ? `${flag(h.stop.country)} ${h.index + 1}. ${h.stop.name} (${h.stop.country}) · ${fmtDate(h.arrival)} – ${fmtDate(h.departure)} · ${h.stop.nights} nætter${h.weather ? ` · ${weatherLine(h.weather)}` : ''}`
              : 'Hold musen over tidslinjen for detaljer – klik for at redigere stoppet.'}
          </p>
          <WeatherSummary calc={calc} onSelect={onSelect} />
        </>
      )}
    </section>
  );
}

function WeatherSummary({ calc, onSelect }: { calc: TripCalc; onSelect: (id: string) => void }) {
  const warn = calc.stops.filter((s) => s.weather?.warnings.length);
  const noData = calc.stops.filter((s) => !s.weather).length;
  return (
    <div className="wx-summary">
      <div className="wx-legend small muted">
        <span>Vejr:</span>
        {(['god', 'ok', 'daarlig'] as const).map((q) => (
          <span key={q}>
            <i className={`q-${q}`} /> {QUALITY_LABEL[q]}
          </span>
        ))}
        {noData > 0 && (
          <span>
            <i className="q-none" /> Ingen data ({noData})
          </span>
        )}
      </div>
      {warn.length === 0 ? (
        <p className="small">☀️ Ingen vejradvarsler på ruten – du rammer de fleste steder i en god periode.</p>
      ) : (
        <>
          <p className="small">
            <strong>⚠️ {warn.length} stop har vejr, du skal være opmærksom på:</strong>
          </p>
          <ul className="wx-list">
            {warn.map((s) => (
              <li key={s.stop.id}>
                <button onClick={() => onSelect(s.stop.id)}>
                  <strong>
                    {flag(s.stop.country)} {s.index + 1}. {s.stop.name}
                  </strong>{' '}
                  <span className="muted">({s.weather!.period})</span> – {s.weather!.warnings.join(' · ')}
                  {s.weather!.best && <span className="muted"> · bedste tid: {s.weather!.best}</span>}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
