import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/utils/cn';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: string;
  leadingIcon?: ReactNode;
  trailingText?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, id, label, helperText, error, leadingIcon, trailingText, ...props }, ref) => {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const messageId = `${inputId}-message`;

    return (
      <div className="flex flex-col gap-1.5 w-full">
        {label ? (
          <label htmlFor={inputId} className="text-[13px] font-medium text-ink">
            {label}
          </label>
        ) : null}
        <div className="relative flex items-center">
          {leadingIcon ? (
            <span className="pointer-events-none absolute left-3 text-muted" aria-hidden="true">
              {leadingIcon}
            </span>
          ) : null}
          <input
            ref={ref}
            id={inputId}
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={error || helperText ? messageId : undefined}
            className={cn(
              'w-full h-11 sm:h-10 rounded-lg border bg-surface px-3 text-sm text-ink placeholder:text-muted transition-colors duration-150 tabular-nums',
              'focus:outline-none focus:border-forest focus:ring-2 focus:ring-forest/15',
              error ? 'border-negative focus:border-negative focus:ring-negative/15' : 'border-border-warm',
              leadingIcon ? 'pl-9' : '',
              trailingText ? 'pr-12' : '',
              className
            )}
            {...props}
          />
          {trailingText ? (
            <span className="pointer-events-none absolute right-3 text-xs font-medium text-muted">
              {trailingText}
            </span>
          ) : null}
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

Input.displayName = 'Input';
