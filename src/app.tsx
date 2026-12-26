/* The whole page: the menu, the middle, and what stands beside a chat. Each is one of the parts, or leaves out what is not chosen. */
import {
  ActivityIcon, AlarmClockIcon, BellIcon, BotIcon, BrainIcon, EllipsisIcon, FilesIcon, FolderIcon, MessagesSquareIcon, ListTodoIcon, MenuIcon, MonitorIcon, MoonIcon, NotebookPenIcon, PanelRightIcon, PinIcon, SearchIcon, SquarePenIcon, SunIcon, UsersIcon, XIcon, type LucideIcon,
} from 'lucide-react';
import { useEffect, useState, type ComponentType } from 'react';
import { Toaster } from 'sonner';
import { call, why } from '@/lib/api';
import { newChat, openChat, useChat } from '@/lib/chat';
import { config, type PartId } from '@/lib/config';
import { useHere, useAgents, useAssistant, useChats, useDo, useParts, useWaiting, type ChatRow } from '@/lib/data';
import { cn } from '@/lib/format';
import { go, usePlace } from '@/lib/nav';
import { Badge, Button, Empty, Field, Icon, Menu, Safe } from '@/ui';
import { Mark } from '@/ui/mark';
import { Activity } from '@/parts/activity';
import { Agents } from '@/parts/agents';
import { Assistant, Chat } from '@/parts/chat';
import { Computer, ComputerPage } from '@/parts/computer';
import { Files } from '@/parts/files';
import { Folder } from '@/parts/folder';
import { Helpers } from '@/parts/helpers';
import { Away, Jobs, Memory, Needs, Notes, Todos } from '@/parts/pages';

const PAGES: { id: PartId; name: string; Icon: LucideIcon; Page: ComponentType }[] = [
  { id: 'assistant', name: 'Your assistant', Icon: MessagesSquareIcon, Page: Assistant },
  { id: 'needs', name: 'Needs you', Icon: BellIcon, Page: Needs },
  { id: 'away', name: 'While you were away', Icon: SunIcon, Page: Away },
  { id: 'agents', name: 'Your agents', Icon: BotIcon, Page: Agents },
  { id: 'jobs', name: 'Jobs', Icon: AlarmClockIcon, Page: Jobs },
  { id: 'todos', name: 'To-dos', Icon: ListTodoIcon, Page: Todos },
  { id: 'folder', name: 'Folder', Icon: FolderIcon, Page: Folder },
  { id: 'notes', name: 'Notes', Icon: NotebookPenIcon, Page: Notes },
  { id: 'memory', name: 'Memory', Icon: BrainIcon, Page: Memory },
  { id: 'computer', name: 'Computer', Icon: MonitorIcon, Page: ComputerPage },
];
const PANELS: { id: PartId; name: string; Icon: LucideIcon; Panel: ComponentType }[] = [
  { id: 'helpers', name: 'Helpers', Icon: UsersIcon, Panel: Helpers },
  { id: 'activity', name: 'Steps', Icon: ActivityIcon, Panel: Activity },
  { id: 'files', name: 'Files', Icon: FilesIcon, Panel: Files },
  { id: 'computer', name: 'Computer', Icon: MonitorIcon, Panel: Computer },
];

/** Follows the address: the chat it names is the one that is open. */
export function useAddress() {
  const { chat, page } = usePlace();
  useEffect(() => {
    if (page !== 'chat') return; // the lasting chat opens itself
    if (chat) void openChat(chat);
    else if (useChat.getState().thread) newChat();
  }, [chat, page]);
}

export function App({ only }: { only?: string }) {
  useAddress();
  useHere();
  const { page, panel } = usePlace();
  const [menu, setMenu] = useState(false);
  const { error, refetch } = useAgents();
  const thread = useChat(s => s.thread);
  const has = useParts();
  const place = PAGES.find(p => p.id === page && has(p.id));
  const chats = !place || place.id === 'assistant';
  const beside = chats && thread && PANELS.find(p => p.id === panel && has(p.id));
  if (only) return <Only id={only} />;
  return (
    <div className="ks flex h-dvh overflow-hidden">
      {menu && <button aria-label="Close the menu" tabIndex={-1} className="fixed inset-0 z-20 bg-black/40 lg:hidden" onClick={() => setMenu(false)} />}
      <aside className={cn('z-30 flex w-[min(19rem,86vw)] shrink-0 flex-col border-r bg-side max-lg:fixed max-lg:inset-y-0 max-lg:left-0', !menu && 'max-lg:hidden')}>
        <Side close={() => setMenu(false)} />
      </aside>
      <main className={cn('flex min-w-0 flex-1 flex-col', beside && 'max-lg:hidden')}>
        <Bar open={() => setMenu(true)} chat={chats} beside={!!beside} />
        {error ? (
          <Empty>{why(error)}<br /><span className="mt-1 block text-[13px]">{config().server}</span><Button className="mt-4" onClick={() => void refetch()}>Try again</Button></Empty>
        ) : <Safe key={place?.id ?? thread}>{place ? <place.Page /> : <Chat />}</Safe>}
      </main>
      {beside && <Beside of={beside} />}
      <Toaster position="bottom-right" toastOptions={{ className: 'ks !rounded-2xl !border-line !bg-card !text-ink' }} />
    </div>
  );
}

