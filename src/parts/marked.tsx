/* Words of an answer that the person marks: a bar comes up beside them, to ask about them, keep or copy them. */
import { BookmarkIcon, CopyIcon, MessageSquareQuoteIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useChat, useRoom } from '@/lib/chat';
import { useDo, useParts } from '@/lib/data';
import { Button } from '@/ui';
import { keepNote } from './notes';

export function Marked() {
  const { useWords } = useRoom();
  const thread = useChat(s => s.thread);
  const has = useParts();
  const act = useDo();
  const [at, setAt] = useState<{ text: string; x: number; y: number }>();
  useEffect(() => {
    const look = () => {
      const now = getSelection();
      const text = now?.toString().trim();
      const on = now?.anchorNode?.parentElement?.closest('[data-turn] .answer');
      if (!text || !on || now!.isCollapsed) return setAt(undefined);
      const box = now!.getRangeAt(0).getBoundingClientRect();
      setAt({ text: text.slice(0, 3000), x: box.left + box.width / 2, y: box.top });
    };
    const gone = () => getSelection()?.isCollapsed !== false && setAt(undefined);
    const away = () => setAt(undefined);
    const later = () => setTimeout(look); // the browser sets it after the click
    document.addEventListener('pointerup', later);
    document.addEventListener('keyup', later);
    document.addEventListener('selectionchange', gone);
    document.addEventListener('scroll', away, true);
    return () => {
      document.removeEventListener('pointerup', later);
      document.removeEventListener('keyup', later);
      document.removeEventListener('selectionchange', gone);
      document.removeEventListener('scroll', away, true);
    };
  }, []);
  if (!at) return null;
  const done = () => (getSelection()?.removeAllRanges(), setAt(undefined));
  return (
    <div role="toolbar" aria-label="With the marked words" onPointerDown={e => e.preventDefault()} style={{ left: `clamp(9rem, ${at.x}px, calc(100vw - 9rem))`, top: Math.max(8, at.y - 46) }}
      className="ks-over rise fixed z-40 flex -translate-x-1/2 gap-0.5 rounded-full border bg-card p-1 shadow-high">
      <Button small look="quiet" onClick={() => (useWords.setState({ quote: at.text }), done())}><MessageSquareQuoteIcon /> Ask</Button>
      {has('notes') && <Button small look="quiet" onClick={() => void act(() => keepNote(thread, at.text.split('\n')[0], at.text), 'It is in your notes.').then(done)}><BookmarkIcon /> Keep</Button>}
      <Button small look="quiet" onClick={() => void navigator.clipboard.writeText(at.text).then(() => (toast('Copied.'), done()))}><CopyIcon /> Copy</Button>
    </div>
  );
}
