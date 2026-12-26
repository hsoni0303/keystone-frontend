/* The bots, each as somebody of its own: who there is, the one conversation with it, its reports, its screen, and what its
   job is and what it may do. A group chat has several of them. */
import { ArrowLeftIcon, ArrowUpIcon, ChevronRightIcon, FlaskConicalIcon, MessageSquareIcon, MonitorIcon, PencilIcon, PlayIcon, PlusIcon, SearchIcon, SquarePenIcon, Trash2Icon, XIcon } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { call, why } from '@/lib/api';
import { ask, InRoom, main, newChat, theirs, useChat } from '@/lib/chat';
import { firstAgent, useAgents, useChats, useComputer, useDo, useJobs, useOwn, useParts, useRuns, useTheirs, useUnread, type Agent, type ChatRow, type Job, type JobRun, type OwnAgent } from '@/lib/data';
import { cn, when } from '@/lib/format';
import { go, toChat, usePlace } from '@/lib/nav';
import { Button, Empty, Icon, Lines, Menu, Pills, Search, useWide } from '@/ui';
import { sure } from '@/ui/ask';
import { Figure, type Mood } from '@/ui/figure';
import { Conversation, useNewest } from './assistant';
import { Faces, MOOD, STATE, useGroup } from './bot';
import { Computer } from './computer';
import { GroupForm } from './group';
import { AboutBot, NewBot } from './own-bot';
import { Dress } from './looks';
import { Tried, type Trial } from './pages';

/** One line of the list: an agent of the person's own, or one of the project. */
interface Somebody {
  id: string;
  name: string;
  /** What its look is kept under. */
  looks: string;
  does: string;
  mood: Mood;
  state?: OwnAgent['state'];
  own?: OwnAgent;
  jobs: Job[];
}
const ofProject = (a: Agent): Somebody => ({ id: a.name, name: a.label, looks: a.name, does: a.description.replace(/ - /g, ': '), mood: 'idle', jobs: [] });

function useEverybody() {
  const has = useParts();
  const own = useOwn();
  const { data: jobs = [] } = useJobs(has('jobs'));
  const { data: ours = [] } = useAgents();
  const mine = own.data?.map((a): Somebody => ({ id: a.id, name: a.name, looks: a.name, does: a.does, mood: MOOD[a.state], state: a.state, own: a, jobs: jobs.filter(j => a.jobs.some(o => o.id === j.id)) }));
  const bots = mine?.filter(a => !a.own!.members.length);
  return { mine: bots, groups: mine?.filter(a => a.own!.members.length) ?? [], ours: ours.map(ofProject), error: own.error };
}
/** What was asked or told in the chats with it that are not its reports. */
const talksWith = (of: Somebody, chats: ChatRow[] = []) =>
  chats.filter(c => (of.own ? c.own_agent === of.id : !c.own_agent && c.agent === of.id) && !of.jobs.some(j => j.thread_id === c.id));

/** The bot that is open, by its place in the address. */
const useOpen = () => {
  const { mine, groups, ours } = useEverybody();
  const at = usePlace(s => s.agent);
  return at ? [...(mine ?? []), ...groups, ...ours].find(a => a.id === at) : undefined;
};
const NEW = 'new', GROUP = 'group', EDIT = 'edit';

/** The conversation with one of them. Who there is stands in the place of the menu; on a phone it is the page itself. */
export function Agents() {
  const { mine, groups } = useEverybody();
  const { agent: at, panel } = usePlace();
  const open = useOpen();
  const wide = useWide();
  const last = lastFirst([...(mine ?? []), ...groups])[0]?.id;
  // there is always somebody to talk with: the one heard of last, else a new one
  useEffect(() => void (!at && wide && mine && go({ agent: last ?? NEW }, { replace: true })), [at, wide, mine, last]);
  const back = (id?: string) => go({ agent: id ?? (wide ? last ?? NEW : null), panel: null });
  const edits = panel === EDIT && open?.own?.members.length ? open.own : undefined;
  if (at === GROUP || edits) return <GroupForm key={edits?.id ?? at} of={edits} bots={(mine ?? []).map(a => a.own!)} close={id => back(id ?? edits?.id)} />;
  if (at === NEW) return <NewBot close={back} alone={!mine?.length && wide} />;
  if (open) return <InRoom value={open.own ? theirs : main}><One key={open.id} of={open} /></InRoom>;
  return wide || at ? <Lines n={4} /> : <Roster />;
}
const threadsOf = (a: Somebody) => [...(a.own ? [a.own.thread_id] : []), ...a.jobs.flatMap(j => j.thread_id ?? [])];
const names = (group: OwnAgent, all: Somebody[] = []) => group.members.flatMap(id => all.find(a => a.id === id)?.name ?? []);
const lastFirst = (all: Somebody[]) => all.toSorted((a, b) => (b.own!.last?.at ?? b.own!.created_at).localeCompare(a.own!.last?.at ?? a.own!.created_at));

