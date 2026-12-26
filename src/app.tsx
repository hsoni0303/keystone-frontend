/* The whole page: the menu, the middle, and what stands beside a chat. Each is one of the parts, or leaves out what is not chosen. */
import {
  AlarmClockIcon, BellIcon, BotIcon, BrainIcon, ChevronDownIcon, FolderKanbanIcon, GaugeIcon, GlobeIcon, InboxIcon, LibraryIcon, Maximize2Icon, MenuIcon, MessagesSquareIcon, Minimize2Icon,
  PanelLeftIcon, PanelRightIcon, PlugIcon, SearchIcon, SettingsIcon, ShieldCheckIcon, SparklesIcon, SquarePenIcon, XIcon,
  type LucideIcon,
} from 'lucide-react';
import { Fragment, useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { Toaster } from 'sonner';
import { why } from '@/lib/api';
import { botOf, InRoom, its, main, newChat, onScreen, openChat, useChat } from '@/lib/chat';
import { config, type PartId } from '@/lib/config';
import { useAgents, useAssistant, useCan, useChannels, useChats, useHere, useOwn, useParts, useWaiting } from '@/lib/data';
import { learnLooks, UNNAMED, useDot } from '@/lib/companion';
import { ASSISTANT, useFace, useIts } from '@/lib/face';
import { cn } from '@/lib/format';
import { beside, go, usePlace } from '@/lib/nav';
import { Badge, Button, Edge, Empty, Icon, Lines, Menu, Pills, Safe, Search, Views } from '@/ui';
import { Figure } from '@/ui/figure';
import { Mark } from '@/ui/mark';
import { Activity } from '@/parts/activity';
import { Agents, Roster } from '@/parts/agents';
import { BotActivity, BotLook, CallBot, MOOD, STATE, useBot } from '@/parts/bot';
import { Browser } from '@/parts/browser';
import { Call } from '@/parts/call';
import { Above, Assistant, useAlways, useDoing } from '@/parts/assistant';
import { Chat, Private } from '@/parts/chat';
import { Customize, Its } from '@/parts/its';
import { Computer } from '@/parts/computer';
import { PAGE, show, useBoard } from '@/lib/board';
import { useAlerts } from '@/parts/alerts';
import { Board } from '@/parts/board';
import { Folder, FolderFiles } from '@/parts/folder';
import { Helpers } from '@/parts/helpers';
import { Away, Jobs, Memory, Needs, Todos } from '@/parts/pages';
import { ChatNotes, Notes } from '@/parts/notes';
import { Sources } from '@/parts/sources';
import { Accounts } from '@/parts/accounts';
import { Find, useFind, type Spot } from '@/parts/find';
import { Bell } from '@/parts/notices';
import { Usage } from '@/parts/usage';
import { Asks } from '@/ui/ask';
import { AllChats, Chats, useChatMenu, useRename } from '@/parts/chats';
import { Projects } from '@/parts/projects';
import { Requests } from '@/parts/requests';
import { General, Permissions } from '@/parts/settings';
import { Skills } from '@/parts/skills';
import { Telling } from '@/parts/telling';

interface Place {
  /** Its name among the views of one page, where that is another. */
  view?: string;
  id: string;
  name: string;
  /** The part it belongs to; none: it is always there. */
  part?: PartId;
  Page: ComponentType;
}
type Set = Place & { Icon: LucideIcon };
/** The menu. Places that belong together share one line of it and stand side by side over the page. */
const MENU: { name: string; Icon: LucideIcon; places: Place[] }[] = [
  { name: 'Your assistant', Icon: MessagesSquareIcon, places: [{ id: 'assistant', name: 'Your assistant', part: 'assistant', Page: Assistant }] },
  { name: 'Chats', Icon: MessagesSquareIcon, places: [{ id: 'chats', name: 'Chats', Page: AllChats }] },
  { name: 'Projects', Icon: FolderKanbanIcon, places: [{ id: 'projects', name: 'Projects', part: 'projects', Page: Projects }] },
  { name: 'Needs you', Icon: InboxIcon, places: [{ id: 'needs', name: 'Needs you', view: 'Waiting', part: 'needs', Page: Needs }, { id: 'requests', name: 'Requests', part: 'requests', Page: Requests }] },
  { name: 'Bots', Icon: BotIcon, places: [{ id: 'agents', name: 'Bots', part: 'agents', Page: Agents }] },
  { name: 'Jobs', Icon: AlarmClockIcon, places: [
    { id: 'jobs', name: 'Jobs', view: 'Scheduled', part: 'jobs', Page: Jobs }, { id: 'away', name: 'While you were away', part: 'away', Page: Away }] },
  { name: 'Library', Icon: LibraryIcon, places: [
    { id: 'folder', name: 'Folder', part: 'folder', Page: Folder }, { id: 'notes', name: 'Notes', part: 'notes', Page: Notes }, { id: 'todos', name: 'To-dos', part: 'todos', Page: Todos }] },
];
/** Under `words` a setting is found that does not stand in the menu itself. */
const SETTINGS: { name: string; Icon: LucideIcon; places: (Set & { words: string; first?: boolean; /** One of these the server has to have. */ needs?: string[] })[] } = { name: 'Settings', Icon: SettingsIcon, places: [
  { id: 'settings', name: 'General', part: 'settings', Icon: SettingsIcon, Page: General, words: 'appearance light dark theme language time zone voice' },
  { id: 'notifications', name: 'Notifications', part: 'settings', Icon: BellIcon, Page: Telling, words: 'morning brief messages quiet hours' },
  { id: 'memory', name: 'Instructions and memory', part: 'memory', Icon: BrainIcon, Page: Memory, words: 'learn remember forget notes about you', first: true },
  { id: 'skills', name: 'Skills', part: 'skills', Icon: SparklesIcon, Page: Skills, words: 'how work is done steps' },
  { id: 'browser', name: 'Browser', part: 'computer', Icon: GlobeIcon, Page: Browser, words: 'captchas sites sign-ins web clear' },
  { id: 'accounts', name: 'Accounts', needs: ['accounts', 'chat_apps'], Icon: PlugIcon, Page: Accounts, words: 'mail calendar connect telegram chat apps phone' },
  { id: 'usage', name: 'Usage', needs: ['spending'], Icon: GaugeIcon, Page: Usage, words: 'tokens cost limit' },
  { id: 'rules', name: 'Permissions', part: 'settings', Icon: ShieldCheckIcon, Page: Permissions, words: 'ask first allow never tools approval' }] };
const PLACES = MENU.flatMap(g => g.places);
const there = (has: (part: PartId) => boolean) => (p: Place) => !p.part || has(p.part);

/** What stands beside a chat. Beside the assistant nothing does until one asks what it is working on. `helpers` is a view of the activity, and has an address of its own. */
type Beside = { id: string; part: PartId; name: string; Panel: ComponentType; /** With whom the chat has to be; none: with anybody. */ by?: By[] };
/** With whom a chat is: the person's assistant, an agent of their own, or one of this place. */
type By = 'assistant' | 'own' | 'ours';
const PANELS: Beside[] = [
  { id: 'its', part: 'assistant', name: 'Activity', Panel: Its, by: ['assistant'] },
  { id: 'files', part: 'folder', name: 'Files', Panel: () => <div className="px-4 pb-6"><FolderFiles /></div>, by: ['assistant'] },
  { id: 'bot', part: 'agents', name: 'Activity', Panel: BotActivity, by: ['own'] },
  { id: 'activity', part: 'activity', name: 'Activity', Panel: Activity, by: ['ours'] },
  { id: 'board', part: 'board', name: 'Board', Panel: Board, by: ['ours', 'own'] },
  { id: 'notes', part: 'notes', name: 'Notes', Panel: ChatNotes, by: ['ours', 'own'] },
  { id: 'sources', part: 'sources', name: 'Sources', Panel: Sources, by: ['ours', 'own'] },
  { id: 'computer', part: 'computer', name: 'Computer', Panel: Computer },
  { id: 'customize', part: 'assistant', name: 'Customize', Panel: Customize, by: ['assistant'] },
  { id: 'look', part: 'agents', name: 'Customize', Panel: BotLook, by: ['own'] },
];
/** The panels that a chat offers. With the assistant or an agent of one's own, the way an answer was made is opened from the answer itself. */
const panelsOf = (by: By, thread: string | null, has: (part: PartId) => boolean) =>
  PANELS.filter(p => has(p.part) && (thread || p.id === 'computer') && (!p.by || p.by.includes(by)));
const useBy = (): By => {
  const own = useChat(s => !!s.own);
  return usePlace(s => s.page) === 'assistant' ? 'assistant' : own ? 'own' : 'ours';
};
const panelOf = (id: string | null) => PANELS.find(p => p.id === (id === 'helpers' ? 'activity' : id));

/** Follows the address: the chat it names is the one that is open. */
export function useAddress() {
  const { chat, page } = usePlace();
  const lasting = its.useIt(s => s.thread);
  useEffect(() => {
    if (page !== 'chat') return;
    if (chat && chat === lasting) go({ page: 'assistant', chat: null }, { replace: true }); // it has a page of its own
    else if (chat && botOf(chat)) go({ page: 'agents', agent: botOf(chat), chat: null }, { replace: true });
    else if (chat) void openChat(chat);
    else if (main.useIt.getState().thread) newChat();
  }, [chat, page, lasting]);
}

const wide = (least: string) => matchMedia(`(min-width: ${least})`);
/** Nothing stands beside a chat until there is something to see. Then it comes up by itself, once: a document, a page or
 *  an app that was made, and the computer for as long as an agent uses it. */
function useComes(has: (part: PartId) => boolean) {
  const run = useChat(s => (s.live ? s.runs[s.live.question] : undefined));
  const page = run?.came.find(c => c.what === 'file' && PAGE.test(c.path));
  const made = run?.made.findLast(m => !m.in_chat)?.id;
  const thing = made ? `made:${made}` : page ? `page:${page.id}` : null;
  const came = useRef(new Set<string>());
  const [computer, board, works] = [!!run?.computer && run.computer.part !== 'terminal' && has('computer'), has('board'), !!run];
  const [room, setRoom] = useState(() => wide('64rem').matches);
  useEffect(() => {
    const at = wide('64rem');
    const changed = () => setRoom(at.matches);
    at.addEventListener('change', changed);
    return () => at.removeEventListener('change', changed);
  }, []);
  useLayoutEffect(() => useBoard.setState({ there: board && room }), [board, room]);
  useEffect(() => {
    if (!run || !room) return;
    const first = (what: string) => !came.current.has(what) && came.current.add(what);
    if (board && thing && first(run.id + thing)) show(thing);
    else if (computer && first(run.id)) go({ panel: 'computer' }, { replace: true });
  }, [run, computer, board, thing, room]);
  useEffect(() => {
    // it is done with the computer
    if (!works && came.current.size && usePlace.getState().panel === 'computer') go({ panel: null }, { replace: true });
  }, [works]);
}

export function App({ only }: { only?: string }) {
  useAddress();
  useHere();
  const { page, panel } = usePlace();
  const [menu, setMenu] = useState(false);
  const { folded, fold } = useFold();
  const { error, refetch, isPending } = useAgents();
  const thread = useChat(s => s.thread);
  const has = useParts();
  const { data: waits } = useWaiting();
  useAlerts();
  const place = PLACES.filter(there(has)).find(p => p.id === page);
  const chats = !place || place.id === 'assistant';
  useComes(has);
  const by = useBy();
  const { data: own } = useOwn(has('agents'));
  useEffect(() => void (own && learnLooks(own)), [own]);
  const spots: Spot[] = [
    ...MENU.flatMap(g => g.places.filter(there(has)).map(p => ({ name: p.name, Icon: g.Icon, go: () => go({ page: p.id, panel: null }) }))),
    ...SETTINGS.places.filter(there(has)).map(p => ({ name: p.name, words: `settings ${p.words}`, Icon: p.Icon, go: () => go({ settings: p.id }) })),
  ];
  useScreen(spots);
  useAlways();
  const wanted = panelOf(panel);
  const side = chats && wanted && (has(wanted.part) || panel === 'helpers' && has('helpers')) && (thread || by === 'assistant' || wanted.id === 'computer') && (wanted.id === 'activity' && by !== 'assistant' || !wanted.by || wanted.by.includes(by)) ? wanted : undefined;
  if (only) return <Only id={only} />;
  return (
    <div className="ks relative flex h-dvh overflow-hidden">
      {menu && <button aria-label="Close the menu" tabIndex={-1} className="fixed inset-0 z-20 bg-black/40 lg:hidden" onClick={() => setMenu(false)} />}
      <aside data-folded={folded || undefined} className={cn('group/side z-30 flex w-[min(17rem,86vw)] shrink-0 flex-col bg-ground lg:relative lg:w-[var(--wide,17rem)] lg:data-folded:w-15 max-lg:fixed max-lg:inset-y-0 max-lg:left-0', !menu && 'max-lg:hidden')}>
        {place?.id === 'agents' ? <Roster close={() => setMenu(false)} /> : <Side close={() => setMenu(false)} fold={fold} />}
        {!folded && <Edge id="menu" name="Width of the menu" at="right" least={208} most={420} />}
      </aside>
      <div className="relative flex min-w-0 flex-1">
      <main className={cn('relative flex min-w-0 flex-1 flex-col', side && 'max-lg:hidden lg:min-w-[22rem]')}>
        {place?.id !== 'assistant' && place?.id !== 'agents' && <Bar open={() => setMenu(true)} chat={chats} beside={!!side} />}
        {error ? (
          <Empty>{why(error)}<br /><span className="mt-1 block text-[12.5px]">{config().server}</span>{import.meta.env.DEV && <span className="mt-1 block text-[12.5px]">Is “keystone serve” running there, and does its cors_origins name {location.origin}?</span>}<Button className="mt-4" onClick={() => void refetch()}>Try again</Button></Empty>
        ) : <Safe key={place?.id ?? thread}>{place ? <InViews id={place.id}><place.Page /></InViews> : isPending && page !== 'chat' ? <Lines n={4} /> : <Chat />}</Safe>}
        {place?.id === 'assistant' && !error && <InRoom value={its}><Above menu={() => setMenu(true)} waits={waits?.length ?? 0} /></InRoom>}
      </main>
      {side && <InRoom value={by === 'assistant' ? its : main}><Beside of={side} /></InRoom>}
      </div>
      <Settings />
      <Call />
      <Asks />
      <Find spots={spots} />
      <Toasts />
    </div>
  );
}

/** The places of the menu that belong together are views of one page. */
function InViews({ id, children }: { id: string; children: ReactNode }) {
  const has = useParts();
  const group = MENU.find(g => g.places.some(p => p.id === id));
  const parts = group?.places.filter(there(has)) ?? [];
  if (parts.length < 2) return children;
  return <Views value={{ title: group!.name, of: parts.map(p => [p.id, p.view ?? p.name]), value: id, go: page => go({ page }) }}>{children}</Views>;
}

/** Short words over the page, small and out of the way. */
const Toasts = () => (
  <Toaster position="bottom-right" toastOptions={{ unstyled: true, classNames: {
    toast: 'ks flex w-fit max-w-[22rem] items-center gap-3 rounded-full border !bg-card py-2 pr-3 pl-4 text-[13px] !text-ink shadow-high sm:ml-auto', description: 'text-quiet', icon: 'hidden',
    actionButton: 'shrink-0 font-semibold text-accent hover:underline', cancelButton: 'shrink-0 text-quiet hover:text-ink' } }} />
);

/** Tells the assistant what is open, and lets it open the pages of the menu and the settings. */
function useScreen(spots: Spot[]) {
  const { data: chats } = useChats();
  const { data: own } = useOwn(useParts()('agents'));
  const read = useEffectEvent(() => {
    const { page, chat, agent, settings } = usePlace.getState();
    const at = settings ? SETTINGS.places.find(p => p.id === settings)?.name : PLACES.find(p => p.id === page)?.name;
    const title = page === 'chat' ? chats?.find(c => c.id === chat)?.title : own?.find(a => a.id === agent)?.name;
    return { at: at ?? (chat ? 'A chat' : 'A new chat'), shows: title, places: spots.map(s => s.name) };
  });
  const open = useEffectEvent((place: string) => {
    spots.find(s => s.name === place)?.go();
  });
  useEffect(() => onScreen(() => read(), place => open(place)), []);
}

/** Whether the menu is folded to its icons, on a wide screen. Cmd or Ctrl with B does it too. */
function useFold() {
  const [folded, setFolded] = useState(() => localStorage.getItem('keystone.folded') === 'yes');
  const fold = useCallback(() => setFolded(was => (localStorage.setItem('keystone.folded', was ? 'no' : 'yes'), !was)), []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey || (e.key !== 'b' && e.key !== 'j')) return;
      e.preventDefault();
      if (e.key === 'b') fold();
      else beside(usePlace.getState().panel ? null : 'board');
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [fold]);
  return { folded, fold };
}

