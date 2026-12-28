import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  PortfolioCashFlowRow,
  PortfolioSchemeEntry,
  SchemeDisclosure,
} from '@/utils/portfolioXRay';

interface PortfolioStoreState {
  schemes: PortfolioSchemeEntry[];
  cashFlows: PortfolioCashFlowRow[];
  disclosures: Record<string, SchemeDisclosure>;
  riskFreeRatePct: number;
  lastUpdated: string | null;

  addScheme: (scheme: PortfolioSchemeEntry) => void;
  updateScheme: (id: string, patch: Partial<PortfolioSchemeEntry>) => void;
  removeScheme: (id: string) => void;
  replaceSchemes: (schemes: PortfolioSchemeEntry[]) => void;
  mergeSchemes: (schemes: PortfolioSchemeEntry[]) => void;

  addCashFlow: (cf: PortfolioCashFlowRow) => void;
  removeCashFlow: (id: string) => void;
  setCashFlows: (cfs: PortfolioCashFlowRow[]) => void;

  setDisclosure: (disclosure: SchemeDisclosure) => void;
  removeDisclosure: (schemeCode: string) => void;

  setRiskFreeRatePct: (rate: number) => void;
  clearAll: () => void;
}

export const usePortfolioStore = create<PortfolioStoreState>()(
  persist(
    (set) => ({
      schemes: [],
      cashFlows: [],
      disclosures: {},
      riskFreeRatePct: 6.5,
      lastUpdated: null,

      addScheme: (scheme) =>
        set((state) => ({
          schemes: [...state.schemes, scheme],
          lastUpdated: new Date().toISOString(),
        })),

      updateScheme: (id, patch) =>
        set((state) => ({
          schemes: state.schemes.map((s) => (s.id === id ? { ...s, ...patch } : s)),
          lastUpdated: new Date().toISOString(),
        })),

      removeScheme: (id) =>
        set((state) => ({
          schemes: state.schemes.filter((s) => s.id !== id),
          lastUpdated: new Date().toISOString(),
        })),

      replaceSchemes: (schemes) =>
        set({
          schemes,
          disclosures: {},
          lastUpdated: new Date().toISOString(),
        }),

      mergeSchemes: (incoming) =>
        set((state) => ({
          schemes: [...state.schemes, ...incoming],
          lastUpdated: new Date().toISOString(),
        })),

      addCashFlow: (cf) =>
        set((state) => ({
          cashFlows: [...state.cashFlows, cf],
          lastUpdated: new Date().toISOString(),
        })),

      removeCashFlow: (id) =>
        set((state) => ({
          cashFlows: state.cashFlows.filter((c) => c.id !== id),
          lastUpdated: new Date().toISOString(),
        })),

      setCashFlows: (cashFlows) =>
        set({
          cashFlows,
          lastUpdated: new Date().toISOString(),
        }),

      setDisclosure: (disclosure) =>
        set((state) => ({
          disclosures: {
            ...state.disclosures,
            [disclosure.schemeCode]: disclosure,
          },
          lastUpdated: new Date().toISOString(),
        })),

      removeDisclosure: (schemeCode) =>
        set((state) => {
          const next = { ...state.disclosures };
          delete next[schemeCode];
          return { disclosures: next, lastUpdated: new Date().toISOString() };
        }),

      setRiskFreeRatePct: (riskFreeRatePct) =>
        set({
          riskFreeRatePct: Number.isFinite(riskFreeRatePct) ? Math.max(0, Math.min(20, riskFreeRatePct)) : 6.5,
        }),

      clearAll: () =>
        set({
          schemes: [],
          cashFlows: [],
          disclosures: {},
          lastUpdated: null,
        }),
    }),
    {
      name: 'shrinivesh.portfolioXRay.v1',
      version: 1,
    }
  )
);
