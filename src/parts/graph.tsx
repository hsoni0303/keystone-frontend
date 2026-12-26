/* The picture of who worked on a question, live, and played again afterwards. */
import {
  AlarmClockIcon, CalculatorIcon, DatabaseIcon, FileTextIcon, GlobeIcon, MonitorIcon, NotebookPenIcon, RotateCwIcon, ScanSearchIcon, SquareIcon, type LucideIcon,
} from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { cn, count, lasted } from '@/lib/format';
import { framesOf, graphOf, layoutOf, signalsOf, type Graph as Picture, type Kind, type Layout, type Node, type Signal, type Size, type State } from '@/lib/graph';
import type { Run } from '@/lib/run';
import { Button } from '@/ui';
import { Figure, type Mood } from '@/ui/figure';
import './graph.css';

const KINDS: Record<Kind, { Icon: LucideIcon; colour: number }> = {
  data: { Icon: DatabaseIcon, colour: 0 }, web: { Icon: GlobeIcon, colour: 3 }, computer: { Icon: MonitorIcon, colour: 4 }, sums: { Icon: CalculatorIcon, colour: 5 }, held: { Icon: ScanSearchIcon, colour: 5 },
  files: { Icon: FileTextIcon, colour: 1 }, notes: { Icon: NotebookPenIcon, colour: 2 }, plans: { Icon: AlarmClockIcon, colour: 2 },
};
const SAYS: Record<State, string> = { working: 'at work', waiting: 'waits', done: 'done', failed: 'no result' };
const moodOf = (n: Node): Mood => (n.state === 'working' ? (n.busy ? 'working' : 'thinking') : n.state === 'waiting' ? 'idle' : n.state === 'failed' ? 'blocked' : 'done');

/** Plays the recorded times again, faster. `at`: the moment shown; undefined when it does not play. */
function useReplay(run: Run) {
  const [step, setStep] = useState<{ n: number; begun: number }>();
  const frames = useMemo(() => framesOf(run), [run]);
  useEffect(() => {
    if (!step) return;
    const next = frames[step.n + 1];
    const timer = setTimeout(() => setStep(next && { ...step, n: step.n + 1 }), next ? Math.max(0, step.begun + next.show - performance.now()) : 0);
    return () => clearTimeout(timer);
  }, [step, frames]);
  return { at: step && frames[step.n]?.at, play: () => setStep({ n: 0, begun: performance.now() }), stop: () => setStep(undefined) };
}

/** The width there is and the sizes of the nodes, before anything is painted. */
function useSizes(box: RefObject<HTMLDivElement | null>, keys: string) {
  const [sizes, setSizes] = useState<Record<string, Size>>({});
  useLayoutEffect(() => {
    const all = () => [box.current!, ...box.current!.querySelectorAll<HTMLElement>('[data-node]')];
    const measure = () => {
      const now = Object.fromEntries(all().map(e => [e.dataset.node ?? '', { width: e.offsetWidth, height: e.dataset.node ? e.offsetHeight : 0 }]));
      setSizes(was => (JSON.stringify(was) === JSON.stringify(now) ? was : now));
    };
    measure();
    const seen = new ResizeObserver(measure);
    all().forEach(e => seen.observe(e));
    return () => seen.disconnect();
  }, [box, keys]);
  return sizes;
}

