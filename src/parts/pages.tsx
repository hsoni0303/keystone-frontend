/* The pages around the chats: what waits, what was done meanwhile, jobs, to-dos, notes and memory. */
import {
  AlarmClockIcon, EllipsisIcon, CheckIcon, CircleCheckIcon, CirclePauseIcon, ClockIcon, LoaderIcon, MessageSquareIcon, PauseIcon,
  PlayIcon, PlusIcon, Trash2Icon, TriangleAlertIcon,
  PencilIcon,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { call, why } from '@/lib/api';
import {
  useDo, useJobs, useTodos, useWaiting, type Activity, type Job, type Remembered, type Went, type Waits,
} from '@/lib/data';
import { count, here, when } from '@/lib/format';
import { go, toChat } from '@/lib/nav';
import { Button, Empty, Field, Icon, Lines, Menu, OnOff, Page, Row, Section, Sure } from '@/ui';
import { sure } from '@/ui/ask';
import { DraftCard } from './drafts';
import { Text } from './text';
import { Group, Instructions, Set } from './settings';

const WAITS: Record<string, string> = {
  answer: 'Waits for your answer', decide: 'Waits for your decision', send: 'Ready to be sent', confirm: 'Suggested: starts once you say yes',
  accept: 'Suggested for your list', check: 'Look at what came of it', due: 'Due', connect: 'Connect it again', take: 'Asks for a human: take over the browser',
};

function WaitRow({ of: w }: { of: Waits }) {
  const act = useDo();
  const open = w.kind === 'chat' || w.kind === 'computer' ? () => toChat(w.id) : w.kind === 'todo' ? () => go({ page: 'todos' }) : w.kind === 'request' ? () => go({ page: 'requests' }) : w.kind === 'account' ? () => go({ settings: 'accounts' }) : undefined;
  if (w.kind === 'draft') return <li className="py-3"><DraftCard id={w.id} /></li>;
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
    <Page title="Needs you">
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
     
      buttons={
        jobs.some(j => j.state === 'on' || j.state === 'paused') && (paused
          ? <Button onClick={() => void act(() => call('/resume', { method: 'POST' }), 'Jobs go on from now.')}><PlayIcon /> Go on</Button>
          : <Button onClick={() => void act(() => call('/pause', { json: { stop: true } }), 'Nothing runs without you now.')}><PauseIcon /> Pause everything</Button>)
      }
    >
      {error ? <Empty>{why(error)}</Empty> : !data ? <Lines /> : none ? (
        <Empty>Nothing yet.</Empty>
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

export interface Trial {
  report: string;
  text: string;
  error: string | null;
}
export function Jobs() {
  const { data, error } = useJobs();
  return (
    <Page title="Jobs">
      {error ? <Empty>{why(error)}</Empty> : !data ? <Lines /> : !data.length ? <Empty><AlarmClockIcon className="mx-auto mb-3 size-6" />No jobs yet.</Empty> : <JobList of={data} />}
    </Page>
  );
}
const SAYS: Record<string, string> = { proposed: 'Suggested', paused: 'Paused', done: 'Finished', ended: 'Finished' };
export function JobList({ of }: { of: Job[] }) {
  const [trial, setTrial] = useState<{ of: string; found?: Trial }>();
  const [open, setOpen] = useState<string>();
  const act = useDo();
  const tryOut = async (j: Job) => {
    setTrial({ of: j.id });
    const found = await act(() => call<Trial>(`/standing/${j.id}/try`, { method: 'POST' }));
    setTrial(found && { of: j.id, found });
  };
  const post = (j: Job, what: string, say?: string) => void act(() => call(`/standing/${j.id}/${what}`, { method: 'POST' }), say);
  const remove = async (j: Job) => (await sure(`Delete “${j.name}”?`, 'It stops for good.')) && act(() => call(`/standing/${j.id}`, { method: 'DELETE' }));
  return (
    <ul>
      {of.map(j => (
        <Row
          key={j.id}
          icon={j.state === 'paused' ? <CirclePauseIcon /> : <AlarmClockIcon />}
          title={j.name}
          say={<>{[SAYS[j.state], here(j.runs), j.trouble].filter(Boolean).join(' · ')}
            {(open === j.id || j.state === 'proposed') && <span className="rise block pt-1.5 text-ink">{j.goal}{j.next_at && <span className="block pt-1 text-quiet">Next {when(j.next_at)}</span>}</span>}</>}
          under={trial?.of === j.id && <Tried of={trial.found} />}
          go={() => setOpen(open === j.id ? undefined : j.id)}
          end={
            <>
              {j.can.includes('confirm') && <Button small look="solid" onClick={() => post(j, 'confirm', 'It runs from now on.')}>Start it</Button>}
              <Menu choices={[
                ...(j.thread_id && j.last_run_at ? [{ say: 'Open its chat', go: () => toChat(j.thread_id!) }] : []),
                ...(j.can.includes('try') ? [{ say: 'Try it out', go: () => void tryOut(j) }] : []),
                ...(j.can.includes('run') ? [{ say: 'Run it now', go: () => post(j, 'run', 'It has begun.') }] : []),
                ...(j.can.includes('pause') ? [{ say: 'Pause', go: () => post(j, 'pause') }] : []),
                ...(j.can.includes('resume') ? [{ say: 'Go on', go: () => post(j, 'resume') }] : []),
                { say: 'Delete', bad: true, go: () => void remove(j) },
              ]}><Icon name={`More for ${j.name}`}><EllipsisIcon /></Icon></Menu>
            </>
          }
        />
      ))}
    </ul>
  );
}

/** What came of trying it out; without it, that this goes on. */
export const Tried = ({ of }: { of?: Trial }) => (
  <div role="status" className="rise answer my-1.5 border-l-2 pl-3 text-ink">
    {of ? <Text>{[of.error ?? of.text, of.report].filter(Boolean).join('\n\n')}</Text> : <span className="busy text-quiet">Tries it out. Nothing is changed or sent.</span>}
  </div>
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
        <input type="checkbox" aria-label={`${t.title} is done`} checked={t.state === 'done'} className="size-4 accent-accent pointer-coarse:size-6"
          onChange={e => void change(t.id, { state: e.target.checked ? 'done' : 'open' })} />
      }
      title={<span className={t.state === 'done' ? 'text-quiet line-through' : ''}>{t.title}</span>}
      say={[t.report, t.note, t.due && `due ${when(t.due)}`, t.state === 'suggested' && 'suggested by a bot'].filter(Boolean).join(' · ')}
      end={
        <>
          {t.state === 'suggested' && <Button small onClick={() => void change(t.id, { state: 'open' })}>Accept</Button>}
          {t.state === 'open' && <Button small onClick={() => void act(() => call(`/todos/${t.id}/start`, { json: {} }), 'A bot works on it now.')}>Do it for me</Button>}
          <Sure name="Delete" icon={<Trash2Icon />} go={() => void act(() => call(`/todos/${t.id}`, { method: 'DELETE' }))} />
        </>
      }
    />
  );
  return (
    <Page title="To-dos">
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

/** Without the marks of a table or of bold words. */
const plain = (text: string) => text.replace(/\*\*|\|[-| ]+\|/g, ' ').replace(/ *\| */g, ', ').replace(/(, )+/g, ', ').replace(/_Data as of.*$/, '').trim();

interface Kinds {
  learn: boolean;
  use: boolean;
  /** `adds`: the person may write lines of this kind. */
  kinds: { id: string; label: string; adds: boolean; parts: { id: string; label: string }[] }[];
}
export function Memory() {
  const act = useDo();
  const [open, setOpen] = useState(false);
  const { data, error } = useQuery({
    queryKey: ['memory'],
    queryFn: async () => {
      const all = await call<Kinds>('/memory');
      const items = await Promise.all(all.kinds.map(k => call<{ items: Remembered[] }>(`/memory/${k.id}`).then(f => f.items)));
      return { ...all, kinds: all.kinds.map((k, i) => ({ ...k, items: items[i] })) };
    },
  });
  const turn = (what: 'learn' | 'use', on: boolean) => void act(() => call('/memory', { method: 'PATCH', json: { [what]: on } }));
  const n = data?.kinds.reduce((sum, k) => sum + k.items.length, 0) ?? 0;
  if (open)
    return (
      <Page title="What they remember" back={{ say: 'Memory', go: () => setOpen(false) }}>
        {data?.kinds.map(k => <Kind key={k.id} of={k} />)}
      </Page>
    );
  return (
    <Page title="Instructions and memory">
      <Instructions />
      {error ? <Empty>{why(error)}</Empty> : !data ? <Lines /> : (
        <Group title="Memory">
          <Set name="Learn from my questions" say="Each note shows in the chat, and can be taken back."><OnOff name="Learn from my questions" on={data.learn} set={on => turn('learn', on)} /></Set>
          <Set name="Use memory in answers"><OnOff name="Use memory in answers" on={data.use} set={on => turn('use', on)} /></Set>
          <Set name="What they remember" say={n ? `${count(n, 'thing')}, to read, correct or delete.` : 'Nothing yet. You can add something yourself.'}><Button small onClick={() => setOpen(true)}>Open</Button></Set>
          {n > 0 && <Set name="Forget everything" say="All of it, for good."><Button small look="bad" onClick={() => void sure('Forget everything?', `${count(n, 'thing')} that your bots remember of you will be gone for good.`, 'Forget it').then(yes => void (yes && act(() => call('/memory', { method: 'DELETE' }), 'All is forgotten.')))}>Forget</Button></Set>}
        </Group>
      )}
    </Page>
  );
}

/** One kind of what is remembered. What the person may tell it, they can also change. */
function Kind({ of: k }: { of: Kinds['kinds'][0] & { items: Remembered[] } }) {
  const act = useDo();
  const [edits, setEdits] = useState<string>();
  const two = k.id === 'meanings'; // a word, and what is meant by it
  const form = (was?: Remembered) => (
    <form className="flex flex-wrap items-center gap-2 py-3" onSubmit={e => {
      e.preventDefault();
      const [title, text] = new FormData(e.currentTarget).getAll('words').map(w => String(w).trim());
      const json = two ? { title, text } : was?.title && !was.text ? { title } : { text: title };
      void act(() => call(`/memory/${k.id}${was ? `/${was.id}` : ''}`, { method: was ? 'PATCH' : 'POST', json })).then(() => setEdits(undefined));
    }}>
      {(two ? ['Your word, such as: the quay', 'What you mean by it'] : ['Such as: figures in a table, not in sentences']).map((hint, i) => (
        <Field key={hint} name="words" required autoFocus={!i} maxLength={300} aria-label={hint} placeholder={hint} className="h-9 min-w-0 flex-1 basis-48"
          defaultValue={was && (two ? [was.title, was.text][i] : was.text || was.title)} onKeyDown={e => e.key === 'Escape' && setEdits(undefined)} />
      ))}
      <Button small type="submit" look="solid">Save</Button>
      <Button small look="quiet" onClick={() => setEdits(undefined)}>Cancel</Button>
    </form>
  );
  const say = (i: Remembered) => [k.parts.find(p => p.id === i.part)?.label, i.source === 'learned' ? 'learned from your questions' : 'you said so', when(i.changed_at ?? i.at)].filter(Boolean).join(', ');
  return (
    <Group title={k.label} end={k.adds && edits !== 'new' && <Button small onClick={() => setEdits('new')}><PlusIcon /> Add</Button>}>
      {edits === 'new' && form()}
      {k.items.length ? (
        <ul>{k.items.map(i => edits === i.id ? <li key={i.id}>{form(i)}</li> : (
          <Row key={i.id} title={<span className="line-clamp-3">{two ? `${i.title}: ${i.text}` : plain(i.text || i.title)}</span>} say={say(i)}
            end={
              <>
                {k.adds && <Icon name={`Change ${i.title || 'it'}`} onClick={() => setEdits(i.id)}><PencilIcon /></Icon>}
                <Sure name="Forget it" icon={<Trash2Icon />} say="Forget it?" go={() => void act(() => call(`/memory/${k.id}/${i.id}`, { method: 'DELETE' }))} />
              </>
            } />
        ))}</ul>
      ) : edits !== 'new' && <p className="py-3.5 text-[12.5px] text-quiet">Nothing yet.</p>}
    </Group>
  );
}
