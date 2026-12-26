/* The board beside a chat. It collects what the answers hold, the newest question first: tables, charts, pictures
   and files that back them up. One of them opens large, to be read, written on, or changed by asking. */
import {
  ArrowLeftIcon, AppWindowIcon, BookmarkIcon, DownloadIcon, EllipsisIcon, FileTextIcon, PaperclipIcon, PlusIcon, SendHorizontalIcon, Trash2Icon, XIcon,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { create } from 'zustand';
import { call, send, why } from '@/lib/api';
import { keep, newPage, PAGE, place, setOpen, show, useBoard } from '@/lib/board';
import { ask, main, useChat } from '@/lib/chat';
import { download, firstAgent, saveAs, useDo, useFiles, useFolder, useGiven, useParts, type FolderFile, type Given } from '@/lib/data';
import { cn, size, when, words } from '@/lib/format';
import type { MadeFile } from '@/lib/run';
import { markdown, tables, type Table } from '@/lib/tables';
import { Button, Empty, Field, Icon, Lines, Menu, Pills, Row, Under } from '@/ui';
import { DataTable } from '@/ui/table';
import { Made } from './files';
import { keepNote } from './notes';
import { canShow, Preview } from './preview';
import { Text } from './text';

type Kept = MadeFile & { made_at: string; revises: string | null };
/** What one question brought. */
interface Group {
  id: string;
  asked: string;
  tables: Table[];
  /** Each made thing with its versions, the latest last. */
  made: Kept[][];
}

function useAll() {
  const thread = useChat(s => s.thread);
  const messages = useChat(s => s.messages);
  const has = useParts();
  const { data: made } = useFiles(thread);
  const { data: folder } = useFolder(has('folder'));
  const { data: given } = useGiven(thread);
  return useMemo(() => {
    if (!thread || !made) return undefined;
    const groups: Group[] = [];
    let first = '';
    for (const m of messages) {
      if (m.role === 'user') groups.push({ id: m.id, asked: m.content.split('\n')[0], tables: [], made: [] });
      const now = groups.at(-1);
      if (m.role === 'user' || !now) continue;
      first ||= now.id;
      now.tables.push(...tables(m.content, now.asked).filter(t => t.beside));
    }
    // a made thing stands with the question it came of: the last one asked before it
    const asked = messages.filter(m => m.role === 'user');
    const byId = new Map(made.map(m => [m.id, m]));
    const replaced = new Set(made.map(m => m.revises));
    for (const m of made.filter(m => !replaced.has(m.id))) {
      const versions: Kept[] = [m];
      for (let b = m.revises && byId.get(m.revises); b; b = b.revises && byId.get(b.revises)) versions.unshift(b);
      const question = asked.findLast(q => q.at && q.at <= m.made_at) ?? asked.at(-1);
      groups.find(g => g.id === question?.id)?.made.push(versions);
    }
    return {
      groups: groups.filter(g => g.tables.length || g.made.length).reverse(),
      pages: (folder ?? []).filter(f => PAGE.test(f.path) && f.thread_id === thread).sort((a, b) => b.at.localeCompare(a.at)),
      given: given ?? [],
    };
  }, [thread, made, folder, given, messages]);
}
type All = NonNullable<ReturnType<typeof useAll>>;

export function Board() {
  const thread = useChat(s => s.thread);
  const all = useAll();
  const open = useBoard(s => (thread ? s.open[thread] : null));
  const run = useChat(s => (s.live ? s.runs[s.live.question] : undefined));
  const reads = !!run && !run.answer && run.steps.some(s => s.holds.length);
  const there = !!all;
  useEffect(() => {
    if (!there || !open?.startsWith('at:')) return;
    document.getElementById(open)?.scrollIntoView({ behavior: 'smooth' });
    setOpen(null);
  }, [open, there]);
  if (!thread) return null;
  if (!all) return <Lines />;
  const one = open && opened(all, open, thread);
  if (one) return <One of={one} />;
  const { groups, pages, given } = all;
  return (
    <div className="grid content-start gap-7 px-4 pb-8">
      {reads && <Lines />}
      {groups.map(g => (
        <section key={g.id} id={`at:${g.id}`} aria-label={g.asked} className="grid min-w-0 scroll-mt-2 gap-3">
          <h3 className="line-clamp-2 text-[12.5px] text-pretty text-quiet">{g.asked}</h3>
          {g.tables.map((t, n) => <div key={n} className="grid min-w-0 gap-1.5">{t.title !== g.asked && <h4 className="font-medium">{t.title}</h4>}<DataTable of={t} more={<KeepTable of={t} thread={thread} />} /></div>)}
          {g.made.map(v => <Made key={v.at(-1)!.id} made={v.at(-1)!} />)}
        </section>
      ))}
      {(pages.length > 0 || given.length > 0) && (
        <section aria-label="Pages and files" className="grid gap-1">
          <h3 className="text-[12.5px] text-quiet">Pages and files</h3>
          <ul>
            {pages.map(f => <Row key={f.path} icon={<FileTextIcon />} title={title(f.path)} say={`${f.by ? `Last written by ${words(f.by)}` : 'Last written by you'}, ${when(f.at)}`} go={() => show(`page:${f.path}`)} />)}
            {given.map(f => <Row key={f.id} icon={<PaperclipIcon />} title={f.name} say={`From you, ${size(f.size)}`} go={() => show(`given:${f.id}`)} />)}
          </ul>
        </section>
      )}
      {!reads && !groups.length && !pages.length && !given.length && <Empty><AppWindowIcon className="mx-auto mb-3 size-6" />Nothing here yet.</Empty>}
      <NewPage thread={thread} />
    </div>
  );
}
const title = (path: string) => path.replace(PAGE, '').split('/').pop()!;

interface Opened {
  id: string;
  title: string;
  /** How a question names it; none: nothing in it can be changed. */
  named?: string;
  body: ReactNode;
}
function opened({ groups, pages, given }: All, id: string, thread: string): Opened | undefined {
  const [kind, what] = [id.slice(0, id.indexOf(':')), id.slice(id.indexOf(':') + 1)];
  if (kind === 'page') {
    const f = pages.find(f => f.path === what);
    return f && { id, title: title(f.path), named: `In “${f.path}” in my folder`, body: <Written key={f.path} file={f} thread={thread} /> };
  }
  if (kind === 'given') {
    const f = given.find(f => f.id === what);
    return f && { id, title: f.name, body: <Theirs key={f.id} of={f} thread={thread} /> };
  }
  const v = groups.flatMap(g => g.made).find(v => v.some(m => m.id === what));
  return v && { id, title: v.at(-1)!.title, named: `Change “${v.at(-1)!.title}”`, body: <Versions key={v.at(-1)!.id} of={v} /> };
}

/** One thing, as large as the board. */
function One({ of }: { of: Opened }) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex shrink-0 items-center gap-1 px-2.5 pb-2">
        <Icon name="Back to the board" className="size-8" onClick={() => setOpen(null)}><ArrowLeftIcon /></Icon>
        <h3 className="min-w-0 flex-1 truncate font-medium" title={of.title}>{of.title}</h3>
      </header>
      {of.body}
      {of.named && <Change of={{ id: of.id, named: of.named }} />}
    </div>
  );
}

