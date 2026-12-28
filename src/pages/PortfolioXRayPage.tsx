import { useParams } from 'react-router-dom';
import { PORTFOLIO_XRAY_SECTIONS } from '@/config/navigation';
import { SuiteLayout } from '@/layouts/SuiteLayout';
import { PortfolioXRayWorkspace } from '@/features/portfolio-analytics/PortfolioXRayWorkspace';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export function PortfolioXRayPage() {
  const { section } = useParams();
  const matched =
    PORTFOLIO_XRAY_SECTIONS.find((item) => item.slug === section) ?? PORTFOLIO_XRAY_SECTIONS[0];

  useDocumentTitle(
    `Portfolio X-Ray — ${matched.label}`,
    'Analyze mutual fund portfolio allocation, AMC concentration, risk metrics, and reports privately in your browser.'
  );

  return (
    <SuiteLayout
      suiteTitle="Portfolio X-Ray"
      navLinks={PORTFOLIO_XRAY_SECTIONS.map((item) => ({ label: item.label, to: item.to }))}
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Portfolio Analysis', to: '/portfolio-xray' },
        ...(matched.slug === 'overview' ? [] : [{ label: matched.label }]),
      ]}
    >
      <PortfolioXRayWorkspace section={matched.slug} />
    </SuiteLayout>
  );
}
