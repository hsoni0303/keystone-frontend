/* The page of the person's assistant: one conversation that stays. It works for them in between, and says here what came of it. */
import { CheckIcon, ChevronRightIcon, EllipsisIcon, MenuIcon, MonitorIcon, PhoneIcon, ReplyIcon } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { memo, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { call, why } from '@/lib/api';
import { hangUp, startCall, useCall, useCalls } from '@/lib/call';
import { FROM_A_BOT, InRoom, its as room, useChat, useRoom, type Message } from '@/lib/chat';
import { undress, UNNAMED, useDot } from '@/lib/companion';
import { useAssistant, useCan, useDo, useJobs, useOpened, useOwn, useParts, useWaiting, type ChatRow, type Lasting } from '@/lib/data';
import { ASSISTANT, useFace, useIts } from '@/lib/face';
import { cn, count, lasted, when } from '@/lib/format';
import { inOrder, opening } from '@/lib/lasting';
import { go, usePlace } from '@/lib/nav';
import { crew, type Run } from '@/lib/run';
import { split } from '@/lib/split';
import { Badge, Button, Empty, Icon, Lines, Menu, useNow, type Choice } from '@/ui';
import { Figure, type Mood } from '@/ui/figure';
import { doing } from './activity';
import { sure } from '@/ui/ask';
import { Answer } from './answer';
import { Asking } from './asking';
import { Faces, useGroup } from './bot';
import { Broke, CameOf, Log, Saved, useRecord } from './chat';
import { Wanted } from './alerts';
import { Progress, Sources } from './research';

/** What it does now, as a mood and in words. */
export function useDoing(): { mood: Mood; say: string } {
  const { live, waiting, runs, thread } = room.useIt(useShallow(s => ({ live: s.live, waiting: s.waiting, runs: s.runs, thread: s.thread })));
  const calls = useCall(s => !!s.state && s.who.of === ASSISTANT);
  const has = useParts();
  const { data: jobs = [] } = useJobs(has('jobs'));
  const { data: works = [] } = useOpened(thread);
  const run = live ? runs[live.question] : undefined;
  if (run) return { mood: run.steps.some(s => s.ended === undefined) || crew(run).some(h => h.state === 'working') ? 'working' : 'thinking', say: doing(run) };
  if (calls) return { mood: 'idle', say: 'On the phone with you' };
  if (waiting.length) return { mood: 'waiting', say: 'Needs a word from you' };
  const busy = works.filter(w => w.status === 'working').length;
  if (busy) return { mood: 'working', say: `${count(busy, 'thing')} at work in the background` };
  if (jobs.some(j => j.state === 'proposed')) return { mood: 'waiting', say: 'A job waits for your yes' };
  return jobs.some(j => j.state === 'paused') ? { mood: 'asleep', say: 'Paused' } : { mood: 'idle', say: '' };
}

/** Keeps the lasting chat open, on whatever page one is, and brings in what jobs told meanwhile. */
export function useAlways() {
  const { data, error } = useAssistant(useParts()('assistant'));
  const id = data?.thread_id;
  useEffect(() => void (id && room.openChat(id)), [id]);
  useNewest(room, data);
  return { id, error };
}
/** Something came that was not asked for here: a job told news, or a bot wrote and is being answered. */
export function useNewest(of: typeof room, data?: Lasting) {
  useEffect(() => {
    const { live, loading, thread, messages } = of.useIt.getState();
    if (!data || thread !== data.thread_id || live || loading) return;
    if (data.running) void of.read(thread).catch(() => {});
    else if (data.messages.length > messages.length) of.useIt.setState({ messages: data.messages });
  }, [of, data]);
}
export function Assistant() {
  const { id, error } = useAlways();
  const dot = useDot();
  if (error) return <Empty>{why(error)}</Empty>;
  return <InRoom value={room}><div style={dot} className="relative flex min-h-0 flex-1 flex-col">{id ? <Conversation /> : <Lines n={4} />}</div></InRoom>;
}

const NONE: never[] = [];
const LEFT = 'w-full max-w-[min(94%,38rem)] justify-self-start';
/** What was said, told and done, by time. `plain`: without the first words, as in a call; `hello`: other first words. */
export function Conversation({ plain, hello }: { plain?: boolean; hello?: ReactNode }) {
  const { messages, runs, live, loading, problem, thread, waiting } = useChat(useShallow(s => ({ messages: s.messages, runs: s.runs, live: s.live, loading: s.loading, problem: s.problem, thread: s.thread, waiting: s.waiting })));
  const { with: with_ } = useRoom();
  const calls = useCalls(s => s[thread ?? '']);
  const { data: works = NONE } = useOpened(thread);
  const { data: waits } = useWaiting();
  const lines = inOrder(messages, calls ?? [], works);
  const fresh = useFresh(messages);
  const first = messages.find(m => fresh.has(m.id))?.id;
  const known = useMemo(() => new Set(works.map(w => w.id)), [works]);
  // a job that waits for a yes, of which no answer on this page speaks any more
  const told = new Set(Object.values(runs).flatMap(r => r.came).map(c => ('id' in c ? c.id : '')));
  const jobs = with_ === 'assistant' ? waits?.filter(w => w.kind === 'standing' && !told.has(w.id)) ?? [] : [];
  return (
    <Log grows={lines.length + waiting.length} loading={loading} className={cn('max-w-[48rem] gap-3', plain ? 'pt-3' : hello ? 'pt-18' : 'pt-40')}>
      {loading ? <Lines n={4} /> : problem ? <Empty>{problem}</Empty> : (
        <>
          {!plain && (hello ?? <Hello alone={!lines.length} />)}
          {lines.map(l => (
            <div key={l.key} className="grid grid-cols-1 gap-3">
              {l.stamp && <p className="nums pt-4 text-center text-[12.5px] text-quiet">{when(l.at!).replace(/^\d.*/, t => `Today, ${t}`)}</p>}
              {first && l.key === first && <p className="flex items-center gap-3 text-[12.5px] font-semibold before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">New</p>}
              {'question' in l ? <Said question={l.question} answer={l.answer} run={runs[l.question.id]} live={live?.question === l.question.id} shown={known} />
                : 'news' in l ? <Told of={l.news} />
                : 'call' in l ? <p className="flex items-center justify-center gap-1.5 py-1 text-[12.5px] text-quiet"><PhoneIcon className="size-3.5" /> Call, {lasted(l.call.seconds * 1000)}</p>
                : <Background of={l.work} />}
            </div>
          ))}
          {jobs.map(j => <Proposed key={j.id} id={j.id} name={j.title} />)}
          <Asking />
        </>
      )}
    </Log>
  );
}

/** The news that was not seen before this page was opened. Once shown it counts as seen. */
function useFresh(messages: Message[]) {
  const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    const found = messages.filter(m => m.news && m.news.seen === false && !fresh.has(m.id));
    if (!found.length) return;
    setFresh(new Set([...fresh, ...found.map(m => m.id)]));
    void call('/standing/news/seen', { json: { ids: found.map(m => m.news!.id) } }).catch(() => {});
  }, [messages, fresh]);
  return fresh;
}