/** One part alone, for a frame in another page: `?only=chat`. */
function Only({ id }: { id: string }) {
  const Part = id === 'chat' ? Chat : (PANELS.find(p => p.id === id)?.Panel ?? PAGES.find(p => p.id === id)?.Page);
  return <div className="ks flex h-dvh flex-col overflow-y-auto">{Part ? <Safe><Part /></Safe> : <Empty>There is no part “{id}”.</Empty>}<Toaster position="bottom-right" /></div>;
}

function Side({ close }: { close: () => void }) {
  const { page, chat } = usePlace();
  const has = useParts();
  const { data: waits } = useWaiting();
  const [search, setSearch] = useState('');
  const [looks, setLooks] = useState(false);
  const { data: all, error } = useChats(looks ? search : '');
  const lasting = useAssistant(has('assistant')).data?.thread_id; // it has its place in the menu
  const chats = all?.filter(c => c.id !== lasting);
  const pinned = chats?.filter(c => c.pinned) ?? [];
  const rest = chats?.filter(c => !c.pinned) ?? [];
  const row = 'flex h-9 w-full items-center gap-3 rounded-xl px-3 text-left hover:bg-soft aria-[current]:bg-soft aria-[current]:font-medium pointer-coarse:h-11 [&_svg]:size-[18px] [&_svg]:shrink-0';
  return (
    <nav aria-label={config().name} className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-14 shrink-0 items-center gap-2.5 pr-2 pl-4">
        <Mark size={26} />
        <span className="wide min-w-0 flex-1 truncate text-lg font-semibold">{config().name}</span>
        <Icon name="Search your chats" aria-pressed={looks} onClick={() => (setLooks(!looks), setSearch(''))}><SearchIcon /></Icon>
        <Icon name="Close the menu" className="lg:hidden" onClick={close}><XIcon /></Icon>
      </header>
      <div className="grid shrink-0 gap-0.5 px-2.5 pb-3">
        {looks && <Field autoFocus aria-label="Search your chats" placeholder="Words from a chat" value={search} onChange={e => setSearch(e.target.value)} className="mb-1.5 h-9" />}
        <button className={row} aria-current={(page === 'chat' && !chat) || undefined} onClick={() => (newChat(), go({ page: 'chat', chat: null, panel: null }), close())}>
          <SquarePenIcon /> <span className="font-medium">New chat</span>
        </button>
        {PAGES.filter(p => has(p.id)).map(p => (
          <button key={p.id} className={row} aria-current={page === p.id || undefined} onClick={() => (go({ page: p.id }), close())}>
            <p.Icon className="text-quiet" /> <span className="flex-1 truncate">{p.name}</span>
            {p.id === 'needs' && <Badge n={waits?.length ?? 0} />}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto border-t px-2.5 py-3">
        {error ? <p className="px-3 text-[13px] text-quiet">{why(error)}</p> : (
          <>
            <Chats title="Pinned" of={pinned} close={close} />
            <Chats title={search ? 'Found' : 'Chats'} of={rest} close={close} />
            {chats && !chats.length && <p className="px-3 text-[13px] text-quiet">{search ? 'No chat has these words.' : 'Your chats will stand here.'}</p>}
          </>
        )}
      </div>
      <footer className="flex shrink-0 justify-end border-t p-1.5"><Theme /></footer>
    </nav>
  );
}

const SAYS: Record<string, string> = { working: 'working', waiting: 'waits for you', failed: 'broke off' };
function Chats({ title, of, close }: { title: string; of: ChatRow[]; close: () => void }) {
  const { page, chat } = usePlace();
  const act = useDo();
  const [names, setNames] = useState<{ id: string; title: string }>();
  if (!of.length) return null;
  const change = (id: string, json: unknown) => void act(() => call(`/threads/${id}`, { method: 'PATCH', json }));
  const remove = async (c: ChatRow) => {
    await act(() => call(`/threads/${c.id}`, { method: 'DELETE' }), 'The chat is deleted.');
    if (chat === c.id) go({ chat: null, panel: null });
  };
  return (
    <section className="mb-3">
      <h2 className="px-3 pb-1 text-[13px] font-semibold text-quiet">{title}</h2>
      <ul className="grid grid-cols-1 gap-0.5">
        {of.map(c =>
          names?.id === c.id ? (
            <li key={c.id}>
              <form onSubmit={e => (e.preventDefault(), names.title.trim() && change(c.id, { title: names.title }), setNames(undefined))}>
                <Field autoFocus aria-label="Name of the chat" value={names.title} onChange={e => setNames({ ...names, title: e.target.value })} onBlur={() => setNames(undefined)} className="h-9" />
              </form>
            </li>
          ) : (
            <li key={c.id} className="group relative">
              <button
                aria-current={(page === 'chat' && chat === c.id) || undefined}
                onClick={() => (go({ page: 'chat', chat: c.id }), close())}
                className="flex h-9 w-full items-center gap-2 rounded-xl pr-9 pl-3 text-left hover:bg-soft aria-[current]:bg-soft pointer-coarse:h-11"
              >
                {c.pinned && <PinIcon className="size-3.5 shrink-0 text-quiet" />}
                <span className="truncate">{c.title}</span>
                {c.status && SAYS[c.status] && (
                  <i title={SAYS[c.status]} aria-label={SAYS[c.status]} role="img" className={cn('ml-auto size-2 shrink-0 rounded-full', c.status === 'working' ? 'busy bg-accent' : 'bg-warn')} />
                )}
              </button>
              <Menu
                choices={[
                  { say: c.pinned ? 'Unpin' : 'Pin', go: () => change(c.id, { pinned: !c.pinned }) },
                  { say: 'Rename', go: () => setTimeout(() => setNames({ id: c.id, title: c.title }), 60) },
                  { say: 'Put away', go: () => change(c.id, { archived: true }) },
                  { say: 'Delete', bad: true, go: () => confirm(`Delete “${c.title}”? It is gone for good.`) && void remove(c) },
                ]}
              >
                <Icon name={`More for ${c.title}`} className="absolute top-0.5 right-0.5 size-8 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100 pointer-coarse:opacity-100">
                  <EllipsisIcon />
                </Icon>
              </Menu>
            </li>
          ),
        )}
      </ul>
    </section>
  );
}

function Bar({ open, chat, beside }: { open: () => void; chat: boolean; beside: boolean }) {
  const page = usePlace(s => s.page);
  const thread = useChat(s => s.thread);
  const { data: chats } = useChats();
  const has = useParts();
  const { data: waits } = useWaiting();
  const own = useChat(s => s.own?.name);
  const title = !chat ? undefined : page === 'assistant' ? 'Your assistant' : chats?.find(c => c.id === thread)?.title;
  
  const panels = PANELS.filter(p => has(p.id));
  return (
    <header className="flex h-14 shrink-0 items-center gap-1 px-3">
      <span className="relative flex lg:hidden">
        <Icon name="Menu" onClick={open}><MenuIcon /></Icon>
        {!!waits?.length && has('needs') && <i className="absolute top-1.5 right-1.5 size-2 rounded-full bg-accent" />}
      </span>
      <p className="min-w-0 flex-1 truncate px-1.5 font-medium">{title}{own && chat && <span className="font-normal text-quiet">{title ? ', with ' : ''}{own}</span>}</p>
      {chat && thread && !beside && panels.length > 0 && (
        <Icon name="What stands beside the chat" onClick={() => go({ panel: panels[0].id })}><PanelRightIcon /></Icon>
      )}
    </header>
  );
}

function Beside({ of }: { of: (typeof PANELS)[0] }) {
  const has = useParts();
  return (
    <aside aria-label="Beside the chat" className="flex w-full shrink-0 flex-col bg-ground lg:w-[clamp(22rem,36vw,40rem)] lg:border-l">
      <header className="flex h-14 shrink-0 items-center gap-1 px-3">
        <div role="tablist" className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
          {PANELS.filter(p => has(p.id)).map(p => (
            <button key={p.id} role="tab" aria-selected={p.id === of.id} onClick={() => go({ panel: p.id }, { replace: true })}
              className="flex h-9 items-center gap-2 rounded-full px-3 text-quiet hover:text-ink aria-selected:bg-soft aria-selected:font-medium aria-selected:text-ink [&_svg]:size-4">
              <p.Icon /> {p.name}
            </button>
          ))}
        </div>
        <Icon name="Close" onClick={() => go({ panel: null }, { replace: true })}><XIcon /></Icon>
      </header>
      <div role="tabpanel" className="min-h-0 flex-1 overflow-y-auto"><Safe key={of.id}><of.Panel /></Safe></div>
    </aside>
  );
}

const THEME = 'keystone.theme';
export function applyTheme(dark = (localStorage.getItem(THEME) ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark') {
  document.documentElement.classList.toggle('dark', dark);
  return dark;
}
function Theme() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  const turn = () => {
    localStorage.setItem(THEME, dark ? 'light' : 'dark');
    setDark(applyTheme(!dark));
  };
  return <Icon name={dark ? 'Light colours' : 'Dark colours'} onClick={turn}>{dark ? <SunIcon /> : <MoonIcon />}</Icon>;
}
