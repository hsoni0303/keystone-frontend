/* Quick search: every page, setting and chat from one line, with the keyboard. Cmd or Ctrl with K opens it. */
import { MessageSquareIcon, SearchIcon, SquarePenIcon, type LucideIcon } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { create } from 'zustand';
import { call } from '@/lib/api';
import { jump, newChat } from '@/lib/chat';
import { useChats, type ChatRow } from '@/lib/data';
import { cn, when } from '@/lib/format';
import { go, toChat } from '@/lib/nav';

export const useFind = create<{ open: boolean }>(() => ({ open: false }));
export interface Spot {
  name: string;
  /** Other words it is found by. */
  words?: string;
  Icon: LucideIcon;
  go: () => void;
}
type Found = ChatRow & { found?: { message_id: string; pieces: { text: string; hit: boolean }[] } };
interface Line {
  id: string;
  group: string;
  Icon: LucideIcon;
  name: ReactNode;
  say?: ReactNode;
  end?: string;
  go: () => void;
}

export function Find({ spots }: { spots: Spot[] }) {
  const open = useFind(s => s.open);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey || e.key !== 'k') return;
      e.preventDefault();
      useFind.setState(s => ({ open: !s.open }));
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);
  return open ? <Window spots={spots} /> : null;
}
function Window({ spots }: { spots: Spot[] }) {
  const box = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState('');
  const [at, setAt] = useState(0);
  const said = text.trim().toLowerCase();
  const { data: chats = [] } = useChats();
  const { data: hits } = useQuery({
    queryKey: ['chats', 'found', said], enabled: said.length > 1, placeholderData: was => was,
    queryFn: async () => (await call<{ chats: Found[] }>(`/threads?search=${encodeURIComponent(said)}`)).chats,
  });
  useEffect(() => box.current?.showModal(), []);
  const close = () => useFind.setState({ open: false });
  const inChats: Found[] = said.length > 1 ? (hits ?? []) : chats.filter(c => c.title.toLowerCase().includes(said)).slice(0, 7);
  const lines: Line[] = [
    { id: 'new', group: '', Icon: SquarePenIcon, name: text.trim() ? <>Ask “{text.trim()}”</> : 'New chat', go: () => { newChat(); go({ page: 'chat', chat: null, panel: null }); if (text.trim()) sessionStorage.setItem('keystone.typed.new', text.trim()); } },
    ...spots.filter(s => said && `${s.name} ${s.words ?? ''}`.toLowerCase().includes(said)).slice(0, 6).map(s => ({ id: s.name, group: 'Go to', Icon: s.Icon, name: s.name, go: s.go })),
    ...inChats.slice(0, 12).map(c => ({
      id: c.id, group: 'Chats', Icon: MessageSquareIcon, name: c.title, end: when(c.updated_at),
      say: c.found && c.found.pieces.map((p, n) => (p.hit ? <mark key={n} className="rounded bg-accent-soft px-0.5 text-ink">{p.text}</mark> : p.text)),
      go: () => (jump(c.found?.message_id), toChat(c.id)),
    })),
  ];
  const now = Math.min(at, lines.length - 1);
  const take = (l: Line) => (close(), l.go());
  return (
    <dialog ref={box} aria-label="Quick search" onClose={close} onClick={e => e.target === e.currentTarget && close()}
      className="ks rise mx-auto mt-[12vh] mb-auto w-[min(40rem,94vw)] overflow-hidden rounded-xl border bg-card p-0 shadow-high backdrop:bg-black/40">
      <label className="flex h-14 items-center gap-3 border-b px-4"><SearchIcon className="size-5 shrink-0 text-quiet" />
        <input autoFocus role="combobox" aria-expanded aria-controls="found" aria-label="Search chats, pages and settings" placeholder="Search chats, pages and settings" value={text} className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-quiet"
          onChange={e => (setText(e.target.value), setAt(0))}
          onKeyDown={e => {
            if (!['ArrowDown', 'ArrowUp', 'Enter'].includes(e.key)) return;
            e.preventDefault();
            if (e.key === 'Enter') take(lines[now]);
            else setAt((now + (e.key === 'ArrowDown' ? 1 : -1) + lines.length) % lines.length);
          }} />
      </label>
      <ul id="found" role="listbox" className="max-h-[56vh] overflow-y-auto p-1.5">
        {lines.map((l, n) => (
          <li key={l.id} role="option" aria-selected={n === now} ref={el => { if (n === now) el?.scrollIntoView({ block: 'nearest' }); }}>
            {l.group && l.group !== lines[n - 1]?.group && <p className="px-3 pt-3 pb-1 text-[12.5px] text-quiet">{l.group}</p>}
            <button tabIndex={-1} onClick={() => take(l)} onPointerMove={() => setAt(n)} className={cn('flex min-h-10 w-full items-center gap-3 rounded-lg px-3 py-1.5 text-left', n === now && 'bg-soft')}>
              <l.Icon className="size-[18px] shrink-0 text-quiet" /><span className="min-w-0 flex-1"><span className="block truncate">{l.name}</span>{l.say && <span className="line-clamp-2 text-[12.5px] text-quiet">{l.say}</span>}</span>
              {l.end && <span className="nums shrink-0 text-[12.5px] text-quiet">{l.end}</span>}
            </button>
          </li>
        ))}
        {said.length > 1 && hits && !inChats.length && <li className="px-3 py-3 text-quiet">No chat has these words.</li>}
      </ul>
      <footer className="flex flex-wrap gap-x-4 gap-y-1 border-t px-4 py-2.5 text-[12.5px] text-quiet max-sm:hidden">{KEYS.map(([key, what]) => <span key={key}><kbd className="font-medium text-ink">{MAC ? key : key.replace('⌘', 'Ctrl ')}</kbd> {what}</span>)}</footer>
    </dialog>
  );
}
const MAC = /Mac|iP(hone|ad)/.test(navigator.userAgent);
const KEYS = [['⌘K', 'search'], ['⌘B', 'fold the menu'], ['⌘J', 'open what stands beside'], ['⌘Enter', 'send into the running answer']];
