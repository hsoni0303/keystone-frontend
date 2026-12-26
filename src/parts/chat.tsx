/* One chat: the questions, what is done for them, and the answers. */
import {
  AlarmClockIcon, ArrowDownIcon, ArrowRightIcon, BellIcon, BotIcon, ChevronRightIcon, FolderIcon, MessageSquareIcon, PencilIcon, ShieldCheckIcon,
  TriangleAlertIcon,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { call, why } from '@/lib/api';
import { readRecord, ask, openChat, useChat, type Message } from '@/lib/chat';
import { config } from '@/lib/config';
import { firstAgent, useAgents, useAssistant, useDo, useParts, useWaiting } from '@/lib/data';
import { count, lasted, when, words } from '@/lib/format';
import { go } from '@/lib/nav';
import { crew, type Came, type Run } from '@/lib/run';
import { Button, Empty, Icon, Lines, useNow } from '@/ui';
import { Mark } from '@/ui/mark';
import { doing } from './activity';
import { Answer } from './answer';
import { Asking } from './asking';
import { Composer } from './composer';
import { Made } from './files';

/** The one lasting chat with the person's assistant, with the news of their jobs between the messages. */
export function Assistant() {
  const { data, error } = useAssistant(true);
  const thread = useChat(s => s.thread);
  const id = data?.thread_id;
  useEffect(() => void (id && openChat(id)), [id]);
  useEffect(() => {
    const { live, thread: now, messages } = useChat.getState();
    if (data && now === data.thread_id && !live && data.messages.length > messages.length) useChat.setState({ messages: data.messages });
  }, [data]);
  if (error) return <Empty>{why(error)}</Empty>;
  return id && thread === id ? <Chat /> : <Lines n={4} />;
}

export function Chat() {
  const { messages, runs, live, loading, problem, thread, waiting } = useChat();
  const end = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const [away, setAway] = useState(false);
  const down = (how: ScrollBehavior = 'smooth') => void area.current?.scrollTo({ top: area.current.scrollHeight, behavior: how });
  // a new question goes to the foot of the page; an opened chat shows its end; reading further up is left alone
  useEffect(() => down('instant'), [thread, loading]);
  useEffect(() => down(), [messages.length, waiting.length]);
  useEffect(() => {
    if (!end.current) return;
    const seen = new IntersectionObserver(([e]) => setAway(!e.isIntersecting), { root: area.current, rootMargin: '120px' });
    seen.observe(end.current);
    return () => seen.disconnect();
  }, [loading, thread, messages.length > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!thread) return <Welcome />;
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div ref={area} className="min-h-0 flex-1 overflow-y-auto">
        <div aria-live="polite" className="mx-auto grid w-full max-w-[46rem] grid-cols-1 content-start gap-6 px-4 pt-4 pb-10">
          {loading ? <Lines n={4} /> : problem ? <Empty>{problem}</Empty> : !messages.length ? <Empty>Say what you need. This chat stays, and what your jobs find out stands here too.</Empty> : messages.map(m =>
            m.news ? <News key={m.id} of={m} />
            : m.role === 'user' ? <Turn key={m.id} question={m} answer={answerTo(messages, m)} run={runs[m.id]} live={live?.question === m.id} /> : null)}
          <Asking />
          <div ref={end} />
        </div>
      </div>
      {away && (
        <Icon name="To the end" look="line" className="rise absolute bottom-32 left-1/2 z-10 -translate-x-1/2 shadow-md" onClick={() => down()}><ArrowDownIcon /></Icon>
      )}
      <Composer />
    </div>
  );
}
const answerTo = (all: Message[], question: Message) => {
  const next = all.slice(all.indexOf(question) + 1).find(m => !m.news);
  return next?.role === 'assistant' ? next : undefined;
};

function News({ of: m }: { of: Message }) {
  const { name, thread_id } = m.news!;
  return (
    <article className="grid gap-2 border-l-2 border-accent/50 pl-4">
      <p className="flex items-center gap-2 text-[13px] text-quiet">
        <AlarmClockIcon className="size-3.5" /> {name}{m.at && `, ${when(m.at)}`}
        {thread_id && <button className="underline underline-offset-2 hover:text-ink" onClick={() => go({ page: 'chat', chat: thread_id })}>Open its chat</button>}
      </p>
      <Answer text={m.content} />
    </article>
  );
}

function Turn({ question, answer, run, live }: { question: Message; answer?: Message; run?: Run; live: boolean }) {
  const text = answer?.content ?? run?.answer?.text;
  const place = useRef<HTMLElement>(null);
  const known = !!run;
  // what an earlier answer took and made is read once somebody looks at it
  useEffect(() => {
    if (known || live) return;
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      seen.disconnect();
      void readRecord(question.id);
    });
    seen.observe(place.current!);
    return () => seen.disconnect();
  }, [known, live, question.id]);
  return (
    <article ref={place} className="grid grid-cols-1 gap-4">
      <p className="max-w-[85%] justify-self-end rounded-2xl bg-soft px-4 py-2.5 whitespace-pre-wrap wrap-anywhere">{question.content}</p>
      {run?.steered.filter(s => !s.helper).map(s => (
        <p key={s.id} className="rise -mt-2 grid max-w-[85%] justify-self-end">
          <span className="rounded-2xl bg-soft px-4 py-2.5 whitespace-pre-wrap wrap-anywhere">{s.text}</span>
          {live && !s.read && <span className="justify-self-end px-2 pt-1 text-[13px] text-quiet">It reads this after its current step</span>}
        </p>
      ))}
      {run && <Work run={run} live={live} />}
      {text && <div className="rise"><Answer text={text} id={answer?.id}>{run?.made.map(m => <Made key={m.id} made={m} />)}</Answer></div>}
      {run?.came.map(c => <CameOf key={c.what + c.id} it={c} />)}
      {run?.saved.map(s => <Saved key={s.key} of={s} />)}
      {run?.state === 'failed' && <Broke question={question.content} say={run.error} />}
      {run?.state === 'stopped' && <Broke question={question.content} say="Stopped." />}
    </article>
  );
}
const Line = ({ icon, children, end }: { icon: ReactNode; children: ReactNode; end?: ReactNode }) => (
  <p className="rise flex min-h-8 flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-quiet [&_svg]:size-4 [&_svg]:shrink-0">
    {icon}<span className="min-w-0 text-pretty wrap-anywhere">{children}</span>{end}
  </p>
);
function Saved({ of: s }: { of: Run['saved'][0] }) {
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
function CameOf({ it }: { it: Came }) {
  const act = useDo();
  const has = useParts();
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
    case 'file':
      return (
        <Line icon={<FolderIcon />} end={has('folder') && <Button small onClick={() => go({ page: 'folder' })}>See it</Button>}>
          {it.path} is in your folder.
        </Line>
      );
  }
}
function Broke({ question, say }: { question: string; say?: string }) {
  const agent = useChat(s => s.agent);
  const act = useDo();
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 text-quiet">
      <span className="text-pretty">{say || 'It broke off without an answer.'}</span>
      <Button small onClick={() => void act(() => ask(question, { agent: agent! }))}>Ask it again</Button>
    </div>
  );
}