const GLIDE: KeyframeAnimationOptions = { duration: 480, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' };
const place = ({ x, y }: { x: number; y: number }) => `translate(${x}px, ${y}px)`;
/** More at once than this were not seen as they happened, such as after a reload. */
const MOST = 24;

/** What is new comes in, what has another place glides there, and signals run along the lines. */
function useMotion(box: RefObject<HTMLDivElement | null>, picture: Picture, layout: Layout | null, signals: Signal[]) {
  const last = useRef<{ nodes: Layout['nodes']; there: Set<string>; signals: Set<string> }>(null);
  useLayoutEffect(() => {
    const root = box.current;
    if (!root || !layout) return;
    const was = last.current;
    last.current = { nodes: layout.nodes, there: new Set(picture.nodes.map(n => n.key)), signals: new Set(signals.map(s => s.id)) };
    if (!was || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (const { key } of picture.nodes) {
      const node = root.querySelector<HTMLElement>(`[data-node="${CSS.escape(key)}"]`);
      const [then, now] = [was.nodes[key], layout.nodes[key]];
      if (!was.there.has(key)) node?.firstElementChild!.animate([{ opacity: 0, transform: 'scale(0.7)' }, {}], { ...GLIDE, fill: 'backwards' });
      else if (then && (then.x !== now.x || then.y !== now.y)) node?.animate([{ transform: place(then) }, { transform: place(now) }], GLIDE);
    }
    const sent = signals.filter(s => !was.signals.has(s.id) && layout.lines[s.line]);
    const into = root.querySelector('[data-signals]');
    if (!into || sent.length > MOST) return;
    const onLine = new Map<string, number>();
    for (const s of sent) {
      const n = onLine.get(s.line) ?? 0;
      onLine.set(s.line, n + 1);
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      for (const [name, value] of Object.entries({ d: layout.lines[s.line], pathLength: '1', class: s.ok ? 'graph-signal' : 'graph-signal graph-lost' })) path.setAttribute(name, value);
      into.append(path);
      const [from, to] = s.back ? [-1, 0.1] : [0.1, -1];
      const way = (part: number, opacity: number) => ({ strokeDashoffset: from + (to - from) * part, opacity, offset: part });
      path.animate([way(0, 0), way(0.15, 1), way(0.85, 1), way(1, 0)], { duration: 850, delay: n * 110, easing: 'ease-in-out', fill: 'backwards' })
        .finished.catch(() => {}).finally(() => path.remove());
    }
  }, [box, picture, layout, signals]);
}

function Shown({ node: n }: { node: Node }) {
  const kind = n.kind && KINDS[n.kind];
  const ready = n.team?.filter(h => h.state === 'done' || h.state === 'failed').length;
  return (
    <div
      className={cn(
        'relative rounded-xl border bg-card text-[12.5px] font-medium whitespace-nowrap transition-colors',
        n.what === 'tool' ? 'flex h-9 items-center gap-2 pr-3 pl-2.5' : n.team ? 'grid gap-1.5 px-3 pt-2 pb-2.5' : 'flex h-12 items-center gap-2.5 pr-4 pl-2.5',
        n.state === 'working' && 'border-accent!', n.state === 'failed' && 'border-dashed',
      )}
    >
      {n.state === 'working' && <i className="graph-ring absolute -inset-px rounded-xl border border-accent" />}
      {kind && <kind.Icon className="size-4" style={{ color: `var(--fig-${kind.colour})` }} />}
      {n.what === 'agent' && <Figure of={n.of!} mood={moodOf(n)} size={30} />}
      {n.team ? (
        <>
          <span className="flex justify-between gap-4">{n.name}<span className="nums font-normal text-quiet">{ready} of {n.team.length}</span></span>
          <span className="grid gap-1" style={{ gridTemplateColumns: `repeat(${Math.min(n.team.length, n.team.length > 12 ? 8 : 6)}, 26px)` }}>
            {n.team.slice(0, 32).map(({ helper: h, state }) => (
              <Figure key={h.call} of={n.of!} piece={h.label ?? h.call} size={26} still={state !== 'working'}
                mood={state === 'next' ? 'asleep' : state === 'working' ? 'working' : state === 'failed' ? 'blocked' : 'done'} />
            ))}
          </span>
        </>
      ) : (
        <span>{n.name}</span>
      )}
      {n.what === 'tool' && n.calls > 1 && <span className="nums font-normal text-quiet">{n.calls}</span>}
    </div>
  );
}

/** Laid out for the whole run, so that nothing jumps while a moment of it is played. */
export function Graph({ run, lead, now }: { run: Run; lead: string; now: number }) {
  const box = useRef<HTMLDivElement>(null);
  const { at, play, stop } = useReplay(run);
  const whole = useMemo(() => graphOf(run, lead), [run, lead]);
  const shown = useMemo(() => (at === undefined ? whole : graphOf(run, lead, at)), [run, lead, whole, at]);
  const signals = useMemo(() => signalsOf(run, at), [run, at]);
  const sizes = useSizes(box, whole.nodes.map(n => n.key).join());
  const width = sizes['']?.width ?? 0;
  const layout = useMemo(() => (width && whole.nodes.every(n => sizes[n.key]) ? layoutOf(whole, sizes, width) : null), [whole, sizes, width]);
  useMotion(box, shown, layout, signals);
  const here = new Map(shown.nodes.map(n => [n.key, n]));
  const lines = new Map(shown.lines.map(l => [l.key, l]));
  const works = run.state === 'working';
  return (
    <section aria-label="Who worked on it" className="grid gap-2">
      <div className="flex min-h-9 items-center justify-between gap-3">
        <p className="nums font-medium">
          {at !== undefined ? `${lasted(at - run.startedAt)} of ${lasted((run.endedAt ?? run.clock) - run.startedAt)}`
            : `${works ? 'At work for' : run.state === 'stopped' ? 'Stopped after' : 'Took'} ${lasted((run.endedAt ?? (works ? now : run.clock)) - run.startedAt)}`}
        </p>
        {!works && <Button small onClick={at === undefined ? play : stop}>{at === undefined ? <><RotateCwIcon /> Play it again</> : <><SquareIcon /> Stop</>}</Button>}
      </div>
      <div ref={box} aria-hidden className="graph-field relative overflow-hidden rounded-xl border" style={{ height: layout ? layout.height + 2 : 260 }}>
        <svg className="absolute inset-0 size-full" fill="none">
          {layout && whole.lines.map(l => (
            <g key={l.key} className={cn('transition-opacity duration-300', !lines.has(l.key) && 'opacity-0')}>
              <path d={layout.lines[l.key]} className="stroke-line" strokeWidth="1.5" />
              {lines.get(l.key)?.working && <path d={layout.lines[l.key]} className="graph-flow stroke-accent" strokeWidth="1.5" />}
            </g>
          ))}
          <g data-signals />
        </svg>
        {whole.nodes.map(n => (
          <div key={n.key} data-node={n.key} className={cn('absolute top-0 left-0 w-max', (!layout || !here.has(n.key)) && 'opacity-0')} style={{ transform: place(layout?.nodes[n.key] ?? { x: 0, y: 0 }) }}>
            <Shown node={here.get(n.key) ?? n} />
          </div>
        ))}
      </div>
      <ul className="sr-only">
        {whole.nodes.map(n => <li key={n.key}>{n.name}: {SAYS[n.state]}, {n.team ? count(n.team.length, 'helper') : count(n.calls, 'step')}</li>)}
      </ul>
    </section>
  );
}
