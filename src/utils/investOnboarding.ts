import { SITE_CONFIG } from '@/config/site';

export type InvestStep = 1 | 2 | 3;

export type InvestGoalId =
  | 'retirement'
  | 'buying-home'
  | 'child-future'
  | 'growing-wealth'
  | 'saving-tax'
  | 'something-else';

export type InvestTimelineId =
  | 'under-3'
  | '3-to-5'
  | '5-to-10'
  | '10-to-15'
  | 'over-15';

export type InvestModeId = 'sip' | 'lumpsum' | 'both';

export type RiskComfortId =
  | 'conservative'
  | 'moderate'
  | 'growth'
  | 'aggressive';

export type ExperienceId = 'new-investor' | 'existing-investor';

export interface InvestOptionMeta<T extends string> {
  id: T;
  label: string;
  description: string;
}

export interface InvestOnboardingState {
  goal: InvestGoalId | null;
  customGoal: string;
  timeline: InvestTimelineId | null;
  mode: InvestModeId | null;
  sipAmount: string;
  lumpsumAmount: string;
  riskComfort: RiskComfortId | null;
  experience: ExperienceId | null;
  investorName: string;
  notes: string;
}

export interface InvestSummaryItem {
  label: string;
  value: string;
  step: 1 | 2;
}

export const INITIAL_INVEST_STATE: InvestOnboardingState = {
  goal: null,
  customGoal: '',
  timeline: null,
  mode: null,
  sipAmount: '10000',
  lumpsumAmount: '100000',
  riskComfort: null,
  experience: null,
  investorName: '',
  notes: '',
};

export const INVEST_GOALS: readonly InvestOptionMeta<InvestGoalId>[] = [
  {
    id: 'retirement',
    label: 'Retirement',
    description: 'Plan ahead for financial independence after work.',
  },
  {
    id: 'buying-home',
    label: 'Buying a home',
    description: 'Build towards a down payment or major property goal.',
  },
  {
    id: 'child-future',
    label: "Child's future",
    description: 'Prepare for higher education and family milestones.',
  },
  {
    id: 'growing-wealth',
    label: 'Growing wealth',
    description: 'Invest systematically with a long-term purpose.',
  },
  {
    id: 'saving-tax',
    label: 'Saving tax',
    description: 'Discuss tax-saving ELSS and deduction-eligible options.',
  },
  {
    id: 'something-else',
    label: 'Something else',
    description: 'Bring your own financial goal, question, or portfolio review.',
  },
] as const;

export const INVEST_TIMELINES: readonly InvestOptionMeta<InvestTimelineId>[] = [
  { id: 'under-3', label: 'Under 3 years', description: 'Short-term milestone or reserve' },
  { id: '3-to-5', label: '3–5 years', description: 'Medium-term goal horizon' },
  { id: '5-to-10', label: '5–10 years', description: 'Long-term wealth building' },
  { id: '10-to-15', label: '10–15 years', description: 'Extended compounding window' },
  { id: 'over-15', label: '15+ years', description: 'Very long-term horizon' },
] as const;

export const INVEST_MODES: readonly InvestOptionMeta<InvestModeId>[] = [
  {
    id: 'sip',
    label: 'Monthly SIP',
    description: 'Invest a steady amount regularly from your monthly cash flow.',
  },
  {
    id: 'lumpsum',
    label: 'One-time lumpsum',
    description: 'Put available surplus money to work thoughtfully.',
  },
  {
    id: 'both',
    label: 'SIP + Lumpsum',
    description: 'Combine an initial investment with ongoing monthly contributions.',
  },
] as const;

export const RISK_COMFORT_OPTIONS: readonly InvestOptionMeta<RiskComfortId>[] = [
  {
    id: 'conservative',
    label: 'Conservative',
    description: 'Prefer lower ups and downs and capital stability over high growth.',
  },
  {
    id: 'moderate',
    label: 'Moderate',
    description: 'Comfortable with balanced swings in pursuit of steady long-term growth.',
  },
  {
    id: 'growth',
    label: 'Growth-oriented',
    description: 'Okay holding through temporary 15–25% market dips for long-term goals.',
  },
  {
    id: 'aggressive',
    label: 'Aggressive',
    description: 'Willing to accept sharper market volatility over long horizons.',
  },
] as const;

export const EXPERIENCE_OPTIONS: readonly InvestOptionMeta<ExperienceId>[] = [
  {
    id: 'new-investor',
    label: 'New to mutual funds',
    description: 'Want a clear walkthrough of how investing and onboarding work.',
  },
  {
    id: 'existing-investor',
    label: 'Already investing',
    description: 'Have existing schemes and want to review or align them with goals.',
  },
] as const;

export const SIP_PRESETS = [5000, 10000, 25000, 50000] as const;
export const LUMPSUM_PRESETS = [50000, 100000, 250000, 500000] as const;

function parsePositiveAmount(raw: string): number | null {
  const cleaned = raw.replace(/[,₹\s]/g, '').trim();
  if (!cleaned) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.round(num);
}

