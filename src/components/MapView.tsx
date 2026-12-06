import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Trip } from '../types';
import { greatCircle, unwrap, type LatLng } from '../lib/geo';

interface Props {
  trip: Trip;
  selectedId: string | null;
  onSelect: (id: string) => void;
  dark: boolean;
}

// OpenStreetMap-fliser: gratis og uden API-nøgle. Mørk tilstand laves med et CSS-filter.
const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

export function MapView({ trip, selectedId, onSelect, dark }: Props) {
  const elRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const lastFitKey = useRef('');

  // Opret kortet én gang
  useEffect(() => {
    if (!elRef.current || mapRef.current) return;
    const map = L.map(elRef.current, { worldCopyJump: false, minZoom: 1, zoomSnap: 0.5 }).setView([20, 40], 2);
    mapRef.current = map;
    L.tileLayer(TILE_URL, { attribution: ATTRIBUTION, maxZoom: 18, className: 'osm-tiles' }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(elRef.current);
    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      lastFitKey.current = '';
    };
  }, []);


  // Tegn rute og markører
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();

    const home: LatLng = [trip.home.lat, trip.home.lng];
    const pts: LatLng[] = [home, ...trip.stops.map((s) => [s.lat, s.lng] as LatLng)];
    if (trip.stops.length) pts.push(home);

    // Sammenhængende længdegrader langs hele ruten
    let prevLng = home[1];
    const allCoords: LatLng[] = [];
    const markerPos: LatLng[] = [];
    for (let i = 0; i < pts.length - 1 || i === 0; i++) {
      if (pts.length === 1) {
        markerPos.push(home);
        allCoords.push(home);
        break;
      }
      const a = pts[i];
      const b = pts[i + 1];
      const transport = i < trip.stops.length ? trip.stops[i].transport : trip.returnTransport;
      const raw = transport === 'fly' ? greatCircle(a, b) : [a, b];
      const path = unwrap(raw, prevLng);
      prevLng = path[path.length - 1][1];
      if (i === 0) markerPos.push(path[0]);
      markerPos.push(path[path.length - 1]);
      const isReturn = i === trip.stops.length;
      // Hjemrejsen tælles ikke med i zoom – ellers spænder en jordomrejse altid hele kloden
      if (!isReturn) allCoords.push(...path);

      L.polyline(path, {
        color: '#257de0',
        weight: transport === 'fly' ? 2 : 3,
        opacity: isReturn ? 0.45 : 0.9,
        dashArray: transport === 'fly' ? '6 6' : undefined,
        className: 'route-line',
      }).addTo(layer);
    }

    // Hjem-markør
    L.marker(markerPos[0], {
      icon: L.divIcon({ className: 'pin pin-home', html: '<span>⌂</span>', iconSize: [28, 28] }),
      title: `Hjem: ${trip.home.name}`,
      zIndexOffset: -100,
    })
      .bindTooltip(`Hjem: ${trip.home.name}`)
      .addTo(layer);

    trip.stops.forEach((s, i) => {
      const pos = markerPos[i + 1];
      const selected = s.id === selectedId;
      L.marker(pos, {
        icon: L.divIcon({
          className: `pin${selected ? ' pin-selected' : ''}`,
          html: `<span>${i + 1}</span>`,
          iconSize: selected ? [32, 32] : [26, 26],
        }),
        title: s.name,
        zIndexOffset: selected ? 1000 : i,
      })
        .bindTooltip(`${i + 1}. ${s.name}, ${s.country} · ${s.nights} nætter`)
        .on('click', () => onSelect(s.id))
        .addTo(layer);
    });

    // Zoom kun til ruten når selve ruten ændrer sig (ikke ved valg af stop)
    const fitKey = trip.id + '|' + pts.map((p) => p.join(',')).join(';');
    if (fitKey !== lastFitKey.current) {
      lastFitKey.current = fitKey;
      if (allCoords.length > 1) map.fitBounds(L.latLngBounds(allCoords), { padding: [30, 30], maxZoom: 6, animate: false });
      else map.setView(home, 3, { animate: false });
    }
  }, [trip, selectedId, onSelect]);

  // Flyv til valgt stop
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedId) return;
    const s = trip.stops.find((x) => x.id === selectedId);
    if (!s) return;
    const center = map.getCenter();
    let lng = s.lng;
    while (lng - center.lng > 180) lng -= 360;
    while (lng - center.lng < -180) lng += 360;
    if (!map.getBounds().pad(-0.1).contains([s.lat, lng])) map.panTo([s.lat, lng]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  return <div ref={elRef} className={`map${dark ? ' map-dark' : ''}`} role="region" aria-label="Verdenskort med ruten" />;
}