function KeepTable({ of, thread }: { of: Table; thread: string }) {
  const act = useDo();
  const has = useParts();
  if (!has('notes')) return null;
  return <Icon name="Keep as a note" className="size-8" onClick={() => void act(() => keepNote(thread, of.title, markdown(of)), 'It is in your notes.')}><BookmarkIcon /></Icon>;
}

function Theirs({ of, thread }: { of: Given; thread: string }) {
  const act = useDo();
  const at = `/threads/${thread}/attachments/${of.id}`;
  return (
    <>
      <p className="flex shrink-0 items-center gap-2 px-4 pb-2 text-[12.5px] text-quiet"><span className="flex-1">{size(of.size)}</span><Button small onClick={() => void act(() => download(at, of.name))}><DownloadIcon /> Download</Button></p>
      {canShow(of.name) ? <Preview at={at} name={of.name} /> : <Empty>There is no preview of this kind of file.</Empty>}
    </>
  );
}

function NewPage({ thread }: { thread: string }) {
  const act = useDo();
  const has = useParts();
  const [name, setName] = useState('');
  if (!has('folder')) return null;
  return (
    <Under name="New page" className="w-72" align="start" say={<Button small look="quiet" className="-ml-3 justify-self-start"><PlusIcon /> New page</Button>}>
      <form className="flex gap-2 p-1.5" onSubmit={e => (e.preventDefault(), void act(() => newPage(name, `# ${name.trim()}\n\n`, thread)))}>
        <Field autoFocus aria-label="Name of the page" placeholder="Name of the page" value={name} onChange={e => setName(e.target.value)} className="h-9" />
        <Button type="submit" look="solid" className="h-9" disabled={!name.trim()}>Create</Button>
      </form>
    </Under>
  );
}

/** What the person marked on the board: it goes along with what they ask. */
const useMarked = create<{ text: string }>(() => ({ text: '' }));
const mark = () => {
  const box = document.activeElement;
  const text = box instanceof HTMLTextAreaElement ? box.value.slice(box.selectionStart, box.selectionEnd) : String(getSelection() ?? '');
  useMarked.setState({ text: text.trim().slice(0, 600) });
};

