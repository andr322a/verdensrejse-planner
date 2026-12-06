import type { TripCalc } from '../lib/calc';
import { CATALOG, guessRegion, type CatalogPlace } from '../data/places';
import { CAPITALS } from '../data/capitals';
import { climateFor } from '../data/climate';
import { flag } from '../data/countryInfo';
import { baseCost, priceLevel } from '../lib/estimate';
import { bestMonths, MONTHS_SHORT, RAIN_ICON, RAIN_LABEL, SEASON_LABEL } from '../lib/weather';

interface Props {
  /** Dansk landenavn */
  country: string;
  /** Hvor man klikkede – bruges som sted, hvis landet hverken har byer i kataloget eller en kendt hovedstad */
  at: { lat: number; lng: number };
  calc: TripCalc;
  onAdd?: (p: CatalogPlace) => void;
  onClose: () => void;
}

const LEVEL = ['', 'Billigt', 'Mellem', 'Dyrt'];

/** Kort med vejr, prisniveau og bedste rejsetid for et land, man klikker på globussen. */
export function CountryCard({ country, at, calc, onAdd, onClose }: Props) {
  const cap = CAPITALS.find((c) => c[1] === country);
  const cities = CATALOG.filter((c) => c.country === country);
  const region = cities[0]?.region ?? guessRegion(cap?.[2] ?? at.lat, cap?.[3] ?? at.lng);
  const cost = baseCost({ name: '', country, region });
  const level = priceLevel({ name: '', country, region, lat: 0, lng: 0 });
  const climate = climateFor('', country);

  // Måneder hvor turen er i landet
  const onTrip = calc.stops.filter((s) => s.stop.country === country);
  const tripMonths = new Set<number>();
  for (const s of onTrip) for (let d = new Date(s.arrival); d < s.departure; d.setDate(d.getDate() + 1)) tripMonths.add(d.getMonth());

  // Steder man kan tilføje: byer fra kataloget, ellers hovedstaden, ellers hvor man klikkede
  const places: CatalogPlace[] = cities.length
    ? cities.slice(0, 6)
    : [
        {
          name: cap?.[0] ?? country,
          country,
          region,
          lat: cap?.[2] ?? at.lat,
          lng: cap?.[3] ?? at.lng,
          bed: cost.bed,
          day: cost.day,
        },
      ];

  return (
    <div className="country-card" role="dialog" aria-label={`Om ${country}`}>
      <div className="cc-head">
        <h3>
          <span aria-hidden>{flag(country)}</span> {country}
        </h3>
        <button className="cc-close" onClick={onClose} aria-label="Luk">
          ✕
        </button>
      </div>
      {cap && <p className="cc-line">Hovedstad: {cap[0]}</p>}
      <p className="cc-line">
        {cost.source === 'region' ? (
          <>Ingen prisdata for landet – skøn for {region}: </>
        ) : (
          <>
            <b className={`level level-${level}`}>{'$'.repeat(level)}</b> {LEVEL[level]} ·{' '}
          </>
        )}
        ca. {cost.bed} kr./nat og {cost.day} kr./dag
      </p>

      {climate ? (
        <>
          <div className="cc-months" role="table" aria-label="Vejret måned for måned">
            {MONTHS_SHORT.map((m, i) => (
              <div
                key={m}
                role="cell"
                className={`cc-m${tripMonths.has(i) ? ' on-trip' : ''} s-${climate.season[i]}`}
                title={`${m}: ca. ${climate.temp[i]}° · ${RAIN_LABEL[climate.rain[i]]} · ${SEASON_LABEL[climate.season[i]]}${climate.hazard?.months[i] ? ` · ${climate.hazard.text}` : ''}`}
              >
                <span className="cc-mn">{m[0].toUpperCase()}</span>
                <span aria-hidden>{climate.hazard?.months[i] ? '⚠️' : RAIN_ICON[climate.rain[i]]}</span>
                <span className="cc-t">{climate.temp[i]}°</span>
              </div>
            ))}
          </div>
          <p className="cc-line">
            <b>Bedste tid:</b> {bestMonths(climate) || 'ingen tydelig'}
            {climate.hazard && <span className="cc-warn"> · ⚠️ {climate.hazard.text}</span>}
          </p>
        </>
      ) : (
        <p className="cc-line cc-muted">Ingen vejrdata for landet endnu.</p>
      )}

      {onTrip.length > 0 && (
        <p className="cc-line cc-trip">
          På turen: {onTrip.map((s) => `${s.index + 1}. ${s.stop.name}`).join(', ')}
          {tripMonths.size > 0 && ' (markeret ovenfor)'}
        </p>
      )}

      {onAdd && (
        <div className="cc-add">
          <span className="cc-muted">Tilføj som stop:</span>
          {places.map((p) => (
            <button key={p.name} className="cc-chip" onClick={() => onAdd(p)}>
              + {p.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