/** While it works: what it does now, and for how long. Afterwards: what it took, and the way to each step. */
function Work({ run, live }: { run: Run; live: boolean }) {
  const now = useNow(live);
  const has = useParts();
  const helpers = crew(run).length;
  const open = () => go({ panel: 'activity' });
  if (live)
    return (
      <div role="status" className="flex items-center gap-3">
        <Mark size={26} working />
        <button disabled={!has('activity')} onClick={open} className="flex min-w-0 items-baseline gap-2 text-left">
          <span className="truncate">{doing(run)}</span>
          <span className="nums shrink-0 text-[13px] text-quiet">{lasted(now - run.startedAt)}</span>
        </button>
      </div>
    );
  if (run.state === 'waiting' || !run.steps.length || !has('activity')) return null;
  return (
    <button onClick={open} className="nums -ml-2 flex h-8 items-center gap-1 justify-self-start rounded-full px-2 text-[13px] text-quiet hover:bg-soft hover:text-ink">
      {run.handedTo && `${words(run.handedTo)} answered, `}
      {count(run.steps.length, 'step')}{helpers > 0 && `, ${count(helpers, 'helper')}`}, {lasted((run.endedAt ?? run.clock) - run.startedAt)}
      <ChevronRightIcon className="size-3.5" />
    </button>
  );
}

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Good evening' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}
function Welcome() {
  const { data: agents } = useAgents();
  const has = useParts();
  const act = useDo();
  const { data: waits = [] } = useWaiting();
  const own = useChat(s => s.own);
  const starters = own ? [] : (config().starters ?? []);
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div className="m-auto grid w-full max-w-[46rem] grid-cols-1 gap-5 py-10">
        <header className="grid justify-items-center gap-2 px-6 text-center">
          <Mark size={52} />
          <h1 className="wide mt-2 text-[34px] leading-tight font-semibold max-sm:text-[26px]">{own?.name ?? greeting()}</h1>
          <p className="max-w-md text-pretty text-quiet">{own ? 'Your own agent. Ask it something.' : agents?.[0]?.description}</p>
        </header>
        <Composer />
        <ul aria-label="Suggested questions" className="grid px-4">
          {has('needs') && !own && waits.slice(0, 2).map(w => (
            <li key={w.id}><Starter icon={<BellIcon />} go={() => (w.kind === 'chat' ? go({ chat: w.id }) : go({ page: 'needs' }))}>{w.title} <span className="block text-[13px] text-quiet">Waits for you</span></Starter></li>
          ))}
          {starters.map(s => (
            <li key={s}><Starter icon={<ArrowRightIcon />} go={() => void act(async () => ask(s, { agent: await firstAgent() }))}>{s}</Starter></li>
          ))}
        </ul>
      </div>
    </div>
  );
}
const Starter = ({ icon, go, children }: { icon: React.ReactNode; go: () => void; children: React.ReactNode }) => (
  <button onClick={go} className="flex min-h-11 w-full items-center gap-3.5 rounded-xl px-3 py-2 text-left hover:bg-soft [&_svg]:size-[18px] [&_svg]:shrink-0 [&_svg]:text-quiet">
    {icon}<span className="min-w-0 flex-1 text-pretty">{children}</span>
  </button>
);
