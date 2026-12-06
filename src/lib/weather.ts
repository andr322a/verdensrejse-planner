import { climateFor, type Climate } from '../data/climate';
import { addDays } from './format';

export const MONTHS_SHORT = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];

export type Quality = 'god' | 'ok' | 'daarlig';
export type Season = 'H' | 'M' | 'L';

export const RAIN_LABEL = ['tørt', 'lidt regn', 'en del regn', 'regntid'];
export const RAIN_ICON = ['☀️', '🌤️', '🌦️', '🌧️'];
export const SEASON_LABEL: Record<Season, string> = { H: 'højsæson', M: 'mellemsæson', L: 'lavsæson' };
export const QUALITY_LABEL: Record<Quality, string> = { god: 'Godt vejr', ok: 'OK vejr', daarlig: 'Pas på vejret' };

/** Overnatning er lidt dyrere i højsæsonen og lidt billigere i lavsæsonen. */
const SEASON_PRICE: Record<Season, number> = { H: 1.15, M: 1, L: 0.9 };

export interface StopWeather {
  /** Gennemsnitlig dagtemperatur i perioden (°C) */
  temp: number;
  rain: 0 | 1 | 2 | 3;
  season: Season;
  /** Måneder opholdet dækker, fx "jul–aug" */
  period: string;
  warnings: string[];
  /** Bedste måneder at være der, fx "nov–feb" */
  best: string;
  quality: Quality;
  /** Faktor på prisen for overnatning (højsæson 1,15 · lavsæson 0,9) */
  priceFactor: number;
}

function isGoodMonth(c: Climate, m: number, strict: boolean) {
  if (c.rain[m] > 1 || c.hazard?.months[m]) return false;
  return !strict || (c.temp[m] >= 15 && c.temp[m] <= 34);
}

/** Lav en liste af måneder om til korte intervaller: [nov, dec, jan, feb, jul] → "nov–feb, jul". */
export function monthRanges(months: boolean[]): string {
  if (months.every(Boolean)) return 'hele året';
  if (!months.some(Boolean)) return '';
  // Start efter en måned der ikke er med, så intervaller hen over nytår hænger sammen
  const start = months.findIndex((v) => !v);
  const parts: string[] = [];
  let runStart = -1;
  for (let k = 1; k <= 12; k++) {
    const m = (start + k) % 12;
    if (months[m] && runStart < 0) runStart = m;
    const next = (m + 1) % 12;
    if (months[m] && (!months[next] || k === 12)) {
      parts.push(runStart === m ? MONTHS_SHORT[m] : `${MONTHS_SHORT[runStart]}–${MONTHS_SHORT[m]}`);
      runStart = -1;
    }
  }
  return parts.join(', ');
}

export function bestMonths(c: Climate): string {
  const strict = c.rain.map((_, m) => isGoodMonth(c, m, true));
  return monthRanges(strict.some(Boolean) ? strict : c.rain.map((_, m) => isGoodMonth(c, m, false)));
}

/** Vejret for et ophold fra ankomst og et antal nætter frem. null hvis vi ikke har klimadata for stedet. */
export function stopWeather(name: string, country: string, arrival: Date, nights: number): StopWeather | null {
  const c = climateFor(name, country);
  if (!c) return null;

  // Antal nætter i hver måned
  const share = new Array(12).fill(0);
  const n = Math.max(1, Math.min(Math.round(nights), 366));
  for (let i = 0; i < n; i++) share[addDays(arrival, i).getMonth()] += 1 / n;
  const months = share.map((s, m) => ({ m, s })).filter((x) => x.s > 0);
  const main = months.filter((x) => x.s >= 0.25);

  const temp = Math.round(months.reduce((t, x) => t + c.temp[x.m] * x.s, 0));
  const rainAvg = months.reduce((t, x) => t + c.rain[x.m] * x.s, 0);
  const priceFactor = months.reduce((t, x) => t + SEASON_PRICE[c.season[x.m]] * x.s, 0);
  const seasonShare: Record<Season, number> = { H: 0, M: 0, L: 0 };
  for (const x of months) seasonShare[c.season[x.m]] += x.s;
  const season = (Object.keys(seasonShare) as Season[]).reduce((a, b) => (seasonShare[b] > seasonShare[a] ? b : a));

  const names = (ms: { m: number }[]) => monthRanges(share.map((_, m) => ms.some((x) => x.m === m)));
  const warnings: string[] = [];
  const wet = main.filter((x) => c.rain[x.m] === 3);
  if (wet.length) warnings.push(`Regntid i ${names(wet)}`);
  const hazard = c.hazard && main.filter((x) => c.hazard!.months[x.m]);
  if (hazard?.length) warnings.push(`${c.hazard!.text} (${names(hazard)})`);
  if (temp <= 5) warnings.push(`Koldt – ca. ${temp}° om dagen`);
  if (temp >= 37 && !c.hazard?.text.includes('hede')) warnings.push(`Meget varmt – ca. ${temp}°`);

  const period = monthRanges(share.map((s) => s > 0));
  const quality: Quality = warnings.length ? 'daarlig' : rainAvg >= 1.5 || temp < 12 ? 'ok' : 'god';

  return {
    temp,
    rain: Math.min(3, Math.round(rainAvg)) as StopWeather['rain'],
    season,
    period,
    warnings,
    best: bestMonths(c),
    quality,
    priceFactor: Math.round(priceFactor * 100) / 100,
  };
}

/** Én linje til tooltips og AI'en: "☀️ ca. 31° · tørt · højsæson". */
export function weatherLine(w: StopWeather): string {
  return `${RAIN_ICON[w.rain]} ca. ${w.temp}° · ${RAIN_LABEL[w.rain]} · ${SEASON_LABEL[w.season]}`;
}
