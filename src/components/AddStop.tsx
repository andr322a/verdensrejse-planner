import { useEffect, useMemo, useRef, useState } from 'react';
import { CATALOG, guessRegion, type CatalogPlace } from '../data/places';
import { baseCost } from '../lib/estimate';
import { flag } from '../data/countryInfo';

interface Props {
  onAdd: (place: CatalogPlace) => void;
  onClose: () => void;
}

interface NominatimResult {
  display_name: string;
  lat: string;
  lon: string;
  name?: string;
  address?: { country?: string; city?: string; town?: string; village?: string };
}

const norm = (s: string) => s.toLocaleLowerCase('da').normalize('NFD').replace(/[̀-ͯ]/g, '');

export function AddStop({ onAdd, onClose }: Props) {
  const [q, setQ] = useState('');
  const [region, setRegion] = useState<string>('Alle');
  const [remote, setRemote] = useState<CatalogPlace[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => inputRef.current?.focus(), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const regions = useMemo(() => ['Alle', ...new Set(CATALOG.map((p) => p.region))], []);
  const matches = useMemo(() => {
    const nq = norm(q.trim());
    return CATALOG.filter(
      (p) =>
        (region === 'Alle' || p.region === region) &&
        (!nq || norm(p.name).includes(nq) || norm(p.country).includes(nq)),
    );
  }, [q, region]);

  async function searchEverywhere() {
    if (!q.trim()) return;
    setLoading(true);
    setError('');
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=6&accept-language=da&q=${encodeURIComponent(q.trim())}`;
      const res = await fetch(url, { headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error(String(res.status));
      const data: NominatimResult[] = await res.json();
      setRemote(
        data.map((r) => {
          const lat = Number(r.lat);
          const lng = Number(r.lon);
          const region = guessRegion(lat, lng);
          const name = r.name || r.address?.city || r.address?.town || r.address?.village || r.display_name.split(',')[0];
          const country = r.address?.country ?? '';
          const d = baseCost({ name, country, region }); // landets prisniveau, ellers verdensdelens
          return { name, country, region, lat, lng, bed: d.bed, day: d.day };
        }),
      );
    } catch {
      setError('Kunne ikke søge lige nu. Tjek internetforbindelsen og prøv igen.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="Tilføj destination">
        <div className="modal-head">
          <h2>Tilføj destination</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Luk">✕</button>
        </div>
        <form
          className="search-row"
          onSubmit={(e) => {
            e.preventDefault();
            if (matches.length === 1) onAdd(matches[0]);
            else if (!matches.length) searchEverywhere();
          }}
        >
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setRemote(null);
            }}
            placeholder="Søg by eller land, fx Tokyo eller Peru"
            aria-label="Søg destination"
          />
        </form>
        <div className="chips" role="group" aria-label="Filtrér på region">
          {regions.map((r) => (
            <button key={r} className={`chip${r === region ? ' active' : ''}`} onClick={() => setRegion(r)}>
              {r}
            </button>
          ))}
        </div>

        <div className="results">
          {matches.map((p) => (
            <button key={p.name + p.country} className="result" onClick={() => onAdd(p)}>
              <strong>{p.name}</strong>
              <span>{flag(p.country)} {p.country}</span>
              <small>
                ca. {p.bed} kr./nat · {p.day} kr./dag
              </small>
            </button>
          ))}
          {!matches.length && !remote && <p className="muted">Ingen byer i kataloget matcher. Søg på hele kortet nedenfor.</p>}

          {remote && (
            <>
              <h3 className="results-head">Fra OpenStreetMap</h3>
              {remote.length === 0 && <p className="muted">Ingen resultater.</p>}
              {remote.map((p, i) => (
                <button key={i} className="result" onClick={() => onAdd(p)}>
                  <strong>{p.name}</strong>
                  <span>{flag(p.country)} {p.country}</span>
                  <small>ca. {p.bed} kr./nat · {p.day} kr./dag</small>
                </button>
              ))}
            </>
          )}
        </div>

        <div className="modal-foot">
          {error && <p className="error">{error}</p>}
          <button className="btn" onClick={searchEverywhere} disabled={!q.trim() || loading}>
            {loading ? 'Søger…' : `🔎 Søg "${q.trim() || '…'}" på hele kortet`}
          </button>
        </div>
      </div>
    </div>
  );
}
