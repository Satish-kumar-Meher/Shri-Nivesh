import { Breadcrumb, PageContainer, SectionHeading } from '@/components/ui';
import { SchemeExplorerPanel } from '@/features/mutual-funds/SchemeExplorerPanel';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export function MutualFundsPage() {
  useDocumentTitle(
    'Explore Mutual Funds',
    'Browse, search, and filter Indian mutual fund schemes by asset class, plan, and option.'
  );

  return (
    <PageContainer className="py-6 sm:py-8 lg:py-10 space-y-6">
      <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'Mutual Funds' }]} />
      <SectionHeading
        as="h1"
        eyebrow="Mutual Fund Directory"
        title="Explore mutual funds"
        description="Search schemes across Indian mutual fund categories, AMCs, Direct and Regular plans, and Growth or IDCW options."
      />
      <SchemeExplorerPanel />
    </PageContainer>
  );
}
