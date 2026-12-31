import { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Button } from '@/components/ui';
import { CalculatorShell } from './CalculatorShell';
import { SliderInput } from './SliderInput';
import { cn } from '@/utils/cn';
import { formatCompactINR, formatINR } from '@/utils/currency';
import {
  DEFAULT_PLANNING_GOALS,
  calculateMultiGoalSummary,
  downloadPlanningCsv,
  type PlanningGoalInput,
} from '@/utils/planningSuite';

export function GoalPlannerTool() {
  const [goals, setGoals] = useState<PlanningGoalInput[]>(DEFAULT_PLANNING_GOALS);
  const [selectedId, setSelectedId] = useState<string>(DEFAULT_PLANNING_GOALS[0].id);

  const summary = useMemo(() => calculateMultiGoalSummary(goals), [goals]);
  const activeGoal = goals.find((g) => g.id === selectedId) ?? goals[0];
  const activeResult =
    summary.results.find((r) => r.id === activeGoal?.id) ?? summary.results[0];

  const handleAddGoal = () => {
    const newId = `goal-${Date.now()}`;
    const nextGoal: PlanningGoalInput = {
      id: newId,
      name: `Milestone ${goals.length + 1}`,
      presentCost: 1500000,
      currentSavings: 100000,
      years: 8,
      expectedReturnPct: 11,
      inflationPct: 6,
    };
    setGoals((prev) => [...prev, nextGoal]);
    setSelectedId(newId);
  };

  const handleDeleteGoal = (id: string) => {
    if (goals.length <= 1) return;
    const remaining = goals.filter((g) => g.id !== id);
    setGoals(remaining);
    if (selectedId === id) {
      setSelectedId(remaining[0].id);
    }
  };

  const updateActiveGoal = <K extends keyof PlanningGoalInput>(
    field: K,
    value: PlanningGoalInput[K]
  ) => {
    if (!activeGoal) return;
    setGoals((prev) =>
      prev.map((g) => (g.id === activeGoal.id ? { ...g, [field]: value } : g))
    );
  };

  const handleReset = () => {
    setGoals(DEFAULT_PLANNING_GOALS);
    setSelectedId(DEFAULT_PLANNING_GOALS[0].id);
  };

  const handleDownloadCsv = () => {
    downloadPlanningCsv(
      'shrinivesh-goal-plan.csv',
      [
        'Goal Name',
        'Present Cost (INR)',
        'Current Savings (INR)',
        'Years',
        'Expected Return (%)',
        'Inflation (%)',
        'Inflation-Adjusted Target (INR)',
        'FV of Existing Savings (INR)',
        'Required Monthly SIP (INR)',
        'Total SIP Contribution (INR)',
      ],
      goals.map((g, idx) => {
        const res = summary.results[idx];
        return [
          g.name,
          g.presentCost,
          g.currentSavings,
          g.years,
          g.expectedReturnPct,
          g.inflationPct,
          Math.round(res.futureTarget),
          Math.round(res.fvExistingSavings),
          Math.round(res.requiredMonthlySip),
          Math.round(res.totalSipContribution),
        ];
      })
    );
  };

  return (
    <CalculatorShell
      eyebrow="Tools · Inflation-adjusted funding math"
      title="Goal-Based SIP Planner"
      description="Plan multiple financial milestones simultaneously with goal-specific inflation rates, existing savings credit, and required monthly SIPs."
      formulas={[
        'Inflation-Adjusted Target = Present Cost × (1 + inflation)^years',
        'FV of Existing Savings = Current Dedicated Savings × (1 + annual return)^years',
        'Net Funding Gap = max(0, Inflation-Adjusted Target − FV of Existing Savings)',
        'Required Monthly SIP solved via annuity-due monthly compounding (r = annual return / 12)',
      ]}
      assumptions={[
        'SIP installments are invested at the beginning of each month (annuity-due convention).',
        'Returns and inflation are assumed constant over each goal’s time horizon.',
        'Taxes, exit loads, and fund expense-ratio changes are not deducted.',
      ]}
      onReset={handleReset}
      onDownloadCsv={handleDownloadCsv}
      pdfFileName="shrinivesh-goal-planner.pdf"
      getPdfSections={() => [
        {
          type: 'summary',
          title: 'Combined Goals Summary',
          items: [
            { label: 'Active Goals Tracked', value: String(summary.activeCount) },
            { label: 'Combined Future Cost', value: formatINR(summary.combinedFutureCost) },
            { label: 'Total Monthly SIP Needed', value: formatINR(summary.combinedMonthlySip) },
          ],
        },
        {
          type: 'table',
          title: 'Goal-by-Goal Funding Plan',
          headers: ['Goal', 'Present Cost', 'Years', 'Return / Infl.', 'Future Target', 'Required SIP/mo'],
          rows: goals.map((g, idx) => {
            const res = summary.results[idx];
            return [
              g.name,
              formatINR(g.presentCost),
              `${g.years}y`,
              `${g.expectedReturnPct}% / ${g.inflationPct}%`,
              formatINR(res.futureTarget),
              formatINR(res.requiredMonthlySip),
            ];
          }),
        },
      ]}
    >
      {/* Top Combined Summary Strip */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <article className="rounded-xl border border-border-warm bg-surface p-4">
          <p className="text-xs font-medium text-muted">Active Goals Tracked</p>
          <p className="mt-1.5 text-2xl font-bold tracking-tight text-ink tabular-nums">
            {summary.activeCount}
          </p>
        </article>
        <article className="rounded-xl border border-border-warm bg-surface p-4">
          <p className="text-xs font-medium text-muted">Combined Future Cost</p>
          <p className="mt-1.5 text-2xl font-bold tracking-tight text-gold-ink tabular-nums">
            {formatCompactINR(summary.combinedFutureCost)}
          </p>
        </article>
        <article className="rounded-xl border border-border-warm bg-surface p-4">
          <p className="text-xs font-medium text-muted">Combined Monthly SIP Needed</p>
          <p className="mt-1.5 text-2xl font-bold tracking-tight text-forest tabular-nums">
            {formatINR(summary.combinedMonthlySip)}
          </p>
        </article>
      </div>

      {/* Goal Selector Tabs + Add Goal */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex flex-wrap items-center gap-2"
          role="tablist"
          aria-label="Financial goals"
        >
          {goals.map((g, idx) => {
            const res = summary.results[idx];
            const isSelected = g.id === activeGoal?.id;
            return (
              <div
                key={g.id}
                className={cn(
                  'inline-flex items-center rounded-lg border text-xs font-medium transition-colors',
                  isSelected
                    ? 'border-forest bg-forest text-white'
                    : 'border-border-warm bg-surface text-ink hover:border-forest/40'
                )}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedId(g.id)}
                  className="px-3 py-2 text-left whitespace-nowrap tabular-nums"
                >
                  {g.name} ({formatINR(res.requiredMonthlySip)}/mo)
                </button>
                {goals.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => handleDeleteGoal(g.id)}
                    aria-label={`Delete goal ${g.name}`}
                    className={cn(
                      'mr-1.5 rounded p-1 transition-colors',
                      isSelected
                        ? 'text-white/75 hover:bg-white/10 hover:text-white'
                        : 'text-muted hover:bg-cream-subtle hover:text-negative'
                    )}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>

        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={handleAddGoal}
          className="no-print shrink-0"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Add Goal</span>
        </Button>
      </div>

      {/* Main Split Workspace */}
      {activeGoal && activeResult ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left Inputs Panel */}
          <section className="rounded-xl border border-border-warm bg-surface p-5 space-y-5 lg:col-span-4">
            <h2 className="text-base font-bold text-ink">Goal Parameters</h2>

            <div className="space-y-1.5">
              <label
                htmlFor="goal-name-input"
                className="block text-xs font-semibold text-ink"
              >
                Goal Name
              </label>
              <input
                id="goal-name-input"
                type="text"
                value={activeGoal.name}
                onChange={(e) => updateActiveGoal('name', e.target.value)}
                maxLength={60}
                className="h-10 w-full rounded-lg border border-border-warm bg-cream-subtle/50 px-3 text-sm font-medium text-ink focus:border-forest focus:bg-surface focus:outline-none focus:ring-2 focus:ring-forest/15"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="goal-cost-input"
                  className="text-xs font-semibold text-ink"
                >
                  Target Cost (Today&apos;s Value)
                </label>
                <span className="text-xs font-medium text-forest tabular-nums">
                  {formatCompactINR(activeGoal.presentCost)}
                </span>
              </div>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">
                  ₹
                </span>
                <input
                  id="goal-cost-input"
                  type="number"
                  min={0}
                  step={50000}
                  value={activeGoal.presentCost}
                  onChange={(e) =>
                    updateActiveGoal('presentCost', Math.max(0, Number(e.target.value) || 0))
                  }
                  className="h-10 w-full rounded-lg border border-border-warm bg-cream-subtle/50 pl-7 pr-3 text-sm font-medium text-ink tabular-nums focus:border-forest focus:bg-surface focus:outline-none focus:ring-2 focus:ring-forest/15"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="goal-savings-input"
                  className="text-xs font-semibold text-ink"
                >
                  Current Dedicated Savings
                </label>
                <span className="text-xs font-medium text-forest tabular-nums">
                  {formatCompactINR(activeGoal.currentSavings)}
                </span>
              </div>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">
                  ₹
                </span>
                <input
                  id="goal-savings-input"
                  type="number"
                  min={0}
                  step={25000}
                  value={activeGoal.currentSavings}
                  onChange={(e) =>
                    updateActiveGoal('currentSavings', Math.max(0, Number(e.target.value) || 0))
                  }
                  className="h-10 w-full rounded-lg border border-border-warm bg-cream-subtle/50 pl-7 pr-3 text-sm font-medium text-ink tabular-nums focus:border-forest focus:bg-surface focus:outline-none focus:ring-2 focus:ring-forest/15"
                />
              </div>
            </div>

            <SliderInput
              label="Time Remaining"
              value={activeGoal.years}
              min={1}
              max={35}
              step={1}
              unit="years"
              onChange={(val) => updateActiveGoal('years', Math.max(1, Math.round(val)))}
            />

            <SliderInput
              label="Expected Return"
              value={activeGoal.expectedReturnPct}
              min={4}
              max={20}
              step={0.5}
              unit="percent"
              onChange={(val) => updateActiveGoal('expectedReturnPct', val)}
            />

            <SliderInput
              label="Goal Inflation Rate"
              value={activeGoal.inflationPct}
              min={0}
              max={15}
              step={0.5}
              unit="percent"
              onChange={(val) => updateActiveGoal('inflationPct', val)}
            />
          </section>

          {/* Right KPIs + Funding Track Chart */}
          <div className="space-y-4 lg:col-span-8">
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
              <article className="rounded-xl border border-border-warm bg-surface p-4">
                <p className="text-xs text-muted">Inflation-Adjusted Target</p>
                <p className="mt-1 text-xl font-bold text-gold-ink tabular-nums">
                  {formatCompactINR(activeResult.futureTarget)}
                </p>
                <p className="mt-0.5 text-[11px] text-muted tabular-nums">
                  {formatINR(activeResult.futureTarget)}
                </p>
              </article>
              <article className="rounded-xl border border-border-warm bg-surface p-4">
                <p className="text-xs text-muted">FV of Existing Savings</p>
                <p className="mt-1 text-xl font-bold text-positive tabular-nums">
                  {formatCompactINR(activeResult.fvExistingSavings)}
                </p>
              </article>
              <article className="rounded-xl border border-border-warm bg-surface p-4">
                <p className="text-xs text-muted">Required Monthly SIP</p>
                <p className="mt-1 text-xl font-bold text-forest tabular-nums">
                  {formatINR(activeResult.requiredMonthlySip)}
                </p>
                <p className="mt-0.5 text-[11px] text-muted">
                  Over {activeResult.years} {activeResult.years === 1 ? 'year' : 'years'}
                </p>
              </article>
              <article className="rounded-xl border border-border-warm bg-surface p-4">
                <p className="text-xs text-muted">Total SIP Contribution</p>
                <p className="mt-1 text-xl font-bold text-ink tabular-nums">
                  {formatCompactINR(activeResult.totalSipContribution)}
                </p>
              </article>
            </div>

            <section className="rounded-xl border border-border-warm bg-surface p-5">
              <h2 className="text-base font-bold text-ink">
                Funding Track: {activeGoal.name}
              </h2>
              <div className="mt-4 h-[310px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={activeResult.series}
                    margin={{ top: 10, right: 12, left: 6, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="goalCorpusFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#193d35" stopOpacity={0.18} />
                        <stop offset="95%" stopColor="#193d35" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e8e0d4" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: '#77766d', fontSize: 11 }}
                      axisLine={{ stroke: '#e8e0d4' }}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(v: number) => formatCompactINR(v)}
                      tick={{ fill: '#77766d', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      width={74}
                    />
                    <Tooltip
                      formatter={(value, name) => [
                        formatINR(Number(value)),
                        String(name),
                      ]}
                      contentStyle={{
                        backgroundColor: '#ffffff',
                        borderColor: '#e8e0d4',
                        borderRadius: '10px',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                    <Area
                      type="monotone"
                      dataKey="inflatingCost"
                      name="Inflating Goal Cost"
                      stroke="#d99a55"
                      strokeWidth={2}
                      fill="transparent"
                    />
                    <Area
                      type="monotone"
                      dataKey="projectedCorpus"
                      name="Projected Corpus (Savings + SIP)"
                      stroke="#193d35"
                      strokeWidth={2.2}
                      fill="url(#goalCorpusFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>
        </div>
      ) : null}
    </CalculatorShell>
  );
}