/** Who there is, the one heard of last on top: its name, and what it said last. */
export function Roster({ close }: { close?: () => void }) {
  const { mine, groups, ours, error } = useEverybody();
  const at = usePlace(s => s.agent);
  const unread = useUnread();
  const [text, setText] = useState<string>();
  const wanted = text?.trim().toLowerCase() ?? '';
  const all = [...lastFirst([...(mine ?? []), ...groups]), ...ours].filter(a => `${a.name} ${a.own?.label ?? ''} ${a.does}`.toLowerCase().includes(wanted));
  const open = (id: string) => (go({ page: 'agents', agent: id, panel: null }), close?.());
  return (
    <nav aria-label="Bots" className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-14 shrink-0 items-center gap-1 px-2.5 lg:group-data-folded/side:h-auto lg:group-data-folded/side:flex-col lg:group-data-folded/side:py-2.5">
        <Icon name="Back to the menu" onClick={() => (go({ page: 'chat', panel: null }), close?.())}><ArrowLeftIcon /></Icon>
        <h1 className={cn('flex-1 font-semibold', UNFOLDED)}>Bots</h1>
        <Icon name="Search bots" aria-pressed={text !== undefined} className={cn('rounded-full', UNFOLDED)} onClick={() => setText(text === undefined ? '' : undefined)}><SearchIcon /></Icon>
        {(mine?.length ?? 0) > 1 ? <Menu choices={[{ say: 'New bot', go: () => open(NEW) }, { say: 'New group chat', go: () => open(GROUP) }]}><Icon name="Make a bot or a group chat" className="rounded-full"><PlusIcon /></Icon></Menu>
          : <Icon name="Make a bot" className="rounded-full" onClick={() => open(NEW)}><PlusIcon /></Icon>}
      </header>
      {text !== undefined && <div className={cn('rise px-2.5 pb-2', UNFOLDED)}><Search autoFocus aria-label="Search bots" placeholder="Search" value={text} onChange={e => setText(e.target.value)} onKeyDown={e => e.key === 'Escape' && setText(undefined)} /></div>}
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        {error ? <Empty>{why(error)}</Empty> : !mine ? <Lines /> : (
          <ul className="grid grid-cols-1 gap-0.5">
            {all.map(a => {
              const n = a.jobs.reduce((sum, j) => sum + unread(j.id), 0);
              const calls = a.state === 'waits' || a.state === 'trouble';
              return (
                <li key={a.id}>
                  <button title={a.name} aria-current={a.id === at || undefined} onClick={() => open(a.id)}
                    className="group/row flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-soft aria-[current]:bg-soft lg:group-data-folded/side:justify-center lg:group-data-folded/side:px-0">
                    <span className="relative shrink-0">
                      {a.own?.members.length ? <Faces of={names(a.own, mine)} /> : <Figure of={a.looks} mood={a.mood} size={40} still={a.state !== 'working'} />}
                      {n > 0 && !calls && <i className="absolute right-0 bottom-0 size-2.5 rounded-full bg-accent ring-2 ring-ground" />}
                    </span>
                    <span className={cn('grid min-w-0 flex-1 grid-cols-1', UNFOLDED)}>
                      <span className="flex items-baseline gap-1.5">
                        <span className={cn('truncate', n ? 'font-semibold' : 'font-medium')}>{a.name}</span>
                        {a.own?.label && <span className="max-w-24 truncate rounded-md bg-soft px-1.5 text-[11px] text-quiet group-hover/row:bg-card group-aria-[current]/row:bg-card">{a.own.label}</span>}
                        {a.own?.last && <span className="ml-auto shrink-0 pl-1 text-[11.5px] text-quiet">{when(a.own.last.at)}</span>}
                      </span>
                      <span className={cn('truncate text-[12.5px]', calls ? 'text-warn' : 'text-quiet')}>{calls ? STATE[a.state!] : a.state === 'working' ? 'Working' : (a.own?.last && plain(a.own.last.text)) || (a.own?.members.length ? 'Group chat' : a.does)}</span>
                    </span>
                  </button>
                </li>
              );
            })}
            {!all.length && <li className={cn('px-3 py-2 text-quiet', UNFOLDED)}>{wanted ? 'Nobody by that name.' : 'No bots yet.'}</li>}
          </ul>
        )}
      </div>
    </nav>
  );
}
/** What a folded menu leaves out. */
const UNFOLDED = 'lg:group-data-folded/side:hidden';