/** The settings, in a window over the page. Closing them leads back to where one was. */
function Settings() {
  const at = usePlace(s => s.settings);
  const has = useParts();
  const box = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState('');
  const can = useCan();
  const places = SETTINGS.places.filter(p => there(has)(p) && (!p.needs || p.needs.some(n => can(n))));
  const place = places.find(p => p.id === at);
  const open = !!place;
  useEffect(() => {
    if (!open) return;
    box.current?.showModal();
    box.current?.focus(); // no button is chosen at the beginning
  }, [open]);
  if (!place) return null;
  const close = () => go({ settings: null }, { replace: true });
  const found = places.filter(p => `${p.name} ${p.words}`.toLowerCase().includes(text.trim().toLowerCase()));
  return (
    <dialog ref={box} tabIndex={-1} aria-label="Settings" onClose={close} onClick={e => e.target === e.currentTarget && close()}
      className="ks rise m-auto h-[min(48rem,90dvh)] w-[min(66rem,94vw)] max-w-none overflow-hidden rounded-2xl border bg-ground p-0 shadow-high outline-none backdrop:bg-black/40 backdrop:backdrop-blur-[3px] max-sm:h-dvh max-sm:max-h-none max-sm:w-screen max-sm:rounded-none max-sm:border-0">
      <div className="flex h-full flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between border-b pr-3 pl-5"><h2 className="wide text-lg font-semibold">Settings</h2><Icon name="Close the settings" onClick={close}><XIcon /></Icon></header>
        <div className="flex min-h-0 flex-1 max-sm:flex-col">
          <nav aria-label="Settings" className="flex shrink-0 gap-0.5 bg-side p-3 max-sm:overflow-x-auto max-sm:border-b sm:w-64 sm:flex-col sm:border-r">
            <Search room="mb-3 max-sm:hidden" aria-label="Search the settings" placeholder="Search" value={text} onChange={e => setText(e.target.value)} onKeyDown={e => e.key === 'Enter' && found[0] && go({ settings: found[0].id }, { replace: true })} className="h-9" />
            {found.map((p, i) => (
              <Fragment key={p.id}>
                {p.first && i > 0 && <hr className="mx-3 my-2 border-line max-sm:hidden" />}
                <button className={cn(LINE, 'whitespace-nowrap max-sm:w-auto')} aria-current={p === place || undefined} onClick={() => go({ settings: p.id }, { replace: true })}><p.Icon className="text-quiet max-sm:hidden" /> {p.name}</button>
              </Fragment>
            ))}
            {!found.length && <p className="px-3 text-[12.5px] text-quiet">No setting has this name.</p>}
          </nav>
          <div className="min-h-0 min-w-0 flex-1 overflow-y-auto"><Safe key={place.id}><place.Page /></Safe></div>
        </div>
      </div>
    </dialog>
  );
}

