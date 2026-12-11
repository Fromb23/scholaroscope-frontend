import type { HTMLAttributes } from 'react';

type SkeletonProps = HTMLAttributes<HTMLDivElement> & {
  rounded?: 'sm' | 'md' | 'lg' | 'full';
};

const roundedClass = {
  sm: 'rounded',
  md: 'rounded-md',
  lg: 'rounded-lg',
  full: 'rounded-full',
};

export function Skeleton({
  className = '',
  rounded = 'md',
  ...props
}: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={[
        'bg-[color:var(--color-surface-muted)] motion-safe:animate-pulse',
        roundedClass[rounded],
        className,
      ].join(' ')}
      {...props}
    />
  );
}



export function SkeletonStatCard() {
  return (
    <div className="theme-card rounded-lg p-5" aria-hidden="true">
      <div className="flex items-center justify-between">
        <div className="space-y-3">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-8 w-16" />
        </div>
        <Skeleton className="h-10 w-10" rounded="full" />
      </div>
    </div>
  );
}
