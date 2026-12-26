import type { CSSProperties, ReactNode } from 'react';
import { cn } from '@/lib/format';

/** The keystone of an arch. While something is worked on, the middle stone lifts. */
export const Mark = ({ size = 28, working, className }: { size?: number; working?: boolean; className?: string }) => (
  <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden className={cn('shrink-0 overflow-visible', className)}>
    <path d="M8.6 6.2 11.2 19 5 26.5 1.5 20zM23.4 6.2 20.8 19l6.2 7.5 3.5-6.5z" className="fill-ink/25" />
    <path d="M11 5h10l-2.4 13h-5.2z" className={cn('fill-accent', working && 'stone')} />
  </svg>
);

const STONES = 9;
/** One stone of the arch: a wedge between two circles, with a little air to the next. */
const wedge = (n: number) => {
  const [inner, outer, air] = [88, 124, 0.022];
  const at = (r: number, a: number) => `${(130 - r * Math.cos(a)).toFixed(1)} ${(132 - r * Math.sin(a)).toFixed(1)}`;
  const [from, to] = [(n * Math.PI) / STONES + air, ((n + 1) * Math.PI) / STONES - air];
  const out = n === (STONES - 1) / 2 ? outer + 9 : outer; // the keystone stands out
  return `M${at(inner, from)}L${at(out, from)}A${out} ${out} 0 0 1 ${at(out, to)}L${at(inner, to)}A${inner} ${inner} 0 0 0 ${at(inner, from)}Z`;
};
/** An arch of stones to stand in. */
export const Arch = ({ children }: { children: ReactNode }) => (
  <span className="relative grid w-[200px] justify-items-center pt-[46px] pb-1">
    <svg viewBox="0 0 260 200" aria-hidden className="arch absolute inset-x-0 top-0 overflow-visible">
      {[0, 1].map(side => [0, 1].map(n => <rect key={`${side}${n}`} x={side ? 218 : 6} y={136 + n * 33} width="36" height="30" className="fill-soft" style={{ '--n': 1 - n } as CSSProperties} />))}
      {Array.from({ length: STONES }, (_, n) => {
        const middle = n === (STONES - 1) / 2;
        return <path key={n} d={wedge(n)} className={middle ? 'fill-accent' : 'fill-soft'} style={{ '--n': 2 + (middle ? 6 : Math.min(n, STONES - 1 - n)) } as CSSProperties} />;
      })}
    </svg>
    <span className="relative">{children}</span>
  </span>
);