/** One part alone, for a frame in another page: `?only=chat`. */
function Only({ id }: { id: string }) {
  const Part = id === 'chat' ? Chat : id === 'helpers' ? Helpers : (panelOf(id)?.Panel ?? [...PLACES, ...SETTINGS.places].find(p => p.id === id)?.Page);
  return <div className="ks flex h-dvh flex-col overflow-y-auto">{Part ? <Safe><Part /></Safe> : <Empty>There is no part “{id}”.</Empty>}<Toasts /></div>;
}

function Side({ close, fold }: { close: () => void; fold: () => void }) {
  const { page, chat } = usePlace();
  const has = useParts();
  const { data: waits } = useWaiting();
  const { data: channels = [] } = useChannels();
  const { data: all, error } = useChats();
  const assistant = useAssistant(has('assistant')); // its chat has its place in the menu
  const lasting = assistant.data?.thread_id;
  const chats = assistant.isLoading ? undefined : all?.filter(c => c.id !== lasting && !botOf(c.id));
  const pinned = chats?.filter(c => c.pinned) ?? [];
  const inOne = new Set(channels.flatMap(c => c.chats));
  const rest = chats?.filter(c => !c.pinned && !inOne.has(c.id)) ?? [];
  const its = useIts();
  const { mood } = useDoing();
  const news = useAssistant(false).data?.messages.filter(m => m.news?.seen === false).length ?? 0;
  const line = (g: (typeof MENU)[0], more = 0) => {
    const open = g.places.filter(there(has));
    if (!open.length) return null;
    return (
      <button key={g.name} title={g.name === UNNAMED ? its.name : g.name} className={LINE} aria-current={open.some(p => p.id === page) || undefined} onClick={() => (go(g === SETTINGS ? { settings: open[0].id } : { page: open[0].id, panel: null }), close())}>
        {g.name === UNNAMED ? <Figure of={ASSISTANT} size={24} mood={mood} still={mood === 'idle'} className="-mx-[3px] size-6!" /> : <g.Icon className="text-quiet" />} <span className={cn('flex-1 truncate', UNFOLDED)}>{g.name === UNNAMED ? its.name : g.name}</span><Badge n={g.name === UNNAMED && page !== 'assistant' ? news : more} className="lg:group-data-folded/side:absolute lg:group-data-folded/side:-top-1 lg:group-data-folded/side:-right-1" />
      </button>
    );
  };
  return (
    <nav aria-label={config().name} className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-14 shrink-0 items-center gap-0.5 pr-2 pl-4 lg:group-data-folded/side:justify-center lg:group-data-folded/side:px-0">
        <span className={cn('flex', UNFOLDED)}><Mark size={24} /></span>
        <span className={cn('wide min-w-0 flex-1 truncate pl-1 text-[16px]', UNFOLDED)}>{config().name}</span>
        <Icon name="Search (⌘K)" className={UNFOLDED} onClick={() => (useFind.setState({ open: true }), close())}><SearchIcon /></Icon>
        <Icon name="Fold or unfold the menu" className="max-lg:hidden" onClick={fold}><PanelLeftIcon /></Icon>
        <Icon name="Close the menu" className="lg:hidden" onClick={close}><XIcon /></Icon>
      </header>
      <div className="grid shrink-0 gap-0.5 px-2 pb-4">
        <button title="New chat" className={LINE} aria-current={(page === 'chat' && !chat) || undefined} onClick={() => (newChat(), go({ page: 'chat', chat: null, panel: null }), close())}>
          <SquarePenIcon /> <span className={cn('font-medium', UNFOLDED)}>New chat</span>
        </button>
        {MENU.map(g => (g.name !== 'Needs you' ? line(g) : (waits?.length || g.places.some(p => p.id === page)) && line(g, waits?.length)))}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3 lg:group-data-folded/side:invisible">
        {error ? <p className="px-3 text-[12.5px] text-quiet">{why(error)}</p> : (
          <>
            <Chats title="Pinned" of={pinned} close={close} />
            {channels.map(c => <Chats key={c.id} title={c.name} of={(chats ?? []).filter(x => !x.pinned && c.chats.includes(x.id))} close={close} />)}
            <Chats title="Recent" of={rest.slice(0, 25)} close={close} />
            {rest.length > 25 && <button className={cn(LINE, 'text-quiet')} onClick={() => (go({ page: 'chats', panel: null }), close())}>All chats</button>}
          </>
        )}
      </div>
      <footer className="flex shrink-0 items-center gap-1 p-2 lg:group-data-folded/side:flex-col"><div className="min-w-0 flex-1">{line(SETTINGS)}</div><Bell /></footer>
    </nav>
  );
}
/** What a folded menu leaves out. */
const UNFOLDED = 'lg:group-data-folded/side:hidden';
const LINE = 'relative flex h-9 w-full items-center gap-3 rounded-lg px-3 text-left transition hover:bg-soft aria-[current]:bg-card aria-[current]:font-medium aria-[current]:shadow-low aria-[current]:[&_.lucide]:text-accent pointer-coarse:h-11 lg:group-data-folded/side:justify-center lg:group-data-folded/side:px-0 [&_svg]:size-[18px] [&_svg]:shrink-0';

