import { useEffect, useRef, useState } from 'react';
import Globe, { type GlobeInstance } from 'globe.gl';
import { MeshBasicMaterial, type MeshPhongMaterial } from 'three';
import { feature, mesh } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import { geoContains } from 'd3-geo';
import type { Feature, Geometry } from 'geojson';
import worldTopo from 'world-atlas/countries-110m.json';
import type { Trip } from '../types';
import { CAPITALS } from '../data/capitals';
import { danishName, flag } from '../data/countryInfo';
import type { CatalogPlace } from '../data/places';
import type { TripCalc } from '../lib/calc';
import { fmtDate } from '../lib/format';
import { weatherLine } from '../lib/weather';
import { CountryCard } from './CountryCard';

interface Props {
  trip: Trip;
  /** Datoer og vejr pr. stop – til "Afspil turen" og landekortet */
  calc: TripCalc;
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Tilføj et sted fra landekortet (udelades for delte ture) */
  onAddPlace?: (p: CatalogPlace) => void;
}

/** Hvor længe "Afspil turen" bliver ved hvert stop (ms) */
const PLAY_STEP = 2600;

type CountryFeature = Feature<Geometry, { name: string }>;

const topo = worldTopo as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;

/** Fjerner "tomme" polygoner (fx en med fire ens punkter i Nordkorea), som får hex-beregningen til at fejle. */
type Ring = number[][];
const validRing = (r: Ring) => new Set(r.map((p) => p.join(','))).size >= 3;
function clean(f: CountryFeature): CountryFeature | null {
  const g = f.geometry;
  if (g.type === 'Polygon') return validRing(g.coordinates[0]) ? f : null;
  if (g.type === 'MultiPolygon') {
    const coordinates = g.coordinates.filter((poly) => validRing(poly[0]));
    return coordinates.length ? { ...f, geometry: { ...g, coordinates } } : null;
  }
  return f;
}

const COUNTRIES = (feature(topo, topo.objects.countries) as unknown as { features: CountryFeature[] }).features
  .filter((f) => f.properties.name !== 'Antarctica')
  .map(clean)
  .filter((f): f is CountryFeature => f !== null);

/** Landegrænser og kystlinjer som linjer (de delte grænser kun én gang) */
interface Border {
  points: number[][];
  coast: boolean;
  /** Kanten om landet under musen */
  hover?: boolean;
}
const BORDERS: Border[] = [
  ...mesh(topo, topo.objects.countries, (a, b) => a === b).coordinates.map((points) => ({ points, coast: true })),
  ...mesh(topo, topo.objects.countries, (a, b) => a !== b).coordinates.map((points) => ({ points, coast: false })),
];

/** Landets yderkanter som linjer */
function outline(f: CountryFeature): Border[] {
  const g = f.geometry;
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
  return polys.map((rings) => ({ points: rings[0], coast: true, hover: true }));
}

/**
 * Materiale til det usynlige klik-lag over landene. Det må hverken tegne farve eller skrive i
 * dybdebufferen – ellers skjuler det prikkerne under sig (afhængigt af tegnerækkefølgen).
 */
const CLICK_LAYER = new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });

/** Under denne højde vises hovedstædernes navne (globussen starter i 2,7) */
const CAPITAL_NAMES_BELOW = 1.8;

interface Leg {
  startLat: number;
  startLng: number;
  endLat: number;
  endLng: number;
  fly: boolean;
  isReturn: boolean;
}

interface Pin {
  kind: 'stop' | 'home' | 'capital';
  id: string;
  lat: number;
  lng: number;
  label: string;
  title: string;
  selected?: boolean;
}

/** Stjernehimmel tegnet én gang på et canvas og brugt som baggrund. */
let starCache: string | null = null;
function starfield(): string {
  if (starCache) return starCache;
  const c = document.createElement('canvas');
  c.width = 1200;
  c.height = 800;
  const ctx = c.getContext('2d')!;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 900; i++) {
    const r = rnd() < 0.92 ? rnd() * 0.9 + 0.2 : rnd() * 1.4 + 0.9;
    ctx.globalAlpha = 0.25 + rnd() * 0.75;
    ctx.fillStyle = rnd() < 0.15 ? '#ffe8c2' : rnd() < 0.3 ? '#c9dcff' : '#ffffff';
    ctx.beginPath();
    ctx.arc(rnd() * c.width, rnd() * c.height, r, 0, Math.PI * 2);
    ctx.fill();
  }
  starCache = c.toDataURL('image/png');
  return starCache;
}

