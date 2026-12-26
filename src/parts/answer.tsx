/* A checked answer, as text with tables, and what it rests on. */
import { BookmarkIcon, CheckIcon, ChevronRightIcon, CopyIcon, DownloadIcon, EllipsisIcon, FilePenIcon, FlagIcon, PanelRightIcon, SquareIcon, ThumbsDownIcon, ThumbsUpIcon, Volume2Icon } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { call, send } from '@/lib/api';
import { newPage, show, useBoard, useHasBoard } from '@/lib/board';
import { useChat } from '@/lib/chat';
import { saveAs, useCan, useDo, useParts, useRatings, useSpeech } from '@/lib/data';
import type { MadeFile } from '@/lib/run';
import { toast } from 'sonner';
import { voice } from '@/lib/call';
import { cn } from '@/lib/format';
import { split } from '@/lib/split';
import { tables, without } from '@/lib/tables';
import { Button, Field, Icon, Menu, type Choice } from '@/ui';
import { Made } from './files';
import { Text } from './text';

/** `id`: the message it is, so that it can be rated and read aloud. */
export function Answer({ text, id, bubble, foot, again, more = [], children, question, made = [] }: { text: string; id?: string; /** What was asked: then its longer tables stand on the board of the chat, where there is one. */ question?: string; made?: MadeFile[]; /** To have it answered once more. */ again?: ReactNode; more?: Choice[]; /** It is said in a conversation. */ bubble?: boolean; foot?: ReactNode; children?: ReactNode }) {
  const { main, aside, missing, doubt, of } = useMemo(() => split(text), [text]);
  const [open, setOpen] = useState(false);
  const has = useHasBoard();
  const board = useBoard(s => s.there) && has && !!question;
  const [said, there] = useMemo(() => (board ? [without(main), tables(main, 'Details').filter(t => t.beside)] : [main, []]), [board, main]);
  return (
    <div className="group/answer grid grid-cols-1 gap-3">
      {made.filter(m => m.in_chat).map(m => <Made key={m.id} made={m} />)}
      <div className={cn('grid grid-cols-1 gap-3', bubble && 'rise justify-self-start rounded-2xl rounded-bl-lg bg-soft px-4.5 py-3')}>
        {said && <div className="answer"><Text>{said}</Text></div>}
        {missing && <div className="answer text-[13px]! text-quiet"><Text>{bubble ? missing.replace(/^\*\*.+\*\*$/gm, '').replace(/^- (.+)\n?/gm, '$1\n\n').trim() : missing}</Text></div>}
      </div>
      {children}
      {made.filter(m => !m.in_chat).map(m => <Made key={m.id} made={m} />)}
      {there.length > 0 && <OnBoard question={question!} of={there.map(t => t.title)} />}
      <div className={cn('flex flex-wrap items-center gap-x-1 text-[12.5px] text-quiet', bubble ? '-mt-2 pl-2 transition-opacity [@media(hover:hover)]:opacity-0 group-hover/answer:opacity-100 focus-within:opacity-100' : '-ml-2')}>
        {foot}
        <Copy text={text} />
        {id && <Keep id={id} />}
        {id && <Aloud id={id} />}
        {id && <Rate id={id} />}
        {again}
        {id && <More text={main} id={id} more={more} />}
        {of && !bubble && /\d/.test(main) && <span className="px-1.5">Figures as of {of}</span>}
        {(aside || doubt) && (
          <button aria-expanded={open} onClick={() => setOpen(!open)} className="flex h-8 items-center gap-1 rounded-full px-2.5 hover:bg-soft hover:text-ink">
            {doubt ? 'Not fully checked' : 'What to know about it'} <ChevronRightIcon className={cn('size-3.5 transition-transform', open && 'rotate-90')} />
          </button>
        )}
      </div>
      {open && <div className="answer rise border-l-2 pl-4 text-[13px]! text-quiet"><Text>{[doubt, aside].filter(Boolean).join('\n\n')}</Text></div>}
    </div>
  );
}

/** What of the answer stands on the board. */
const OnBoard = ({ question, of }: { question: string; of: string[] }) => (
  <button onClick={() => show(`at:${question}`)} className="rise group/on flex max-w-full items-center gap-2.5 justify-self-start rounded-xl border bg-card py-2 pr-3.5 pl-3 text-left text-[12.5px] transition hover:-translate-y-px hover:border-accent/50 hover:shadow-low">
    <PanelRightIcon className="size-4 shrink-0 text-accent" /><span className="shrink-0 font-medium">On the Board</span><span className="min-w-0 truncate text-quiet">{of.join(', ')}</span>
  </button>
);

/** Keeps the answer as a note, with what it rests on. */
function Keep({ id }: { id: string }) {
  const thread = useChat(s => s.thread);
  const has = useParts();
  const act = useDo();
  const [kept, setKept] = useState(false);
  if (!thread || !has('notes')) return null;
  return <Icon name="Keep as a note" aria-pressed={kept} className="size-8 aria-pressed:text-accent" onClick={() => void act(() => call(`/threads/${thread}/messages/${id}/note`, { method: 'POST' }), 'It is in your notes.').then(done => done && setKept(true))}><BookmarkIcon className={cn(kept && 'fill-current')} /></Icon>;
}