function Bar({ open, chat, beside: shown }: { open: () => void; chat: boolean; beside: boolean }) {
  const thread = useChat(s => s.thread);
  const { data: chats } = useChats();
  const has = useParts();
  const { data: agents } = useAgents();
  const { data: waits } = useWaiting();
  const face = useFace();
  const works = useChat(s => (s.live ? s.runs[s.live.question] : undefined));
  const choices = useChatMenu();
  const row = chats?.find(c => c.id === thread);
  const rename = useRename();
  const by = useBy();
  const tabs = panelsOf(by, thread, has);
  const first = tabs.find(p => p.id === 'board') ?? tabs[0];
  return (
    <header className={cn('flex h-14 shrink-0 items-center gap-1 px-3', !chat && 'lg:hidden')}>
      <span className="relative flex lg:hidden">
        <Icon name="Menu" onClick={open}><MenuIcon /></Icon>
        {!!waits?.length && has('needs') && <i className="absolute top-1.5 right-1.5 size-2 rounded-full bg-accent" />}
      </span>
      {chat ? (
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          {thread && <Figure of={face.of} mood={works ? 'working' : 'idle'} still={!works} size={32} className="ml-1" />}
          {row && <Menu align="start" choices={choices(row, () => rename(row))}><Button look="quiet" className="min-w-0 shrink px-2 text-ink"><span className="truncate font-medium">{row.title}</span><ChevronDownIcon className="size-4! text-quiet" /></Button></Menu>}
          {thread && face.of !== agents?.[0]?.name && <span className="truncate text-quiet max-sm:hidden">with {face.name}</span>}
        </div>
      ) : <span className="flex-1" />}
      {chat && !thread && <Private />}
      {chat && by === 'own' && <CallBot of={face} />}
      {chat && !shown && first && <Icon name="What stands beside the chat" onClick={() => beside(first.id)}><PanelRightIcon /></Icon>}
    </header>
  );
}

