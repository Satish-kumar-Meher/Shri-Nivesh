import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { SectionHeading } from '@/components/ui/SectionHeading';
import type { SuiteModuleItem } from '@/types';

export interface ModuleBlueprintPanelProps {
  module: SuiteModuleItem;
  dataSourceLabel: string;
}

export function ModuleBlueprintPanel({ module, dataSourceLabel }: ModuleBlueprintPanelProps) {
  return (
    <div className="space-y-6">
      <SectionHeading
        as="h1"
        eyebrow={`${module.group} · Scheduled for ${module.phaseTarget}`}
        title={module.title}
        description={module.description}
      />

      <div className="rounded-xl border border-border-warm bg-surface p-5 sm:p-6">
        <p className="text-xs font-medium text-gold-ink">Phase 1 Foundation Status</p>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-strong">
          This route, navigation structure, and component shell are registered. Numerical outputs and live NAV series are intentionally left unpopulated until the {module.phaseTarget} engine and verified data feeds ({dataSourceLabel}) are integrated.
        </p>

        <div className="mt-6 grid grid-cols-1 gap-6 border-t border-border-warm pt-6 md:grid-cols-2">
          <div>
            <h2 className="text-sm font-semibold text-ink">Planned User Inputs</h2>
            <ul className="mt-3 space-y-2 text-sm text-muted-strong">
              {module.inputsSummary.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="mt-2 h-1.5 w-1.5 rounded-full bg-gold shrink-0" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-sm font-semibold text-ink">Planned Outputs & Visuals</h2>
            <ul className="mt-3 space-y-2 text-sm text-muted-strong">
              {module.outputsSummary.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="mt-2 h-1.5 w-1.5 rounded-full bg-forest shrink-0" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-4 border-t border-border-warm pt-4 text-xs text-muted">
          <span>Data provenance: {dataSourceLabel}</span>
          <Link
            to="/disclosures"
            className="inline-flex items-center gap-1 font-medium text-forest hover:underline"
          >
            <span>Read methodology & disclosures</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