function Change({ of }: { of: { id: string; named: string } }) {
  const act = useDo();
  const marked = useMarked(s => s.text);
  const works = useChat(s => !!s.live);
  const [text, setText] = useState('');
  useEffect(() => useMarked.setState({ text: '' }), [of.id]);
  const go = () => text.trim() && void act(async () => {
    await saving.now?.();
    setText('');
    useMarked.setState({ text: '' });
    await ask(`${of.named}${marked && `, the part “${marked}”`}: ${text.trim()}`, { agent: main.useIt.getState().agent ?? await firstAgent() });
  });
  return (
    <form className="grid shrink-0 gap-1.5 border-t px-4 py-3" onSubmit={e => (e.preventDefault(), go())}>
      {marked && (
        <p className="rise flex items-center gap-1 text-[12.5px] text-quiet"><span className="min-w-0 flex-1 truncate border-l-2 border-accent pl-2.5">{marked}</span>
          <Icon name="Leave the marked part out" className="size-7" onClick={() => useMarked.setState({ text: '' })}><XIcon className="size-3.5!" /></Icon></p>
      )}
      <span className="flex gap-2">
        <Field aria-label="Ask for a change" placeholder={works ? 'It is being worked on…' : marked ? 'What should happen with this part?' : 'Ask for a change'} value={text} onChange={e => setText(e.target.value)} />
        <Icon name="Send" type="submit" look="solid" className="size-10" disabled={!text.trim()}><SendHorizontalIcon /></Icon>
      </span>
    </form>
  );
}

/** What a page still has to keep before its text is asked about. */
const saving: { now?: () => Promise<void> } = {};
const REST_MS = 700;

/** A page that both write on: what the person types is kept by itself. */
function Written({ file, thread }: { file: FolderFile; thread: string }) {
  const act = useDo();
  const works = useChat(s => !!s.live);
  const [writes, setWrites] = useState(false);
  const [text, setText] = useState<string>();
  const [before, setBefore] = useState<string>();
  const kept = useRef<string>(undefined);
  const { data, error } = useQuery({ queryKey: ['page', file.path, file.at], queryFn: async () => (await send(place(file.path))).text(), staleTime: Infinity });
  useEffect(() => {
    if (data === undefined || data === kept.current) return;
    if (kept.current !== undefined && file.by) setBefore(kept.current); // a bot wrote on it
    kept.current = data;
    setText(data);
  }, [data, file.by]);
  useEffect(() => {
    if (text === undefined || text === kept.current) return;
    const save = async () => {
      if (text === kept.current) return;
      kept.current = text;
      await act(() => keep(file.path, text, thread));
    };
    saving.now = save;
    const rest = setTimeout(() => void save(), REST_MS);
    return () => clearTimeout(rest);
  }, [text, file.path, thread, act]);
  useEffect(() => () => void saving.now?.(), []); // nothing is lost when it is closed
  if (error) return <Empty>{why(error)}</Empty>;
  if (text === undefined) return <Lines />;
  const change = (to: string) => (setBefore(undefined), setText(to));
  return (
    <section aria-label={file.path} className="flex min-h-0 flex-1 flex-col">
      <header className="flex shrink-0 items-center gap-2 px-4 pb-2">
        <Pills name="Read or write" of={[['read', 'Read'], ['write', 'Write']]} value={writes ? 'write' : 'read'} go={v => setWrites(v === 'write')} />
        <span role="status" className="min-w-0 flex-1 truncate text-[12.5px] text-quiet">
          {works ? 'Read only while it is worked on' : before !== undefined ? <>Changed by {words(file.by ?? '')}. <button className="text-accent underline-offset-2 hover:underline" onClick={() => change(before)}>Undo</button></> : text !== kept.current ? 'Saving' : `Saved ${when(file.at)}`}
        </span>
        <Menu choices={[
          { say: <><DownloadIcon /> Download</>, go: () => saveAs(new Blob([text]), file.path.split('/').pop()!) },
          { say: <><Trash2Icon /> Delete</>, bad: true, go: () => void act(() => call(place(file.path), { method: 'DELETE' })) },
        ]}><Icon name="More for this page"><EllipsisIcon /></Icon></Menu>
      </header>
      {writes
        ? <textarea autoFocus aria-label={`Text of ${file.path}`} value={text} readOnly={works} onSelect={mark} onChange={e => change(e.target.value)}
            className="min-h-0 flex-1 resize-none bg-transparent px-6 py-3 text-[15px] leading-relaxed outline-none pointer-coarse:text-base" />
        : <div onMouseUp={mark} onDoubleClick={() => setWrites(true)} className={cn('answer min-h-0 flex-1 overflow-y-auto px-6 py-3', works && 'opacity-70')}>
            {text.trim() ? <Text>{text}</Text> : <p className="text-quiet">Empty. Double-click to write.</p>}
          </div>}
    </section>
  );
}

function Versions({ of }: { of: Kept[] }) {
  const [at, setAt] = useState(of.length - 1);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {of.length > 1 && <div className="shrink-0 px-4 pb-2"><Pills name="Versions" of={of.map((v, n) => [v.id, `Version ${n + 1}`])} value={of[at].id} go={id => setAt(of.findIndex(v => v.id === id))} /></div>}
      <Made key={of[at].id} made={of[at]} whole />
    </div>
  );
}
