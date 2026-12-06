import type { TravelStyle } from '../types';
import { STYLES } from '../lib/estimate';

export function StyleSwitch({ value, onChange, disabled }: { value: TravelStyle; onChange: (s: TravelStyle) => void; disabled?: boolean }) {
  return (
    <div className="style-switch" role="radiogroup" aria-label="Rejsestil">
      {(Object.keys(STYLES) as TravelStyle[]).map((k) => (
        <button
          key={k}
          role="radio"
          aria-checked={value === k}
          className={value === k ? 'active' : ''}
          onClick={() => onChange(k)}
          disabled={disabled && value !== k}
          title={STYLES[k].desc}
        >
          <span aria-hidden>{STYLES[k].icon}</span> {STYLES[k].label}
        </button>
      ))}
    </div>
  );
}