export default function GlobeView({ trip, calc, selectedId, onSelect, onAddPlace }: Props) {
  const [country, setCountry] = useState<{ name: string; lat: number; lng: number } | null>(null);
  const [playIdx, setPlayIdx] = useState<number | null>(null); // -1 = hjemme før afrejse, stops.length = hjem igen
  const playing = playIdx !== null;
  const playingRef = useRef(false);
  playingRef.current = playing;
  const hoverRef = useRef<object | null>(null);
  const elRef = useRef<HTMLDivElement>(null);
  const globeRef = useRef<GlobeInstance | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const idleTimer = useRef<number>();

  // Opret globussen én gang
  useEffect(() => {
    const el = elRef.current;
    if (!el) return;
    const g = new Globe(el, { animateIn: true })
      .backgroundColor('rgba(0,0,0,0)')
      .showAtmosphere(true)
      .atmosphereColor('#6fb6ff')
      .atmosphereAltitude(0.2)
      .showGraticules(true)
      .hexPolygonResolution(3)
      .hexPolygonMargin(0.42)
      .hexPolygonUseDots(true)
      .hexPolygonAltitude(0.004)
      .arcStartLat('startLat')
      .arcStartLng('startLng')
      .arcEndLat('endLat')
      .arcEndLng('endLng')
      .arcColor((d: object) => {
        const l = d as Leg;
        if (l.isReturn) return ['rgba(124,196,255,0.25)', 'rgba(124,196,255,0.25)'];
        return l.fly ? ['#8fd0ff', '#ffb35c'] : ['#8fd0ff', '#8fd0ff'];
      })
      .arcStroke((d: object) => ((d as Leg).fly ? 0.45 : 0.7))
      .arcAltitudeAutoScale(0.32)
      .arcAltitude((d: object) => ((d as Leg).fly ? null : 0.006))
      .arcDashLength((d: object) => ((d as Leg).fly ? 0.4 : 1))
      .arcDashGap((d: object) => ((d as Leg).fly ? 0.12 : 0))
      .arcDashInitialGap(() => Math.random())
      .arcDashAnimateTime((d: object) => ((d as Leg).fly ? 3200 : 0))
      .htmlLat('lat')
      .htmlLng('lng')
      .htmlAltitude(0.012)
      .htmlElement((d: object) => {
        const p = d as Pin;
        if (p.kind === 'capital') {
          // Hovedstad: lille prik + navn (navnet vises først, når man zoomer ind)
          const node = document.createElement('div');
          node.className = 'gcap';
          const name = document.createElement('span');
          name.textContent = p.label;
          node.append(name);
          node.title = p.title;
          return node;
        }
        const node = document.createElement('button');
        node.className = `gpin${p.kind === 'home' ? ' gpin-home' : ''}${p.selected ? ' gpin-selected' : ''}`;
        const num = document.createElement('span');
        num.textContent = p.label;
        const title = document.createElement('b');
        title.textContent = p.title;
        node.append(num, title);
        node.setAttribute('aria-label', p.title);
        if (p.kind === 'stop') node.onclick = () => onSelectRef.current(p.id);
        // Klik på en nål må ikke også tælle som klik på landet bagved
        for (const ev of ['pointerdown', 'pointerup', 'click'] as const) node.addEventListener(ev, (e) => e.stopPropagation());
        return node;
      })
      .htmlElementVisibilityModifier((node, visible) => {
        node.style.opacity = visible ? '1' : '0';
        node.style.pointerEvents = visible && node.tagName === 'BUTTON' ? 'auto' : 'none';
      })
      // Usynlige lande ovenpå, så man kan klikke på et land (også mellem prikkerne)
      .polygonsData(COUNTRIES)
      .polygonAltitude(0.007) // over prikker og grænser, så klikket rammer landet
      .polygonCapMaterial(() => CLICK_LAYER)
      .polygonSideMaterial(() => CLICK_LAYER)
      .polygonStrokeColor(() => false)
      .polygonsTransitionDuration(0)
      .onPolygonHover((f: object | null) => {
        if (f === hoverRef.current) return;
        hoverRef.current = f;
        el.style.cursor = f ? 'pointer' : '';
        // Landet under musen får en lys kant (en farvet flade ville dække prikkerne)
        g.pathsData(f ? [...BORDERS, ...outline(f as CountryFeature)] : BORDERS);
      })
      .onPolygonClick((f: object, _e: MouseEvent, at: { lat: number; lng: number }) => {
        if (playingRef.current) return;
        setCountry({ name: danishName((f as CountryFeature).properties.name), lat: at.lat, lng: at.lng });
      })
      .onGlobeClick(() => setCountry(null))
      .pathsData(BORDERS)
      .pathPoints('points')
      .pathPointLat((p: number[]) => p[1])
      .pathPointLng((p: number[]) => p[0])
      .pathPointAlt(0.0045)
      .pathColor((d: object) =>
        (d as Border).hover ? 'rgba(255,255,255,0.95)' : (d as Border).coast ? 'rgba(175,215,255,0.85)' : 'rgba(175,215,255,0.6)',
      )
      // Tykkelse i pixels (tynde 1px-linjer forsvinder mellem prikkerne på skærme med høj opløsning)
      .pathStroke((d: object) => ((d as Border).hover ? 2.2 : (d as Border).coast ? 1.4 : 1))
      .pathResolution(1)
      .pathTransitionDuration(0)
      .ringLat('lat')
      .ringLng('lng')
      .ringColor(() => (t: number) => `rgba(255,179,92,${1 - t})`)
      .ringMaxRadius(4.5)
      .ringPropagationSpeed(2.5)
      .ringRepeatPeriod(1100);

    const mat = g.globeMaterial() as MeshPhongMaterial;
    mat.color.set('#0a1a36');
    mat.emissive.set('#050d1f');
    mat.shininess = 12;

    const controls = g.controls();
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.35;
    controls.addEventListener('start', () => {
      controls.autoRotate = false;
      setPlayIdx(null); // træk i globussen stopper afspilningen
      window.clearTimeout(idleTimer.current);
    });
    controls.addEventListener('end', () => {
      window.clearTimeout(idleTimer.current);
      idleTimer.current = window.setTimeout(() => (controls.autoRotate = true), 12000);
    });

    g.pointOfView({ lat: 15, lng: trip.home.lng + 70, altitude: 2.7 });
    const showNames = (alt: number) => el.classList.toggle('show-cap-names', alt < CAPITAL_NAMES_BELOW);
    g.onZoom((pov) => showNames(pov.altitude));
    showNames(2.7);
    globeRef.current = g;

    const ro = new ResizeObserver(() => g.width(el.clientWidth).height(el.clientHeight));
    ro.observe(el);
    return () => {
      ro.disconnect();
      window.clearTimeout(idleTimer.current);
      g._destructor();
      el.innerHTML = '';
      globeRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Data: rute, markører og besøgte lande
  useEffect(() => {
    const g = globeRef.current;
    if (!g) return;
    const pts = [trip.home, ...trip.stops];
    const legs: Leg[] = trip.stops.map((s, i) => ({
      startLat: pts[i].lat,
      startLng: pts[i].lng,
      endLat: s.lat,
      endLng: s.lng,
      fly: s.transport === 'fly',
      isReturn: false,
    }));
    if (trip.stops.length) {
      const last = trip.stops[trip.stops.length - 1];
      legs.push({ startLat: last.lat, startLng: last.lng, endLat: trip.home.lat, endLng: trip.home.lng, fly: trip.returnTransport === 'fly', isReturn: true });
    }
    const visited = new Set<CountryFeature>();
    for (const s of trip.stops) {
      const f = COUNTRIES.find((c) => geoContains(c, [s.lng, s.lat]));
      if (f) visited.add(f);
    }
    g.arcsData(legs)
      .hexPolygonsData(COUNTRIES)
      .hexPolygonColor((f: object) => (visited.has(f as CountryFeature) ? '#ffb35c' : 'rgba(150,195,255,0.55)'));
  }, [trip]);

  // Valgt stop: pulserende ring + drej globussen derhen
  useEffect(() => {
    const g = globeRef.current;
    if (!g) return;
    const playing = playIdx !== null ? (playIdx >= 0 && playIdx < trip.stops.length ? trip.stops[playIdx] : trip.home) : null;
    const s = playing ?? trip.stops.find((x) => x.id === selectedId);
    g.ringsData(s ? [{ lat: s.lat, lng: s.lng }] : []);
    const places = [trip.home, ...trip.stops];
    // Hovedstæder, der ikke ligger oven i et stop (de står først, så stop-nålene ligger øverst)
    const capitals: Pin[] = CAPITALS.filter(([, , lat, lng]) => !places.some((p) => Math.abs(p.lat - lat) < 0.6 && Math.abs(p.lng - lng) < 0.6)).map(
      ([name, country, lat, lng]) => ({ kind: 'capital', id: `cap-${name}`, lat, lng, label: name, title: `${name} – hovedstad i ${country}` }),
    );
    const pins: Pin[] = [
      ...capitals,
      { kind: 'home', id: 'home', lat: trip.home.lat, lng: trip.home.lng, label: '⌂', title: `Hjem: ${trip.home.name}` },
      ...trip.stops.map((x, i): Pin => ({ kind: 'stop', id: x.id, lat: x.lat, lng: x.lng, label: String(i + 1), title: `${flag(x.country)} ${i + 1}. ${x.name}`.trim(), selected: playIdx !== null ? i === playIdx : x.id === selectedId })),
    ];
    g.htmlElementsData(pins);
  }, [selectedId, trip, playIdx]);

  // Afspil turen: flyv fra stop til stop
  useEffect(() => {
    const g = globeRef.current;
    if (!g || playIdx === null) return;
    const n = trip.stops.length;
    const p = playIdx >= 0 && playIdx < n ? trip.stops[playIdx] : trip.home;
    g.controls().autoRotate = false;
    g.pointOfView({ lat: p.lat, lng: p.lng, altitude: playIdx === n ? 2.4 : 1.6 }, 1500);
    const t = window.setTimeout(() => setPlayIdx((i) => (i === null || i >= n ? null : i + 1)), playIdx === n ? PLAY_STEP + 1200 : PLAY_STEP);
    return () => window.clearTimeout(t);
  }, [playIdx, trip]);

  // Drej kun globussen når der vælges et nyt stop (ikke ved hver redigering)
  useEffect(() => {
    const g = globeRef.current;
    const s = trip.stops.find((x) => x.id === selectedId);
    if (g && s) {
      g.controls().autoRotate = false;
      g.pointOfView({ lat: s.lat, lng: s.lng, altitude: 1.7 }, 1200);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const n = trip.stops.length;
  const cur = playIdx !== null && playIdx >= 0 && playIdx < n ? calc.stops[playIdx] : null;

  return (
    <div className="globe" style={{ backgroundImage: `url(${starfield()})` }} role="region" aria-label="Globus med ruten">
      <div ref={elRef} className="globe-canvas" />

      {country && !playing && (
        <CountryCard
          country={country.name}
          at={country}
          calc={calc}
          onAdd={onAddPlace && ((p) => (onAddPlace(p), setCountry(null)))}
          onClose={() => setCountry(null)}
        />
      )}

      {playing && (
        <div className="play-caption" aria-live="polite">
          {cur ? (
            <>
              <div className="pc-title">
                {flag(cur.stop.country)} {cur.index + 1}. {cur.stop.name}
                <span className="pc-count">
                  {cur.index + 1}/{n}
                </span>
              </div>
              <div className="pc-sub">
                {fmtDate(cur.arrival)} – {fmtDate(cur.departure)} · {cur.stop.nights} nætter
                {cur.weather && ` · ${weatherLine(cur.weather)}`}
              </div>
            </>
          ) : playIdx === -1 ? (
            <div className="pc-title">⌂ Afrejse fra {trip.home.name} · {fmtDate(calc.startDate)}</div>
          ) : (
            <>
              <div className="pc-title">⌂ Hjem til {trip.home.name} · {fmtDate(calc.endDate)}</div>
              <div className="pc-sub">
                {calc.days} dage · {calc.countries.length} lande · {Math.round(calc.totalKm).toLocaleString('da-DK')} km
              </div>
            </>
          )}
          <div className="pc-progress" style={{ width: `${(((playIdx ?? 0) + 1) / (n + 1)) * 100}%` }} />
        </div>
      )}

      {n > 0 && (
        <button
          className="play-btn"
          onClick={() => {
            setCountry(null);
            setPlayIdx(playing ? null : -1);
          }}
        >
          {playing ? '■ Stop' : '▶ Afspil turen'}
        </button>
      )}
    </div>
  );
}
