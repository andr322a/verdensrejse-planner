import type { Trip } from '../types';
import type { TripCalc } from '../lib/calc';
import { fmtDateYear, fmtKr, fmtNum } from '../lib/format';

export function Kpis({ trip, calc }: { trip: Trip; calc: TripCalc }) {
  const pct = trip.budget > 0 ? Math.min(100, (calc.total / trip.budget) * 100) : 0;
  const over = calc.remaining < 0;
  return (
    <section className="kpis" aria-label="Nøgletal">
      <div className="kpi kpi-hero">
        <span className="kpi-label">Samlet pris</span>
        <strong className="kpi-value">{fmtKr(calc.total)}</strong>
        <div className="meter" role="meter" aria-valuemin={0} aria-valuemax={trip.budget} aria-valuenow={calc.total} aria-label="Brugt af budget">
          <div className={`meter-fill${over ? ' over' : ''}`} style={{ width: `${pct}%` }} />
        </div>
        <span className={`kpi-sub ${over ? 'bad' : 'good'}`}>
          {over ? '▲ ' : '✓ '}
          {over ? `${fmtKr(-calc.remaining)} over budget` : `${fmtKr(calc.remaining)} tilbage af ${fmtKr(trip.budget)}`}
        </span>
      </div>
      <div className="kpi">
        <span className="kpi-label">Varighed</span>
        <strong className="kpi-value">{calc.days} dage</strong>
        <span className="kpi-sub">
          {calc.stops.length ? `${fmtDateYear(calc.startDate)} – ${fmtDateYear(calc.endDate)}` : 'Tilføj stop'}
        </span>
      </div>
      <div className="kpi">
        <span className="kpi-label">Pris pr. dag</span>
        <strong className="kpi-value">{fmtKr(calc.perDay)}</strong>
        <span className="kpi-sub">alt inklusive</span>
      </div>
      <div className="kpi">
        <span className="kpi-label">Lande</span>
        <strong className="kpi-value">{calc.countries.length}</strong>
        <span className="kpi-sub">
          {calc.regions.length} {calc.regions.length === 1 ? 'verdensdel' : 'verdensdele'}
        </span>
      </div>
      <div className="kpi">
        <span className="kpi-label">Distance</span>
        <strong className="kpi-value">{fmtNum(calc.totalKm)} km</strong>
        <span className="kpi-sub">{(calc.totalKm / 40075).toFixed(1).replace('.', ',')} × rundt om jorden</span>
      </div>
    </section>
  );
}
