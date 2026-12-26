/* Notes: what the person keeps, in words of their own or out of an answer. A page of all of them, and those of a chat beside it. */
import { CheckIcon, MessageSquareIcon, NotebookPenIcon, PaletteIcon, PencilIcon, Trash2Icon } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useState, type CSSProperties } from 'react';
import { Popover } from 'radix-ui';
import { call, why } from '@/lib/api';
import { useChat } from '@/lib/chat';
import { COLOURS, useDo, useNotes, type Colour, type Note } from '@/lib/data';
import { cn, when } from '@/lib/format';
import { go, toChat } from '@/lib/nav';
import { Area, Button, Empty, Icon, Lines, Page, Sure } from '@/ui';
import { Text } from './text';

/** The first line is its title. */
const parted = (text: string) => {
  const [title, ...rest] = text.trim().split('\n');
  return { title: title.replace(/^#+ /, '').slice(0, 120), text: (title.length > 120 ? [title, ...rest] : rest).join('\n').trim() };
};
/** Keeps something as a note of a chat. */
export const keepNote = (thread: string | null, title: string, text: string) => call('/notes', { json: { title: title.slice(0, 120), text, thread_id: thread } });

/** Its own colour, or one that it always gets: a wall of notes is colourful from the start. */
const colourOf = (n: Note): Colour => n.colour ?? COLOURS[1 + (parseInt(n.id.slice(-6), 36) || 0) % (COLOURS.length - 1)];
const paint = (colour: Colour) => ({ '--note': colour === 'white' ? 'var(--ks-card)' : `var(--ks-note-${colour})` }) as CSSProperties;

function Palette({ colour, pick }: { colour: Colour; pick: (colour: Colour) => void }) {
  return (
    <Popover.Root>
      <Popover.Trigger asChild><Icon name="Colour" className="size-8"><PaletteIcon /></Icon></Popover.Trigger>
      <Popover.Portal>
        <Popover.Content side="top" sideOffset={4} collisionPadding={8} aria-label="Colour" className="ks-over z-50 flex gap-1.5 rounded-xl border bg-card p-2 shadow-high">
          {COLOURS.map(c => (
            <Popover.Close key={c} aria-label={c} title={c} aria-pressed={c === colour} style={paint(c)} onClick={() => pick(c)}
              className="grid size-7 place-items-center rounded-full border bg-(--note) transition-transform hover:scale-115 aria-pressed:border-ink">
              {c === colour && <CheckIcon className="size-3.5" />}
            </Popover.Close>
          ))}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function Write({ thread }: { thread?: string }) {
  const act = useDo();
  const [text, setText] = useState('');
  const [colour, setColour] = useState<Colour>('white');
  const save = () => text.trim() && void act(() => call('/notes', { json: { ...parted(text), thread_id: thread, colour: colour === 'white' ? undefined : colour } })).then(done => done && (setText(''), setColour('white')));
  return (
    <form style={paint(colour)} className="note w-full max-w-[36rem] rounded-xl border shadow-low transition-[background,box-shadow] focus-within:shadow-high" onSubmit={e => (e.preventDefault(), save())}>
      <Area aria-label="A new note" rows={text ? 4 : 1} placeholder="Write something down" value={text} onChange={e => setText(e.target.value)} onKeyDown={e => e.key === 'Enter' && (e.metaKey || e.ctrlKey) && save()}
        className="border-0! resize-none bg-transparent! shadow-none! outline-none!" />
      {text.trim() && <div className="rise flex items-center justify-between px-2 pb-2"><Palette colour={colour} pick={setColour} /><Button type="submit" look="quiet">Keep it</Button></div>}
    </form>
  );
}

const LONG = 420;
function One({ note: n, beside }: { note: Note; beside?: boolean }) {
  const act = useDo();
  const [edit, setEdit] = useState<string>();
  const [all, setAll] = useState(false);
  const change = (json: object) => act(() => call(`/notes/${n.id}`, { method: 'PATCH', json }));
  const colour = colourOf(n);
  const long = n.text.length > LONG || n.text.split('\n').length > 9;
  const quiet = 'flex transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 has-data-[state=open]:opacity-100 pointer-fine:opacity-0';
  return (
    <li style={paint(colour)} className={cn('note group rise mb-3 grid break-inside-avoid gap-2 rounded-xl border px-4 pt-3.5 pb-2 transition-[background,box-shadow] duration-200 hover:shadow-low', colour !== 'white' && 'border-transparent!')}>
      {edit !== undefined ? <>
        <Area autoFocus aria-label={`Change ${n.title}`} rows={Math.min(14, edit.split('\n').length + 2)} value={edit} onChange={e => setEdit(e.target.value)} onKeyDown={e => e.key === 'Escape' && setEdit(undefined)} className="border-0! bg-transparent! p-0! shadow-none! outline-none!" />
        <span className="flex justify-end gap-1"><Button look="quiet" onClick={() => setEdit(undefined)}>Cancel</Button><Button look="quiet" disabled={!edit.trim()} onClick={() => void change(parted(edit)).then(done => done && setEdit(undefined))}>Save</Button></span>
      </> : <>
        <h3 className="font-semibold text-pretty wrap-anywhere">{n.title}</h3>
        {n.text && <div className={cn('answer min-w-0 text-[14.5px]!', long && !all && 'relative max-h-44 overflow-hidden [mask-image:linear-gradient(#000_70%,transparent)]')}><Text>{n.text}</Text></div>}
        <footer className="-mr-2 flex min-h-8 items-center gap-3 text-[12.5px] text-quiet">
          <span className="flex-1">{when(n.updated_at ?? n.created_at)}</span>
          {long && <button className="hover:text-ink" onClick={() => setAll(!all)}>{all ? 'Less' : 'Show all'}</button>}
          <span className={quiet}>
            <Palette colour={colour} pick={c => void change({ colour: c })} />
            {!beside && n.thread_id && <Icon name="Open its chat" className="size-8" onClick={() => toChat(n.thread_id!)}><MessageSquareIcon /></Icon>}
            <Icon name="Change it" className="size-8" onClick={() => setEdit([n.title, n.text].filter(Boolean).join('\n'))}><PencilIcon /></Icon>
            <Sure name="Delete" icon={<Trash2Icon />} go={() => void act(() => call(`/notes/${n.id}`, { method: 'DELETE' }))} />
          </span>
        </footer>
      </>}
    </li>
  );
}
/** As many beside each other as there is room for. */
const Wall = ({ notes, beside }: { notes: Note[]; beside?: boolean }) => <ul className="columns-[16rem] gap-3">{notes.map(n => <One key={n.id} note={n} beside={beside} />)}</ul>;

export function Notes() {
  const { data, error } = useNotes();
  return (
    <Page title="Notes" wide>
      <Write />
      {error ? <Empty>{why(error)}</Empty> : !data ? <Lines /> : <Wall notes={data} />}
    </Page>
  );
}
/** Those of the open chat. */
export function ChatNotes() {
  const thread = useChat(s => s.thread);
  const { data, error } = useQuery({ queryKey: ['notes', thread], enabled: !!thread, queryFn: async () => (await call<{ notes: Note[] }>(`/notes?thread_id=${thread}`)).notes });
  if (!thread) return null;
  return (
    <div className="grid gap-4 px-4 pb-6">
      <Write thread={thread} />
      {error ? <Empty>{why(error)}</Empty> : !data ? <Lines /> : data.length ? <Wall notes={data} beside />
        : <Empty><NotebookPenIcon className="mx-auto mb-3 size-6" />Notes of this chat stand here. Keep an answer or a table with the bookmark under it.</Empty>}
      <Button look="quiet" className="justify-self-center" onClick={() => go({ page: 'notes', panel: null })}>All notes</Button>
    </div>
  );
}
