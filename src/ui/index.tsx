/* The small pieces everything is made of. */
import { ChevronLeftIcon, CheckIcon, ChevronDownIcon, ChevronRightIcon, SearchIcon, XIcon } from 'lucide-react';
import { DropdownMenu, Popover } from 'radix-ui';
import { createPortal } from 'react-dom';
import { Component, createContext, Fragment, useContext, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ComponentProps, type ReactNode } from 'react';
import { cn } from '@/lib/format';

const LOOKS = {
  solid: 'gloss',
  line: 'border bg-card shadow-[0_1px_2px_rgb(var(--ks-shade)/0.05)] hover:border-quiet/45',
  soft: 'bg-soft hover:bg-line/70',
  quiet: 'text-quiet hover:bg-soft hover:text-ink',
  bad: 'border bg-card text-bad hover:bg-bad/8',
};
export type Look = keyof typeof LOOKS;

export function Button({ look = 'line', small, className, ...rest }: ComponentProps<'button'> & { look?: Look; small?: boolean }) {
  return (
    <button
      type="button"
      className={cn(
        'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg font-medium whitespace-nowrap transition active:scale-[0.97] disabled:opacity-45 pointer-coarse:min-h-11 [&_svg]:size-4 [&_svg]:shrink-0',
        small ? 'h-8 px-3 text-[12.5px]' : 'h-9 px-4',
        LOOKS[look],
        className,
      )}
      {...rest}
    />
  );
}

/** A button that is only a picture: its name is said to screen readers and shown under the pointer. */
export function Icon({ name, look = 'quiet', className, ...rest }: ComponentProps<'button'> & { name: string; look?: Look }) {
  return (
    <button
      type="button"
      aria-label={name}
      title={name}
      className={cn(
        'inline-grid size-9 shrink-0 place-items-center rounded-lg transition active:scale-[0.94] disabled:opacity-45 pointer-coarse:size-11 [&_svg]:size-[18px]',
        LOOKS[look],
        className,
      )}
      {...rest}
    />
  );
}

export interface Choice {
  say: ReactNode;
  go?: () => void;
  bad?: boolean;
  /** What it does, under it. */
  about?: string;
  /** It is the one that counts now. */
  on?: boolean;
  /** More choices, that open beside it. */
  of?: Choice[];
  /** Words over this choice and those after it. */
  head?: string;
}
export const CHOICE = 'flex min-h-9 items-center gap-2.5 rounded-lg px-3 outline-none data-highlighted:bg-soft data-[state=open]:bg-soft pointer-coarse:min-h-11 [&_svg]:size-4';
export function Menu({ choices, children, align = 'end' }: { choices: Choice[]; children: ReactNode; align?: 'start' | 'end' }) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>{children}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align={align}
          sideOffset={6}
          className="ks ks-over rise z-50 min-w-48 glass rounded-xl border p-1.5 shadow-high"
        >
          {choices.map((c, i) => (
            <Fragment key={i}>
            {c.head && <DropdownMenu.Label className={cn('px-3 pt-2 pb-1 text-[12.5px] text-quiet', i > 0 && 'mt-1.5 border-t')}>{c.head}</DropdownMenu.Label>}
            {c.of ? (
              <DropdownMenu.Sub>
                <DropdownMenu.SubTrigger className={CHOICE}>{c.say}<ChevronRightIcon className="ml-auto text-quiet" /></DropdownMenu.SubTrigger>
                <DropdownMenu.Portal><DropdownMenu.SubContent sideOffset={4} className="ks ks-over rise z-50 max-h-80 max-w-72 min-w-44 overflow-y-auto glass rounded-xl border p-1.5 shadow-high">
                  {c.of.map((o, n) => <DropdownMenu.Item key={n} onSelect={o.go} className={CHOICE}><span className="truncate">{o.say}</span>{o.on && <CheckIcon className="ml-auto text-accent" />}</DropdownMenu.Item>)}
                </DropdownMenu.SubContent></DropdownMenu.Portal>
              </DropdownMenu.Sub>
            ) : <DropdownMenu.Item onSelect={c.go} className={cn(CHOICE, c.bad && 'text-bad')}>
              {c.about ? <span className="grid min-w-0 py-1"><span className="flex items-center gap-2.5">{c.say}</span><span className="max-w-64 text-[12.5px] text-pretty text-quiet">{c.about}</span></span> : c.say}
              {c.on && <CheckIcon className="ml-auto text-accent" />}
            </DropdownMenu.Item>}
            </Fragment>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

export const Badge = ({ n, className }: { n: number; className?: string }) =>
  n ? (
    <span className={cn('nums inline-grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1.5 text-[12px] font-semibold text-ground', className)}>
      {n}
    </span>
  ) : null;

/** A frame around one thing that wants something of the person. */
export const Card = ({ className, ...rest }: ComponentProps<'section'>) => (
  <section className={cn('rise grid gap-3 rounded-xl border bg-card p-4 shadow-low', className)} {...rest} />
);

export const Empty = ({ children }: { children: ReactNode }) => (
  <p className="mx-auto max-w-sm px-6 py-16 text-center text-pretty text-quiet">{children}</p>
);

/** Grey lines in place of what is not there yet; only once it takes a moment. */
export function Lines({ n = 3 }: { n?: number }) {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), 400);
    return () => clearTimeout(timer);
  }, []);
  if (!late) return null;
  return (
    <div role="status" aria-label="Loading" className="grid gap-3 p-4">
      {Array.from({ length: n }, (_, i) => (
        <span key={i} className="busy h-4 rounded-full bg-soft" style={{ width: `${92 - i * 14}%` }} />
      ))}
    </div>
  );
}

