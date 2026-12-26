/* The agent's computer, live. The person can watch it, take it over, and give it back. */
import { HandIcon, MonitorIcon, MonitorOffIcon, Trash2Icon } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { call, why } from '@/lib/api';
import { useChat } from '@/lib/chat';
import { config } from '@/lib/config';
import { useDo } from '@/lib/data';
import { cn } from '@/lib/format';
import { Button, Empty, Lines, Page, Sure } from '@/ui';

interface State {
  running: boolean;
  hand: 'agent' | 'person';
  shows: boolean;
}

export function Computer() {
  const thread = useChat(s => s.thread);
  const at = thread ? `?thread_id=${thread}` : '';
  const act = useDo();
  const { data, error } = useQuery({
    queryKey: ['computer', thread], queryFn: () => call<State>(`/computer${at}`), refetchInterval: 3_000,
  });
  if (error) return <Empty>{why(error)}</Empty>;
  if (!data) return <Lines />;
  const mine = data.hand === 'person';
  const hand = (to: State['hand']) => act(() => call(`/computer/hand${at}`, { json: { to } }));
  return (
    <div className="grid content-start gap-3 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <p role="status" className="mr-auto flex items-center gap-2">
          <i className={cn('size-2.5 rounded-full bg-line', data.running && 'bg-accent', mine && 'bg-warn')} />
          {!data.running ? 'Switched off' : mine ? 'You have it. The agent waits.' : 'The agent has it. You are watching.'}
        </p>
        {mine
          ? <Button look="accent" onClick={() => void hand('agent')}>Give it back</Button>
          : <Button onClick={() => void hand('person')}><HandIcon /> {data.running ? 'Take over' : 'Switch it on'}</Button>}
        {data.running && (
          <Sure name="Take the computer away" icon={<Trash2Icon />} say="Delete its files and sign-ins?" go={() => void act(() => call(`/computer${at}`, { method: 'DELETE' }))} />
        )}
      </div>
      {data.running ? <Screen key={thread} at={at} mine={mine} /> : (
        <div className="grid aspect-[16/10] place-items-center rounded-2xl border bg-side text-quiet"><MonitorOffIcon className="size-7" /></div>
      )}
    </div>
  );
}

/** The live screen (VNC over a web socket that opens once). */
function Screen({ at, mine }: { at: string; mine: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const line = useRef<{ viewOnly: boolean; disconnect(): void; focus(): void } | null>(null);
  const [state, setState] = useState<'opens' | 'on' | 'off'>('opens');
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let gone = false;
    setState('opens');
    void (async () => {
      const [{ default: RFB }, { path }] = await Promise.all([import('@novnc/novnc'), call<{ path: string }>(`/computer/view${at}`, { method: 'POST' })]);
      if (gone || !box.current) return;
      const rfb = new RFB(box.current, (config().server || location.origin).replace(/^http/, 'ws') + path);
      rfb.scaleViewport = true;
      rfb.background = 'transparent';
      rfb.addEventListener('connect', () => !gone && setState('on'));
      rfb.addEventListener('disconnect', () => !gone && setState('off'));
      line.current = rfb;
    })().catch(() => !gone && setState('off'));
    return () => {
      gone = true;
      line.current?.disconnect();
      line.current = null;
    };
  }, [at, tries]);
  useEffect(() => {
    if (!line.current) return;
    line.current.viewOnly = !mine;
    if (mine) line.current.focus();
  }, [mine, state]);
  return (
    <div className={cn('relative aspect-[16/10] overflow-hidden rounded-2xl border bg-side', mine && 'outline-2 outline-offset-2 outline-accent')}>
      <div ref={box} aria-label="The computer’s screen" className="absolute inset-0" />
      {state !== 'on' && (
        <div className="absolute inset-0 grid place-content-center justify-items-center gap-3 bg-side text-quiet">
          {state === 'opens' ? <><MonitorIcon className="busy size-7" /> Opening the screen</>
            : <>The picture was lost.<Button small onClick={() => setTries(tries + 1)}>Show it again</Button></>}
        </div>
      )}
    </div>
  );
}

export const ComputerPage = () => (
  <Page title="Computer" say="Its browser and files are still there next week. What you sign in to stays signed in, until you take the computer away.">
    <div className="-mx-4"><Computer /></div>
  </Page>
);
