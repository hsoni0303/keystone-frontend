/* A group chat of the person's own bots: who is in it, and a name if one likes. */
import { CheckIcon, XIcon } from 'lucide-react';
import { useState } from 'react';
import { call } from '@/lib/api';
import { useDo, type OwnAgent } from '@/lib/data';
import { cn } from '@/lib/format';
import { Button, Field, Icon } from '@/ui';
import { Figure } from '@/ui/figure';

const MOST = 6;
export function GroupForm({ of, bots, close }: { of?: OwnAgent; bots: OwnAgent[]; close: (id?: string) => void }) {
  const act = useDo();
  const [name, setName] = useState(of?.name ?? '');
  const [members, setMembers] = useState(of?.members ?? []);
  const ready = members.length > 1 && members.length <= MOST;
  const keep = () => ready && void act(async () => {
    const who = bots.filter(b => members.includes(b.id)).map(b => b.name).join(', ');
    const json = { name: name.trim() || who, does: who, members };
    close((await call<OwnAgent>(of ? `/own-agents/${of.id}` : '/own-agents', { method: of ? 'PATCH' : 'POST', json })).id);
  });
  return (
    <form className="flex min-h-0 flex-1 flex-col overflow-y-auto" onSubmit={e => (e.preventDefault(), keep())}>
      <Icon name="Back" className="m-2.5 self-start" onClick={() => close()}><XIcon /></Icon>
      <section className="m-auto grid w-full max-w-[26rem] grid-cols-1 gap-4 px-5 pb-24">
        <h1 className="wide text-center text-[24px]">{of ? of.name : 'Who works together?'}</h1>
        <Field aria-label="Name of the group" value={name} onChange={e => setName(e.target.value)} maxLength={80} placeholder="A name, if you like" />
        <ul aria-label="Who is in it" className="grid grid-cols-1 gap-0.5">
          {bots.map(b => {
            const on = members.includes(b.id);
            return (
              <li key={b.id}>
                <button type="button" role="checkbox" aria-checked={on} disabled={!on && members.length >= MOST} onClick={() => setMembers(on ? members.filter(m => m !== b.id) : [...members, b.id])}
                  className="group/one flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-soft aria-checked:bg-soft disabled:opacity-50">
                  <Figure of={b.name} still={!on} mood="idle" size={40} />
                  <span className="min-w-0 flex-1"><span className="block truncate font-medium">{b.name}</span><span className="block truncate text-[12.5px] text-quiet">{b.label || b.does}</span></span>
                  <span className="grid size-5 shrink-0 place-items-center rounded-full border transition-colors group-aria-checked/one:border-accent group-aria-checked/one:bg-accent"><CheckIcon className={cn('size-3 text-ground', !on && 'invisible')} strokeWidth={3} /></span>
                </button>
              </li>
            );
          })}
        </ul>
        <Button type="submit" look="solid" className="justify-self-center" disabled={!ready}>{of ? 'Save' : 'Open the chat'}</Button>
      </section>
    </form>
  );
}