/** Two or more views of the same thing, side by side. The mark under the chosen one slides to the next. */
export function Pills({ name, of, value, go }: { name: string; of: [string, ReactNode][]; value: string; go: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const put = () => {
      const on = box.current?.querySelector<HTMLElement>('[aria-selected=true]');
      if (!mark.current || !on) return;
      mark.current.style.width = `${on.offsetWidth}px`;
      mark.current.style.translate = `${on.offsetLeft}px`;
    };
    put();
    const watch = new ResizeObserver(put);
    box.current?.querySelectorAll('button').forEach(b => watch.observe(b));
    return () => watch.disconnect();
  }, [value, of.length]);
  return (
    <div ref={box} role="tablist" aria-label={name} className="relative flex w-fit max-w-full gap-0.5 overflow-x-auto rounded-lg bg-soft p-1">
      <i ref={mark} aria-hidden className="absolute inset-y-1 left-0 rounded-md bg-card shadow-low transition-[translate,width] duration-250 ease-out motion-reduce:transition-none" />
      {of.map(([id, say]) => (
        <button key={id} type="button" role="tab" aria-selected={id === value} onClick={() => go(id)}
          className="relative h-7 shrink-0 rounded-md px-3 text-[12.5px] font-medium whitespace-nowrap text-quiet transition-colors hover:text-ink aria-selected:text-ink pointer-coarse:h-9">
          {say}
        </button>
      ))}
    </div>
  );
}

/** A page of the middle column: its name, what it is for, and what can be done with all of it. */
/** The views of one page: they share its title, and stand under it. */
export const Views = createContext<{ title: string; of: [string, string][]; value: string; go: (id: string) => void } | null>(null);
export function Page({ title, back, buttons, wide, children }: { title: string; /** Where it leads back to. */ back?: { say: string; go: () => void }; buttons?: ReactNode; wide?: boolean; children: ReactNode }) {
  const views = useContext(Views);
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className={cn('mx-auto grid w-full gap-4 px-5 pt-5 pb-12 lg:pt-9', wide ? 'max-w-[76rem]' : 'max-w-[48rem]')}>
        <header data-title className="flex items-center justify-between gap-6">
          <div className="min-w-0">
            {back && <button onClick={back.go} className="flex items-center gap-1 text-[12.5px] text-quiet hover:text-ink"><ChevronLeftIcon className="size-3.5" /> {back.say}</button>}
            <h1 className="wide text-[24px] leading-tight">{views && !back ? views.title : title}</h1>
          </div>
          <div className="flex shrink-0 gap-2">{buttons}</div>
        </header>
        {views && !back && <div className="-mt-1"><Pills name={views.title} of={views.of} value={views.value} go={views.go} /></div>}
        {children}
      </div>
    </div>
  );
}
export const Section = ({ title, n, end, children }: { title: string; n?: number; end?: ReactNode; children: ReactNode }) => (
  <section className="grid gap-1.5">
    <h2 className="flex items-center gap-2 text-[12.5px] font-semibold text-quiet">
      {title} {!!n && <span className="nums font-normal">{n}</span>}{end && <span className="ml-auto">{end}</span>}
    </h2>
    {children}
  </section>
);

