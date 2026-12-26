/* One chat: the questions, what is done for them, and the answers. */
import {
  AlarmClockIcon, ArrowDownIcon, ArrowRightIcon, BellIcon, BookOpenIcon, BotIcon, CheckIcon, ChevronRightIcon, CopyIcon, FolderIcon, MessageSquareIcon,
  PaperclipIcon, PencilIcon, PlugIcon, RotateCcwIcon, ShieldCheckIcon, TriangleAlertIcon, VenetianMaskIcon,
} from 'lucide-react';
import { memo, useEffect, useEffectEvent, useMemo, useRef, useState, type ReactNode } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useFace } from '@/lib/face';
import { call } from '@/lib/api';
import { PAGE, show, useHasBoard } from '@/lib/board';
import { ask, main, useChat, useJump, useRoom, type Message } from '@/lib/chat';
import { config } from '@/lib/config';
import { firstAgent, useAgents, useCan, useDepths, useDo, useGiven, useParts, useWaiting, type Given } from '@/lib/data';
import { cn, count, did, lasted, when, words } from '@/lib/format';
import { go } from '@/lib/nav';
import { crew, type Came, type Run } from '@/lib/run';
import { Area, Button, Empty, Icon, Lines, Menu, useNow } from '@/ui';
import { Figure } from '@/ui/figure';
import { Dress } from './looks';
import { Arch, Mark } from '@/ui/mark';
import { doing } from './activity';
import { Answer } from './answer';
import { Asking } from './asking';
import { Composer } from './composer';
import { Wanted } from './alerts';
import { DraftCard } from './drafts';
import { Marked } from './marked';
import { Progress, Sources } from './research';
import { showSources } from './sources';

export function Chat() {
  const { messages, runs, live, loading, problem, thread, waiting } = useChat(useShallow(s => ({ messages: s.messages, runs: s.runs, live: s.live, loading: s.loading, problem: s.problem, thread: s.thread, waiting: s.waiting })));
  const given = useGiven(thread).data;
  const to = useJump(s => s.to);
  useEffect(() => {
    if (!to || loading || !messages.length) return;
    const at = document.querySelector(`[data-turn="${CSS.escape(to)}"], [data-answer="${CSS.escape(to)}"]`);
    at?.scrollIntoView({ block: 'start' });
    at?.classList.add('found');
    useJump.setState({ to: null });
  }, [to, loading, messages]);
  const asked = useMemo(() => messages.filter(m => m.role === 'user'), [messages]);
  /** The files that came with each question. */
  const files = useMemo(() => new Map(asked.map((m, n) => {
    const before = asked[n - 1]?.at ?? '';
    return [m.id, given?.filter(f => !!m.at && f.added_at <= m.at && f.added_at > before) ?? []];
  })), [asked, given]);
  if (!thread) return <Welcome />;
  const last = asked.at(-1);
  return (
    <Log grows={waiting.length} turn={asked.length} loading={loading} className="max-w-[48rem] gap-6 pt-4">
      {loading ? <Lines n={4} /> : problem ? <Empty>{problem}</Empty> : messages.map(m => {
        if (m.news) return <News key={m.id} of={m} />;
        if (m.role !== 'user') return null;
        return <Turn key={m.id} question={m} answer={answerTo(messages, m)} run={runs[m.id]} live={live?.question === m.id} last={m === last} files={files.get(m.id)!} />;
      })}
      <Asking />
      <Marked />
    </Log>
  );
}

/** What is said, with the line to type in under it. `turn`: how many questions there are; then a new one goes to the top
 *  of the page, so that its answer is read from its beginning. `grows`: a number that changes when there is something new
 *  to see at the foot. */