const Bubble = ({ className, children, ...rest }: React.ComponentProps<'div'>) => (
  <div className={cn('rise justify-self-start rounded-2xl rounded-bl-lg bg-soft px-4.5 py-3', className)} {...rest}>{children}</div>
);

const Said = memo(function Said({ question, answer, run, live, shown }: { question: Message; answer?: Message; run?: Run; live: boolean; shown: Set<string> }) {
  const text = answer?.content ?? run?.answer?.text;
  const place = useRecord(question.id, !!run || live);
  const mine = 'max-w-[82%] justify-self-end rounded-2xl rounded-br-lg bg-(--dot) px-4.5 py-2.5 whitespace-pre-wrap wrap-anywhere text-(--on-dot,#1d1712)';
  const from = question.name === FROM_A_BOT;
  const quiet = !!text && NOTHING.test(text);
  const who = answer?.name ?? (from ? NEXT.exec(question.content)?.[1] : undefined);
  return (
    <article ref={place} className={cn('grid grid-cols-1 gap-3', from && quiet && 'hidden')}>
      {from ? <Wrote text={question.content} /> : <p className={mine}>{question.content}</p>}
      {run?.steered.filter(s => !s.helper).map(s => <p key={s.id} className={cn('rise', mine)}>{s.text}</p>)}
      {live && run && !text && <Works run={run} />}
      {live && run?.research && !text && <div className={LEFT}><Progress of={run.research} /></div>}
      {live && <Wanted />}
      {who && !quiet && <p className="-mb-2 flex items-center gap-2 pl-1 text-[12.5px] font-medium"><Figure of={who} mood={live ? 'working' : 'idle'} still={!live} size={26} /> {who}</p>}
      {text && !quiet && (
        <Answer bubble text={text} id={answer?.id} question={question.id} made={run?.made}>
          {run?.research && <div className={LEFT}><Sources of={run.research} /></div>}
        </Answer>
      )}
      {run?.came.filter(c => !(c.what === 'chat' && shown.has(c.id))).map(c => <div key={c.what + c.id} className="pl-2">{c.what === 'job' ? <Proposed id={c.id} name={c.name} runs={c.runs} /> : <CameOf it={c} />}</div>)}
      {run?.saved.map(s => <div key={s.key} className="pl-2"><Saved of={s} /></div>)}
      <Broke question={question} run={run} />
    </article>
  );
});
/** What one says that has nothing to tell: nobody has to read it. */
const NOTHING = /^nothing to tell\.?$/i;
/** Whose turn it is in a group chat. */
const NEXT = /^(.+) is next$/;
/** What a bot, or the assistant, wrote to the one of this chat. Whose turn it is in a group needs no words. */
function Wrote({ text }: { text: string }) {
  const [, name, said] = /^([^:\n]{1,80}): ([\s\S]+)$/.exec(text) ?? [];
  const { with: with_ } = useRoom();
  const its = useIts();
  const own = useOwn(useParts()('agents')).data?.some(a => a.name === name);
  if (!name) return null;
  const face = own ? { of: name, name } : its;
  if (with_ === 'bot')
    return (
      <details className="group/wrote justify-self-center text-center text-[12.5px] text-quiet">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-full px-2 py-0.5 hover:bg-soft [&::-webkit-details-marker]:hidden">Message from <Figure of={face.of} still size={18} mood="idle" /> <span className="text-ink">{face.name}</span></summary>
        <p className="mx-auto max-w-md pt-1 text-pretty wrap-anywhere whitespace-pre-wrap">{said}</p>
      </details>
    );
  return (
    <div className={cn(LEFT, 'rise flex items-start gap-2.5')}>
      <Figure of={face.of} still size={30} mood="idle" className="mt-0.5" />
      <span className="min-w-0 border-l-2 pl-3"><span className="block text-[12.5px] text-quiet">{face.name} wrote</span><span className="block text-pretty wrap-anywhere whitespace-pre-wrap">{said}</span></span>
    </div>
  );
}
/** While it works: what it does now, and for how long. */
function Works({ run }: { run: Run }) {
  const now = useNow(true);
  const has = useParts();
  const { with: with_ } = useRoom();
  const face = useFace();
  const group = useGroup();
  if (with_ === 'bot') // its figure shows that it is at it, with a few words beside
    return (
      <div role="status" className="rise flex items-center gap-2.5 justify-self-start text-[13px] text-quiet">
        {group.length ? <Faces of={group} size={32} /> : <Figure of={face.of} mood="working" size={34} />}<span className="busy">{doing(run)}</span>
        {now - run.startedAt > 10_000 && <span className="nums text-[12px]">{lasted(now - run.startedAt)}</span>}
      </div>
    );
  return (
    <Bubble role="status" className="flex flex-wrap items-baseline gap-2.5">
      <span className="busy">{doing(run)}</span><span className="nums shrink-0 text-[12.5px] text-quiet">{lasted(now - run.startedAt)}</span>
      {run.computer && has('computer') && <Button small onClick={() => go({ panel: 'computer' })}><MonitorIcon /> Watch</Button>}
    </Bubble>
  );
}