export function formatRupeeAmount(raw: string): string | null {
  const amount = parsePositiveAmount(raw);
  if (amount === null) return null;
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function validateStep1(state: InvestOnboardingState): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!state.goal) {
    errors.goal = 'Please select the goal you would like to discuss first.';
  } else if (state.goal === 'something-else' && state.customGoal.trim().length < 3) {
    errors.customGoal = 'Please share a brief description of your goal (at least 3 characters).';
  }
  if (!state.timeline) {
    errors.timeline = 'Please choose an approximate investment timeline.';
  }
  return errors;
}

export function validateStep2(state: InvestOnboardingState): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!state.mode) {
    errors.mode = 'Please choose how you would like to invest.';
  } else {
    if ((state.mode === 'sip' || state.mode === 'both') && parsePositiveAmount(state.sipAmount) === null) {
      errors.sipAmount = 'Please enter a valid monthly SIP amount greater than ₹0.';
    }
    if ((state.mode === 'lumpsum' || state.mode === 'both') && parsePositiveAmount(state.lumpsumAmount) === null) {
      errors.lumpsumAmount = 'Please enter a valid one-time amount greater than ₹0.';
    }
  }
  if (!state.riskComfort) {
    errors.riskComfort = 'Please select your comfort level with market ups and downs.';
  }
  return errors;
}

function findLabel<T extends string>(
  list: readonly InvestOptionMeta<T>[],
  id: T | null
): string | null {
  if (!id) return null;
  return list.find((item) => item.id === id)?.label ?? null;
}

export function getGoalDisplayValue(state: InvestOnboardingState): string {
  if (state.goal === 'something-else') {
    const custom = state.customGoal.trim();
    return custom ? `Something else (${custom})` : 'Something else';
  }
  return findLabel(INVEST_GOALS, state.goal) ?? 'Not selected';
}

export function getAmountDisplayValue(state: InvestOnboardingState): string {
  const sip = formatRupeeAmount(state.sipAmount);
  const lump = formatRupeeAmount(state.lumpsumAmount);

  if (state.mode === 'sip') return sip ? `${sip} / month` : 'Not specified';
  if (state.mode === 'lumpsum') return lump ? `${lump} one-time` : 'Not specified';
  if (state.mode === 'both') {
    const parts: string[] = [];
    if (sip) parts.push(`${sip} / month SIP`);
    if (lump) parts.push(`${lump} lumpsum`);
    return parts.length > 0 ? parts.join(' + ') : 'Not specified';
  }
  return 'Not specified';
}

export function buildInvestSummaryItems(state: InvestOnboardingState): InvestSummaryItem[] {
  const items: InvestSummaryItem[] = [
    { label: 'Primary goal', value: getGoalDisplayValue(state), step: 1 },
    { label: 'Timeline', value: findLabel(INVEST_TIMELINES, state.timeline) ?? 'Not selected', step: 1 },
    { label: 'How to invest', value: findLabel(INVEST_MODES, state.mode) ?? 'Not selected', step: 2 },
    { label: 'Planned amount', value: getAmountDisplayValue(state), step: 2 },
    { label: 'Risk comfort', value: findLabel(RISK_COMFORT_OPTIONS, state.riskComfort) ?? 'Not selected', step: 2 },
  ];

  const expLabel = findLabel(EXPERIENCE_OPTIONS, state.experience);
  if (expLabel) {
    items.push({ label: 'Current stage', value: expLabel, step: 2 });
  }
  if (state.investorName.trim()) {
    items.push({ label: 'Name', value: state.investorName.trim(), step: 2 });
  }
  if (state.notes.trim()) {
    items.push({ label: 'Notes / questions', value: state.notes.trim(), step: 2 });
  }

  return items;
}

export function buildInvestWhatsAppMessage(state: InvestOnboardingState): string {
  const lines: string[] = [
    `Hello ${SITE_CONFIG.name}, I would like to start a mutual fund discussion.`,
    '',
    `• Goal: ${getGoalDisplayValue(state)}`,
    `• Timeline: ${findLabel(INVEST_TIMELINES, state.timeline) ?? 'Not specified'}`,
    `• Investment style: ${findLabel(INVEST_MODES, state.mode) ?? 'Not specified'}`,
    `• Approximate amount: ${getAmountDisplayValue(state)}`,
    `• Risk comfort: ${findLabel(RISK_COMFORT_OPTIONS, state.riskComfort) ?? 'Not specified'}`,
  ];

  const expLabel = findLabel(EXPERIENCE_OPTIONS, state.experience);
  if (expLabel) {
    lines.push(`• Experience: ${expLabel}`);
  }
  if (state.investorName.trim()) {
    lines.push(`• Name: ${state.investorName.trim()}`);
  }
  if (state.notes.trim()) {
    lines.push(`• Notes: ${state.notes.trim()}`);
  }

  lines.push('', 'Please let me know a convenient time to discuss next steps.');
  return lines.join('\n');
}

export function buildInvestWhatsAppUrl(
  state: InvestOnboardingState,
  phone: string = SITE_CONFIG.phone
): string {
  const digitsOnly = phone.replace(/\D/g, '');
  const message = buildInvestWhatsAppMessage(state);
  return `https://wa.me/${digitsOnly}?text=${encodeURIComponent(message)}`;
}
