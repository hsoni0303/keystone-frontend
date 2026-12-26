/* A bot of one's own, made and changed by saying what one wants. What is kept about it is read from those words by the server. */
import { ArrowUpIcon, ChevronRightIcon, XIcon } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { call } from '@/lib/api';
import { dressAgent, fresh } from '@/lib/companion';
import { depthChoices, RESEARCH, useAgents, useDo, useOwn, type Job, type OwnAgent, type Schedule } from '@/lib/data';
import { cn, first, here, HERE, when } from '@/lib/format';
import { Area, Button, Field, Icon, OnOff, Pills, Several } from '@/ui';
import { Figure } from '@/ui/figure';
import { Ask } from './asking';

interface Ready {
  name: string;
  does: string;
  label?: string;
  instructions?: string;
  tools?: string[];
  depth?: string | null;
  when?: Schedule | null;
  goal?: string;
  tell?: 'changes' | 'always';
}
interface About {
  tools: { name: string; label: string; about: string }[];
  depths: string[];
  instructions_chars: number;
  ready?: Ready[];
}
const useAbout = () => useQuery({ queryKey: ['own-about'], queryFn: () => call<About>('/own-agents/about'), staleTime: 60_000 });
interface Work {
  goal: string;
  trigger: object;
  tell: string;
}
interface Described {
  agent: { name: string; label: string; does: string; instructions: string; /** For a new one: all it may use. */ tools?: string[] };
  job: Work | null;
  question: { ask: string; options: string[] } | null;
}
const describe = (json: { text: string; before?: object; question?: string }) => call<Described>(`/own-agents/describe?timezone=${encodeURIComponent(HERE)}`, { json });

/** A box for a wish, sent with Enter. */
function Say({ name, hint, rows, busy, value, set, send }: { name: string; hint: string; rows?: number; busy: boolean; value: string; set: (text: string) => void; send: () => void }) {
  const ready = !!value.trim() && !busy;
  return (
    <form className="grid grid-cols-[1fr_auto] items-end gap-1 rounded-2xl border bg-card p-1.5 pl-3.5 text-left shadow-low transition-shadow focus-within:border-accent/60 focus-within:shadow-high" onSubmit={e => (e.preventDefault(), ready && send())}>
      <textarea autoFocus={!!rows} aria-label={name} placeholder={hint} rows={rows ?? 1} value={value} onChange={e => set(e.target.value)}
        onKeyDown={e => e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && (e.preventDefault(), ready && send())}
        className="field-sizing-content max-h-60 w-full resize-none bg-transparent py-1.5 placeholder:text-quiet pointer-coarse:text-base" />
      <Icon name="Send" type="submit" look="solid" className="rounded-full" disabled={!ready}><ArrowUpIcon /></Icon>
    </form>
  );
}

/** `close` with an id: that one was made. */
export function NewBot({ close, alone }: { close: (id?: string) => void; /** There is nobody to go back to. */ alone?: boolean }) {
  const act = useDo();
  const { data: about } = useAbout();
  const { data: mine = [] } = useOwn();
  const { data: ours = [] } = useAgents();
  const [text, setText] = useState('');
  const [ready, setReady] = useState<Ready>();
  const [open, setOpen] = useState<Described>();
  const [busy, setBusy] = useState(false);
  const make = async (agent: Described['agent'], job: Work | null, more: { tools?: string[]; depth?: string | null } = {}) => {
    const look = fresh(agent.name, [...mine, ...ours].map(a => a.name));
    dressAgent(agent.name, look);
    const made = await call<OwnAgent>('/own-agents', { json: { ...agent, tools: more.tools ?? agent.tools ?? [], depth: more.depth ?? null, look: `${look.who} ${look.colour}`, jobs: job ? [job] : [] } });
    close(made.id);
  };
  const send = async (words: string) => {
    setBusy(true);
    await act(async () => {
      if (ready && words === ready.does) {
        const { name, label = '', does, instructions = '', when, goal, tell = 'changes' } = ready;
        return make({ name, label, does, instructions }, when ? { goal: goal || does, tell, trigger: { kind: 'schedule', schedule: { ...when, timezone: when.timezone ?? HERE } } } : null, ready);
      }
      const got = await describe({ text: words, ...(open && { before: open.agent, question: open.question!.ask }) });
      if (got.question) setOpen(got);
      else await make(got.agent, got.job);
    });
    setBusy(false);
  };
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      {!alone && <Icon name="Back" className="m-2.5 self-start" onClick={() => close()}><XIcon /></Icon>}
      <section className="m-auto grid w-full max-w-[34rem] gap-4 px-5 pb-24">
        <header className="grid justify-items-center gap-2 text-center"><Figure of={open?.agent.name ?? 'new'} mood={busy ? 'working' : 'idle'} size={96} /><h1 className="wide text-[24px]">{open ? open.agent.name : 'Who do you need?'}</h1></header>
        {open?.question ? <div aria-busy={busy} className={cn('grid justify-items-center', busy && 'pointer-events-none opacity-60')}><Ask key={open.question.ask} question={open.question.ask} options={open.question.options} reply={a => void send(a)} /></div> : (
          <>
            <Say name="What it should do" hint="Somebody who writes our letters, warm and short" rows={2} busy={busy} value={text} set={setText} send={() => void send(text.trim())} />
            {!!about?.ready?.length && (
              <ul aria-label="Ready-made" className="flex flex-wrap justify-center gap-1.5">
                {about.ready.map(r => (
                  <li key={r.name}><button title={r.does} aria-pressed={text === r.does} onClick={() => (setReady(r), setText(r.does))} className="min-h-8 rounded-full border bg-card px-3 text-[12.5px] transition-colors hover:border-accent/50 hover:bg-accent-soft aria-pressed:border-accent aria-pressed:bg-accent-soft pointer-coarse:min-h-11">{r.name}</button></li>
                ))}
              </ul>
            )}
          </>
        )}
        {busy && <p role="status" className="busy text-center text-[12.5px] text-quiet">{open ? 'Nearly there' : 'Getting to know the job'}</p>}
      </section>
    </div>
  );
}