export function Log({ grows, turn, loading, className, children }: { grows: number; turn?: number; loading: boolean; className?: string; children: ReactNode }) {
  const thread = useChat(s => s.thread);
  const end = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const [away, setAway] = useState(false);
  const [to, setTo] = useState(false);
  const last = () => (turn === undefined ? undefined : [...(area.current?.querySelectorAll<HTMLElement>('[data-turn]') ?? [])].at(-1));
  /** So much space under the last question that it can stand at the top. */
  const room = () => {
    const [at, foot] = [last(), end.current];
    if (at && foot) foot.style.height = `${Math.max(0, area.current!.clientHeight - (foot.offsetTop - at.offsetTop) - 64)}px`;
  };
  const measure = useEffectEvent(room);
  const down = (how: ScrollBehavior = 'smooth', foot = false) => {
    room();
    const at = foot ? undefined : last();
    area.current?.scrollTo({ top: at ? at.offsetTop - 16 : area.current.scrollHeight, behavior: how });
  };
  const follow = useEffectEvent(down);
  useEffect(() => follow('instant'), [thread, loading]);
  useEffect(() => follow(), [turn]);
  useEffect(() => void (grows && follow('smooth', true)), [grows]);
  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => setAway(!e.isIntersecting), { root: area.current, rootMargin: '120px' });
    seen.observe(end.current!);
    const grown = new ResizeObserver(() => measure());
    grown.observe(area.current!);
    grown.observe(area.current!.firstElementChild!);
    return () => (seen.disconnect(), grown.disconnect());
  }, []);
  return (
    <div className="relative flex min-h-0 flex-1 flex-col" onDragEnter={e => e.dataTransfer.types.includes('Files') && setTo(true)} onDragLeave={e => !e.currentTarget.contains(e.relatedTarget as Node) && setTo(false)} onDropCapture={() => setTo(false)}>
      <div ref={area} className="min-h-0 flex-1 overflow-y-auto">
        <div aria-live="polite" className={cn('mx-auto grid w-full grid-cols-1 content-start px-4 pb-10', className)}>
          {children}
          <div ref={end} aria-hidden />
        </div>
      </div>
      {away && (
        <Icon name="To the end" look="line" className="rise absolute bottom-40 left-1/2 z-10 -translate-x-1/2 shadow-md" onClick={() => down('smooth', true)}><ArrowDownIcon /></Icon>
      )}
      <Composer over={to} />
    </div>
  );
}
const answerTo = (all: Message[], question: Message) => {
  const next = all.slice(all.indexOf(question) + 1).find(m => !m.news);
  return next?.role === 'assistant' ? next : undefined;
};

const News = memo(function News({ of: m }: { of: Message }) {
  const { name, thread_id } = m.news!;
  return (
    <article className="grid gap-2 border-l-2 border-accent/50 pl-4">
      <p className="flex items-center gap-2 text-[12.5px] text-quiet">
        <AlarmClockIcon className="size-3.5" /> {name}{m.at && `, ${when(m.at)}`}
        {thread_id && <button className="underline underline-offset-2 hover:text-ink" onClick={() => go({ page: 'chat', chat: thread_id })}>Open its chat</button>}
      </p>
      <Answer text={m.content} />
    </article>
  );
});

/** What an earlier answer took and made is read once somebody looks at it. The place to look at gets the ref. */
export function useRecord(question: string, known: boolean) {
  const { readRecord } = useRoom();
  const place = useRef<HTMLElement>(null);
  useEffect(() => {
    if (known) return;
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      seen.disconnect();
      void readRecord(question);
    });
    seen.observe(place.current!);
    return () => seen.disconnect();
  }, [known, question, readRecord]);
  return place;
}