const LARGE = matchMedia('(min-width: 64rem)');
/** Whether there is room for the menu beside the page. */
export const useWide = () => useSyncExternalStore((told: () => void) => (LARGE.addEventListener('change', told), () => LARGE.removeEventListener('change', told)), () => LARGE.matches);
/** For a `dialog` that opens over the page as soon as it is there. */
export function useOver() {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    box.current?.showModal();
    box.current?.focus(); // no button is chosen at the beginning
  }, []);
  return box;
}

/** One thing in a window over the page. */
export function Large({ name, close, acts, children }: { name: string; close: () => void; acts?: ReactNode; children: ReactNode }) {
  const box = useOver();
  return createPortal(
    <dialog ref={box} tabIndex={-1} aria-label={name} onClose={close} onClick={e => e.target === e.currentTarget && close()}
      className="ks rise m-auto h-[92dvh] w-[min(80rem,95vw)] max-w-none overflow-hidden rounded-xl border bg-ground p-0 shadow-high outline-none backdrop:bg-black/45 max-sm:h-dvh max-sm:max-h-none max-sm:w-screen max-sm:rounded-none max-sm:border-0">
      <div className="flex h-full flex-col">
        <header className="flex h-14 shrink-0 items-center gap-1 pr-3 pl-5"><h2 className="min-w-0 flex-1 truncate text-lg font-semibold">{name}</h2>{acts}<Icon name="Close" onClick={close}><XIcon /></Icon></header>
        {children}
      </div>
    </dialog>, document.body);
}

/** One line of a list: what it is, what is said of it, and what can be done. `under`: what is too long for a line. */
export function Row({ icon, title, say, end, under, go, className }: {
  icon?: ReactNode; title: ReactNode; say?: ReactNode; end?: ReactNode; under?: ReactNode; go?: () => void; className?: string;
}) {
  const inner = (
    <>
      {icon && <span className="mt-0.5 grid size-5 shrink-0 place-items-center text-quiet [&_svg]:size-[18px]">{icon}</span>}
      <span className="grid min-w-0 flex-1 text-left">
        <span className="wrap-anywhere">{title}</span>
        {say && <span title={typeof say === 'string' ? say : undefined} className={cn('text-[12.5px] text-quiet wrap-anywhere', typeof say === 'string' ? 'line-clamp-1' : 'text-pretty')}>{say}</span>}
      </span>
    </>
  );
  return (
    <li className={cn('flex min-h-11 flex-wrap gap-2 border-b py-2 last:border-0', say ? 'items-start' : 'items-center', className)}>
      {go ? (
        <button onClick={go} className="-mx-2 -my-1 flex min-w-0 flex-1 items-start gap-3 rounded-lg px-2 py-1 transition-colors hover:bg-soft">
          {inner}
        </button>
      ) : (
        <span className="flex min-w-0 flex-1 items-start gap-3">{inner}</span>
      )}
      {end && <span className="flex shrink-0 items-center gap-1">{end}</span>}
      {under && <div className="w-full pl-8">{under}</div>}
    </li>
  );
}

/** A field to search in what stands below it. `room`: the space around it. */
export const Search = ({ room, className, ...rest }: ComponentProps<'input'> & { room?: string }) => (
  <label className={cn('relative block', room)}><SearchIcon className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-quiet" /><Field className={cn('pl-9', className)} {...rest} /></label>
);