const LONG = 700;
/** Something it found by itself. */
function Told({ of: m }: { of: Message }) {
  const { useWords } = useRoom();
  const news = m.news!;
  const act = useDo();
  const [all, setAll] = useState(m.content.length <= LONG);
  const [fewer, setFewer] = useState(false);
  const more: Choice[] = [
    ...(news.thread_id ? [{ say: 'How it was done', go: () => go({ page: 'chat', chat: news.thread_id }) }] : []),
    ...(fewer ? [] : [{ say: 'Fewer of these', go: () => void act(async () => (await call(`/standing/news/${news.id}/fewer`, { json: {} }), setFewer(true)), 'It tells you less of this.') }]),
  ];
  return (
    <article aria-label={news.name} className="group/told grid grid-cols-1">
      <Bubble className="max-w-[min(94%,38rem)]">
        <div className={cn(!all && 'max-h-52 overflow-hidden mask-b-from-70%')}><Plain text={m.content} /></div>
      </Bubble>
      <div className="flex flex-wrap items-center pt-1 pl-2">
        {!all && <Button small look="quiet" onClick={() => setAll(true)}>Show all</Button>}
        <span className="flex min-w-0 items-center opacity-0 transition-opacity group-hover/told:opacity-100 group-focus-within/told:opacity-100 pointer-coarse:opacity-100"><span className="truncate pr-1 pl-2 text-[12.5px] text-quiet">{news.name}{m.at && `, ${when(m.at)}`}</span>
        <Button small look="quiet" onClick={() => useWords.setState({ text: `About “${news.name}”: ` })}><ReplyIcon /> Reply</Button>
        {more.length > 0 && <Menu align="start" choices={more}><Icon name={`More for ${news.name}`} className="size-8"><EllipsisIcon /></Icon></Menu>}
        </span>
      </div>
    </article>
  );
}
const Plain = ({ text }: { text: string }) => <div className="answer whitespace-pre-line">{split(text).main.replace(/\*\*/g, '')}</div>;

