import { cn } from '@/utils/cn';

export interface BrandMarkProps {
  className?: string;
}

export function BrandMark({ className }: BrandMarkProps) {
  return (
    <span className={cn('inline-flex items-center gap-2.5 whitespace-nowrap shrink-0', className)}>
      <img
        src="/assets/aistudio/SHRINIVESH_38d10f4f.png"
        alt=""
        width={30}
        height={30}
        aria-hidden="true"
        className="h-[30px] w-[30px] rounded-lg object-cover shrink-0"
      />
      <span className="font-display text-lg font-bold tracking-tight text-forest">
        ShriNivesh
      </span>
    </span>
  );
}