export function Field({ className, ...rest }: ComponentProps<'input'>) {
  return (
    <input
      className={cn('h-10 w-full rounded-lg border bg-card px-3.5 transition focus:ring-3 focus:ring-accent/15 placeholder:text-quiet focus:border-accent pointer-coarse:h-11 pointer-coarse:text-base', className)}
      {...rest}
    />
  );
}

/** Several lines of text. */
export function Area({ className, ...rest }: ComponentProps<'textarea'>) {
  return <textarea className={cn('w-full resize-y rounded-lg border bg-card px-3.5 py-2.5 transition focus:ring-3 focus:ring-accent/15 placeholder:text-quiet focus:border-accent pointer-coarse:text-base', className)} {...rest} />;
}

/** What opens under a button and stays open while one works in it. */
export function Under({ name, say, align = 'end', open, set, className, children }: { name: string; say: ReactNode; /** For who opens and closes it from outside. */ open?: boolean; set?: (open: boolean) => void; align?: 'start' | 'center' | 'end'; className?: string; children: ReactNode }) {
  return (
    <Popover.Root open={open} onOpenChange={set}>
      <Popover.Trigger asChild>{say}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content aria-label={name} align={align} sideOffset={6} collisionPadding={12}
          className={cn('ks ks-over rise z-50 max-h-[min(34rem,var(--radix-popover-content-available-height))] w-[min(26rem,calc(100vw-1.5rem))] overflow-y-auto glass rounded-xl border p-1.5 shadow-high', className)}>
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** Several out of many, in a list that opens and can be searched. What was chosen stands under it. */
export function Several({ name, of, chosen, set }: { name: string; of: { name: string; label: string; about: string }[]; chosen: string[]; set: (chosen: string[]) => void }) {
  const [text, setText] = useState('');
  const shown = of.filter(o => `${o.label} ${o.about}`.toLowerCase().includes(text.trim().toLowerCase()));
  const without = (n: string) => set(chosen.filter(c => c !== n));
  return (
    <div className="grid gap-2">
      <Under name={name} align="start" className="w-(--radix-popover-trigger-width) p-0" say={
        <button type="button" aria-label={name} className="flex h-11 w-full items-center justify-between rounded-lg border bg-card px-3.5 text-left hover:border-quiet/50">
          {chosen.length ? `${chosen.length} of ${of.length} chosen` : <span className="text-quiet">Nothing yet</span>}<ChevronDownIcon className="size-4 text-quiet" />
        </button>
      }>
        <div className="sticky top-0 z-10 flex items-center gap-2 border-b bg-card p-1.5">
          <input autoFocus aria-label="Search" placeholder="Search" value={text} onChange={e => setText(e.target.value)} className="h-9 min-w-0 flex-1 bg-transparent px-2.5 placeholder:text-quiet pointer-coarse:text-base" />
          <Button small look="quiet" onClick={() => set(chosen.length ? [] : of.map(o => o.name))}>{chosen.length ? 'None' : 'All'}</Button>
        </div>
        <div className="p-1.5">
          {shown.map(o => (
            <label key={o.name} className="flex min-h-9 cursor-pointer items-start gap-3 rounded-lg px-2.5 py-1.5 hover:bg-soft">
              <input type="checkbox" className="mt-1 size-4 shrink-0 accent-accent" checked={chosen.includes(o.name)} onChange={e => (e.target.checked ? set([...chosen, o.name]) : without(o.name))} />
              <span className="min-w-0">{o.label}<span className="line-clamp-1 text-[12.5px] text-quiet">{o.about}</span></span>
            </label>
          ))}
          {!shown.length && <p className="px-2.5 py-3 text-quiet">Nothing with these words.</p>}
        </div>
      </Under>
      {chosen.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {chosen.map(c => {
            const label = of.find(o => o.name === c)?.label ?? c;
            return <li key={c} className="flex h-8 items-center gap-1 rounded-full bg-soft pr-1 pl-3 text-[12.5px]">{label}<button type="button" aria-label={`Without ${label}`} onClick={() => without(c)} className="grid size-6 place-items-center rounded-full text-quiet hover:text-ink"><XIcon className="size-3.5" /></button></li>;
          })}
        </ul>
      )}
    </div>
  );
}

/** A switch. */
export const OnOff = ({ name, on, set, disabled }: { name: string; on: boolean; set: (on: boolean) => void; disabled?: boolean }) => (
  <button type="button" role="switch" aria-label={name} aria-checked={on} disabled={disabled} onClick={() => set(!on)}
    className="relative h-6 w-10 shrink-0 rounded-full bg-line transition-colors after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:shadow-sm after:transition-transform aria-checked:bg-accent aria-checked:after:translate-x-4 disabled:opacity-45" />
);

/** The edge of a panel, to make it wider or narrower: dragged, or with the arrow keys. A double click puts it back.
 *  It stands in the panel, which takes its width from `--wide`; the width is kept in this browser under `id`. */
export function Edge({ id, name, at, least, most }: { id: string; name: string; at: 'left' | 'right'; least: number; most: number }) {
  const line = useRef<HTMLButtonElement>(null);
  const key = `keystone.wide.${id}`;
  const wide = (to: number | null) => {
    const panel = line.current!.parentElement!;
    if (to === null) return panel.style.removeProperty('--wide'), localStorage.removeItem(key);
    panel.style.setProperty('--wide', `${Math.min(most, Math.max(least, to))}px`);
    localStorage.setItem(key, String(panel.offsetWidth));
  };
  useLayoutEffect(() => {
    const was = Number(localStorage.getItem(key));
    if (was) line.current!.parentElement!.style.setProperty('--wide', `${was}px`);
  }, [key]);
  const grows = at === 'right' ? 1 : -1;
  return (
    <button ref={line} type="button" role="separator" aria-orientation="vertical" aria-label={name} title="Drag to change the width"
      className={cn('edge group/edge absolute inset-y-0 z-20 w-2.5 touch-none max-lg:hidden', at === 'right' ? '-right-1.5' : '-left-1.5')} style={{ cursor: 'col-resize' }}
      onPointerDown={e => e.currentTarget.setPointerCapture(e.pointerId)}
      onPointerMove={e => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const its = e.currentTarget.parentElement!.getBoundingClientRect();
        wide(at === 'right' ? e.clientX - its.left : its.right - e.clientX);
      }}
      onDoubleClick={() => wide(null)}
      onKeyDown={e => {
        const way = e.key === 'ArrowRight' ? grows : e.key === 'ArrowLeft' ? -grows : 0;
        if (!way) return;
        e.preventDefault();
        wide(e.currentTarget.parentElement!.offsetWidth + way * 24);
      }}>
      <i className="mx-auto block h-full w-0.5 rounded-full bg-accent opacity-0 transition-opacity group-hover/edge:opacity-70 group-focus-visible/edge:opacity-100 group-active/edge:opacity-100" />
    </button>
  );
}