/** A card in the conversation for something that goes on by itself. */
const Thing = ({ label, title, say, end, children }: { label: string; title: string; say: ReactNode; end: ReactNode; children?: ReactNode }) => (
  <div role="group" aria-label={label} className={cn(LEFT, 'rise grid gap-2.5 rounded-2xl border bg-card p-4')}>
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <span className="min-w-0 flex-1 basis-44"><span className="block font-medium text-pretty">{title}</span><span role="status" className="nums block text-[12.5px] text-pretty text-quiet">{say}</span></span>
      <span className="flex gap-1.5">{end}</span>
    </div>
    {children}
  </div>
);

/** A job it suggests. It runs once the person says yes. */
function Proposed({ id, name, runs }: { id: string; name: string; runs?: string }) {
  const act = useDo();
  const job = useJobs().data?.find(j => j.id === id);
  const waits = !job || job.state === 'proposed';
  if (job === undefined && runs) return null; // it was turned down
  const once = job?.trigger.kind === 'once';
  return (
    <Thing label={`Job: ${name}`} title={job?.name ?? name} say={[once ? null : (job?.runs ?? runs), waits ? 'starts with your yes' : job?.state === 'on' ? (job.next_at && (once ? when(job.next_at) : `next ${when(job.next_at)}`)) : 'paused'].filter(Boolean).join(', ')}
      end={waits ? (
        <>
          <Button small look="solid" onClick={() => void act(() => call(`/standing/${id}/confirm`, { method: 'POST' }), 'It runs from now on.')}>Start it</Button>
          <Button small look="quiet" onClick={() => void act(() => call(`/standing/${id}`, { method: 'DELETE' }))}>No</Button>
        </>
      ) : <><span className="flex items-center gap-1 text-[12.5px] text-quiet"><CheckIcon className="size-3.5" /> {job?.state === 'on' ? 'Runs' : 'Kept'}</span><Button small look="quiet" onClick={() => go({ page: 'jobs', panel: null })}>Change it</Button></>}
    />
  );
}

const STANDS: Record<string, string> = { working: 'Works in the background', waiting: 'Waits for your answer', finished: 'Done in the background', failed: 'It broke off without a result', cancelled: 'Stopped' };
/** Work it does in a chat of its own, and what came of it. */
export function Background({ of: w }: { of: ChatRow }) {
  const act = useDo();
  const works = w.status === 'working';
  const now = useNow(works);
  const { data } = useQuery({
    queryKey: ['came', w.id, w.run_id], enabled: w.status === 'finished', staleTime: Infinity,
    queryFn: async () => (await call<{ messages: Message[] }>(`/threads/${w.id}/messages`)).messages.findLast(m => m.role === 'assistant')?.content ?? '',
  });
  return (
    <Thing label={`Work: ${w.title}`} title={w.title} say={`${STANDS[w.status ?? ''] ?? 'Begun'}${works ? `, ${lasted(now - Date.parse(w.created_at))}` : ''}`}
      end={
        <>
          {works && w.run_id && <Button small look="quiet" onClick={() => void act(() => call(`/threads/${w.id}/runs/${w.run_id}/cancel`, { method: 'POST' }))}>Stop</Button>}
          <Button small look={w.status === 'waiting' ? 'solid' : 'line'} onClick={() => go({ page: 'chat', chat: w.id, panel: null })}>Open</Button>
        </>
      }>
      {works ? <span className="busy h-1 rounded-full bg-(--dot)" /> : data && <p className="text-pretty wrap-anywhere">{opening(split(data).main)}</p>}
    </Thing>
  );
}