/** What stands on the right: who works, what was made, and the agents' computer. */
function Beside({ of }: { of: Beside }) {
  const has = useParts();
  const thread = useChat(s => s.thread);
  const panel = usePlace(s => s.panel);
  const by = useBy();
  const its = useIts();
  const dot = useDot();
  const doing = useDoing();
  const bot = useBot();
  const works = useChat(s => !!s.live);
  const used = useChat(s => Object.values(s.runs).some(r => r.computer));
  const [full, setFull] = useState(false);
  const who = by === 'assistant' ? { of: its.of, name: its.name, ...doing } : { of: bot?.name ?? '', name: bot?.name ?? '', mood: works ? 'working' as const : MOOD[bot?.state ?? 'ready'], say: STATE[bot?.state ?? 'ready'] };
  const grand = by === 'assistant' || ['bot', 'look'].includes(of.id); // about whom one talks with
  const tabs = [...(by !== 'ours' && of.id === 'activity' ? [{ ...of, name: 'How it was done' }] : []), ...panelsOf(by, thread, has).filter(p => p.id !== 'computer' || of.id === 'computer' || used && by !== 'assistant')];
  return (
    <aside aria-label="Beside the chat" style={by === 'ours' ? undefined : dot} className={cn('beside relative flex w-full flex-col bg-card max-lg:shrink-0 lg:min-w-0 lg:my-2 lg:mr-2 lg:rounded-2xl lg:border lg:shadow-low', full ? 'lg:absolute lg:inset-0 lg:z-30 lg:ml-2' : 'lg:w-[var(--wide,clamp(26rem,40vw,48rem))]')}>
      {!full && <Edge id="beside" name="Width of this panel" at="left" least={320} most={1200} />}
      <header className="flex h-13 shrink-0 items-center gap-1 pr-2.5 pl-4">
        <div role="tablist" aria-label="Beside the chat" className="flex min-w-0 flex-1 gap-5 self-stretch overflow-x-auto">
          {by !== 'assistant' && tabs.map(p => (
            <button key={p.id} role="tab" aria-selected={p.id === of.id} onClick={() => beside(p.id)}
              className="relative font-medium whitespace-nowrap text-quiet transition-colors hover:text-ink aria-selected:text-ink aria-selected:after:absolute aria-selected:after:inset-x-0 aria-selected:after:bottom-2 aria-selected:after:h-0.5 aria-selected:after:rounded-full aria-selected:after:bg-accent">
              {p.name}
            </button>
          ))}
        </div>
        <Icon name={full ? 'Beside the chat' : 'Whole page'} className="max-lg:hidden" onClick={() => setFull(!full)}>{full ? <Minimize2Icon /> : <Maximize2Icon />}</Icon>
        <Icon name="Close" onClick={() => beside(null)}><XIcon /></Icon>
      </header>
      <div role="tabpanel" className="min-h-0 flex-1 overflow-y-auto [&_[data-title]]:hidden">
        {grand && (
          <div className="grid justify-items-center gap-1 px-4 pt-3 pb-5 text-center">
            <Figure of={who.of} mood={who.mood} size={112} />
            <h2 className="wide max-w-full truncate pt-1.5 text-2xl">{who.name}</h2>
            <p role="status" className="text-quiet empty:hidden">{who.say}</p>
            {by === 'assistant' && <div className="pt-3"><Pills name="About it" of={tabs.map(p => [p.id, p.name])} value={of.id} go={beside} /></div>}
          </div>
        )}
        <Safe key={of.id}>{of.id === 'activity' ? <Activity view={panel === 'helpers' ? 'helpers' : 'activity'} /> : <of.Panel />}</Safe>
      </div>
    </aside>
  );
}