/** What is done less often with an answer. */
function More({ text, id, more }: { text: string; id: string; more: Choice[] }) {
  const thread = useChat(s => s.thread);
  const has = useParts();
  const board = useHasBoard();
  const rated = useCan()('feedback');
  const act = useDo();
  const name = text.replace(/[#*_`|]/g, '').trim().split(/[\n.:]/)[0].split(' ').slice(0, 7).join(' ');
  const report = async () => {
    const said = await act(() => call<{ code: string }>(`/threads/${thread}/answers/${id}/problem`, { method: 'POST' }));
    if (said) toast(`Reported. Whoever helps you finds it by ${said.code}.`, { duration: 20_000 });
  };
  const choices: Choice[] = [
    ...more,
    ...(board && has('folder') ? [{ say: <><FilePenIcon /> Go on with it as a page</>, go: () => void act(() => newPage(name, `${text}\n`, thread!)) }] : []),
    { say: <><DownloadIcon /> Download as text</>, go: () => saveAs(new Blob([text], { type: 'text/markdown' }), `${name || 'Answer'}.md`) },
    ...(rated ? [{ say: <><FlagIcon /> Report a problem</>, go: () => void report() }] : []),
  ];
  return <Menu align="start" choices={choices}><Icon name="More" className="size-8"><EllipsisIcon /></Icon></Menu>;
}

function Aloud({ id }: { id: string }) {
  const thread = useChat(s => s.thread);
  const has = useParts();
  const speaks = useSpeech(has('voice'))?.speaks;
  const act = useDo();
  const [on, setOn] = useState(false);
  const sound = useRef<HTMLAudioElement>(null);
  const quiet = () => {
    sound.current?.pause();
    if (sound.current) URL.revokeObjectURL(sound.current.src);
    sound.current = null;
    setOn(false);
  };
  useEffect(() => () => sound.current?.pause(), []);
  if (!speaks) return null;
  const read = async () => {
    setOn(true);
    const said = await act(async () => (await send(`/threads/${thread}/messages/${id}/speech?short=true${voice() ? `&voice=${encodeURIComponent(voice()!)}` : ''}`)).blob());
    if (!said) return setOn(false);
    sound.current = new Audio(URL.createObjectURL(said));
    sound.current.onended = quiet;
    void sound.current.play().catch(quiet);
  };
  return (
    <Icon name={on ? 'Stop reading' : 'Read it aloud'} className="size-8" onClick={() => (on ? quiet() : void read())}>
      {on ? <SquareIcon /> : <Volume2Icon />}
    </Icon>
  );
}

/** What the person thinks of it. With a thumb down they can say what is wrong. */
function Rate({ id }: { id: string }) {
  const thread = useChat(s => s.thread);
  const on = useCan()('feedback');
  const act = useDo();
  const said = useRatings(thread, on)?.get(id);
  const [chosen, setChosen] = useState<'up' | 'down' | null>();
  const [note, setNote] = useState<string>();
  if (!on) return null;
  const kept = said?.find(s => s.name === 'rating')?.value; // 1 or 0
  const now = chosen !== undefined ? chosen : kept === undefined ? null : kept ? 'up' : 'down';
  const path = `/threads/${thread}/answers/${id}/feedback`;
  const rate = (rating: 'up' | 'down', more?: string) => {
    const back = now === rating && more === undefined;
    setChosen(back ? null : rating);
    setNote(rating === 'down' && !back && more === undefined ? '' : undefined);
    void act(() => (back ? call(path, { method: 'DELETE' }) : call(path, { method: 'PUT', json: { rating, ...(more && { note: more }) } })), more ? 'Thank you.' : undefined);
  };
  return (
    <>
      <Icon name="Good answer" aria-pressed={now === 'up'} className={cn('size-8', now === 'up' && 'text-accent')} onClick={() => rate('up')}><ThumbsUpIcon /></Icon>
      <Icon name="Bad answer" aria-pressed={now === 'down'} className={cn('size-8', now === 'down' && 'text-warn')} onClick={() => rate('down')}><ThumbsDownIcon /></Icon>
      {note !== undefined && (
        <form className="rise order-last flex w-full gap-2 py-1.5 pl-2" onSubmit={e => (e.preventDefault(), rate('down', note.trim()))}>
          <Field autoFocus aria-label="What is wrong with it?" placeholder="What is wrong with it? (optional)" value={note} onChange={e => setNote(e.target.value)} />
          <Button type="submit" className="h-10" disabled={!note.trim()}>Send</Button>
        </form>
      )}
    </>
  );
}

function Copy({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <Icon
      name="Copy"
      className="size-8"
      onClick={() => void navigator.clipboard.writeText(text).then(() => {
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      })}
    >
      {done ? <CheckIcon /> : <CopyIcon />}
    </Icon>
  );
}
