/* Each agent has a character of its own (cast.tsx). What it does now is seen in how it moves. */
import { useCompanion, useLook } from '@/lib/companion';
import { ASSISTANT } from '@/lib/face';
import { Companion } from './cast';
import './figure.css';

export type Mood = 'idle' | 'thinking' | 'working' | 'waiting' | 'done' | 'blocked' | 'asleep';

export interface FigureProps {
  /** The agent's name. */
  of: string;
  piece?: string;
  mood?: Mood;
  size?: number;
  /** Does not move, for lists of many. */
  still?: boolean;
  className?: string;
}
export function Figure({ of, piece, ...rest }: FigureProps) {
  const its = useCompanion();
  const look = useLook(of, piece);
  return <Companion {...rest} look={of === ASSISTANT ? its : look} />;
}
