/* The person's chats: the list in the menu, and a page with all of them, those archived and the links to read one. */
import { botOf } from '@/lib/chat';
import { EllipsisIcon, LinkIcon, PinIcon, Undo2Icon } from 'lucide-react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { call, why } from '@/lib/api';
import { share, useAssistant, useCan, useChannels, useChats, useDo, useOwn, useParts, type ChatRow } from '@/lib/data';
import { cn, when } from '@/lib/format';
import { go, usePlace } from '@/lib/nav';
import { Button, Empty, Field, Icon, Lines, Menu, Page, Pills, Row, Search, Section } from '@/ui';
import { Figure } from '@/ui/figure';
import { askFor, sure } from '@/ui/ask';
import { useNews } from './notices';
import { useProjects } from './projects';

const SAYS: Record<string, string> = { working: 'At work', waiting: 'Waits for you', failed: 'Broke off' };

/** What can be done with a chat. */
export function useChatMenu() {
  const chat = usePlace(s => s.chat);
  const act = useDo();
  const can = useCan();
  const { data: channels = [] } = useChannels();
  const { data: projects = [] } = useProjects();
  const change = (id: string, json: unknown, said?: string) => void act(() => call(`/threads/${id}`, { method: 'PATCH', json }), said);
  const away = (c: ChatRow) => {
    change(c.id, { archived: true });
    toast(`“${c.title}” is archived.`, { action: { label: 'Undo', onClick: () => change(c.id, { archived: false }) } });
  };
  const into = (c: ChatRow, to: string | null) => void act(() => call(`/threads/${c.id}/channel`, { method: 'PUT', json: { channel: to } }));
  const newOne = async (c: ChatRow) => {
    const name = await askFor('Name of the group');
    if (name) void act(async () => call(`/threads/${c.id}/channel`, { method: 'PUT', json: { channel: (await call<{ id: string }>('/channels', { json: { name } })).id } }));
  };
  const remove = async (c: ChatRow) => {
    await act(() => call(`/threads/${c.id}`, { method: 'DELETE' }), 'The chat is deleted.');
    if (chat === c.id) go({ chat: null, panel: null });
  };
  return (c: ChatRow, rename: () => void) => {
    const inside = channels.find(o => o.chats.includes(c.id))?.id;
    return [
      { say: c.pinned ? 'Unpin' : 'Pin', go: () => change(c.id, { pinned: !c.pinned }) },
      { say: 'Rename', go: rename },
      ...(can('shares') ? [{ say: 'Copy a link to read it', go: () => void act(() => share(c.id)) }] : []),
      ...(can('channels') ? [{ say: 'Group', of: [
        ...channels.map(o => ({ say: o.name, on: o.id === inside, go: () => into(c, o.id === inside ? null : o.id) })),
        { say: 'New group…', go: () => void newOne(c) },
      ] }] : []),
      ...(projects.length ? [{ say: 'Move to a project', of: projects.map(p => ({ say: p.name, go: () => void act(() => call(`/threads/${c.id}/binder`, { method: 'PUT', json: { binder: p.id } }), `It is in “${p.name}” now.`) })) }] : []),
      c.archived ? { say: 'Bring back', go: () => change(c.id, { archived: false }, 'It stands in the menu again.') } : { say: 'Archive', go: () => away(c) },
      { say: 'Delete', bad: true, go: () => void sure(`Delete “${c.title}”?`, 'It is gone for good.').then(yes => void (yes && remove(c))) },
    ];
  };
}
export function useRename() {
  const act = useDo();
  return async (c: ChatRow) => {
    const title = await askFor('Name of the chat', c.title);
    if (title) void act(() => call(`/threads/${c.id}`, { method: 'PATCH', json: { title } }));
  };
}
const Sign = ({ of: c, className }: { of: ChatRow; className?: string }) =>
  c.status && SAYS[c.status] ? <i title={SAYS[c.status]} aria-label={SAYS[c.status]} role="img" className={cn('size-2 shrink-0 rounded-full', c.status === 'working' ? 'busy bg-accent' : 'bg-warn', className)} /> : null;

