import { Link, useLocation } from 'react-router-dom';
import { MAIN_NAVIGATION } from '@/config/navigation';
import { Dropdown } from '@/components/ui/Dropdown';
import { cn } from '@/utils/cn';

function isRouteActive(currentPath: string, targetPath: string): boolean {
  if (targetPath === '/') return currentPath === '/';
  return currentPath === targetPath || currentPath.startsWith(`${targetPath}/`);
}

export function DesktopNav() {
  const { pathname } = useLocation();

  return (
    <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-4 xl:gap-6">
      {MAIN_NAVIGATION.map((item) => {
        const active =
          isRouteActive(pathname, item.to) ||
          Boolean(item.children?.some((child) => isRouteActive(pathname, child.to)));

        if (item.children && item.children.length > 0) {
          const isMega = item.children.length > 4;
          const align = item.to === '/about' ? 'right' : 'left';
          return (
            <Dropdown
              key={item.label}
              label={item.label}
              active={active}
              align={align}
              panelClassName={isMega ? 'w-[540px] p-3' : 'w-[300px] p-2'}
            >
              {(close) => (
                <div className={cn(isMega ? 'grid grid-cols-2 gap-1' : 'flex flex-col gap-0.5')}>
                  {item.children?.map((child) => (
                    <Link
                      key={child.to}
                      to={child.to}
                      role="menuitem"
                      onClick={close}
                      className="rounded-lg px-3 py-2.5 transition-colors duration-150 hover:bg-cream focus-visible:bg-cream"
                    >
                      <span className="block text-sm font-medium text-ink">{child.label}</span>
                      <span className="mt-0.5 block text-xs leading-snug text-muted">
                        {child.description}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </Dropdown>
          );
        }

        return (
          <Link
            key={item.label}
            to={item.to}
            className={cn(
              'relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150',
              active ? 'text-forest' : 'text-ink hover:text-forest'
            )}
          >
            {item.label}
            {active ? (
              <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 bg-gold" />
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