/** Lines that begin with ">" are what the question is about. */
const quoted = (text: string) => {
  const lines = text.split('\n');
  const n = lines.findIndex(l => !l.startsWith('> '));
  return n > 0 ? { quote: lines.slice(0, n).map(l => l.slice(2)).join('\n'), text: lines.slice(n).join('\n').trim() } : { quote: '', text };
};
/** One question with its answer. It is drawn again only when it changes itself, not with each word of another. */
const Turn = memo(function Turn({ question, answer, run, live, last, files }: { question: Message; answer?: Message; run?: Run; live: boolean; last: boolean; files: Given[] }) {
  const text = answer?.content ?? run?.answer?.text;
  const place = useRecord(question.id, !!run || live);
  const { again } = useRoom();
  const busy = useChat(s => !!s.live);
  const has = useParts();
  const act = useDo();
  const depths = useDepths();
  const [edit, setEdit] = useState<string>();
  const redo = (words: string, depth?: string) => (setEdit(undefined), void act(() => again(question.id, words, depth)));
  const { quote, text: said } = quoted(question.content);
  const once = last && !busy && (depths.length
    ? <Menu align="start" choices={[{ say: 'As before', go: () => redo(question.content) }, ...depths.map(d => ({ say: words(d), go: () => redo(question.content, d) }))]}><Icon name="Answer again" className="size-8"><RotateCcwIcon /></Icon></Menu>
    : <Icon name="Answer again" className="size-8" onClick={() => redo(question.content)}><RotateCcwIcon /></Icon>);
  return (
    <article ref={place} data-turn={question.id} data-answer={answer?.id} className="grid grid-cols-1 gap-4">
      {edit === undefined ? (
        <div className="group grid max-w-[85%] justify-items-end gap-1 justify-self-end">
          {files.length > 0 && <ul aria-label="Files of this question" className="flex flex-wrap justify-end gap-1.5">{files.map(f => (
            <li key={f.id}><button disabled={!has('board')} onClick={() => show(`given:${f.id}`)} className="flex h-9 items-center gap-2 rounded-lg border bg-card px-3 text-[12.5px] hover:border-quiet/45"><PaperclipIcon className="size-4 text-quiet" /><span className="max-w-56 truncate">{f.name}</span></button></li>
          ))}</ul>}
          <div className="rounded-xl bg-soft px-4 py-2.5 whitespace-pre-wrap wrap-anywhere">
            {quote && <blockquote className="mb-1.5 line-clamp-3 border-l-2 border-quiet/40 pl-3 text-[13px] text-quiet">{quote}</blockquote>}{said}
          </div>
          <span className="-mb-3 flex h-8 items-center gap-0.5 text-[12.5px] text-quiet transition-opacity group-hover:opacity-100 focus-within:opacity-100 pointer-fine:opacity-0">
            {question.at && <span className="nums pr-1.5">{when(question.at)}</span>}
            <Icon name="Copy the question" className="size-8" onClick={() => void navigator.clipboard.writeText(said)}><CopyIcon /></Icon>
            {!busy && <Icon name="Change the question" className="size-8" onClick={() => setEdit(question.content)}><PencilIcon /></Icon>}
          </span>
        </div>
      ) : (
        <form className="rise grid gap-2 rounded-xl border bg-card p-3" onSubmit={e => (e.preventDefault(), redo(edit))}>
          <Area autoFocus aria-label="Change the question" value={edit} onChange={e => setEdit(e.target.value)} onKeyDown={e => (e.key === 'Escape' ? setEdit(undefined) : e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && (e.preventDefault(), edit.trim() && redo(edit)))} />
          <span className="flex items-center gap-2"><span className="flex-1 text-[12.5px] text-pretty text-quiet">{last ? 'Replaces the answer' : 'Replaces everything after it'}</span>
            <Button small look="quiet" onClick={() => setEdit(undefined)}>Cancel</Button><Button small type="submit" look="solid" disabled={!edit.trim()}>Ask</Button></span>
        </form>
      )}
      {run?.steered.filter(s => !s.helper).map(s => (
        <p key={s.id} className="rise -mt-2 grid max-w-[85%] justify-self-end">
          <span className="rounded-xl bg-soft px-4 py-2.5 whitespace-pre-wrap wrap-anywhere">{s.text}</span>
          {live && !s.read && <span className="justify-self-end px-2 pt-1 text-[12.5px] text-quiet">It reads this after its current step</span>}
        </p>
      ))}
      {run && <Work run={run} live={live} />}
      {live && run && !run.research && !text && <Lately run={run} />}
      {live && run?.research && !text && <Progress of={run.research} />}
      {live && <Wanted />}
      {text && <div className="rise"><Answer text={text} id={answer?.id} question={question.id} made={run?.made} again={once} more={has('sources') && run?.answer ? [{ say: <><BookOpenIcon /> What it rests on</>, go: () => showSources(question.id) }] : []}>
        {run?.research && <Sources of={run.research} />}</Answer></div>}
      {run?.came.map(c => <CameOf key={c.what + c.id} it={c} />)}
      {run?.saved.map(s => <Saved key={s.key} of={s} />)}
      <Broke question={question} run={run} />
    </article>
  );
});
/** What it did last, while it works on. */
function Lately({ run }: { run: Run }) {
  const all = [...new Map(run.steps.filter(s => s.ended && s.ok !== false).map(s => [did(s.tool, s.args), s])).keys()];
  if (!all.length) return null;
  return (
    <ul aria-label="Done until now" className="-mt-2 grid gap-1 pl-[46px] text-[12.5px] text-quiet">
      {all.length > 4 && <li className="nums">{all.length - 4} more before</li>}
      {all.slice(-4).map(say => <li key={say} className="rise flex items-center gap-2"><CheckIcon className="size-3.5 shrink-0 text-accent" /><span className="truncate">{say}</span></li>)}
    </ul>
  );
}
const Line = ({ icon, children, end }: { icon: ReactNode; children: ReactNode; end?: ReactNode }) => (
  <p className="rise flex min-h-8 items-center gap-2.5 text-[12.5px] text-quiet [&_svg]:size-4 [&_svg]:shrink-0">
    {icon}<span className="min-w-0 text-pretty wrap-anywhere">{children}</span>{end}
  </p>
);
export function Saved({ of: s }: { of: Run['saved'][0] }) {
  const act = useDo();
  const [gone, setGone] = useState(false);
  const undo = async () => setGone(!!(await act(() => call(`/memory/${s.kind}/${s.key}/undo`, { method: 'POST' }))));
  return (
    <Line icon={<PencilIcon />} end={!gone && <Button small look="quiet" onClick={() => void undo()}>Undo</Button>}>
      {gone ? 'Not remembered.' : <>Remembered: {s.text}{s.before && `, instead of “${s.before}”`}</>}
    </Line>
  );
}
const MADE = { made: 'was made', changed: 'was changed', deleted: 'was deleted' };
const MAY: Record<string, string> = { ask: 'always asks you first', never: 'is never used' };
export function CameOf({ it }: { it: Came }) {
  const act = useDo();
  const has = useParts();
  const board = useHasBoard();
  const [kept, setKept] = useState(false);
  const { data: waits } = useWaiting();
  switch (it.what) {
    case 'job': {
      const open = waits?.some(w => w.id === it.id);
      const start = () => act(() => call(`/standing/${it.id}/confirm`, { method: 'POST' }), 'It runs from now on.');
      return (
        <Line icon={<AlarmClockIcon />} end={open
          ? <><Button small look="solid" onClick={() => void start()}>Start it</Button><Button small look="quiet" onClick={() => void act(() => call(`/standing/${it.id}`, { method: 'DELETE' }))}>No</Button></>
          : has('jobs') && <Button small onClick={() => go({ page: 'jobs' })}>See your jobs</Button>}
        >
          {it.name}, {it.runs}{open && '. It starts with your yes'}.
        </Line>
      );
    }
    case 'chat':
      return (
        <Line icon={<MessageSquareIcon />} end={<Button small onClick={() => go({ page: 'chat', chat: it.id })}>Open</Button>}>
          “{it.title}” is worked on in a chat of its own{it.takes ? `, mostly ${lasted(it.takes * 1000)}` : ''}.
        </Line>
      );
    case 'agent':
      return (
        <Line icon={<BotIcon />} end={it.how !== 'deleted' && has('agents') && <Button small onClick={() => go({ page: 'agents' })}>See it</Button>}>
          {it.name} {MADE[it.how]}.
        </Line>
      );
    case 'rule':
      return (
        <Line
          icon={<ShieldCheckIcon />}
          end={!kept && <Button small onClick={() => void act(async () => (await call(`/rules/${it.id}/keep`, { method: 'POST' }), setKept(true)))}>In every chat</Button>}
        >
          {words(it.tool)} {MAY[it.may] ?? it.may}, {kept ? 'in every chat' : 'in this chat'}.
        </Line>
      );
    case 'doubt':
      return <Line icon={<TriangleAlertIcon className="text-warn" />}>{words(it.tool)} was done, but a look afterwards did not find what it should have changed.</Line>;
    case 'draft':
      return <DraftCard id={it.id} />;
    case 'connect':
      return <Line icon={<PlugIcon />} end={<Button small look="solid" onClick={() => go({ settings: 'accounts' })}>Connect</Button>}>It needs your account: {words(it.provider)}.</Line>;
    case 'file':
      return (
        <Line icon={<FolderIcon />} end={board && PAGE.test(it.path) ? <Button small onClick={() => show(`page:${it.path}`)}>Open</Button> : has('folder') && <Button small onClick={() => go({ page: 'folder' })}>See it</Button>}>
          {it.path} is in your folder.
        </Line>
      );
  }
}
export function Broke({ question, run }: { question: Message; run?: Run }) {
  const { again } = useRoom();
  const busy = useChat(s => !!s.live);
  const act = useDo();
  if (run?.state !== 'failed' && run?.state !== 'stopped') return null;
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 text-quiet">
      <span className="text-pretty">{run.state === 'stopped' ? 'Stopped.' : run.error || 'It broke off without an answer.'}</span>
      {!busy && <Button small onClick={() => void act(() => again(question.id, question.content))}>Ask it again</Button>}
    </div>
  );
}

