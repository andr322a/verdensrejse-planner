import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import type Anthropic from '@anthropic-ai/sdk';
import type { Trip } from '../types';
import type { AgentHost, AgentSettings } from '../lib/agent';

// Anthropic-SDK'et hentes først, når den første besked sendes, så siden ikke bliver tungere at åbne
const loadAgent = () => import('../lib/agent');

const SETTINGS_KEY = 'verdensrejse.ai';

function loadSettings(): AgentSettings | null {
  try {
    const s = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null');
    if (s && (s.apiKey || s.baseURL)) return s;
  } catch {
    /* ignore */
  }
  return null;
}

interface ChatItem {
  role: 'user' | 'assistant' | 'error';
  text: string;
  actions?: string[];
}

interface Convo {
  items: ChatItem[];
  history: Anthropic.MessageParam[];
  undo?: Trip; // turen før AI'ens seneste ændringer
}

const SUGGESTIONS = [
  'Gør turen 15.000 kr. billigere',
  'Tilføj 2 uger i Sydamerika',
  'Er rækkefølgen af stoppene smart?',
  'Hvornår er der regntid de steder jeg skal hen?',
];

/** Lille markdown-light: **fed**, punktlister og linjeskift – uden innerHTML. */
function RichText({ text }: { text: string }) {
  const inline = (s: string): ReactNode[] =>
    s.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
      part.startsWith('**') && part.endsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : <Fragment key={i}>{part}</Fragment>,
    );
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (list.length) blocks.push(<ul key={`l${blocks.length}`}>{list.map((l, i) => <li key={i}>{inline(l)}</li>)}</ul>);
    list = [];
  };
  for (const raw of text.split('\n')) {
    const line = raw.trimEnd();
    const m = line.match(/^\s*(?:[-*•]|\d+\.)\s+(.*)$/);
    if (m) {
      list.push(m[1]);
      continue;
    }
    flush();
    if (!line.trim()) continue;
    const h = line.match(/^#{1,4}\s+(.*)$/);
    blocks.push(h ? <p key={blocks.length}><strong>{inline(h[1])}</strong></p> : <p key={blocks.length}>{inline(line)}</p>);
  }
  flush();
  return <>{blocks}</>;
}

interface Props {
  trip: Trip;
  host: AgentHost;
  onRestore: (trip: Trip) => void;
  /** Åbn panelet med et forslag til en besked (fx fra budgettet). n skifter for hver ny anmodning. */
  ask?: { text: string; n: number };
}

