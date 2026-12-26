/* A checked answer, as text with tables, and what it rests on. */
import { CheckIcon, ChevronRightIcon, CopyIcon, SquareIcon, ThumbsDownIcon, ThumbsUpIcon, Volume2Icon } from 'lucide-react';
import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Markdown from 'react-markdown';
import gfm from 'remark-gfm';
import { call, send } from '@/lib/api';
import { useChat } from '@/lib/chat';
import { useCan, useDo, useParts, useRatings, useSpeaks } from '@/lib/data';
import { cn, words } from '@/lib/format';
import { split } from '@/lib/split';
import { Button, Field, Icon } from '@/ui';

/** A name of a column as it comes from code reads as words. */
const plain = (children: ReactNode) =>
  typeof children === 'string' && /^[a-z0-9]+(_[a-z0-9]+)*$/.test(children) ? words(children) : children;
/** Figures, dates and single words stay on one line. */
const SHORT = /^(\S+|[-−+]?[£$€]?[\d.,]+ \S{1,4}|\d{1,2} \w{3} \d{4}.{0,10})$/;

const Text = memo(function Text({ children }: { children: string }) {
  return (
    <Markdown
      remarkPlugins={[gfm]}
      components={{
        a: ({ href, children }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>,
        img: ({ alt }) => <span className="text-quiet">{alt}</span>,
        table: ({ children }) => (
          <div className="overflow-x-auto rounded-xl border">
            <table className="nums w-full border-collapse text-[14px]">{children}</table>
          </div>
        ),
        th: ({ children }) => <th className="border-b bg-side px-3 py-2 text-left text-[13px] font-semibold whitespace-nowrap">{plain(children)}</th>,
        td: ({ children }) => (
          <td className={cn('border-b border-line/60 px-3 py-2 align-top', typeof children === 'string' && SHORT.test(children) && 'whitespace-nowrap')}>
            {children}
          </td>
        ),
      }}
    >
      {children}
    </Markdown>
  );
});

/** `id`: the message it is, so that it can be rated and read aloud. */
export function Answer({ text, id, children }: { text: string; id?: string; children?: ReactNode }) {
  const { main, aside, missing, of } = useMemo(() => split(text), [text]);
  const [open, setOpen] = useState(false);
  return (
    <div className="grid grid-cols-1 gap-3">
      <div className="answer"><Text>{main}</Text></div>
      {missing && <div className="answer text-[14px]!"><Text>{missing}</Text></div>}
      {children}
      <div className="-ml-2 flex flex-wrap items-center gap-x-1 text-[13px] text-quiet">
        <Copy text={text} />
        {id && <Aloud id={id} />}
        {id && <Rate id={id} />}
        {of && <span className="px-1.5">Figures as of {of}</span>}
        {aside && (
          <button aria-expanded={open} onClick={() => setOpen(!open)} className="flex h-8 items-center gap-1 rounded-full px-2.5 hover:bg-soft hover:text-ink">
            What to know about it <ChevronRightIcon className={cn('size-3.5 transition-transform', open && 'rotate-90')} />
          </button>
        )}
      </div>
      {open && <div className="answer rise border-l-2 pl-4 text-[14px]! text-quiet"><Text>{aside}</Text></div>}
    </div>
  );
}

function Aloud({ id }: { id: string }) {
  const thread = useChat(s => s.thread);
  const has = useParts();
  const speaks = useSpeaks(has('voice'));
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
    const said = await act(async () => (await send(`/threads/${thread}/messages/${id}/speech?short=true`)).blob());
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
