/* The pages around the chats: what waits, what was done meanwhile, jobs, to-dos, notes and memory. */
import {
  AlarmClockIcon, FlaskConicalIcon, CheckIcon, CircleCheckIcon, CirclePauseIcon, ClockIcon, LoaderIcon, MessageSquareIcon, PauseIcon,
  PlayIcon, PlusIcon, Trash2Icon, TriangleAlertIcon, Undo2Icon,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { call, why } from '@/lib/api';
import {
  useDo, useJobs, useNotes, useTodos, useWaiting, type Activity, type Job, type Remembered, type Went, type Waits,
} from '@/lib/data';
import { when } from '@/lib/format';
import { go } from '@/lib/nav';
import { Button, Empty, Field, Icon, Lines, Page, Row, Section, Sure } from '@/ui';

const toChat = (chat: string) => go({ page: 'chat', chat });
const WAITS: Record<string, string> = {
  answer: 'Waits for your answer', decide: 'Waits for your decision', send: 'Ready to be sent', confirm: 'Suggested: starts once you say yes',
  accept: 'Suggested for your list', check: 'Look at what came of it', due: 'Due', connect: 'Connect it again',
};

function WaitRow({ of: w }: { of: Waits }) {
  const act = useDo();
  const open = w.kind === 'chat' ? () => toChat(w.id) : w.kind === 'todo' ? () => go({ page: 'todos' }) : undefined;
  return (
    <Row
      icon={w.kind === 'standing' ? <AlarmClockIcon /> : w.kind === 'chat' ? <MessageSquareIcon /> : <CircleCheckIcon />}
      title={w.title}
      say={`${WAITS[w.what] ?? w.what} · ${when(w.since)}`}
      go={open}
      end={
        w.kind === 'standing' ? (
          <>
            <Button small look="solid" onClick={() => void act(() => call(`/standing/${w.id}/confirm`, { method: 'POST' }), 'It runs from now on.')}>Start it</Button>
            <Button small look="quiet" onClick={() => void act(() => call(`/standing/${w.id}`, { method: 'DELETE' }))}>No</Button>
          </>
        ) : undefined
      }
    />
  );
}
export function Needs() {
  const { data, error } = useWaiting();
  return (
    <Page title="Needs you" say="Questions, approvals and suggestions, from all your chats.">
      {error ? <Empty>{why(error)}</Empty> : !data ? <Lines /> : data.length ? <ul>{data.map(w => <WaitRow key={w.kind + w.id} of={w} />)}</ul>
        : <Empty><CheckIcon className="mx-auto mb-3 size-6" />Nothing waits for you.</Empty>}
    </Page>
  );
}

const LOOKED = 'keystone.looked';
export function Away() {
  const act = useDo();
  // since when: the last time this page was open, at least a day
  const [since] = useState(() => {
    const day = Date.now() - 86_400_000;
    return new Date(Math.min(Number(localStorage.getItem(LOOKED)) || day, day)).toISOString();
  });
  useEffect(() => () => localStorage.setItem(LOOKED, String(Date.now())), []);
  const { data, error } = useQuery({
    queryKey: ['activity', since],
    queryFn: () => call<Activity>(`/activity?since=${encodeURIComponent(since)}`),
    refetchInterval: 10_000,
  });
  const jobs = useJobs().data ?? [];
  const paused = jobs.length > 0 && jobs.every(j => j.state !== 'on') && jobs.some(j => j.state === 'paused');
  const block = (title: string, of: Went[] | undefined, icon: (w: Went) => ReactNode) =>
    !!of?.length && (
      <Section title={title} n={of.length}>
        <ul>{of.map(w => <Row key={w.id + w.at} icon={icon(w)} title={w.title} say={said(w)} go={w.thread_id ? () => toChat(w.thread_id!) : undefined} />)}</ul>
      </Section>
    );
  const none = data && !data.waiting.length && !data.done.length && !data.working.length && !data.coming.length;
  return (
    <Page
      title="While you were away"
      say="What was done for you, and why."
      buttons={
        jobs.some(j => j.state === 'on' || j.state === 'paused') && (paused
          ? <Button onClick={() => void act(() => call('/resume', { method: 'POST' }), 'Jobs go on from now.')}><PlayIcon /> Go on</Button>
          : <Button onClick={() => void act(() => call('/pause', { json: { stop: true } }), 'Nothing runs without you now.')}><PauseIcon /> Pause everything</Button>)
      }
    >
      {error ? <Empty>{why(error)}</Empty> : !data ? <Lines /> : none ? (
        <Empty>Nothing yet. Ask for something to be done regularly, such as “Tell me every morning how many tickets are left”, and what comes of it stands here.</Empty>
      ) : (
        <>
          {data.waiting.length > 0 && <Section title="Waits for you" n={data.waiting.length}><ul>{data.waiting.map(w => <WaitRow key={w.kind + w.id} of={w} />)}</ul></Section>}
          {block('Goes on now', data.working, () => <LoaderIcon className="motion-safe:animate-spin" />)}
          {block('Done', data.done, w => (w.error || w.outcome === 'failed' ? <TriangleAlertIcon className="text-warn" /> : <CheckIcon />))}
          {block('Comes next', data.coming, () => <ClockIcon />)}
        </>
      )}
    </Page>
  );
}
const said = (w: Went) =>
  [w.error, w.moved?.join('; '), typeof w.told === 'string' && w.told, w.why, w.because ?? w.when, w.at && when(w.at)].filter(Boolean).slice(0, 3).join(' · ');

interface Trial {
  report: string;
  text: string;
  error: string | null;
}
export function Jobs() {
  const { data, error } = useJobs();
  const [trial, setTrial] = useState<{ of: string; found?: Trial }>();
  const tryOut = async (j: Job) => {
    setTrial({ of: j.id });
    const found = await act(() => call<Trial>(`/standing/${j.id}/try`, { method: 'POST' }));
    setTrial(found && { of: j.id, found });
  };
  const act = useDo();
  const post = (j: Job, what: string, say?: string) => void act(() => call(`/standing/${j.id}/${what}`, { method: 'POST' }), say);
  const SAYS: Record<string, string> = { proposed: 'Suggested', paused: 'Paused', done: 'Finished', ended: 'Finished' };
  return (
    <Page title="Jobs" say="Work that is done again and again without you. Ask for one in a chat: what, how often, and when you want to hear of it.">
      {error ? <Empty>{why(error)}</Empty> : !data ? <Lines /> : !data.length ? (
        <Empty><AlarmClockIcon className="mx-auto mb-3 size-6" />No jobs yet.</Empty>
      ) : (
        <ul>
          {data.map(j => (
            <Row
              key={j.id}
              icon={j.state === 'paused' ? <CirclePauseIcon /> : <AlarmClockIcon />}
              title={j.name}
              say={<>{j.goal}{trial?.of === j.id && <Tried of={trial.found} />}<br />{[SAYS[j.state], j.runs, j.next_at && `next ${when(j.next_at)}`, j.trouble].filter(Boolean).join(' · ')}</>}
              go={j.thread_id && j.last_run_at ? () => toChat(j.thread_id!) : undefined}
              end={
                <>
                  {j.can.includes('confirm') && <Button small look="solid" onClick={() => post(j, 'confirm', 'It runs from now on.')}>Start it</Button>}
                  {j.can.includes('try') && <Icon name="Try it out: nothing is changed or sent" onClick={() => void tryOut(j)}><FlaskConicalIcon /></Icon>}
                  {j.can.includes('run') && <Icon name="Run it now" onClick={() => post(j, 'run', 'It has begun.')}><PlayIcon /></Icon>}
                  {j.can.includes('pause') && <Icon name="Pause" onClick={() => post(j, 'pause')}><PauseIcon /></Icon>}
                  {j.can.includes('resume') && <Icon name="Go on" onClick={() => post(j, 'resume')}><Undo2Icon /></Icon>}
                  <Sure name="Delete" icon={<Trash2Icon />} go={() => void act(() => call(`/standing/${j.id}`, { method: 'DELETE' }))} />
                </>
              }
            />
          ))}
        </ul>
      )}
    </Page>
  );
}

const Tried = ({ of }: { of?: Trial }) => (
  <span role="status" className="rise my-1.5 block border-l-2 pl-3 whitespace-pre-wrap text-ink">
    {of ? [of.error ?? of.text, of.report].filter(Boolean).join('\n\n') : <span className="busy text-quiet">Tries it out. Nothing is changed or sent.</span>}
  </span>
);

function AddLine({ say, add }: { say: string; add: (text: string) => Promise<unknown> }) {
  const [text, setText] = useState('');
  return (
    <form className="flex gap-2" onSubmit={async e => (e.preventDefault(), text.trim() && (await add(text.trim())) && setText(''))}>
      <Field aria-label={say} placeholder={say} value={text} onChange={e => setText(e.target.value)} />
      <Button type="submit" look="solid" disabled={!text.trim()} className="h-10"><PlusIcon /> Add</Button>
    </form>
  );
}

export function Todos() {
  const { data, error } = useTodos();
  const act = useDo();
  const change = (id: string, json: unknown) => act(() => call(`/todos/${id}`, { method: 'PATCH', json }));
  const open = data?.filter(t => t.state !== 'done') ?? [];
  const done = data?.filter(t => t.state === 'done') ?? [];
  const row = (t: NonNullable<typeof data>[0]) => (
    <Row
      key={t.id}
      icon={
        <input type="checkbox" aria-label={`${t.title} is done`} checked={t.state === 'done'} className="size-4 accent-accent"
          onChange={e => void change(t.id, { state: e.target.checked ? 'done' : 'open' })} />
      }
      title={<span className={t.state === 'done' ? 'text-quiet line-through' : ''}>{t.title}</span>}
      say={[t.report, t.note, t.due && `due ${when(t.due)}`, t.state === 'suggested' && 'suggested by an agent'].filter(Boolean).join(' · ')}
      end={
        <>
          {t.state === 'suggested' && <Button small onClick={() => void change(t.id, { state: 'open' })}>Accept</Button>}
          {t.state === 'open' && <Button small onClick={() => void act(() => call(`/todos/${t.id}/start`, { json: {} }), 'An agent works on it now.')}>Do it for me</Button>}
          <Sure name="Delete" icon={<Trash2Icon />} go={() => void act(() => call(`/todos/${t.id}`, { method: 'DELETE' }))} />
        </>
      }
    />
  );
  return (
    <Page title="To-dos" say="A list you share with your agents. Only you say what is done.">
      <AddLine say="What has to be done?" add={title => act(() => call('/todos', { json: { title } }))} />
      {error ? <Empty>{why(error)}</Empty> : !data ? <Lines /> : (
        <>
          <ul>{open.map(row)}</ul>
          {done.length > 0 && <Section title="Done" n={done.length}><ul>{done.map(row)}</ul></Section>}
        </>
      )}
    </Page>
  );
}

export function Notes() {
  const { data, error } = useNotes();
  const act = useDo();
  return (
    <Page title="Notes" say="What you keep. Your agents can read them when you ask.">
      <AddLine say="Write something down" add={title => act(() => call('/notes', { json: { title } }))} />
      {error ? <Empty>{why(error)}</Empty> : !data ? <Lines /> : (
        <ul>
          {data.map(n => (
            <Row key={n.id} title={n.title} say={<span className="line-clamp-4 whitespace-pre-line">{[n.text, when(n.created_at)].filter(Boolean).join('\n')}</span>}
              go={n.thread_id ? () => toChat(n.thread_id!) : undefined}
              end={<Sure name="Delete" icon={<Trash2Icon />} go={() => void act(() => call(`/notes/${n.id}`, { method: 'DELETE' }))} />} />
          ))}
        </ul>
      )}
    </Page>
  );
}

interface Kinds {
  learn: boolean;
  use: boolean;
  kinds: { id: string; label: string; parts: { id: string; label: string }[] }[];
}
export function Memory() {
  const act = useDo();
  const { data, error } = useQuery({
    queryKey: ['memory'],
    queryFn: async () => {
      const all = await call<Kinds>('/memory');
      const items = await Promise.all(all.kinds.map(k => call<{ items: Remembered[] }>(`/memory/${k.id}`).then(f => f.items)));
      return { ...all, kinds: all.kinds.map((k, i) => ({ ...k, items: items[i] })) };
    },
  });
  const turn = (what: 'learn' | 'use', on: boolean) => void act(() => call('/memory', { method: 'PATCH', json: { [what]: on } }));
  return (
    <Page title="Memory" say="What your agents remember of you. It is yours to correct and to delete.">
      {error ? <Empty>{why(error)}</Empty> : !data ? <Lines /> : (
        <>
          <div className="grid gap-2.5">
            {([['learn', 'Learn from what I ask'], ['use', 'Use what is remembered in answers']] as const).map(([what, say]) => (
              <label key={what} className="flex items-center gap-3"><input type="checkbox" checked={data[what]} onChange={e => turn(what, e.target.checked)} className="size-4 accent-accent" /> {say}</label>
            ))}
          </div>
          {data.kinds.map(k => (
            <Section key={k.id} title={k.label} n={k.items.length}>
              {k.items.length ? (
                <ul>{k.items.map(i => (
                  <Row key={i.id} title={i.text || i.title} say={[k.parts.find(p => p.id === i.part)?.label, i.source === 'learned' ? 'learned from your questions' : 'you said so', when(i.changed_at ?? i.at)].filter(Boolean).join(' · ')}
                    end={<Sure name="Forget it" icon={<Trash2Icon />} say="Forget it?" go={() => void act(() => call(`/memory/${k.id}/${i.id}`, { method: 'DELETE' }))} />} />
                ))}</ul>
              ) : <p className="text-[13px] text-quiet">Nothing yet.</p>}
            </Section>
          ))}
        </>
      )}
    </Page>
  );
}
