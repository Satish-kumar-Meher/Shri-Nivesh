import { Link } from 'react-router-dom';
import { Button, PageContainer } from '@/components/ui';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export function NotFoundPage() {
  useDocumentTitle('Page Not Found', 'The requested ShriNivesh page could not be found.', {
    noindex: true,
  });

  return (
    <PageContainer size="narrow" className="py-20 text-center">
      <p className="font-mono text-xs text-gold-ink">404</p>
      <h1 className="mt-2 font-display text-3xl font-bold text-ink">Page not found</h1>
      <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted-strong">
        The page you requested does not exist or may have moved. Explore mutual funds, research tools, or return to the homepage.
      </p>
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <Link to="/">
          <Button variant="primary">Go to Home</Button>
        </Link>
        <Link to="/mutual-funds">
          <Button variant="secondary">Explore Mutual Funds</Button>
        </Link>
      </div>
    </PageContainer>
  );
}
