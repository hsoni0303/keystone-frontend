/* Short questions of the page itself, in a window over it: a name, or whether something may go for good. */
import { useEffect, useRef, useState } from 'react';
import { create } from 'zustand';
import { Button, Field } from '.';

interface Asked {
  title: string;
  say?: string;
  /** What stands in the line to begin with; none: there is nothing to write. */
  value?: string;
  /** What the button does, in a word. */
  yes: string;
  bad?: boolean;
  answer: (said: string | null) => void;
}
const useAsked = create<{ now: Asked | null }>(() => ({ now: null }));
const put = (ask: Omit<Asked, 'answer'>) => new Promise<string | null>(answer => useAsked.setState({ now: { ...ask, answer } }));

/** A line of text; null: they thought better of it. */
export const askFor = async (title: string, value = '', yes = 'Save') => (await put({ title, value, yes }))?.trim() || null;
/** Whether something may go for good. */
export const sure = async (title: string, say: string, yes = 'Delete') => (await put({ title, say, yes, bad: true })) !== null;

/** Stands once in the page. */
export function Asks() {
  const now = useAsked(s => s.now);
  const box = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState('');
  useEffect(() => {
    if (!now) return;
    setText(now.value ?? '');
    box.current?.showModal();
  }, [now]);
  if (!now) return null;
  const over = (said: string | null) => (useAsked.setState({ now: null }), now.answer(said));
  return (
    <dialog ref={box} aria-label={now.title} onClose={() => over(null)} onClick={e => e.target === e.currentTarget && over(null)}
      className="ks rise m-auto w-[min(26rem,92vw)] rounded-xl border bg-ground p-0 shadow-high backdrop:bg-black/40">
      <form className="grid gap-4 p-5" onSubmit={e => (e.preventDefault(), over(text))}>
        <h2 className="text-[17px] font-semibold text-pretty">{now.title}</h2>
        {now.say && <p className="text-pretty text-quiet">{now.say}</p>}
        {now.value !== undefined && <Field autoFocus aria-label={now.title} value={text} onChange={e => setText(e.target.value)} onFocus={e => e.target.select()} />}
        <span className="flex justify-end gap-2">
          <Button autoFocus={now.bad} onClick={() => over(null)}>Cancel</Button>
          <Button type="submit" look={now.bad ? 'bad' : 'solid'} disabled={now.value !== undefined && !text.trim()}>{now.yes}</Button>
        </span>
      </form>
    </dialog>
  );
}