/** The one lasting conversation with a bot or a group: what was said, its reports, and what others wrote to it. */
function Talk({ with: a }: { with: OwnAgent }) {
  const { data, error } = useTheirs(a.id);
  const id = data?.thread_id;
  useEffect(() => void (id && theirs.openChat(id, { id: a.id, name: a.name })), [id, a.id, a.name]);
  useNewest(theirs, data);
  const there = useChat(s => s.thread) === id;
  if (error) return <Empty>{why(error)}</Empty>;
  return <div style={PLAIN} className="flex min-h-0 flex-1 flex-col">{id && there ? <Conversation hello={<First of={a} />} /> : <Lines n={4} />}</div>;
}
/** What the person said stands in ink here, not in the colour of the assistant. */
const PLAIN = { '--dot': 'var(--ks-ink)', '--on-dot': 'var(--ks-ground)' } as React.CSSProperties;
const First = ({ of: a }: { of: OwnAgent }) => {
  const begun = useChat(s => s.messages.length > 0);
  const group = useGroup();
  if (begun) return null;
  return (
    <div className="rise grid justify-items-center gap-1.5 pt-[12vh] pb-4 text-center">
      {a.members.length ? <Faces of={group} size={84} /> : <Figure of={a.name} mood="idle" size={96} />}
      <h2 className="text-[17px] font-semibold">{a.name}</h2>
      <p className="max-w-sm text-pretty text-quiet">{a.members.length ? 'Name one to have it answer alone. Else each answers in turn.' : a.does}</p>
    </div>
  );
};

type View = 'is' | 'did' | 'computer';
/** One bot: the conversation with it, its name above. A click on the name opens what it is; its screen can stand beside. An
 *  agent of the project has no lasting chat: there it is what was asked. */
function One({ of }: { of: Somebody }) {
  const own = of.own;
  const { mine } = useEverybody();
  const has = useParts();
  const panel = usePlace(s => s.panel);
  const [chosen, choose] = useState<View>();
  const { data: computer } = useComputer(own?.thread_id ?? null, has('computer') && !!own);
  const desk = useMemo(() => computer?.desks?.map(d => d.thread_id).find(t => threadsOf(of).includes(t)), [computer, of]);
  const view = panel === 'computer' && own ? 'computer' : chosen;
  const setView = (to?: View) => (choose(to), panel && go({ panel: null }, { replace: true }));
  return (
    <div className="flex min-h-0 flex-1">
      <section aria-label={of.name} className={cn('relative flex min-w-0 flex-1 flex-col', view && 'max-lg:hidden')}>
        <header className="pointer-events-none absolute inset-x-0 top-0 z-10 grid grid-cols-[1fr_auto_1fr] items-center px-3 pt-2.5 pb-6 [&_button]:pointer-events-auto">
          <span aria-hidden className="absolute inset-0 bg-linear-to-b from-ground from-55% to-transparent" />
          <span className="relative"><Icon name="All bots" className="lg:hidden" onClick={() => go({ agent: null })}><ArrowLeftIcon /></Icon></span>
          <button title={own ? `About ${of.name}` : of.does} aria-pressed={!!view && view !== 'computer'} disabled={!own} onClick={() => setView(view && view !== 'computer' ? undefined : 'is')}
            className="relative flex h-10 max-w-[min(18rem,56vw)] items-center gap-2 rounded-full border bg-card pr-4 pl-1.5 shadow-low transition enabled:hover:shadow-high">
            {own?.members.length ? <Faces of={names(own, mine)} size={26} /> : <Figure of={of.looks} mood={of.mood} still={of.state !== 'working'} size={30} />}
            <h2 className="truncate font-medium">{of.name}</h2>
          </button>
          <span className="relative flex justify-end">
            {own ? has('computer') && !own.members.length && <Icon name={desk ? `${of.name} is at its computer: watch` : 'Its computer'} aria-pressed={view === 'computer'} className={cn(desk && 'busy text-accent')} onClick={() => setView(view === 'computer' ? undefined : 'computer')}><MonitorIcon /></Icon>
              : <Icon name="New chat" onClick={() => begin(of)}><SquarePenIcon /></Icon>}
          </span>
        </header>
        {own ? <Talk with={own} /> : <><Did of={of} className="pt-14" /><Message to={of} /></>}
      </section>
      {own && view && (
        <aside aria-label={`About ${of.name}`} className={cn('beside flex w-full shrink-0 flex-col border-l', view === 'computer' ? 'lg:w-[min(34rem,45vw)]' : 'lg:w-76')}>
          <header className="flex h-14 shrink-0 items-center justify-between gap-2 pr-2 pl-4">
            {view !== 'computer' && of.jobs.length > 0 ? <Pills name="Beside the chat" of={[['is', 'About'], ['did', 'Reports']]} value={view} go={to => setView(to as View)} /> : <h3 className="font-semibold">{view === 'computer' ? 'Computer' : 'About'}</h3>}
            <Icon name="Close" onClick={() => setView()}><XIcon /></Icon>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto">{view === 'computer' ? <Computer of={desk ?? own.thread_id} /> : view === 'did' ? <Did of={of} /> : <Is of={of} own={own} />}</div>
        </aside>
      )}
    </div>
  );
}