/** While it works: what it does now, and for how long. Afterwards: what it took, and the way to each step. */
function Work({ run, live }: { run: Run; live: boolean }) {
  const now = useNow(live);
  const has = useParts();
  const helpers = crew(run).length;
  const face = useFace();
  const busy = run.steps.some(s => s.ended === undefined) || crew(run).some(h => h.state === 'working');
  const open = () => go({ panel: 'activity' });
  if (live)
    return (
      <div role="status" className="flex min-h-10 items-center gap-3">
        <Figure of={face.of} mood={busy ? 'working' : 'thinking'} size={34} />
        <button disabled={!has('activity')} onClick={open} className="flex min-w-0 items-baseline gap-2 text-left">
          <span className="truncate">{doing(run)}</span>
          <span className="nums shrink-0 text-[12.5px] text-quiet">{lasted(now - run.startedAt)}</span>
        </button>
      </div>
    );
  const mood = run.state === 'waiting' ? 'waiting' : run.state === 'failed' ? 'blocked' : run.state === 'stopped' ? 'asleep' : 'done';
  const name = run.handedTo ? words(run.handedTo) : face.name;
  const shown = <Figure of={run.handedTo ?? face.of} mood={mood} size={28} still={mood === 'asleep'} />;
  if (run.state === 'waiting' || !run.steps.length || !has('activity')) return <span className="flex h-8 items-center gap-2.5 font-medium">{shown}{name}</span>;
  return (
    <button onClick={open} className="nums group flex h-8 items-center gap-2 justify-self-start text-[12.5px] text-quiet hover:text-ink">
      {shown}<span className="text-[14.5px] font-medium text-ink">{name}</span>
      {count(run.steps.length, 'step')}{helpers > 0 && `, ${count(helpers, 'helper')}`}, {lasted((run.endedAt ?? run.clock) - run.startedAt)}
      <ChevronRightIcon className="-ml-1 size-3.5 transition-transform group-hover:translate-x-0.5" />
    </button>
  );
}

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Good evening' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}
function Welcome() {
  const { data: all } = useAgents();
  const chosen = useChat(s => s.agent);
  const agents = all && [...all].sort((a, b) => Number(b.name === chosen) - Number(a.name === chosen));
  const has = useParts();
  const act = useDo();
  const { data: waits = [] } = useWaiting();
  const own = useChat(s => s.own);
  const secret = useChat(s => s.secret);
  const project = useChat(s => s.project);
  const who = own?.name ?? agents?.[0]?.name;
  const starters = own || project ? [] : (config().starters ?? []);
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div className="m-auto grid w-full max-w-[48rem] grid-cols-1 gap-6 py-10">
        <header className="grid justify-items-center gap-2 px-6 text-center">
          {who ? <Arch><Dress of={who} label={own?.name ?? agents![0].label}><button aria-label="Choose another character" title="Choose another character" className="rounded-xl transition-transform hover:scale-[1.03]"><Figure of={who} mood="idle" size={104} /></button></Dress></Arch> : <Mark size={56} />}
          <h1 className="wide mt-3 text-[32px] leading-tight max-sm:text-[28px]">{own?.name ?? (chosen && chosen !== all?.[0]?.name ? agents?.[0]?.label : undefined) ?? greeting()}</h1>
          {secret && <p className="text-pretty text-quiet">Private: nothing of this chat is remembered.</p>}
          {project && <p className="text-quiet">In the project “{project.name}”</p>}
        </header>
        <Composer />
        <ul aria-label="Suggested questions" className="grid px-4">
          {has('needs') && !own && waits.slice(0, 2).map(w => (
            <li key={w.id}><Starter icon={<BellIcon />} go={() => (w.kind === 'chat' ? go({ chat: w.id }) : go({ page: 'needs' }))}>{w.title} <span className="block text-[12.5px] text-quiet">Waits for you</span></Starter></li>
          ))}
          {starters.map(s => (
            <li key={s}><Starter icon={<ArrowRightIcon />} go={() => void act(async () => ask(s, { agent: chosen ?? (await firstAgent()) }))}>{s}</Starter></li>
          ))}
        </ul>
      </div>
      </div>
    </div>
  );
}
const Starter = ({ icon, go, children }: { icon: React.ReactNode; go: () => void; children: React.ReactNode }) => (
  <button onClick={go} className="flex min-h-11 w-full items-center gap-3.5 rounded-lg px-3 py-2 text-left text-quiet transition hover:bg-soft hover:text-ink [&_svg]:size-[18px] [&_svg]:shrink-0 [&_svg]:text-quiet">
    {icon}<span className="min-w-0 flex-1 text-pretty">{children}</span>
  </button>
);

/** Turns the chat that is about to begin into one that nothing is remembered of. */
export function Private() {
  const { secret, own } = useChat(useShallow(s => ({ secret: s.secret, own: s.own })));
  if (!useCan()('memory') || own) return null;
  return <Button small look={secret ? 'soft' : 'quiet'} aria-pressed={secret} title="Nothing of it is remembered" onClick={() => main.useIt.setState({ secret: !secret })}><VenetianMaskIcon /> Private</Button>;
}
