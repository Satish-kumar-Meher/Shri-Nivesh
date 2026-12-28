import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

export interface PageContainerProps {
  children: ReactNode;
  className?: string;
  size?: 'default' | 'narrow';
}

export function PageContainer({ children, className, size = 'default' }: PageContainerProps) {
  return (
    <div
      className={cn(
        'mx-auto w-full px-4 sm:px-6 lg:px-8',
        size === 'narrow' ? 'max-w-[960px]' : 'max-w-[1280px]',
        className
      )}
    >
      {children}
    </div>
  );
}