/** What it is: its look, its name and job, and what can be done with it. */
function Is({ of, own }: { of: Somebody; own: OwnAgent }) {
  const act = useDo();
  const [trial, setTrial] = useState<{ found?: Trial }>();
  const job = of.jobs[0];
  const group = own.members.length > 0;
  const tryOut = async () => {
    setTrial({});
    const found = await act(() => call<Trial>(`/standing/${job.id}/try`, { method: 'POST' }));
    setTrial(found && { found });
  };
  const end = async () => {
    if (!(await sure(`Delete ${of.name}?`, group ? 'Its bots stay.' : 'Its chats stay.'))) return;
    go({ agent: null });
    void act(() => call(`/own-agents/${of.id}`, { method: 'DELETE' }));
  };
  return (
    <>
      {!group && <div className="grid justify-items-center pb-2"><Dress of={of.name} label={of.name}><button aria-label={`Change how ${of.name} looks`} title="Change its look" className="rounded-2xl transition-transform hover:scale-105"><Figure of={of.looks} mood={of.mood} size={92} /></button></Dress></div>}
      {trial && <div className="px-4 pb-4"><Tried of={trial.found} /></div>}
      {group ? <Members of={own} /> : <AboutBot key={own.id} of={own} jobs={of.jobs} />}
      <div className="flex flex-wrap gap-1 px-2.5 pb-6">
        {group && <Button small look="quiet" onClick={() => go({ panel: EDIT })}><PencilIcon /> Edit</Button>}
        {job?.can.includes('run') && <Button small look="quiet" onClick={() => void act(() => call(`/standing/${job.id}/run`, { method: 'POST' }), 'It has begun.')}><PlayIcon /> Run now</Button>}
        {job?.can.includes('try') && <Button small look="quiet" title="Once, and nothing is changed or sent" onClick={() => void tryOut()}><FlaskConicalIcon /> Try it out</Button>}
        <Button small look="quiet" className="text-warn" onClick={() => void end()}><Trash2Icon /> Delete</Button>
      </div>
    </>
  );
}
const begin = (a: Somebody) => {
  newChat(a.own ? { id: a.id, name: a.name } : null, null, a.own ? null : a.id);
  go({ page: 'chat', chat: null, panel: null });
};

