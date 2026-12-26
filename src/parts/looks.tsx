/* To choose how an agent looks: who it is, and its colour. */
import { call } from '@/lib/api';
import { COLOURS, dressAgent, SPACE, useLook, WHO, type Look } from '@/lib/companion';
import { useDo, useOwn, useParts } from '@/lib/data';
import { words } from '@/lib/format';
import { Section, Under } from '@/ui';
import { Companion } from '@/ui/cast';

const PICK = 'grid justify-items-center gap-1 rounded-xl border-2 border-transparent px-1 pt-3 pb-2 text-[12.5px] text-quiet hover:bg-soft aria-pressed:border-ink/70 aria-pressed:bg-soft aria-pressed:text-ink';
export function Looks({ look, set }: { look: Look; set: (more: Partial<Look>) => void }) {
  const some = (title: string, of: Look['who'][]) => (
    <Section title={title}>
      <div role="group" aria-label={title} className="grid grid-cols-3 gap-1.5">{of.map(w => <button key={w} aria-pressed={look.who === w} onClick={() => set({ who: w })} className={PICK}><Companion look={{ ...look, who: w }} still={look.who !== w} size={92} />{WHO[w]}</button>)}</div>
    </Section>
  );
  const all = Object.keys(WHO) as Look['who'][];
  return (
    <>
      {some('Wizards', all.filter(w => !SPACE.includes(w)))}
      {some('From the stars', all.filter(w => SPACE.includes(w)))}
      <Section title="Colour">
        <div role="group" aria-label="Colour" className="flex flex-wrap gap-2.5 py-1">{(Object.keys(COLOURS) as Look['colour'][]).map(c => <button key={c} aria-label={words(c)} title={words(c)} aria-pressed={look.colour === c} onClick={() => set({ colour: c })} style={{ background: COLOURS[c] }} className="size-9 rounded-full outline-offset-3 aria-pressed:outline-2 aria-pressed:outline-ink" />)}</div>
      </Section>
    </>
  );
}

/** To dress one agent. The looks of the person's own agents are kept on the server, those of the others in this browser. */
export function useDressing(name: string) {
  const look = useLook(name);
  const has = useParts();
  const act = useDo();
  const own = useOwn(has('agents')).data?.find(a => a.name === name);
  const set = (more: Partial<Look>) => {
    const next = { ...look, ...more };
    dressAgent(name, next);
    if (own) void act(() => call(`/own-agents/${own.id}`, { method: 'PATCH', json: { look: `${next.who} ${next.colour}` } }));
  };
  return { look, set };
}
/** A button, such as its picture, that opens the choice of its character. */
export function Dress({ of, label, children }: { of: string; label: string; children: React.ReactNode }) {
  const { look, set } = useDressing(of);
  return <Under name={`Choose how ${label} looks`} align="center" className="grid gap-5 p-4" say={children}><Looks look={look} set={set} /></Under>;
}
