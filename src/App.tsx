import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import { RootLayout } from '@/layouts/RootLayout';
import { HomePage } from '@/pages/HomePage';
import { MutualFundsPage } from '@/pages/MutualFundsPage';
import { SchemeDetailsPage } from '@/pages/SchemeDetailsPage';
import { ResearchHubPage, ResearchToolPage } from '@/pages/ResearchPages';
import { CalculatorsHubPage, CalculatorToolPage } from '@/pages/CalculatorPages';
import { PortfolioXRayPage } from '@/pages/PortfolioXRayPage';
import { NewsPage } from '@/pages/NewsPage';
import { AboutPage } from '@/pages/AboutPage';
import { HowWeWorkPage } from '@/pages/HowWeWorkPage';
import { ContactPage } from '@/pages/ContactPage';
import { DisclosuresPage, PrivacyPolicyPage, TermsPage } from '@/pages/LegalPages';
import { DataSourcesPage } from '@/pages/DataSourcesPage';
import { FundHouseViewPage } from '@/features/fund-house/FundHouseViewPage';
import { InvestPage } from '@/pages/InvestPage';
import { NotFoundPage } from '@/pages/NotFoundPage';

const router = createBrowserRouter([
  {
    path: '/',
    element: <RootLayout />,
    errorElement: <NotFoundPage />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'invest', element: <InvestPage /> },
      { path: 'mutual-funds', element: <MutualFundsPage /> },
      { path: 'mutual-funds/compare', element: <ResearchToolPage /> },
      { path: 'mutual-funds/:schemeCode', element: <SchemeDetailsPage /> },
      { path: 'research', element: <ResearchHubPage /> },
      { path: 'research/fund-house', element: <FundHouseViewPage /> },
      { path: 'research/fund-house/:amcSlug', element: <FundHouseViewPage /> },
      { path: 'research/:toolSlug', element: <ResearchToolPage /> },
      { path: 'calculators', element: <CalculatorsHubPage /> },
      { path: 'calculators/sip', element: <Navigate to="/calculators/wealth-calculator" replace /> },
      { path: 'calculators/lumpsum', element: <Navigate to="/calculators/wealth-calculator" replace /> },
      { path: 'calculators/sip-lumpsum', element: <Navigate to="/calculators/wealth-calculator" replace /> },
      { path: 'calculators/goal', element: <Navigate to="/calculators/wealth-calculator" replace /> },
      { path: 'calculators/cagr', element: <Navigate to="/calculators/cagr-xirr" replace /> },
      { path: 'calculators/xirr', element: <Navigate to="/calculators/cagr-xirr" replace /> },
      { path: 'calculators/:calcSlug', element: <CalculatorToolPage /> },
      { path: 'portfolio-xray', element: <PortfolioXRayPage /> },
      { path: 'portfolio-xray/:section', element: <PortfolioXRayPage /> },
      { path: 'data-sources', element: <DataSourcesPage /> },
      { path: 'news', element: <NewsPage feedType="all" /> },
      { path: 'news/financial', element: <NewsPage feedType="financial" /> },
      { path: 'news/mutual-funds', element: <NewsPage feedType="mutual-fund" /> },
      { path: 'about', element: <AboutPage /> },
      { path: 'how-we-work', element: <HowWeWorkPage /> },
      { path: 'contact', element: <ContactPage /> },
      { path: 'disclosures', element: <DisclosuresPage /> },
      { path: 'privacy-policy', element: <PrivacyPolicyPage /> },
      { path: 'terms', element: <TermsPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
