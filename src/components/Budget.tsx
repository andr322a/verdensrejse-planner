import { useMemo, useState } from 'react';
import type { Trip } from '../types';
import { calcTrip, CATEGORIES, type CategoryKey, type TripCalc } from '../lib/calc';
import { STYLES } from '../lib/estimate';
import { fmtKr } from '../lib/format';
import { flag } from '../data/countryInfo';

const COLOR: Record<CategoryKey, string> = {
  transport: 'var(--series-1)',
  accommodation: 'var(--series-2)',
  daily: 'var(--series-3)',
  activities: 'var(--series-4)',
  fixed: 'var(--series-5)',
};

interface Tip {
  x: number;
  y: number;
  title: string;
  rows: [string, string, CategoryKey?][];
}

interface Suggestion {
  text: string;
  saves: number;
  patch: Partial<Trip>;
}

/** Konkrete forslag til at spare, regnet igennem med den rigtige prisberegner (datoer, sæson og alt). */
function savingSuggestions(trip: Trip, calc: TripCalc, over: number): Suggestion[] {
  const out: Suggestion[] = [];
  const candidates = calc.stops
    .filter((s) => s.stop.nights >= 4 && s.accommodation + s.daily > 0)
    .map((s) => ({ s, perNight: (s.accommodation + s.daily + s.stop.activitiesCost) / s.stop.nights }))
    .sort((a, b) => b.perNight - a.perNight)
    .slice(0, 3);
  for (const { s, perNight } of candidates) {
    const cut = Math.max(1, Math.min(7, s.stop.nights - 2, Math.ceil(over / perNight)));
    const stops = trip.stops.map((x) => (x.id === s.stop.id ? { ...x, nights: x.nights - cut } : x));
    const saves = calc.total - calcTrip({ ...trip, stops }).total;
    if (saves > 0) out.push({ text: `${cut} ${cut === 1 ? 'nat' : 'nætter'} færre i ${s.stop.name}`, saves, patch: { stops } });
  }
  const style = trip.style ?? 'budget';
  if (style !== 'budget') {
    const lower = style === 'komfort' ? 'mellem' : 'budget';
    const saves = calc.total - calcTrip({ ...trip, style: lower }).total;
    if (saves > 0) out.push({ text: `Skift rejsestil til ${STYLES[lower].label}`, saves, patch: { style: lower } });
  }
  return out.sort((a, b) => b.saves - a.saves);
}

interface Props {
  trip: Trip;
  calc: TripCalc;
  /** Udfør et forslag (med "Fortryd") – udelades for delte ture */
  onApply?: (text: string, patch: Partial<Trip>) => void;
  /** Åbn Rejse-AI med et spørgsmål */
  onAskAI?: (text: string) => void;
}