export function AgentPanel({ trip, host, onRestore, ask }: Props) {
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState<AgentSettings | null>(loadSettings);
  const [editingKey, setEditingKey] = useState(false);
  const [convos, setConvos] = useState<Record<string, Convo>>({});
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [liveActions, setLiveActions] = useState<string[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const convo: Convo = convos[trip.id] ?? { items: [], history: [] };
  const setConvo = (id: string, fn: (c: Convo) => Convo) =>
    setConvos((all) => ({ ...all, [id]: fn(all[id] ?? { items: [], history: [] }) }));

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [convo.items.length, liveActions.length, busy]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, busy]);

  useEffect(() => {
    if (!ask) return;
    setOpen(true);
    setInput(ask.text);
  }, [ask]);

  async function send(text: string) {
    if (!settings || !text.trim() || busy) return;
    const tripId = trip.id;
    const before = host.getTrip();
    const actions: string[] = [];
    setInput('');
    setBusy(true);
    setLiveActions([]);
    setConvo(tripId, (c) => ({ ...c, items: [...c.items, { role: 'user', text }] }));
    const ac = new AbortController();
    abortRef.current = ac;
    const agent = await loadAgent().catch(() => null);
    if (!agent) {
      setConvo(tripId, (c) => ({ ...c, items: [...c.items, { role: 'error', text: 'Kunne ikke hente AI-modulet. Tjek internettet.' }] }));
      setBusy(false);
      return;
    }
    try {
      const { messages, reply } = await agent.runAgent(
        settings,
        convo.history,
        text,
        host,
        (e) => {
          if (e.type === 'status') setStatus(e.text);
          else {
            actions.push(e.text);
            setLiveActions([...actions]);
          }
        },
        ac.signal,
      );
      setConvo(tripId, (c) => ({
        history: messages,
        items: [...c.items, { role: 'assistant', text: reply, actions }],
        undo: actions.length ? before : c.undo,
      }));
    } catch (e) {
      setConvo(tripId, (c) => ({
        ...c,
        items: [...c.items, { role: 'error', text: agent.describeError(e), actions }],
        undo: actions.length ? before : c.undo,
      }));
    } finally {
      setBusy(false);
      setStatus('');
      setLiveActions([]);
      abortRef.current = null;
    }
  }

  return (
    <>
      {!open && (
        <button className="ai-fab" onClick={() => setOpen(true)} aria-label="Åbn rejse-AI">
          <span aria-hidden>✨</span> Rejse-AI
        </button>
      )}
      {open && (
        <aside className="ai-panel" aria-label="Rejse-AI">
          <header className="ai-head">
            <div>
              <h2>✨ Rejse-AI</h2>
              <small className="muted">Claude Haiku · kan ændre "{trip.name}"</small>
            </div>
            <div className="ai-head-actions">
              {settings && convo.items.length > 0 && (
                <button className="icon-btn" title="Ny samtale" disabled={busy} onClick={() => setConvos((a) => ({ ...a, [trip.id]: { items: [], history: [] } }))}>
                  🗒️
                </button>
              )}
              {settings && (
                <button className="icon-btn" title="API-nøgle" onClick={() => setEditingKey((v) => !v)}>
                  ⚙️
                </button>
              )}
              <button className="icon-btn" aria-label="Luk" onClick={() => setOpen(false)}>
                ✕
              </button>
            </div>
          </header>

          {!settings || editingKey ? (
            <KeySetup
              initial={settings}
              onSave={(s) => {
                setSettings(s);
                setEditingKey(false);
                try {
                  if (s) localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
                  else localStorage.removeItem(SETTINGS_KEY);
                } catch {
                  /* ignore */
                }
              }}
              onCancel={settings ? () => setEditingKey(false) : undefined}
            />
          ) : (
            <>
              <div className="ai-list" ref={listRef}>
                {convo.items.length === 0 && (
                  <div className="ai-empty">
                    <p>Hej! Jeg kan hjælpe med at planlægge turen – og jeg kan ændre den for dig.</p>
                    <p className="muted small">Prøv fx:</p>
                    <div className="ai-suggestions">
                      {SUGGESTIONS.map((s) => (
                        <button key={s} className="chip" onClick={() => send(s)}>
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {convo.items.map((m, i) => (
                  <div key={i} className={`ai-msg ai-${m.role}`}>
                    {m.actions && m.actions.length > 0 && (
                      <ul className="ai-actions">
                        {m.actions.map((a, k) => (
                          <li key={k}>{a}</li>
                        ))}
                      </ul>
                    )}
                    {m.role === 'user' ? <p>{m.text}</p> : <RichText text={m.text} />}
                  </div>
                ))}
                {busy && (
                  <div className="ai-msg ai-assistant ai-busy">
                    {liveActions.length > 0 && (
                      <ul className="ai-actions">
                        {liveActions.map((a, k) => (
                          <li key={k}>{a}</li>
                        ))}
                      </ul>
                    )}
                    <p className="ai-typing">
                      <span />
                      <span />
                      <span /> {status}
                    </p>
                  </div>
                )}
              </div>

              {convo.undo && !busy && (
                <div className="ai-undo">
                  <span>AI'en har ændret turen.</span>
                  <button
                    className="btn small"
                    onClick={() => {
                      onRestore(convo.undo!);
                      setConvo(trip.id, (c) => ({
                        ...c,
                        undo: undefined,
                        items: [...c.items, { role: 'assistant', text: 'Ændringerne er fortrudt – turen er som før.' }],
                        history: [...c.history, { role: 'user', content: '[Brugeren fortrød dine seneste ændringer af turen.]' }, { role: 'assistant', content: 'Forstået.' }],
                      }));
                    }}
                  >
                    ↶ Fortryd
                  </button>
                </div>
              )}

              <form
                className="ai-input"
                onSubmit={(e) => {
                  e.preventDefault();
                  send(input);
                }}
              >
                <textarea
                  rows={2}
                  value={input}
                  placeholder="Skriv til rejse-AI'en…"
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      send(input);
                    }
                  }}
                  disabled={busy}
                  aria-label="Besked til rejse-AI"
                />
                {busy ? (
                  <button type="button" className="btn" onClick={() => abortRef.current?.abort()}>
                    Stop
                  </button>
                ) : (
                  <button type="submit" className="btn primary" disabled={!input.trim()}>
                    Send
                  </button>
                )}
              </form>
            </>
          )}
        </aside>
      )}
    </>
  );
}

function KeySetup({ initial, onSave, onCancel }: { initial: AgentSettings | null; onSave: (s: AgentSettings | null) => void; onCancel?: () => void }) {
  const [key, setKey] = useState(initial?.apiKey ?? '');
  const [proxy, setProxy] = useState(initial?.baseURL ?? '');
  const [accessCode, setAccessCode] = useState(initial?.accessCode ?? '');
  const usingProxy = /^https?:\/\//.test(proxy.trim());
  const valid = key.trim().length > 20 || usingProxy;
  return (
    <form
      className="ai-setup"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) onSave({ apiKey: key.trim(), baseURL: proxy.trim() || undefined, accessCode: (usingProxy && accessCode.trim()) || undefined });
      }}
    >
      <h3>Forbind til Claude</h3>
      <p className="small">
        Rejse-AI'en bruger <strong>Claude Haiku</strong> fra Anthropic. Den skal bruge en API-nøgle, som du får i{' '}
        <a href="https://platform.claude.com/" target="_blank" rel="noreferrer">
          Claude Console
        </a>{' '}
        (opret konto → API keys → Create key). Det koster typisk få øre pr. besked.
      </p>
      <label className="field">
        <span>API-nøgle</span>
        <input type="password" autoComplete="off" spellCheck={false} value={key} onChange={(e) => setKey(e.target.value)} placeholder="sk-ant-…" />
      </label>
      <details className="small" open={!!initial?.baseURL}>
        <summary>Avanceret: brug en proxy i stedet</summary>
        <p className="muted small" style={{ marginTop: 8 }}>
          Har du fået en proxy-adresse og en adgangskode, behøver du ingen API-nøgle – lad feltet ovenfor være tomt.
        </p>
        <label className="field" style={{ marginTop: 8 }}>
          <span>Proxy-URL (holder nøglen på en server)</span>
          <input type="url" value={proxy} onChange={(e) => setProxy(e.target.value)} placeholder="https://…workers.dev" />
        </label>
        <label className="field" style={{ marginTop: 8 }}>
          <span>Adgangskode</span>
          <input
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={accessCode}
            onChange={(e) => setAccessCode(e.target.value)}
            placeholder="Den kode du har fået til proxyen"
          />
        </label>
      </details>
      <p className="muted small">
        {usingProxy
          ? '🔒 Adgangskoden gemmes kun i denne browser og sendes kun til proxyen. Brug den ikke på en computer, som andre også bruger.'
          : '🔒 Nøglen gemmes kun i denne browser og sendes kun til Anthropic. Brug den ikke på en computer, som andre også bruger.'}
      </p>
      <div className="ai-setup-actions">
        {initial && (
          <button type="button" className="btn danger" onClick={() => onSave(null)}>
            Fjern nøgle
          </button>
        )}
        <span className="spacer" />
        {onCancel && (
          <button type="button" className="btn ghost" onClick={onCancel}>
            Annullér
          </button>
        )}
        <button type="submit" className="btn primary" disabled={!valid}>
          Gem
        </button>
      </div>
    </form>
  );
}
