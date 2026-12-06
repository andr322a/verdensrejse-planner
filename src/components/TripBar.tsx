import { useRef } from 'react';
import type { Trip } from '../types';

interface Props {
  trips: Trip[];
  activeId: string;
  saved: boolean;
  theme: 'auto' | 'light' | 'dark';
  onTheme: () => void;
  onSelect: (id: string) => void;
  onNew: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onShare: () => void;
  onExport: () => void;
  onImport: (file: File) => void;
}

const THEME_LABEL = { auto: '🌓 Auto', light: '☀️ Lys', dark: '🌙 Mørk' };

export function TripBar(p: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <header className="topbar">
      <div className="brand">
        <span className="logo" aria-hidden>🌍</span>
        <div>
          <h1>Verdensrejse-planner</h1>
          <span className={`save-state${p.saved ? '' : ' warn'}`}>{p.saved ? '✓ Gemt automatisk i browseren' : '⚠ Kunne ikke gemme – eksportér en backup'}</span>
        </div>
      </div>
      <div className="trip-controls">
        <label className="trip-select">
          <span className="sr-only">Vælg tur</span>
          <select value={p.activeId} onChange={(e) => p.onSelect(e.target.value)}>
            {p.trips.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <button className="btn" onClick={p.onNew}>+ Ny tur</button>
        <button className="btn" onClick={p.onShare} title="Lav et link, som familie og venner kan åbne">🔗 Del</button>
        <button className="btn" onClick={p.onDuplicate} title="Gem en kopi, så du kan lave en Plan B">Dupliker</button>
        <details className="menu">
          <summary className="btn" aria-label="Flere valg">⋯</summary>
          {/* Luk menuen, når man har valgt noget */}
          <div className="menu-pop" onClick={(e) => ((e.currentTarget.parentElement as HTMLDetailsElement).open = false)}>
            <button onClick={p.onExport}>⬇ Eksportér tur (fil)</button>
            <button onClick={() => fileRef.current?.click()}>⬆ Importér tur</button>
            <button onClick={p.onTheme}>{THEME_LABEL[p.theme]}</button>
            <button className="danger" onClick={p.onDelete}>🗑 Slet denne tur</button>
          </div>
        </details>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) p.onImport(f);
            e.target.value = '';
          }}
        />
      </div>
    </header>
  );
}
