import { useEffect, useState } from 'react';

interface NumProps {
  label: string;
  value: number;
  onChange: (v: number) => void;
  suffix?: string;
  min?: number;
  step?: number;
  /** true = værdien er beregnet automatisk */
  auto?: boolean;
  /** Vises når feltet er manuelt – sætter det tilbage til beregnet */
  onReset?: () => void;
  hint?: string;
}

export function AutoTag({ auto, onReset }: { auto?: boolean; onReset?: () => void }) {
  if (auto === undefined) return null;
  return auto ? (
    <em className="auto-tag" title="Beregnet automatisk ud fra sted, afstand og rejsestil">auto</em>
  ) : (
    <button type="button" className="reset-tag" onClick={onReset} title="Brug den beregnede pris igen">
      ↺ beregn
    </button>
  );
}

/** Talfelt der tillader at feltet er tomt mens man skriver. */
export function NumField({ label, value, onChange, suffix, min = 0, step = 1, auto, onReset, hint }: NumProps) {
  const [text, setText] = useState(String(value));
  useEffect(() => {
    if (Number(text) !== value) setText(String(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <label className={`field${auto ? ' is-auto' : ''}`}>
      <span className="field-label">
        {label} <AutoTag auto={auto} onReset={onReset} />
      </span>
      <div className="input-wrap">
        <input
          type="number"
          inputMode="numeric"
          min={min}
          step={step}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            const n = Number(e.target.value);
            if (e.target.value !== '' && Number.isFinite(n)) onChange(Math.max(min, n));
          }}
          onBlur={() => {
            if (text === '' || !Number.isFinite(Number(text))) setText(String(value));
          }}
        />
        {suffix && <em>{suffix}</em>}
      </div>
      {hint && <small className="hint">{hint}</small>}
    </label>
  );
}

interface TextProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
}

export function TextField({ label, value, onChange, type = 'text', placeholder }: TextProps) {
  return (
    <label className="field">
      <span>{label}</span>
      <input type={type} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}
