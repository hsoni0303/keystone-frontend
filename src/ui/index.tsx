/* The small pieces everything is made of. */
import { XIcon } from 'lucide-react';
import { DropdownMenu } from 'radix-ui';
import { Component, useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { cn } from '@/lib/format';

const LOOKS = {
  solid: 'bg-ink text-ground hover:bg-ink/85',
  accent: 'bg-accent text-ground hover:bg-accent/88',
  line: 'border bg-card hover:bg-soft',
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
        'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full font-medium whitespace-nowrap transition-colors disabled:opacity-45 pointer-coarse:min-h-11 [&_svg]:size-4 [&_svg]:shrink-0',
        small ? 'h-8 px-3 text-[13px]' : 'h-9 px-4',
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
        'inline-grid size-9 shrink-0 place-items-center rounded-full transition-colors disabled:opacity-45 pointer-coarse:size-11 [&_svg]:size-[18px]',
        LOOKS[look],
        className,
      )}
      {...rest}
    />
  );
}

export interface Choice {
  say: ReactNode;
  go: () => void;
  bad?: boolean;
}
export function Menu({ choices, children, align = 'end' }: { choices: Choice[]; children: ReactNode; align?: 'start' | 'end' }) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>{children}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align={align}
          sideOffset={6}
          className="ks ks-over rise z-50 min-w-48 rounded-2xl border bg-card p-1.5 shadow-xl"
        >
          {choices.map((c, i) => (
            <DropdownMenu.Item
              key={i}
              onSelect={c.go}
              className={cn(
                'flex min-h-9 items-center gap-2.5 rounded-xl px-3 outline-none data-highlighted:bg-soft pointer-coarse:min-h-11 [&_svg]:size-4',
                c.bad && 'text-bad',
              )}
            >
              {c.say}
            </DropdownMenu.Item>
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
  <section className={cn('rise grid gap-3 rounded-2xl border bg-card p-4', className)} {...rest} />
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

/** A page of the middle column: its name, what it is for, and what can be done with all of it. */
export function Page({ title, say, buttons, children }: { title: string; say?: ReactNode; buttons?: ReactNode; children: ReactNode }) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto grid w-full max-w-[46rem] gap-6 px-5 pt-6 pb-16">
        <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <h1 className="wide text-[26px] leading-tight font-semibold">{title}</h1>
            {say && <p className="mt-1 max-w-prose text-pretty text-quiet">{say}</p>}
          </div>
          <div className="flex gap-2">{buttons}</div>
        </header>
        {children}
      </div>
    </div>
  );
}
export const Section = ({ title, n, children }: { title: string; n?: number; children: ReactNode }) => (
  <section className="grid gap-1.5">
    <h2 className="flex items-center gap-2 text-[13px] font-semibold text-quiet">
      {title} {n !== undefined && <span className="nums font-normal">{n}</span>}
    </h2>
    {children}
  </section>
);

/** One line of a list: what it is, what is said of it, and what can be done. */
export function Row({ icon, title, say, end, go, className }: {
  icon?: ReactNode; title: ReactNode; say?: ReactNode; end?: ReactNode; go?: () => void; className?: string;
}) {
  const inner = (
    <>
      {icon && <span className="mt-0.5 grid size-5 shrink-0 place-items-center text-quiet [&_svg]:size-[18px]">{icon}</span>}
      <span className="grid min-w-0 flex-1 text-left">
        <span className="wrap-anywhere">{title}</span>
        {say && <span className="text-[13px] text-pretty text-quiet wrap-anywhere">{say}</span>}
      </span>
    </>
  );
  return (
    <li className={cn('flex min-h-12 items-start gap-2 border-b py-2.5 last:border-0', className)}>
      {go ? (
        <button onClick={go} className="-mx-2 -my-1 flex min-w-0 flex-1 items-start gap-3 rounded-xl px-2 py-1 hover:bg-soft">
          {inner}
        </button>
      ) : (
        <span className="flex min-w-0 flex-1 items-start gap-3">{inner}</span>
      )}
      {end && <span className="flex shrink-0 items-center gap-1">{end}</span>}
    </li>
  );
}

export function Field({ className, ...rest }: ComponentProps<'input'>) {
  return (
    <input
      className={cn('h-10 w-full rounded-xl border bg-card px-3.5 placeholder:text-quiet focus:border-accent pointer-coarse:h-11 pointer-coarse:text-base', className)}
      {...rest}
    />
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
