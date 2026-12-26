/* What a run waits for: a question, a yes to an action, a computer handed over, or a secret for a page. */
import { ArrowRightIcon, ArrowUpIcon, BotIcon, MonitorIcon, PencilIcon, ShieldCheckIcon } from 'lucide-react';
import { useEffect, useEffectEvent, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { call } from '@/lib/api';
import { useChat, useRoom } from '@/lib/chat';
import { useCan, useDo } from '@/lib/data';
import { words } from '@/lib/format';
import { go } from '@/lib/nav';
import type { Waiting } from '@/lib/run';
import { Button, Card, Field, Icon } from '@/ui';
import { Plan } from './research';

type Data = Record<string, unknown>;
interface Action {
  name: string;
  args: Data;
  description?: string;
}

export function Asking() {
  const { waiting, live } = useChat(useShallow(s => ({ waiting: s.waiting, live: s.live })));
  if (live) return null;
  return waiting.map(w => <One key={w.id} of={w} />);
}

function One({ of }: { of: Waiting }) {
  const value = of.value;
  if (Array.isArray(value.action_requests)) return <Approve of={of} actions={value.action_requests as Action[]} />;
  if (value.research) return <Plan of={of} />;
  if (value.own_agent) return <Draft of={of} />;
  if (value.secret) return <Secret of={of} />;
  if (value.computer === 'person') return <Yours of={of} />;
  return <Question of={of} />;
}

/** Two short answers stand beside each other; more or longer ones are rows, which their number picks too. */
export function Ask({ question, options = [], assumption, reply }: { question: string; options?: string[]; /** What is taken where nobody answers. */ assumption?: string; reply: (answer: string) => void }) {
  const [own, setOwn] = useState<string>();
  const [, ask, note] = /^(.+?\?)\s+(.+)$/s.exec(question) ?? [null, question, ''];
  const either = options.length > 0 && options.length < 3 && options.every(o => o.length < 18);
  const writes = own !== undefined || !options.length;
  const pick = useEffectEvent((e: KeyboardEvent) => {
    const at = e.target as HTMLElement;
    if (either || writes || e.metaKey || e.ctrlKey || e.altKey || at.closest('input, [contenteditable]') || (at instanceof HTMLTextAreaElement && at.value)) return;
    const chosen = options[Number(e.key) - 1];
    if (!chosen) return;
    e.preventDefault();
    reply(chosen);
  });
  useEffect(() => {
    const key = (e: KeyboardEvent) => pick(e);
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);
  return (
    <Card aria-label="A question for you" className="max-w-[30rem] justify-self-start">
      <div className="grid gap-0.5 px-1">
        <p className="text-[15px] font-semibold text-pretty">{ask}</p>
        {note && <p className="text-pretty text-quiet">{note}</p>}
      </div>
      {either ? (
        <div className="grid grid-cols-2 gap-2">
          {options.map((o, n) => <Button key={o} look={n ? 'line' : 'solid'} onClick={() => reply(o)} className="rounded-xl">{o}</Button>)}
        </div>
      ) : options.length > 0 && (
        <ul className="grid gap-0.5">
          {options.map((o, n) => (
            <li key={o}><button onClick={() => reply(o)} className="group/pick flex w-full items-center gap-3 rounded-xl px-1.5 py-1.5 text-left transition-colors hover:bg-accent-soft">
              <kbd className="nums grid size-6 shrink-0 place-items-center rounded-lg bg-soft font-sans text-[12px] text-quiet transition-colors group-hover/pick:bg-accent group-hover/pick:text-ground">{n + 1}</kbd>
              <span className="min-w-0 flex-1 text-pretty">{o}</span>
              <ArrowRightIcon className="size-4 shrink-0 text-accent opacity-0 transition-opacity group-hover/pick:opacity-100" />
            </button></li>
          ))}
          {!writes && <li><button onClick={() => setOwn('')} className="flex w-full items-center gap-3 rounded-xl px-1.5 py-1.5 text-left text-quiet transition-colors hover:bg-soft hover:text-ink"><span className="grid size-6 shrink-0 place-items-center"><PencilIcon className="size-3.5" /></span>Something else</button></li>}
        </ul>
      )}
      {writes && !either && (
        <form className="rise flex items-center gap-1 rounded-xl border bg-ground pr-1 pl-3 focus-within:border-accent/60" onSubmit={e => (e.preventDefault(), own?.trim() && reply(own.trim()))}>
          <input autoFocus={own !== undefined} aria-label="Your answer" placeholder="Your answer" value={own ?? ''} onChange={e => setOwn(e.target.value)} className="h-9 min-w-0 flex-1 bg-transparent placeholder:text-quiet" />
          <Icon name="Answer" type="submit" disabled={!own?.trim()} className="size-8 text-accent"><ArrowUpIcon /></Icon>
        </form>
      )}
      {assumption && <p title={assumption} className="line-clamp-2 px-1 text-[12.5px] text-quiet">Without an answer: {assumption}</p>}
    </Card>
  );
}

function Question({ of }: { of: Waiting }) {
  const { reply } = useRoom();
  const { question, options, assumption } = of.value as { question: string; options?: string[]; assumption?: string };
  return <Ask question={String(question)} options={options ?? []} assumption={assumption ?? undefined} reply={answer => void reply(of, answer)} />;
}

/** An agent, or a change of one, as it would be kept. */
function Draft({ of }: { of: Waiting }) {
  const { reply } = useRoom();
  const { name, changes, ...whole } = of.value.own_agent as { name: string; changes?: Data } & Data;
  const say = (v: unknown): string =>
    Array.isArray(v) ? v.map(say).filter(Boolean).join('\n')
    : v && typeof v === 'object' ? [(v as Data).goal, (v as Data).runs].filter(Boolean).join(': ') : String(v ?? '');
  const rows = Object.entries({ ...(changes ? {} : { name }), ...(changes ?? whole) }).map(([k, v]) => [k, k === 'tools' ? (v as unknown as string[]).map(words).join(', ') : say(v)]).filter(([, v]) => v);
  const SAYS: Record<string, string> = { name: 'Name', does: 'Does', instructions: 'Goes about it', tools: 'May use', depth: 'Looks', jobs: 'By itself' };
  const options = (of.value.options as string[] | undefined) ?? [];
  return (
    <Card aria-label="A bot of your own" className="max-w-[34rem] justify-self-start">
      <p className="flex items-center gap-2 font-medium"><BotIcon className="size-[18px] text-accent" />{String(of.value.question)}</p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-1.5 rounded-lg bg-side px-3.5 py-2.5">
        {rows.map(([k, v]) => <div key={k} className="contents"><dt className="text-quiet">{SAYS[k] ?? words(k)}</dt><dd className="whitespace-pre-wrap wrap-anywhere">{v}</dd></div>)}
      </dl>
      <div className="flex flex-wrap gap-2">
        {options.map((o, i) => <Button key={o} look={i ? 'line' : 'solid'} onClick={() => void reply(of, o)}>{o}</Button>)}
      </div>
    </Card>
  );
}

function Approve({ of, actions }: { of: Waiting; actions: Action[] }) {
  const { reply } = useRoom();
  const can = useCan();
  const act = useDo();
  const [always, setAlways] = useState(false);
  const [not, setNot] = useState<string | null>(null);
  const one = actions.length === 1 ? actions[0] : null;
  const say = (type: string, message?: string) =>
    void reply(of, { decisions: actions.map(() => ({ type, ...(message && { message }) })) });
  const yes = async () => {
    if (always && one) await act(() => call('/rules', { json: { tool: one.name, may: 'allow', where: {} } }));
    say('approve');
  };
  const outside = actions.some(a => a.description?.includes('content from outside'));
  return (
    <Card aria-label="Needs your yes" className="max-w-[30rem] min-w-[min(100%,22rem)] justify-self-start">
      <p className="flex items-center gap-2 px-1 text-[15px] font-semibold">
        <ShieldCheckIcon className="size-[18px] text-warn" />
        {one ? `${words(one.name)}?` : `Do these ${actions.length} things?`}
      </p>
      {actions.map((a, i) => (
        <dl key={i} className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-1 rounded-lg bg-side px-3.5 py-2.5">
          {!one && <dt className="col-span-2 font-medium">{words(a.name)}</dt>}
          {Object.entries(a.args).map(([name, value]) => (
            <div key={name} className="contents">
              <dt className="text-quiet">{words(name)}</dt>
              <dd className="wrap-anywhere whitespace-pre-wrap">{typeof value === 'string' ? value : JSON.stringify(value)}</dd>
            </div>
          ))}
        </dl>
      ))}
      {outside && <p className="text-[12.5px] text-pretty text-warn">It read text from outside before it asked for this. Check that it is what you wanted.</p>}
      {one && can('rules') && <Always tool={one.name} on={always} set={setAlways} />}
      {not === null ? (
        <div className="grid grid-cols-2 gap-2">
          <Button look="solid" onClick={() => void yes()} className="rounded-xl">Yes</Button>
          <Button onClick={() => setNot('')} className="rounded-xl">No</Button>
        </div>
      ) : (
        <form className="flex flex-wrap gap-2" onSubmit={e => (e.preventDefault(), say('reject', not.trim() || undefined))}>
          <Field autoFocus aria-label="What should it do instead?" placeholder="What should it do instead? (optional)" value={not} onChange={e => setNot(e.target.value)} className="min-w-52 flex-1" />
          <Button type="submit" look="solid">Don’t do it</Button>
          <Button look="quiet" onClick={() => setNot(null)}>Back</Button>
        </form>
      )}
    </Card>
  );
}

function Always({ tool, on, set }: { tool: string; on: boolean; set: (on: boolean) => void }) {
  const [may, setMay] = useState<boolean>();
  if (may === undefined) {
    call<{ tool: string; may: string[] }[]>('/rules/actions').then(
      all => setMay(all.some(a => a.tool === tool && a.may.includes('allow'))), () => setMay(false));
    return null;
  }
  if (!may) return null;
  return (
    <label className="flex items-center gap-2.5 text-[12.5px]">
      <input type="checkbox" checked={on} onChange={e => set(e.target.checked)} className="size-4 accent-accent" />
      Don’t ask me about this again
    </label>
  );
}

const WANTS: Record<string, string> = {
  sign_in: 'needs you to sign in', captcha: 'asks for a human', payment: 'asks for a payment', other: 'needs you',
};
function Yours({ of }: { of: Waiting }) {
  const { reply } = useRoom();
  const wall = of.value.wall as { wants: string; site: string } | undefined;
  const done = (of.value.options as string[] | undefined)?.[0] ?? 'Done';
  return (
    <Card aria-label="The computer is yours" className="max-w-[30rem] justify-self-start border-accent/50">
      <p className="flex items-center gap-2 font-medium">
        <MonitorIcon className="size-[18px] text-accent" />
        {wall?.site ? `${wall.site} ${WANTS[wall.wants] ?? WANTS.other}` : 'The computer is yours for a moment'}
      </p>
      <p className="text-pretty">{String(of.value.question)}</p>
      <p className="text-[12.5px] text-quiet">The bot sees nothing of what you do there.</p>
      <div className="flex flex-wrap gap-2">
        <Button look="solid" onClick={() => go({ panel: 'computer' })}>Open the computer</Button>
        <Button onClick={() => void reply(of, done)}>{done}</Button>
      </div>
    </Card>
  );
}

function Secret({ of }: { of: Waiting }) {
  const { reply } = useRoom();
  const thread = useChat(s => s.thread);
  const act = useDo();
  const [value, setValue] = useState('');
  const { ref, site } = of.value.secret as { ref: string; site: string };
  return (
    <Card aria-label="A secret for a page">
      <p className="font-medium text-pretty">{String(of.value.question)}</p>
      <form
        className="flex gap-2"
        onSubmit={async e => {
          e.preventDefault();
          const typed = await act(async () => (await call(`/computer/secret?thread_id=${thread}`, { json: { ref, site, value } }), true));
          if (typed) void reply(of, (of.value.options as string[] | undefined)?.[0] ?? 'Done');
        }}
      >
        <Field type="password" autoComplete="off" aria-label={`For ${site}`} value={value} onChange={e => setValue(e.target.value)} />
        <Button type="submit" look="solid" disabled={!value}>Put it in</Button>
      </form>
    </Card>
  );
}
