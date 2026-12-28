import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

export interface ChartContainerProps {
  title: string;
  subtitle?: string;
  provenance?: string;
  action?: ReactNode;
  children: ReactNode;
  heightClass?: string;
  className?: string;
}

export function ChartContainer({
  title,
  subtitle,
  provenance,
  action,
  children,
  heightClass = 'h-64 sm:h-72',
  className,
}: ChartContainerProps) {
  return (
    <div
      className={cn(
        'flex flex-col rounded-xl border border-border-warm bg-surface p-4 sm:p-6 print-break-avoid',
        className
      )}
    >
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-ink">{title}</h3>
          {subtitle ? <p className="mt-0.5 text-xs text-muted">{subtitle}</p> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <div className={cn('mb-3 w-full min-w-0', heightClass)}>{children}</div>
      {provenance ? (
        <p className="mt-auto border-t border-border-warm pt-2.5 text-xs text-muted">
          {provenance}
        </p>
      ) : null}
    </div>
  );
}