/** Asks again before something is gone for good: the button turns into the question. */
export function Sure({ name, icon, say = 'Delete?', go }: { name: string; icon: ReactNode; say?: string; go: () => void }) {
  const [asks, setAsks] = useState(false);
  useEffect(() => {
    if (!asks) return;
    const timer = setTimeout(() => setAsks(false), 5000);
    return () => clearTimeout(timer);
  }, [asks]);
  if (!asks) return <Icon name={name} onClick={() => setAsks(true)}>{icon}</Icon>;
  return (
    <span className="rise flex items-center gap-1">
      <Button small look="bad" onClick={go}>{say}</Button>
      <Icon name="Keep it" onClick={() => setAsks(false)}><XIcon /></Icon>
    </span>
  );
}

/** Counts while something goes on. */
export function useNow(on: boolean, every = 1000) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!on) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(timer);
  }, [on, every]);
  return now;
}

/** What breaks inside stays inside: the rest of the page goes on. */
export class Safe extends Component<{ children: ReactNode }, { broke: boolean }> {
  state = { broke: false };
  static getDerivedStateFromError = () => ({ broke: true });
  render() {
    if (!this.state.broke) return this.props.children;
    return <Empty>This part broke. <Button className="mt-4" onClick={() => this.setState({ broke: false })}>Show it again</Button></Empty>;
  }
}
