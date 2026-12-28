import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

export interface SectionHeadingProps {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  as?: 'h1' | 'h2' | 'h3';
  className?: string;
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  action,
  as = 'h2',
  className,
}: SectionHeadingProps) {
  const HeadingTag = as;
  const headingClass =
    as === 'h1'
      ? 'text-2xl sm:text-[32px] font-bold leading-tight text-ink'
      : as === 'h2'
        ? 'text-xl sm:text-2xl font-semibold leading-snug text-ink'
        : 'text-base sm:text-lg font-semibold leading-snug text-ink';

  return (
    <div className={cn('flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="space-y-1 max-w-[68ch]">
        {eyebrow ? (
          <p className="text-xs font-medium text-gold-ink">{eyebrow}</p>
        ) : null}
        <HeadingTag className={headingClass}>{title}</HeadingTag>
        {description ? (
          <p className="text-sm sm:text-[15px] leading-relaxed text-muted-strong">{description}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