export function Budget({ trip, calc, onApply, onAskAI }: Props) {
  const over = -calc.remaining;
  const suggestions = useMemo(() => (over > 0 ? savingSuggestions(trip, calc, over) : []), [trip, calc, over]);
  const topCat = CATEGORIES.reduce((a, b) => (calc.byCategory[b.key] > calc.byCategory[a.key] ? b : a));
  const topStops = [...calc.stops].sort((a, b) => b.total - a.total).slice(0, 3);
  const [tip, setTip] = useState<Tip | null>(null);
  const [showTable, setShowTable] = useState(false);

  const scale = Math.max(calc.total, trip.budget, 1);
  const budgetPos = (trip.budget / scale) * 100;
  const stopRows = calc.stops.map((s) => ({
    label: `${flag(s.stop.country)} ${s.index + 1}. ${s.stop.name}`.trim(),
    parts: [
      ['transport', s.stop.transportCost],
      ['accommodation', s.accommodation],
      ['daily', s.daily],
      ['activities', s.stop.activitiesCost],
    ] as [CategoryKey, number][],
    total: s.total,
  }));
  const maxStop = Math.max(1, ...stopRows.map((r) => r.total));

  const move = (e: React.MouseEvent, t: Omit<Tip, 'x' | 'y'>) => {
    const host = (e.currentTarget as HTMLElement).closest('.card')!.getBoundingClientRect();
    setTip({ ...t, x: e.clientX - host.left, y: e.clientY - host.top });
  };

  return (
    <section className="card budget" onMouseLeave={() => setTip(null)}>
      <div className="card-head">
        <h2>Budget</h2>
        <button className="btn ghost small" onClick={() => setShowTable((v) => !v)} aria-pressed={showTable}>
          {showTable ? 'Vis grafer' : 'Vis tabel'}
        </button>
      </div>

      {over > 0 && trip.budget > 0 && (
        <div className="over-box">
          <p className="over-title">
            ⚠️ Turen er <strong>{fmtKr(over)}</strong> over budget
          </p>
          <p className="small muted">
            Mest går til {topCat.label.toLowerCase()} ({Math.round((calc.byCategory[topCat.key] / calc.total) * 100)} %). Dyreste stop:{' '}
            {topStops.map((s) => `${s.stop.name} ${fmtKr(s.total)}`).join(' · ')}
          </p>
          {suggestions.length > 0 && (
            <ul className="over-list">
              {suggestions.map((sg) => (
                <li key={sg.text}>
                  <span>
                    {sg.text} sparer <strong>{fmtKr(sg.saves)}</strong>
                  </span>
                  {onApply && (
                    <button className="btn small" onClick={() => onApply(`✂️ ${sg.text} – sparer ${fmtKr(sg.saves)}`, sg.patch)}>
                      Gør det
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {onAskAI && (
            <button
              className="btn ghost small"
              onClick={() =>
                onAskAI(`Turen er ${fmtKr(over)} over budget. Hvad kan jeg skære ned på, uden at det går ud over de vigtigste oplevelser?`)
              }
            >
              ✨ Spørg Rejse-AI om flere idéer
            </button>
          )}
        </div>
      )}

      {showTable ? (
        <table className="table">
          <thead>
            <tr>
              <th>Kategori</th>
              <th className="r">Beløb</th>
              <th className="r">Andel</th>
            </tr>
          </thead>
          <tbody>
            {CATEGORIES.map((c) => (
              <tr key={c.key}>
                <td>
                  <i className="swatch" style={{ background: COLOR[c.key] }} /> {c.label}
                </td>
                <td className="r">{fmtKr(calc.byCategory[c.key])}</td>
                <td className="r">{calc.total ? Math.round((calc.byCategory[c.key] / calc.total) * 100) : 0} %</td>
              </tr>
            ))}
            <tr className="total">
              <td>I alt</td>
              <td className="r">{fmtKr(calc.total)}</td>
              <td className="r">100 %</td>
            </tr>
            <tr>
              <td>Budget</td>
              <td className="r">{fmtKr(trip.budget)}</td>
              <td />
            </tr>
          </tbody>
        </table>
      ) : (
        <>
          <h3 className="sub">Fordeling på kategorier</h3>
          <div className="stack-wrap">
            <div className="stack" role="img" aria-label="Samlet pris fordelt på kategorier">
              {CATEGORIES.map((c) => {
                const v = calc.byCategory[c.key];
                if (!v) return null;
                return (
                  <div
                    key={c.key}
                    className="seg"
                    style={{ width: `${(v / scale) * 100}%`, background: COLOR[c.key] }}
                    onMouseMove={(e) =>
                      move(e, {
                        title: c.label,
                        rows: [
                          [fmtKr(v), `${Math.round((v / calc.total) * 100)} % af turen`, c.key],
                        ],
                      })
                    }
                  />
                );
              })}
            </div>
            {trip.budget > 0 && (
              <div className="budget-mark" style={{ left: `${budgetPos}%` }}>
                <span>Budget {fmtKr(trip.budget)}</span>
              </div>
            )}
          </div>
          <ul className="legend">
            {CATEGORIES.map((c) => (
              <li key={c.key}>
                <i className="swatch" style={{ background: COLOR[c.key] }} />
                <span>{c.label}</span>
                <strong>{fmtKr(calc.byCategory[c.key])}</strong>
              </li>
            ))}
          </ul>

          <h3 className="sub">Pris pr. stop</h3>
          {stopRows.length === 0 && <p className="muted">Tilføj stop for at se fordelingen.</p>}
          <div className="bars">
            {stopRows.map((r) => (
              <div
                key={r.label}
                className="bar-row"
                onMouseMove={(e) =>
                  move(e, {
                    title: r.label,
                    rows: [
                      ...r.parts.map(([k, v]) => [CATEGORIES.find((c) => c.key === k)!.label, fmtKr(v), k] as [string, string, CategoryKey]),
                      ['I alt', fmtKr(r.total)],
                    ],
                  })
                }
              >
                <span className="bar-label">{r.label}</span>
                <div className="bar-track">
                  {r.parts.map(([k, v]) =>
                    v > 0 ? <div key={k} className="seg" style={{ width: `${(v / maxStop) * 100}%`, background: COLOR[k] }} /> : null,
                  )}
                </div>
                <span className="bar-value">{fmtKr(r.total)}</span>
              </div>
            ))}
          </div>
        </>
      )}

      {tip && (
        <div className="tooltip" style={{ left: tip.x + 14, top: tip.y + 14 }}>
          <strong>{tip.title}</strong>
          {tip.rows.map(([a, b, k], i) => (
            <div key={i} className="tip-row">
              {k ? <i className="swatch" style={{ background: COLOR[k] }} /> : <i className="swatch blank" />}
              <span>{a}</span>
              <b>{b}</b>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
