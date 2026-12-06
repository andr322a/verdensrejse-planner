import type { TravelStyle } from '../types';
import { STYLES } from '../lib/estimate';

export function StyleSwitch({ value, onChange }: { value: TravelStyle; onChange: (s: TravelStyle) => void }) {
  return (
    <div className="style-switch" role="radiogroup" aria-label="Rejsestil">
      {(Object.keys(STYLES) as TravelStyle[]).map((k) => (
        <button
          key={k}
          role="radio"
          aria-checked={value === k}
          className={value === k ? 'active' : ''}
          onClick={() => onChange(k)}
          title={STYLES[k].desc}
        >
          <span aria-hidden>{STYLES[k].icon}</span> {STYLES[k].label}
        </button>
      ))}
    </div>
  );
}
