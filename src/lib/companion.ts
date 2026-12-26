/* The look of the person's assistant and of every other agent. The person names and dresses them; it is kept in this browser. */
import { create } from 'zustand';
import { config, whenConfigured } from './config';

/** Light enough that dark words can be read on them, in both themes. */
export const COLOURS = { amber: '#f4b443', coral: '#f3917b', rose: '#ef9cbd', lilac: '#b3a3ef', sky: '#86c0f3', mint: '#86d1a1', pearl: '#dcdaea' };
/** Who an agent can be (ui/cast.tsx), and how the choice reads. */
export const WHO = {
  wanderer: 'The wanderer', student: 'The student', scholar: 'The scholar', headmaster: 'The headmaster', tinkerer: 'The tinkerer', deputy: 'The deputy', shadow: 'The dark one',
  hermit: 'The hermit', sage: 'The sage', warden: 'The warden', droid: 'The droid',
};
export const SPACE = ['hermit', 'sage', 'warden', 'droid'];
export interface Look {
  who: keyof typeof WHO;
  colour: keyof typeof COLOURS;
}
export interface Companion extends Look {
  name: string;
}
export const UNNAMED = 'Your assistant';
const ITS = 'keystone.its';
const THEIRS = 'keystone.looks';

const read = <T,>(key: string): Partial<T> => {
  try {
    return (JSON.parse(localStorage.getItem(key) ?? '{}') as Partial<T> | null) ?? {};
  } catch {
    return {};
  }
};
const whole = (was: { who?: string; colour?: string }, first: Look): Look => ({
  who: was.who && was.who in WHO ? (was.who as Look['who']) : first.who,
  colour: was.colour && was.colour in COLOURS ? (was.colour as Look['colour']) : first.colour,
});

/** What the person chose; before that, what the project says (`assistant` in keystone.config.ts). */
const first = (): Companion => {
  const was = read<Companion>(ITS);
  const ours = config().assistant ?? {};
  return { name: was.name || ours.name || UNNAMED, ...whole(was, whole(ours, { who: 'wanderer', colour: 'pearl' })) };
};
export const useCompanion = create<Companion>(first);
whenConfigured.push(() => useCompanion.setState(first()));
export function dress(change: Partial<Companion>) {
  useCompanion.setState(change);
  localStorage.setItem(ITS, JSON.stringify({ ...read<Companion>(ITS), ...change })); // the rest stays as the project has it
}
/** As the project has it again. */
export function undress() {
  localStorage.removeItem(ITS);
  useCompanion.setState(first());
}

const hash = (text: string) => {
  let h = [...text].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return (h ^ (h >>> 13)) >>> 0;
};
const pick = <T,>(of: readonly T[], n: number) => of[n % of.length];
/** The same name always has the same look. `piece`: one of many of the same agent differs in its colour. */
export function born(name: string, piece?: string): Look {
  const h = hash(name);
  const colours = Object.keys(COLOURS) as Look['colour'][];
  // the two dark ones are only for who chooses them
  return { who: pick((Object.keys(WHO) as Look['who'][]).filter(w => w !== 'shadow' && w !== 'warden'), h), colour: pick(colours, piece ? hash(piece) >>> 4 : h >>> 8) };
}
/** The look a new agent begins with: its own, unless another one has that face already. */
export function fresh(name: string, taken: string[]): Look {
  const its = born(name);
  const used = new Set(taken.map(n => whole(useLooks.getState()[n] ?? {}, born(n)).who));
  const free = (Object.keys(WHO) as Look['who'][]).filter(w => !used.has(w) && w !== 'shadow' && w !== 'warden');
  return used.has(its.who) && free.length ? { ...its, who: pick(free, hash(name)) } : its;
}
const useLooks = create<Record<string, Partial<Look>>>(() => read<Record<string, Look>>(THEIRS) as Record<string, Look>);
/** How an agent looks: as the person dressed it, or as it was born. */
export const useLook = (name: string, piece?: string): Look => whole(useLooks(s => s[name]) ?? {}, born(name, piece));
export function dressAgent(name: string, look: Look) {
  useLooks.setState({ [name]: look });
  localStorage.setItem(THEIRS, JSON.stringify(useLooks.getState()));
}
/** The looks that the server keeps for the person's own agents. */
export function learnLooks(agents: { name: string; look: string }[]) {
  const known = agents.filter(a => a.look).map(a => {
    const [who, colour] = a.look.split(' ');
    return [a.name, whole({ who, colour }, born(a.name))] as const;
  });
  useLooks.setState(Object.fromEntries(known));
}
/** Its colour for what stands around it: `var(--dot)`. */
export const useDot = () => ({ '--dot': COLOURS[useCompanion(s => s.colour)] }) as React.CSSProperties;
