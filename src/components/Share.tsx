import { useEffect, useRef, useState } from 'react';
import type { Trip } from '../types';
import { shareLink } from '../lib/share';

/** Dialog der laver et link til turen, som man kan sende til familie og venner. */
export function ShareDialog({ trip, onClose }: { trip: Trip; onClose: () => void }) {
  const [link, setLink] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    shareLink(trip)
      .then((l) => alive && setLink(l))
      .catch(() => alive && setError('Kunne ikke lave linket i denne browser. Brug "Eksportér tur" i stedet.'));
    return () => {
      alive = false;
    };
  }, [trip]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      inputRef.current?.select();
      document.execCommand('copy');
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const canNativeShare = typeof navigator.share === 'function';

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal share-modal" role="dialog" aria-modal="true" aria-labelledby="share-title">
        <div className="modal-head">
          <h2 id="share-title">🔗 Del “{trip.name}”</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Luk">
            ✕
          </button>
        </div>
        <div className="share-body">
          <p className="small">
            Send linket til familie og venner. De kan se ruten, globussen, budgettet og vejret – men ikke ændre noget. Vil de lege med turen, kan de
            gemme deres egen kopi.
          </p>
          {error ? (
            <p className="share-error small">{error}</p>
          ) : (
            <div className="share-row">
              <input ref={inputRef} readOnly value={link || 'Laver link…'} aria-label="Del-link" onFocus={(e) => e.target.select()} />
              <button className="btn primary" onClick={copy} disabled={!link}>
                {copied ? '✓ Kopieret' : 'Kopiér'}
              </button>
            </div>
          )}
          {canNativeShare && link && (
            <button className="btn" onClick={() => navigator.share({ title: trip.name, text: `Se min rejseplan: ${trip.name}`, url: link }).catch(() => {})}>
              📤 Del via telefonen…
            </button>
          )}
          <ul className="share-notes muted small">
            <li>Linket er et øjebliksbillede. Ændrer du turen bagefter, skal du dele et nyt link.</li>
            <li>Hele turen ligger i selve linket – den bliver ikke gemt på nogen server.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

/** Topbjælke når man ser en tur, nogen har delt. */
export function SharedBar({ trip, onSave, onClose }: { trip: Trip; onSave: () => void; onClose: () => void }) {
  return (
    <header className="topbar shared-bar">
      <div className="brand">
        <span className="logo" aria-hidden>
          👀
        </span>
        <div>
          <h1>{trip.name}</h1>
          <span className="save-state">Delt tur · kun visning – ændringer gemmes ikke</span>
        </div>
      </div>
      <div className="trip-controls">
        <button className="btn primary" onClick={onSave} title="Gem turen i din egen browser, så du kan ændre den">
          ⭐ Gem som min tur
        </button>
        <button className="btn" onClick={onClose}>
          Til mine ture
        </button>
      </div>
    </header>
  );
}
