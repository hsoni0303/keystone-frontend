/* What happened while the person looked elsewhere: a bell, and under it the list. What waits for them stands under Needs you. */
import { BellIcon, CheckIcon, TriangleAlertIcon } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { call } from '@/lib/api';
import { useCan, useDo } from '@/lib/data';
import { cn, when } from '@/lib/format';
import { go, toChat, usePlace } from '@/lib/nav';
import { Badge, Button, Empty, Icon, Lines, Under } from '@/ui';

interface Notice {
  id: string;
  kind: 'chat' | 'request' | 'todo' | 'standing' | 'brief';
  what: string;
  title: string;
  text: string;
  thread_id: string | null;
  at: string;
  seen_at: string | null;
}
const SAYS: Record<string, string> = {
  finished: 'The answer is there', failed: 'Could not be answered', answer: 'Waits for your answer', decide: 'Waits for your decision', approved: 'Was approved',
  sent_back: 'Was sent back to you', done: 'Is done', accept: 'Suggested for your list', check: 'Look at what came of it', news: 'Found something new', question: 'Waits for your answer',
  trouble: 'Could not do its work', paused: 'Stopped, and waits for you', brief: 'Your morning brief', remind: 'Still waits for your decision', outcome: 'Has an outcome',
};
const PLACE: Record<Notice['kind'], string> = { chat: 'needs', request: 'requests', todo: 'todos', standing: 'jobs', brief: 'away' };

const useNotices = (on: boolean) =>
  useQuery({ queryKey: ['notices'], queryFn: async () => (await call<{ notices: Notice[] }>('/notices')).notices, enabled: on, refetchInterval: 15_000 });
/** The chats that have something new, until they are opened. */
export function useNews() {
  const on = useCan()('notices');
  const { data = [] } = useNotices(on);
  const { chat } = usePlace();
  const mark = useDo();
  const here = data.filter(n => !n.seen_at && n.thread_id === chat).map(n => n.id).join();
  useEffect(() => void (here && mark(() => call('/notices/seen', { json: { ids: here.split(',') } }))), [here]); // eslint-disable-line react-hooks/exhaustive-deps
  return (id: string) => id !== chat && data.some(n => !n.seen_at && n.thread_id === id);
}

export function Bell({ className }: { className?: string }) {
  const on = useCan()('notices');
  const act = useDo();
  const { data } = useNotices(on);
  const [open, setOpen] = useState(false);
  if (!on) return null;
  const fresh = data?.filter(n => !n.seen_at) ?? [];
  const to = (n: Notice) => {
    setOpen(false);
    void act(() => call('/notices/seen', { json: { ids: [n.id] } }));
    if (n.thread_id) toChat(n.thread_id);
    else go({ page: PLACE[n.kind], panel: null });
  };
  return (
    <Under name="What happened" align="start" open={open} set={setOpen} className="p-0" say={
      <Icon name="What happened" className={cn('relative', className)}><BellIcon /><Badge n={fresh.length} className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-1 text-[11px]" /></Icon>
    }>
      <header className="sticky top-0 z-10 flex h-12 items-center border-b bg-card pr-2 pl-4"><h2 className="flex-1 font-semibold">What happened</h2>
        {fresh.length > 0 && <Button small look="quiet" onClick={() => void act(() => call('/notices/seen', { method: 'POST' }))}><CheckIcon /> All seen</Button>}</header>
      {!data ? <Lines /> : !data.length ? <Empty>No news.</Empty> : (
        <ul className="p-1.5">{data.slice(0, 30).map(n => (
          <li key={n.id}><button onClick={() => to(n)} className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-soft">
            <i aria-label={n.seen_at ? undefined : 'New'} className={cn('mt-2 size-2 shrink-0 rounded-full', !n.seen_at && 'bg-accent')} />
            <span className="grid min-w-0 flex-1"><span className={cn('truncate', !n.seen_at && 'font-medium')}>{n.title}</span>
              <span className="flex items-center gap-1.5 text-[12.5px] text-quiet">{/failed|trouble/.test(n.what) && <TriangleAlertIcon className="size-3.5 text-warn" />}{SAYS[n.what] ?? n.text.split('\n')[0]}</span></span>
            <span className="nums shrink-0 pt-0.5 text-[12.5px] text-quiet">{when(n.at)}</span>
          </button></li>
        ))}</ul>
      )}
    </Under>
  );
}