/** Its reports and the chats with it, the last first. */
function Did({ of, className }: { of: Somebody; className?: string }) {
  const { data: runs, isLoading } = useRuns(of.jobs.map(j => j.id));
  const { data: chats } = useChats();
  const unread = useUnread();
  const news = of.jobs.filter(j => unread(j.id) > 0).map(j => j.id).join();
  const act = useDo();
  // what it told is read once one has looked at it for a moment
  useEffect(() => {
    if (!news) return;
    const timer = setTimeout(() => void act(() => Promise.all(news.split(',').map(id => call(`/standing/${id}/seen`, { method: 'POST' })))), 2500);
    return () => clearTimeout(timer);
  }, [news]); // eslint-disable-line react-hooks/exhaustive-deps
  const all = [
    ...(runs ?? []).map(r => ({ at: r.ended_at ?? r.started_at ?? r.due_at, key: r.id, row: <Report of={r} fresh={!!news && r.told} /> })),
    ...talksWith(of, chats).filter(c => c.id !== of.own?.thread_id).map(c => ({ at: c.updated_at, key: c.id, row: <Asked of={c} /> })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  return (
    <div className={cn('min-h-0 flex-1 overflow-y-auto', className)}>
      {isLoading ? <Lines /> : !all.length ? (
        <Empty>{of.jobs.length ? `It has not worked yet. Its first report stands here ${of.jobs[0].next_at ? when(of.jobs[0].next_at) : 'soon'}.` : `Nothing yet. Ask ${of.name} something.`}</Empty>
      ) : <ul className="mx-auto grid max-w-[48rem] gap-1 px-2 py-4 md:px-4">{all.map(i => <li key={i.key}>{i.row}</li>)}</ul>}
    </div>
  );
}
const LINE = 'group grid w-full grid-cols-[1.25rem_1fr_1rem] items-start gap-x-2.5 rounded-xl px-2.5 py-2.5 text-left transition-colors hover:bg-soft';
function Report({ of: r, fresh }: { of: JobRun; fresh: boolean }) {
  const works = !r.ended_at && !r.asked_at;
  const said = works ? 'Works on it' : r.outcome === 'failed' ? 'Did not get through' : r.asked_at && !r.ended_at ? 'Asks you' : r.told ? 'Reported' : r.outcome === 'cancelled' ? 'Stopped' : 'Nothing new';
  return (
    <button className={LINE} onClick={() => toChat(r.thread_id)}>
      <i className={cn('mt-2 size-2 justify-self-center rounded-full', works ? 'busy bg-accent' : r.outcome === 'failed' || (r.asked_at && !r.ended_at) ? 'bg-warn' : fresh ? 'bg-accent' : 'bg-line')} />
      <span className="grid min-w-0 gap-1">
        <span className={cn('text-pretty', r.told ? 'font-medium' : 'text-quiet')}>{when(r.ended_at ?? r.started_at ?? r.due_at)}: {said}</span>
        {(r.error || (r.told && r.text)) && <span className="line-clamp-3 text-pretty wrap-anywhere text-quiet">{r.error ?? plain(r.text)}</span>}
        {r.moved.map(m => <span key={m.words} className="text-[12.5px] text-quiet before:mr-2 before:content-['•']">{m.words}</span>)}
      </span>
      <ChevronRightIcon className="mt-1 size-4 text-quiet opacity-0 transition-opacity group-hover:opacity-100 pointer-coarse:opacity-100" />
    </button>
  );
}
/** A text without its tables and the marks of its headings, lists and figures. */
const plain = (text: string) => text.replace(/^\s*\|.*$/gm, '').replace(/^[#>\-*\s]+/gm, '').replace(/[*_`]+|\[\^?[\w.-]+\]/g, '').replace(/\s+/g, ' ').trim();
const Asked = ({ of: c }: { of: ChatRow }) => (
  <button className={LINE} onClick={() => toChat(c.id)}>
    <MessageSquareIcon className="mt-1 size-4 justify-self-center text-quiet" />
    <span className="grid min-w-0"><span className="truncate">{c.title}</span><span className="text-[12.5px] text-quiet">You asked it {when(c.updated_at)}</span></span>
    <ChevronRightIcon className="mt-1 size-4 text-quiet opacity-0 transition-opacity group-hover:opacity-100 pointer-coarse:opacity-100" />
  </button>
);

function Message({ to }: { to: Somebody }) {
  const act = useDo();
  const [text, setText] = useState('');
  const send = () => text.trim() && void act(async () => {
    begin(to);
    await ask(text, { agent: to.own ? await firstAgent() : to.id, depth: to.own?.depth ?? undefined });
  });
  return (
    <form className="mx-auto w-full max-w-[48rem] shrink-0 px-4 pb-4" onSubmit={e => (e.preventDefault(), send())}>
      <div className="flex items-end gap-2 rounded-2xl border bg-card p-2 pl-4 focus-within:border-quiet/60">
        <textarea aria-label={`Message ${to.name}`} placeholder={`Message ${to.name}`} rows={1} value={text} onChange={e => setText(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && (e.preventDefault(), send())}
          className="field-sizing-content max-h-40 min-h-9 min-w-0 flex-1 resize-none bg-transparent py-1.5 placeholder:text-quiet pointer-coarse:text-base" />
        <Icon name="Send" type="submit" look="solid" disabled={!text.trim()}><ArrowUpIcon /></Icon>
      </div>
    </form>
  );
}

/** Who is in a group chat. */
function Members({ of }: { of: OwnAgent }) {
  const { data: all = [] } = useOwn();
  return (
    <div className="grid grid-cols-1 gap-2 px-4 pt-1 pb-6">
      <p className="text-pretty">{of.does}</p>
      <ul className="-mx-2 grid">{all.filter(a => of.members.includes(a.id)).map(a => <li key={a.id}><button onClick={() => go({ agent: a.id })} className="flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left hover:bg-soft"><Figure of={a.name} still mood="idle" size={32} /><span className="truncate font-medium">{a.name}</span></button></li>)}</ul>
    </div>
  );
}
