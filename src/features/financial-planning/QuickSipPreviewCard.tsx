import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Input } from '@/components/ui/Input';
import { quickSipSchema, type QuickSipFormValues } from '@/schemas/forms';
import { calculateQuickSipPreview, formatCompactINR, formatINR } from '@/utils/currency';
import { CHART_PALETTE } from '@/constants/design';

export function QuickSipPreviewCard() {
  const {
    register,
    watch,
    formState: { errors },
  } = useForm<QuickSipFormValues>({
    resolver: zodResolver(quickSipSchema),
    mode: 'onChange',
    defaultValues: {
      monthlyAmount: 15000,
      years: 15,
      expectedReturnPct: 12,
    },
  });

  const monthlyAmount = Number(watch('monthlyAmount')) || 0;
  const years = Number(watch('years')) || 0;
  const expectedReturnPct = Number(watch('expectedReturnPct')) || 0;

  const isValidRange =
    monthlyAmount >= 500 &&
    monthlyAmount <= 10000000 &&
    years >= 1 &&
    years <= 50 &&
    expectedReturnPct >= 0 &&
    expectedReturnPct <= 30;

  const summary = useMemo(
    () =>
      isValidRange
        ? calculateQuickSipPreview(monthlyAmount, expectedReturnPct, years)
        : { invested: 0, estimatedGains: 0, futureValue: 0 },
    [isValidRange, monthlyAmount, expectedReturnPct, years]
  );

  const chartData = useMemo(() => {
    if (!isValidRange) return [];
    const safeYears = Math.min(50, Math.max(1, Math.round(years)));
    return Array.from({ length: safeYears }, (_, index) => {
      const year = index + 1;
      const point = calculateQuickSipPreview(monthlyAmount, expectedReturnPct, year);
      return {
        label: `Y${year}`,
        invested: Math.round(point.invested),
        value: Math.round(point.futureValue),
      };
    });
  }, [isValidRange, monthlyAmount, expectedReturnPct, years]);

  return (
    <div className="flex h-full flex-col rounded-2xl border border-border-warm bg-surface p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-ink">Quick SIP Illustration</h2>
          <p className="mt-0.5 text-xs text-muted">
            Assumed-return annuity-due preview · not guaranteed
          </p>
        </div>
        <Link
          to="/calculators/wealth-calculator"
          className="inline-flex items-center gap-1 text-xs font-medium text-forest hover:text-forest-hover whitespace-nowrap shrink-0"
        >
          <span>Full tool</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Input
          label="Monthly SIP (₹)"
          type="number"
          min={500}
          step={500}
          className="bg-cream-subtle"
          error={errors.monthlyAmount?.message}
          {...register('monthlyAmount', { valueAsNumber: true })}
        />
        <Input
          label="Years"
          type="number"
          min={1}
          max={50}
          className="bg-cream-subtle"
          error={errors.years?.message}
          {...register('years', { valueAsNumber: true })}
        />
        <Input
          label="Return (% p.a.)"
          type="number"
          min={0}
          max={30}
          step={0.5}
          className="bg-cream-subtle"
          error={errors.expectedReturnPct?.message}
          {...register('expectedReturnPct', { valueAsNumber: true })}
        />
      </div>

      <div className="mt-5 grid grid-cols-3 gap-3 border-t border-border-warm pt-4">
        <div>
          <p className="text-xs text-muted">Invested</p>
          <p className="mt-0.5 font-display text-base sm:text-lg font-bold text-ink tabular-nums">
            {isValidRange ? formatCompactINR(summary.invested) : '—'}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted">Est. Gains</p>
          <p className="mt-0.5 font-display text-base sm:text-lg font-bold text-positive tabular-nums">
            {isValidRange ? formatCompactINR(summary.estimatedGains) : '—'}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted">Future Value</p>
          <p className="mt-0.5 font-display text-base sm:text-lg font-bold text-forest tabular-nums">
            {isValidRange ? formatCompactINR(summary.futureValue) : '—'}
          </p>
        </div>
      </div>

      <div className="mt-4 h-44 w-full min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="#e8e0d4" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: '#77766d', fontSize: 11 }}
              axisLine={{ stroke: '#e8e0d4' }}
              tickLine={false}
              minTickGap={22}
            />
            <YAxis
              tick={{ fill: '#77766d', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(value: number) =>
                value >= 10000000
                  ? `₹${(value / 10000000).toFixed(1).replace(/\.0$/, '')}Cr`
                  : value >= 100000
                    ? `₹${Math.round(value / 100000)}L`
                    : value >= 1000
                      ? `₹${Math.round(value / 1000)}k`
                      : `₹${value}`
              }
              width={48}
            />
            <RechartsTooltip
              formatter={(value: unknown, name: unknown) => [
                formatINR(Number(value)),
                name === 'value' ? 'Projected Value' : 'Total Invested',
              ]}
              contentStyle={{
                backgroundColor: '#ffffff',
                borderColor: '#e8e0d4',
                borderRadius: '8px',
                fontSize: '12px',
              }}
            />
            <Area
              type="monotone"
              dataKey="value"
              stroke={CHART_PALETTE[0]}
              strokeWidth={2}
              fill={CHART_PALETTE[0]}
              fillOpacity={0.08}
            />
            <Area
              type="monotone"
              dataKey="invested"
              stroke={CHART_PALETTE[1]}
              strokeWidth={2}
              fill="transparent"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <p className="mt-3 text-[11px] leading-relaxed text-muted">
        Illustration only · Assumes constant {expectedReturnPct}% p.a. nominal compounding before taxes and inflation. Actual mutual fund returns vary with market risk.
      </p>
    </div>
  );
}