const NOW = new Date().toISOString();
/** Its first words, as somebody says them: who it is, what to call it, and a question back. */
function Hello({ alone }: { alone: boolean }) {
  const { name } = useIts();
  return (
    <section aria-label={`Hello from ${name}`} className="grid justify-items-start gap-1.5">
      <p className="nums justify-self-center pb-1 text-[12.5px] text-quiet empty:hidden">{alone && when(NOW).replace(/^\d.*/, t => `Today, ${t}`)}</p>
      <Bubble className="max-w-[min(94%,34rem)]">Hello, I’m {name === UNNAMED ? 'your assistant' : `${name}, your assistant`}. Tell me what you need done. I also keep an eye out for you.</Bubble>
      {name === UNNAMED && <Bubble>What shall I be called? <button className="underline underline-offset-2" onClick={() => go({ page: 'assistant', panel: 'customize' })}>Pick a name and a look</button></Bubble>}
      {alone && <Bubble>I’m having a look around. Is there something on your mind?</Bubble>}
    </section>
  );
}

/** Over the conversation: who is there and what it does. What was said moves away under it. */
/** What it does and has, as a short list. */
export const DeedsIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden><circle cx="6" cy="7" r="3" /><circle cx="6" cy="17" r="3" /><path d="M13.5 7H21M13.5 17H21" /></svg>
);
export function Above({ menu, waits }: { menu: () => void; waits: number }) {
  const { mood, say } = useDoing();
  const its = useIts();
  const panel = usePlace(s => s.panel);
  const thread = useChat(s => s.thread);
  const calls = useCall(s => !!s.state);
  const has = useParts();
  const can = useCan();
  const act = useDo();
  const { data: jobs = [] } = useJobs(has('jobs'));
  const rests = !jobs.some(j => j.state === 'on');
  const name = its.name === UNNAMED ? 'your assistant' : its.name;
  const anew = async () => {
    const say = 'Your conversation, the jobs and work in the background, the files from there and what is remembered about you are gone for good. Your bots, other chats, notes and own files stay.';
    if (!(await sure(`Delete ${name}?`, say))) return;
    hangUp();
    await act(async () => (await call('/assistant', { method: 'DELETE' }), undress(), useCalls.setState(all => ({ ...all, [thread!]: [] })), location.reload()));
  };
  const choices = [
    { say: 'Open in a new window', go: () => void open(`${location.pathname}?page=assistant`, '_blank', 'width=560,height=820') },
    ...(has('computer') ? [{ say: 'Open its computer', go: () => show('computer') }] : []),
    ...(jobs.length ? [{ say: rests ? 'Resume its jobs' : 'Pause its jobs', go: () => void act(() => call(rests ? '/resume' : '/pause', { json: rests ? undefined : {}, method: 'POST' }), rests ? 'Jobs go on from now.' : 'Nothing runs without you now.') }] : []),
    { say: 'Change its look', go: () => go({ panel: 'customize' }) },
    ...(thread ? [{ say: `Delete ${name}`, bad: true, go: () => void anew() }] : []),
  ];
  const show = (id: string) => go({ panel: panel === id ? null : id }, { replace: true });
  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-10 grid grid-cols-[1fr_auto_1fr] items-start px-3 pt-2.5 pb-10 [&_button]:pointer-events-auto">
      <span aria-hidden className="absolute inset-0 bg-linear-to-b from-ground from-45% to-transparent" />
      <span className="relative lg:invisible"><Icon name="Menu" onClick={menu}><MenuIcon /></Icon><Badge n={waits} className="absolute top-0 left-6 h-4 min-w-4 text-[10px]" /></span>
      <button onClick={() => show('its')} title="What it is working on" className={cn('group relative grid justify-items-center', panel && 'lg:invisible')}>
        <Figure of={ASSISTANT} mood={mood} size={68} className="transition-transform group-hover:scale-105" />
        <span className="-mt-1 grid max-w-[min(17rem,46vw)] rounded-2xl border bg-card px-3.5 py-1 text-center leading-tight shadow-sm">
          <h1 className="flex items-center justify-center gap-0.5 font-semibold"><span className="truncate">{its.name}</span><ChevronRightIcon className="size-3.5 shrink-0 text-quiet" /></h1>
          <span role="status" className="truncate text-[12.5px] text-quiet empty:hidden">{say}</span>
        </span>
      </button>
      <span className="relative flex justify-end gap-0.5">
        <Menu choices={choices}><Icon name="More"><EllipsisIcon /></Icon></Menu>
        {thread && has('voice') && can('calls') && !calls && <Icon name={`Call ${its.name === UNNAMED ? 'your assistant' : its.name}`} onClick={() => void startCall(its)}><PhoneIcon /></Icon>}
        <Icon name="Activity, files and more" aria-pressed={!!panel} onClick={() => (panel ? go({ panel: null }, { replace: true }) : show('its'))}><DeedsIcon /></Icon>
      </span>
    </header>
  );
}
