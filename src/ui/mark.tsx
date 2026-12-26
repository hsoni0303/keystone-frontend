import { cn } from '@/lib/format';

/** The keystone of an arch. While something is worked on, the middle stone lifts. */
export const Mark = ({ size = 28, working, className }: { size?: number; working?: boolean; className?: string }) => (
  <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden className={cn('shrink-0 overflow-visible', className)}>
    <path d="M8.6 6.2 11.2 19 5 26.5 1.5 20zM23.4 6.2 20.8 19l6.2 7.5 3.5-6.5z" className="fill-ink/25" />
    <path d="M11 5h10l-2.4 13h-5.2z" className={cn('fill-accent', working && 'stone')} />
  </svg>
);
