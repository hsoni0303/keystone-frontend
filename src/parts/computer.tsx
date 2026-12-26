/* The agent's computer, live. The person can watch it, take it over, and give it back. */
import { HandIcon, Maximize2Icon, MonitorIcon, MonitorOffIcon, TerminalIcon, Trash2Icon } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { call, send, why } from '@/lib/api';
import { useChat } from '@/lib/chat';
import { config } from '@/lib/config';
import { useDot } from '@/lib/companion';
import { useCan, useComputer, useDo, useParts, type ComputerState } from '@/lib/data';
import { ASSISTANT, useFace } from '@/lib/face';
import { cn } from '@/lib/format';
import { Button, Empty, Icon, Lines, Pills, Sure } from '@/ui';
import { useWanted } from './alerts';
import { FolderFiles } from './folder';

/** Beside a chat: the live screen, the files that are shared with it, and the commands that were run. */
export function Computer({ of }: { /** The chat whose page is shown; none: the open one. */ of?: string }) {
  const has = useParts();
  const can = useCan();
  const [view, setView] = useState('screen');
  const views: [string, string][] = [['screen', 'Screen'], ...(has('folder') ? [['folder', 'Files'] as [string, string]] : []), ...(can('terminal') ? [['commands', 'Terminal'] as [string, string]] : [])];
  return (
    <div className="grid grid-cols-1 content-start gap-4 px-4 pt-1 pb-6">
      {views.length > 1 && <Pills name="Parts of the computer" of={views} value={view} go={setView} />}
      {view === 'folder' ? <FolderFiles /> : view === 'commands' ? <Commands /> : <Live of={of} terminal={can('terminal') ? () => setView('commands') : undefined} />}
    </div>
  );
}

function Commands() {
  const runs = useChat(s => s.runs);
  const all = Object.values(runs).flatMap(r => r.steps).filter(s => s.tool === 'terminal');
  if (!all.length) return <Empty>No commands yet.</Empty>;
  return (
    <ol className="grid gap-2">
      {all.map(s => (
        <li key={s.id} className="flex items-start gap-3 rounded-lg bg-soft px-3.5 py-2.5 font-mono text-[12.5px]">
          <span className={cn('text-accent', s.ok === undefined && 'busy', s.ok === false && 'text-warn')}>$</span><span className="wrap-anywhere whitespace-pre-wrap">{String(s.args.command ?? '')}</span>
        </li>
      ))}
    </ol>
  );
}

function Live({ of, terminal }: { of?: string; terminal?: () => void }) {
  const open = useChat(s => s.thread);
  const thread = of ?? open;
  const at = thread ? `?thread_id=${thread}` : '';
  const act = useDo();
  const face = useFace();
  const its = face.of === ASSISTANT && face.name;
  const dot = useDot();
  const wanted = useWanted();
  const last = useChat(s => (s.live ? s.runs[s.live.question]?.computer : undefined));
  const works = !!last;
  const { data, error } = useComputer(thread);
  if (error) return <Empty>{why(error)}</Empty>;
  if (!data) return <Lines />;
  const mine = data.hand === 'person';
  const needs = !mine && wanted;
  const hand = (to: ComputerState['hand']) => act(() => call(`/computer/hand${at}`, { json: { to } }));
  if (!data.running)
    return (
      <div className="grid min-h-72 place-content-center justify-items-center gap-2 rounded-xl border border-dashed p-6 text-center">
        <MonitorOffIcon className="size-7 text-quiet" />
        <p className="font-medium">The computer is switched off</p>
        <p className="max-w-xs text-pretty text-quiet">It comes on when a bot needs a website.</p>
        <Button className="mt-2" onClick={() => void hand('person')}>Switch it on</Button>
      </div>
    );
  return (
    <div className="grid gap-3">
      <div className={cn(its && 'rounded-2xl bg-(--dot) p-2.5')} style={dot}>{data.shows ? <Screen key={thread} at={at} mine={mine} /> : (
        <div className="grid aspect-[16/10] place-content-center justify-items-center gap-2 rounded-xl border border-dashed bg-soft/50 p-6 text-center">
          {works ? <TerminalIcon className="busy size-7 text-accent" /> : <MonitorIcon className="size-7 text-quiet" />}
          <p className="font-medium">{works ? 'At work in the terminal' : 'No page is open'}</p>
          <p className="line-clamp-2 max-w-xs font-mono text-[12.5px] wrap-anywhere text-quiet empty:hidden">{works && last.did}</p>
          {terminal && works && <Button small className="mt-1" onClick={terminal}>See what it runs</Button>}
        </div>
      )}</div>
      <div className="flex flex-wrap items-center gap-2">
        <p role="status" className="mr-auto min-w-0 flex-1 basis-44">
          <span className="flex items-center gap-2 font-medium"><i className={cn('size-2 rounded-full bg-accent', (mine || needs) && 'bg-warn', works && !mine && 'busy')} />{mine ? 'You have it' : needs ? `${needs.title} asks for a human` : its ? `${its} has control` : works ? 'A bot is using it' : 'Ready for the bots'}</span>
          <span className="block text-[12.5px] text-pretty text-quiet">{mine ? 'The bots wait, and see nothing of what you do.' : needs ? 'Take over, get past it, and give it back.' : data.shows ? 'You are watching. Sign-ins and files stay for next time.' : 'The browser opens when a bot needs a page, or when you take over.'}</span>
        </p>
        {mine
          ? <Button look="solid" onClick={() => void hand('agent')}>Give it back</Button>
          : <Button look={needs ? 'solid' : 'line'} onClick={() => void hand('person')}><HandIcon /> Take over</Button>}
        <Sure name="Take the computer away" icon={<Trash2Icon />} say="Delete its files and sign-ins?" go={() => void act(() => call(`/computer${at}`, { method: 'DELETE' }))} />
      </div>
    </div>
  );
}

/** The page a chat has open on the shared computer, as a picture that is taken anew every few seconds. */
export function Glance({ thread, name, className }: { thread: string; name: string; className?: string }) {
  const { data } = useQuery({
    queryKey: ['glance', thread], refetchInterval: 2_500, gcTime: 0, retry: false,
    queryFn: async () => {
      const picture = await (await send(`/computer/desk?thread_id=${thread}`)).blob();
      return new Promise<string>((done, failed) => {
        const read = new FileReader();
        read.onload = () => done(read.result as string);
        read.onerror = failed;
        read.readAsDataURL(picture);
      });
    },
  });
  return <span className={cn('block aspect-[16/10] overflow-hidden rounded-xl border bg-side', className)}>{data ? <img src={data} alt={`What ${name} has open`} className="size-full object-cover object-top" /> : <MonitorIcon className="busy m-auto mt-[22%] size-6 text-quiet" />}</span>;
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
    <div className={cn('group relative aspect-[16/10] overflow-hidden rounded-xl border bg-side', mine && 'outline-2 outline-offset-2 outline-accent')}>
      <div ref={box} aria-label="The computer’s screen" className="absolute inset-0" />
      {state === 'on' && <Icon name="Fill the whole screen" look="line" className="absolute top-2 right-2 opacity-0 shadow-sm group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100" onClick={() => void box.current?.requestFullscreen()}><Maximize2Icon /></Icon>}
      {state !== 'on' && (
        <div className="absolute inset-0 grid place-content-center justify-items-center gap-3 bg-side text-quiet">
          {state === 'opens' ? <><MonitorIcon className="busy size-7" /> Opening the screen</>
            : <>The picture was lost.<Button small onClick={() => setTries(tries + 1)}>Show it again</Button></>}
        </div>
      )}
    </div>
  );
}