/** What is kept about a bot: its name, its trade and its job in one's own words. Each is kept as soon as one leaves it. */
export function AboutBot({ of, jobs }: { of: OwnAgent; jobs: Job[] }) {
  const act = useDo();
  const { data: about } = useAbout();
  const [wish, setWish] = useState('');
  const [busy, setBusy] = useState(false);
  const words = useRef<HTMLTextAreaElement>(null);
  const keep = (json: object) => call<OwnAgent>(`/own-agents/${of.id}`, { method: 'PATCH', json });
  const its = jobs.find(j => j.trigger.kind === 'schedule');
  const step = (j: Job, what: string, say?: string) => void act(() => call(`/standing/${j.id}/${what}`, { method: 'POST' }), say);
  const change = async () => {
    setBusy(true);
    const done = await act(async () => {
      const got = await describe({ text: wish.trim(), before: { name: of.name, label: of.label, does: of.does, instructions: of.instructions, ...(its && { works: its.runs, goal: its.goal, tell: its.tell }) } });
      await keep(got.agent);
      if (its && got.job) await call(`/standing/${its.id}`, { method: 'PATCH', json: got.job });
      else if (its) await call(`/standing/${its.id}`, { method: 'DELETE' });
      else if (got.job) await call(`/own-agents/${of.id}/jobs`, { json: got.job });
      if (words.current) words.current.value = got.agent.instructions;
      return true;
    }, 'Changed.');
    if (done) setWish('');
    setBusy(false);
  };
  /** Its job in a sentence is read from the new words again. */
  const reword = (text: string) => text !== (of.instructions || of.does) && text && void act(async () => keep({ instructions: text, does: (await describe({ text })).agent.does }), 'Kept.');
  return (
    <div className="grid grid-cols-1 gap-4 px-4 pt-1 pb-6">
      <label className="grid gap-1 text-[12.5px] text-quiet">Name<Field className="text-ink" key={of.name} defaultValue={of.name} maxLength={80} onBlur={e => e.target.value.trim() && e.target.value !== of.name && void act(() => keep({ name: e.target.value }))} /></label>
      <label className="grid gap-1 text-[12.5px] text-quiet">Label<Field className="text-ink" key={of.label} defaultValue={of.label} maxLength={40} placeholder="Letters" onBlur={e => e.target.value !== of.label && void act(() => keep({ label: e.target.value }))} /></label>
      <label className="grid gap-1 text-[12.5px] text-quiet">What it does<Area ref={words} className="field-sizing-content max-h-72 min-h-20 text-ink" defaultValue={of.instructions || of.does} maxLength={about?.instructions_chars} onBlur={e => reword(e.target.value.trim())} /></label>
      {jobs.map(j => (
        <div key={j.id} title={j.goal} className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5">
          <span className="min-w-0"><span className="block">{first(here(j.runs))}</span>
            <span className={cn('block text-[12.5px]', j.trouble ? 'text-warn' : 'text-quiet')}>{j.trouble ?? (j.state === 'proposed' ? 'Waits for your yes' : j.state === 'paused' ? 'Paused' : j.next_at ? `Next: ${when(j.next_at).replace(/^To/, 'to')}` : 'Finished')}</span></span>
          {j.state === 'proposed' ? <Button small look="solid" onClick={() => step(j, 'confirm', 'It works from now on.')}>Start it</Button>
            : (j.state === 'on' || j.state === 'paused') && <OnOff name={`${j.name} works by itself`} on={j.state === 'on'} set={on => step(j, on ? 'resume' : 'pause')} />}
        </div>
      ))}
      <Say name="What to change" hint="Tell it what to change" busy={busy} value={wish} set={setWish} send={() => void change()} />
      {about && (
        <details className="group/more">
          <summary className="flex w-fit cursor-pointer list-none items-center gap-1 text-[12.5px] text-quiet hover:text-ink [&::-webkit-details-marker]:hidden"><ChevronRightIcon className="size-3.5 transition-transform group-open/more:rotate-90" /> More</summary>
          <div className="grid gap-4 pt-3">
            <div className="grid gap-1 text-[12.5px] text-quiet">May use<Several name="May use" of={about.tools} chosen={of.tools} set={tools => void act(() => keep({ tools }))} /></div>
            {about.depths.length > 0 && <div className="grid gap-1 text-[12.5px] text-quiet">Depth<Pills name="Depth" of={depthChoices(about.depths.filter(d => d !== RESEARCH)).map(({ step, say }): [string, string] => [step ?? '', say])} value={of.depth ?? ''} go={d => void act(() => keep({ depth: d || null }))} /></div>}
          </div>
        </details>
      )}
    </div>
  );
}