/** Some chats in the menu, under a name. */
export function Chats({ title, of, close }: { title: string; of: ChatRow[]; close: () => void }) {
  const { page, chat } = usePlace();
  const act = useDo();
  const [names, setNames] = useState<{ id: string; title: string }>();
  const choices = useChatMenu();
  const news = useNews();
  if (!of.length) return null;
  return (
    <section className="mb-4">
      <h2 className="truncate px-3 pb-1 text-[12.5px] text-quiet">{title}</h2>
      <ul className="grid grid-cols-1 gap-0.5">
        {of.map(c =>
          names?.id === c.id ? (
            <li key={c.id}>
              <form onSubmit={e => (e.preventDefault(), names.title.trim() && void act(() => call(`/threads/${c.id}`, { method: 'PATCH', json: { title: names.title } })), setNames(undefined))}>
                <Field autoFocus aria-label="Name of the chat" value={names.title} onChange={e => setNames({ ...names, title: e.target.value })} onBlur={() => setNames(undefined)} className="h-9" />
              </form>
            </li>
          ) : (
            <li key={c.id} className="group relative">
              <button
                aria-current={(page === 'chat' && chat === c.id) || undefined}
                onClick={() => (go({ page: 'chat', chat: c.id }), close())}
                className="flex h-9 w-full items-center gap-2 rounded-lg pr-9 pl-3 text-left hover:bg-soft aria-[current]:bg-soft pointer-coarse:h-11"
              >
                {c.pinned && <PinIcon className="size-3.5 shrink-0 text-quiet" />}
                <span className={cn('truncate', news(c.id) && 'font-semibold')}>{c.title}</span>
                {news(c.id) && !(c.status && SAYS[c.status]) ? <i title="New" aria-label="New" role="img" className="ml-auto size-2 shrink-0 rounded-full bg-accent" /> : <Sign of={c} className="ml-auto" />}
              </button>
              <Menu choices={choices(c, () => setTimeout(() => setNames({ id: c.id, title: c.title }), 60))}>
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

const DAY = 86_400_000;
const midnight = (at: string | number) => new Date(at).setHours(0, 0, 0, 0);
const age = (at: string) => {
  const days = Math.round((midnight(Date.now()) - midnight(at)) / DAY);
  return days < 1 ? 'Today' : days < 2 ? 'Yesterday' : days < 8 ? 'Last 7 days' : days < 31 ? 'Last 30 days' : new Date(at).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
};

/** Every chat: to search, to open and to tidy. */
export function AllChats() {
  const can = useCan();
  const [view, setView] = useState('all');
  const [words, setWords] = useState('');
  return (
    <Page title="Chats">
      <div className="grid gap-3">
        <Search aria-label="Search your chats" placeholder="Search your chats" value={words} onChange={e => setWords(e.target.value)} className="h-11 rounded-xl" />
        {!words.trim() && <Pills name="Which chats" of={[['all', 'All'], ['away', 'Archived'], ...(can('shares') ? [['links', 'Shared'] as [string, string]] : [])]} value={view} go={setView} />}
      </div>
      {words.trim() ? <Found words={words.trim()} /> : view === 'links' ? <Links /> : <Paged key={view} away={view === 'away'} />}
    </Page>
  );
}
function Found({ words }: { words: string }) {
  const { data, error } = useChats(words);
  return error ? <Empty>{why(error)}</Empty> : !data ? <Lines /> : data.length ? <ChatList of={data} /> : <Empty>No chat has these words.</Empty>;
}
function Paged({ away }: { away: boolean }) {
  const assistant = useAssistant(useParts()('assistant')); // its chat has its place in the menu
  const lasting = assistant.data?.thread_id;
  const { data, error, hasNextPage, fetchNextPage, isFetching } = useInfiniteQuery({
    queryKey: ['chats', 'pages', away], initialPageParam: '',
    queryFn: ({ pageParam }) => call<{ chats: ChatRow[]; next: string | null }>(`/threads?archived=${away}${pageParam && `&after=${encodeURIComponent(pageParam)}`}`),
    getNextPageParam: last => last.next,
  });
  if (error) return <Empty>{why(error)}</Empty>;
  if (!data || assistant.isLoading) return <Lines />;
  const all = data.pages.flatMap(p => p.chats).filter(c => c.id !== lasting && !botOf(c.id));
  if (!all.length) return <Empty>{away ? 'Nothing is archived.' : 'No chats yet.'}</Empty>;
  const groups = new Map<string, ChatRow[]>();
  for (const c of all) groups.set(age(c.updated_at), [...(groups.get(age(c.updated_at)) ?? []), c]);
  return (
    <>
      {[...groups].map(([name, of]) => <Section key={name} title={name}><ChatList of={of} /></Section>)}
      {hasNextPage && <Button className="justify-self-center" disabled={isFetching} onClick={() => void fetchNextPage()}>Earlier chats</Button>}
    </>
  );
}
export function ChatList({ of }: { of: ChatRow[] }) {
  const choices = useChatMenu();
  const rename = useRename();
  const act = useDo();
  const { data: own } = useOwn(of.some(c => c.own_agent));
  return (
    <ul>
      {of.map(c => (
        <Row key={c.id} icon={<Figure of={own?.find(o => o.id === c.own_agent)?.name ?? c.agent} size={24} still className="-m-1 size-7!" />} go={() => go({ page: 'chat', chat: c.id })}
          title={<span className="flex items-center gap-2">{c.title}{c.pinned && <PinIcon className="size-3.5 text-quiet" />}<Sign of={c} /></span>}
          say={[when(c.updated_at), c.status && SAYS[c.status]].filter(Boolean).join(', ')}
          end={<>
            {c.archived && <Icon name={`Bring back ${c.title}`} onClick={() => void act(() => call(`/threads/${c.id}`, { method: 'PATCH', json: { archived: false } }), 'It stands in the menu again.')}><Undo2Icon /></Icon>}
            <Menu choices={choices(c, () => rename(c))}><Icon name={`More for ${c.title}`}><EllipsisIcon /></Icon></Menu>
          </>} />
      ))}
    </ul>
  );
}

interface Link {
  id: string;
  title: string;
  thread_id: string;
  created_at: string;
  expires_at: string;
}
function Links() {
  const act = useDo();
  const { data, error } = useQuery({ queryKey: ['shares'], queryFn: async () => (await call<{ shares: Link[] }>('/shares')).shares });
  if (error) return <Empty>{why(error)}</Empty>;
  if (!data) return <Lines />;
  if (!data.length) return <Empty>No chat is shared.</Empty>;
  return (
    <ul>{data.map(l => (
      <Row key={l.id} icon={<LinkIcon />} title={l.title} say={`Works until ${when(l.expires_at)}`} go={() => go({ page: 'chat', chat: l.thread_id })}
        end={<Button small onClick={() => void act(() => call(`/shares/${l.id}`, { method: 'DELETE' }), 'The link does not work any more.')}>End it</Button>} />
    ))}</ul>
  );
}
