import { cn } from '@/utils/cn';

export interface FinancialMetricCardProps {
  label: string;
  value: string;
  subtitle?: string;
  tone?: 'default' | 'forest' | 'positive' | 'negative' | 'accent' | 'muted';
  className?: string;
}

const toneClasses: Record<NonNullable<FinancialMetricCardProps['tone']>, string> = {
  default: 'text-ink text-2xl sm:text-[26px] font-bold',
  forest: 'text-forest text-2xl sm:text-[26px] font-bold',
  positive: 'text-positive text-2xl sm:text-[26px] font-bold',
  negative: 'text-negative text-2xl sm:text-[26px] font-bold',
  accent: 'text-gold-ink text-2xl sm:text-[26px] font-bold',
  muted: 'text-muted text-xl sm:text-[22px] font-semibold',
};

export function FinancialMetricCard({
  label,
  value,
  subtitle,
  tone = 'default',
  className,
}: FinancialMetricCardProps) {
  return (
    <div
      className={cn(
        'flex flex-col justify-between rounded-xl border border-border-warm bg-surface p-4 sm:p-5 print-break-avoid',
        className
      )}
    >
      <p className="text-xs font-medium text-muted-strong">{label}</p>
      <p className={cn('mt-1.5 font-display tracking-tight tabular-nums', toneClasses[tone])}>
        {value}
      </p>
      {subtitle ? (
        <p className="mt-1.5 text-xs leading-snug text-muted">{subtitle}</p>
      ) : null}
    </div>
  );
}
