/* Tells the person that they are needed, wherever they are: a card in the chat, a message over the page, and one of the
   browser's own when they look at something else. */
import { HandIcon } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { call } from '@/lib/api';
import { its, main, theirs, useChat } from '@/lib/chat';
import { useDo, useWaiting, type Waits } from '@/lib/data';
import { useCompanion } from '@/lib/companion';
import { config } from '@/lib/config';
import { go, toChat, usePlace } from '@/lib/nav';
import { Button, Card } from '@/ui';

const hand = (thread: string, to: 'person' | 'agent') => call(`/computer/hand?thread_id=${thread}`, { json: { to } });
/** Takes the computer for them and shows it. */
const take = async (thread: string) => {
  await hand(thread, 'person');
  if (its.useIt.getState().thread === thread) go({ page: 'assistant', panel: 'computer' });
  else if (main.useIt.getState().thread === thread) go({ panel: 'computer' }, { replace: true });
  else toChat(thread, 'computer');
};
/** The site that lets only a person in, while the open chat waits for them. */
export const useWanted = () => {
  const thread = useChat(s => s.thread);
  return useWaiting().data?.find(w => w.kind === 'computer' && w.id === thread);
};

const OFF = 'keystone.quiet';
/** Whether the browser may tell them something while they look elsewhere. */
export const tells = () => 'Notification' in window && Notification.permission === 'granted' && !localStorage.getItem(OFF);
export async function tell(on: boolean) {
  if (!on) return localStorage.setItem(OFF, 'yes');
  localStorage.removeItem(OFF);
  await Notification.requestPermission();
}

const said = (w: Waits) => w.kind === 'computer'
  ? { title: `${w.title} asks for a human`, body: 'Take over the browser, get past it, and give it back.' }
  : { title: `${w.id === its.useIt.getState().thread ? useCompanion.getState().name : w.title} has a question`, body: '' };
/** The conversations that stand on this page now. */
const onPage = (page: string) =>
  [{ chat: main, assistant: its, agents: theirs }[page]?.useIt.getState().thread, page === 'assistant' && main.useIt.getState().thread];

/** Watches what waits for the person, and tells each once: nothing that they have before them. */
export function useAlerts() {
  const { data } = useWaiting();
  const act = useDo();
  const page = usePlace(s => s.page);
  const told = useRef<Set<string>>(undefined);
  useEffect(() => {
    if (!data) return;
    const now = new Map(data.filter(w => w.kind === 'computer' || w.kind === 'chat').map(w => [`${w.kind} ${w.id} ${w.since}`, w]));
    const before = told.current ?? new Set([...now].filter(([, w]) => w.kind === 'chat').map(([key]) => key)); // old questions stand under Needs you
    before.forEach(key => !now.has(key) && toast.dismiss(key));
    const elsewhere = document.hidden || !document.hasFocus(); // another tab, or another program before this one
    for (const [key, w] of now) {
      if (before.has(key)) continue;
      const { title, body } = said(w);
      const come = () => void (w.kind === 'computer' ? act(() => take(w.id)) : toChat(w.id));
      if (!onPage(page).includes(w.id)) toast(title, {
        id: key, duration: w.kind === 'computer' ? Infinity : 6_000,
        action: { label: w.kind === 'computer' ? 'Take over' : 'Open', onClick: come },
        ...(w.kind === 'computer' && { cancel: { label: 'Skip it', onClick: () => void act(() => hand(w.id, 'agent')) } }),
      });
      if (elsewhere && tells()) {
        const note = new Notification(title, { body: [config().name, body].filter(Boolean).join(': '), tag: key });
        note.onclick = () => (window.focus(), come(), note.close());
      }
    }
    told.current = new Set(now.keys());
  }, [data, act, page]);
}

/** In the chat that waits. */
export function Wanted() {
  const wanted = useWanted();
  const act = useDo();
  if (!wanted) return null;
  const { title, body } = said(wanted);
  return (
    <Card role="alert" aria-label={title} className="border-warn/40">
      <p className="grid gap-0.5"><b className="font-semibold">{title}</b><span className="text-quiet">{body} It reads other pages meanwhile.</span></p>
      <p className="flex flex-wrap gap-2">
        <Button look="solid" onClick={() => void act(() => take(wanted.id))}><HandIcon /> Take over</Button>
        <Button look="quiet" onClick={() => void act(() => hand(wanted.id, 'agent'))}>Skip this site</Button>
      </p>
    </Card>
  );
}
