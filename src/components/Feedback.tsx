import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

/**
 * Små beskeder nederst på skærmen (med "Fortryd") og dialoger i sidens eget design,
 * i stedet for browserens grå confirm/prompt/alert-bokse.
 */

interface ToastOptions {
  /** Viser en "Fortryd"-knap, der kalder denne funktion */
  undo?: () => void;
  kind?: 'info' | 'error';
}

interface PromptOptions {
  title: string;
  label?: string;
  value?: string;
  okLabel?: string;
}

interface FeedbackApi {
  toast: (text: string, opts?: ToastOptions) => void;
  prompt: (opts: PromptOptions) => Promise<string | null>;
}

interface Toast extends ToastOptions {
  id: number;
  text: string;
}

const Ctx = createContext<FeedbackApi | null>(null);

export function useFeedback(): FeedbackApi {
  const api = useContext(Ctx);
  if (!api) throw new Error('useFeedback skal bruges inde i <FeedbackProvider>');
  return api;
}

let nextId = 1;

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [dialog, setDialog] = useState<(PromptOptions & { resolve: (v: string | null) => void }) | null>(null);
  const timers = useRef(new Map<number, number>());

  const dismiss = useCallback((id: number) => {
    window.clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setToasts((t) => t.filter((x) => x.id !== id));
  }, []);

  const toast = useCallback(
    (text: string, opts: ToastOptions = {}) => {
      const id = nextId++;
      setToasts((t) => [...t.slice(-2), { id, text, ...opts }]);
      timers.current.set(id, window.setTimeout(() => dismiss(id), opts.undo ? 7000 : 4500));
    },
    [dismiss],
  );

  const prompt = useCallback((opts: PromptOptions) => new Promise<string | null>((resolve) => setDialog({ ...opts, resolve })), []);

  const api = useMemo(() => ({ toast, prompt }), [toast, prompt]);

  return (
    <Ctx.Provider value={api}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast${t.kind === 'error' ? ' toast-error' : ''}`}>
            <span>{t.text}</span>
            {t.undo && (
              <button
                className="toast-undo"
                onClick={() => {
                  t.undo!();
                  dismiss(t.id);
                }}
              >
                ↶ Fortryd
              </button>
            )}
            <button className="toast-close" aria-label="Luk besked" onClick={() => dismiss(t.id)}>
              ✕
            </button>
          </div>
        ))}
      </div>
      {dialog && (
        <PromptDialog
          {...dialog}
          onDone={(v) => {
            dialog.resolve(v);
            setDialog(null);
          }}
        />
      )}
    </Ctx.Provider>
  );
}

function PromptDialog({ title, label, value = '', okLabel = 'OK', onDone }: PromptOptions & { onDone: (v: string | null) => void }) {
  const [text, setText] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    inputRef.current?.select();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onDone(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onDone]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onDone(null)}>
      <form
        className="modal dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        onSubmit={(e) => {
          e.preventDefault();
          onDone(text.trim());
        }}
      >
        <div className="modal-head">
          <h2 id="dialog-title">{title}</h2>
        </div>
        <div className="dialog-body">
          <label className="field">
            {label && <span>{label}</span>}
            <input ref={inputRef} value={text} onChange={(e) => setText(e.target.value)} />
          </label>
          <div className="dialog-actions">
            <button type="button" className="btn ghost" onClick={() => onDone(null)}>
              Annullér
            </button>
            <button type="submit" className="btn primary">
              {okLabel}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
