import { useId } from 'react';
import { formatINR } from '@/utils/currency';

export interface SliderInputProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: 'currency' | 'percent' | 'years' | 'number';
  onChange: (val: number) => void;
  helper?: string;
}

export function SliderInput({
  label,
  value,
  min,
  max,
  step = 1,
  unit = 'number',
  onChange,
  helper,
}: SliderInputProps) {
  const id = useId();
  const displayHint =
    unit === 'currency'
      ? formatINR(value)
      : unit === 'percent'
        ? `${value}%`
        : unit === 'years'
          ? `${value} yrs`
          : String(value);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-xs font-semibold text-ink">
          {label}
        </label>
        <span className="text-xs font-medium text-forest tabular-nums">{displayHint}</span>
      </div>
      <div className="flex items-center gap-3">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : min}
          onChange={(e) => onChange(Number.parseFloat(e.target.value))}
          aria-label={`${label} slider`}
          className="h-1.5 flex-1 cursor-pointer appearance-none rounded-lg bg-border-warm accent-[#193d35]"
        />
        <input
          id={id}
          type="number"
          min={0}
          step={step}
          value={Number.isFinite(value) ? value : ''}
          onChange={(e) => {
            const parsed = Number.parseFloat(e.target.value);
            onChange(Number.isFinite(parsed) ? parsed : 0);
          }}
          className="h-9 w-28 rounded-lg border border-border-warm bg-surface px-2.5 text-right text-xs font-medium text-ink tabular-nums focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15"
        />
      </div>
      {helper ? <p className="text-[11px] text-muted">{helper}</p> : null}
    </div>
  );
}
