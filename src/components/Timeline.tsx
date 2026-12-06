import { useState } from 'react';
import type { TripCalc } from '../lib/calc';
import { addDays, fmtDate } from '../lib/format';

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
                {s.stop.nights >= 3 ? i + 1 : ''}
              </button>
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
              ? `${h.index + 1}. ${h.stop.name} (${h.stop.country}) · ${fmtDate(h.arrival)} – ${fmtDate(h.departure)} · ${h.stop.nights} nætter`
              : 'Hold musen over tidslinjen for detaljer – klik for at redigere stoppet.'}
          </p>
        </>
      )}
    </section>
  );
}
