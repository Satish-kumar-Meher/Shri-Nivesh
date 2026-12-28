import { forwardRef, useId, type SelectHTMLAttributes } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/utils/cn';

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  helperText?: string;
  error?: string;
  options: SelectOption[];
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, id, label, helperText, error, options, ...props }, ref) => {
    const generatedId = useId();
    const selectId = id ?? generatedId;
    const messageId = `${selectId}-message`;

    return (
      <div className="flex flex-col gap-1.5 w-full">
        {label ? (
          <label htmlFor={selectId} className="text-[13px] font-medium text-ink">
            {label}
          </label>
        ) : null}
        <div className="relative">
          <select
            ref={ref}
            id={selectId}
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={error || helperText ? messageId : undefined}
            className={cn(
              'w-full h-11 sm:h-10 appearance-none rounded-lg border bg-surface pl-3 pr-9 text-sm text-ink transition-colors duration-150 cursor-pointer',
              'focus:outline-none focus:border-forest focus:ring-2 focus:ring-forest/15',
              error ? 'border-negative' : 'border-border-warm',
              className
            )}
            {...props}
          >
            {options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted"
            aria-hidden="true"
          />
        </div>
        {error ? (
          <p id={messageId} className="text-xs text-negative" role="alert">
            {error}
          </p>
        ) : helperText ? (
          <p id={messageId} className="text-xs text-muted">
            {helperText}
          </p>
        ) : null}
      </div>
    );
  }
);

Select.displayName = 'Select';
