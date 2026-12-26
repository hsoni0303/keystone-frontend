/* Deep research as it goes on: what is to be found out, how far each question is, and the sources that were read. */
import { CheckIcon, ChevronRightIcon, CircleDashedIcon, CircleDotDashedIcon, GlobeIcon, TelescopeIcon } from 'lucide-react';
import { useState } from 'react';
import { useRoom } from '@/lib/chat';
import { cn, count, hostOf } from '@/lib/format';
import type { Researched, Waiting } from '@/lib/run';
import { Button, Card, Field } from '@/ui';

interface Brief {
  title: string;
  questions: { id: string; asks: string }[];
  leave_out?: string[];
}

/** The questions before it begins. The person starts it, or says what is to be different. */
export function Plan({ of }: { of: Waiting }) {
  const { reply } = useRoom();
  const [text, setText] = useState('');
  const brief = of.value.research as Brief;
  const [yes, no] = (of.value.options as string[] | undefined) ?? [];
  return (
    <Card aria-label="The plan of a research" className="gap-4 p-5">
      <header>
        <p className="flex items-center gap-2 text-[12.5px] font-medium text-accent"><TelescopeIcon className="size-4" /> Deep research</p>
        <h3 className="pt-1 text-[17px] font-semibold text-pretty">{brief.title}</h3>
      </header>
      <ol className="grid gap-2.5">
        {brief.questions.map((q, n) => (
          <li key={q.id} className="flex gap-3"><span className="nums grid size-6 shrink-0 place-items-center rounded-full bg-soft text-[12.5px] font-medium">{n + 1}</span><span className="text-pretty">{q.asks}</span></li>
        ))}
      </ol>
      {!!brief.leave_out?.length && <p className="text-[12.5px] text-quiet">Left out: {brief.leave_out.join('; ')}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <Button look="solid" onClick={() => void reply(of, yes ?? 'Go on')}>Start research</Button>
        {no && <Button look="quiet" onClick={() => void reply(of, no)}>Leave it</Button>}
        <form className="flex min-w-60 flex-1 gap-2" onSubmit={e => (e.preventDefault(), text.trim() && void reply(of, text.trim()))}>
          <Field aria-label="What should be different?" placeholder="Or say what should be different" value={text} onChange={e => setText(e.target.value)} className="h-9" />
          {text.trim() && <Button type="submit">Send</Button>}
        </form>
      </div>
    </Card>
  );
}

const Stands = ({ state, live }: { state?: string; live: boolean }) =>
  state === 'answered' ? <CheckIcon aria-label="Answered" className="text-accent" />
  : state === 'partly' ? <CircleDotDashedIcon aria-label="Partly answered" className={cn('text-accent', live && 'busy')} />
  : <CircleDashedIcon aria-label={live ? 'Being looked into' : 'Not found'} className={cn('text-quiet', live && 'busy')} />;

/** While it goes on: every question with how far it is, and the page that was read last. */
export function Progress({ of: r }: { of: Researched }) {
  const last = r.pages.findLast(p => p.read);
  const read = r.pages.filter(p => p.read).length;
  return (
    <section aria-label={`Research: ${r.title}`} className="rise grid gap-3 rounded-xl border bg-card p-4">
      <p className="flex items-center gap-2 font-medium"><TelescopeIcon className="size-[18px] shrink-0 text-accent" /> {r.title}</p>
      <ul className="grid gap-2">
        {r.questions.map(q => (
          <li key={q.id} className="flex gap-2.5 [&_svg]:mt-0.5 [&_svg]:size-[18px] [&_svg]:shrink-0"><Stands state={q.state} live={!r.ended} /><span className={cn('text-pretty', q.state === 'answered' && 'text-quiet')}>{q.asks}</span></li>
        ))}
      </ul>
      <p role="status" className="nums flex min-w-0 items-center gap-1.5 border-t pt-3 text-[12.5px] text-quiet">
        <GlobeIcon className="size-4 shrink-0" />
        <span className="shrink-0">{read ? count(read, 'source') : 'Searching the web'}{r.found > 0 && `, ${count(r.found, 'finding')}`}</span>
        {last && <span className="truncate">· {hostOf(last.url)}: {last.title}</span>}
      </p>
    </section>
  );
}

/** Afterwards: the sources, folded. */
export function Sources({ of: r }: { of: Researched }) {
  const [open, setOpen] = useState(false);
  const read = r.pages.filter(p => p.read);
  const shown = r.pages.filter(p => !p.read && p.shown);
  const missed = r.questions.filter(q => q.state !== 'answered' && q.missing);
  if (!r.pages.length) return null;
  const list = (of: Researched['pages']) => (
    <ul className="grid">
      {of.map(p => (
        <li key={p.url}><a href={p.url} target="_blank" rel="noreferrer" className="-mx-2 grid rounded-lg px-2 py-1.5 hover:bg-soft"><span className="truncate">{p.title || p.url}</span><span className="truncate text-[12.5px] text-quiet">{hostOf(p.url)}</span></a></li>
      ))}
    </ul>
  );
  const sites = [...new Set(read.map(p => hostOf(p.url)))];
  return (
    <section aria-label="Sources" className="rounded-xl border bg-card">
      <button aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-4 py-2 text-left hover:bg-soft">
        <GlobeIcon className="size-[18px] shrink-0 text-accent" />
        <span className="nums shrink-0 font-medium">{count(read.length, 'source')}</span>
        <span className="min-w-0 flex-1 truncate text-[12.5px] text-quiet">{sites.slice(0, 4).join(', ')}{sites.length > 4 && ` and ${sites.length - 4} more`}</span>
        <ChevronRightIcon className={cn('size-4 shrink-0 text-quiet transition-transform', open && 'rotate-90')} />
      </button>
      {open && (
        <div className="grid gap-4 border-t px-4 py-3">
          {list(read)}
          {shown.length > 0 && <div><p className="pb-1 text-[12.5px] font-semibold text-quiet">Could not be opened. Only what the search showed of them was used.</p>{list(shown)}</div>}
          {missed.length > 0 && <div><p className="pb-1 text-[12.5px] font-semibold text-quiet">Not found</p><ul className="grid gap-1 text-[13px]">{missed.map(q => <li key={q.id} className="text-pretty">{q.missing}</li>)}</ul></div>}
        </div>
      )}
    </section>
  );
}
