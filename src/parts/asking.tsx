/* What a run waits for: a question, a yes to an action, a computer handed over, or a secret for a page. */
import { BotIcon, MonitorIcon, ShieldCheckIcon } from 'lucide-react';
import { useState } from 'react';
import { call } from '@/lib/api';
import { reply, useChat } from '@/lib/chat';
import { useCan, useDo } from '@/lib/data';
import { words } from '@/lib/format';
import { go } from '@/lib/nav';
import type { Waiting } from '@/lib/run';
import { Button, Card, Field } from '@/ui';

type Data = Record<string, unknown>;
interface Action {
  name: string;
  args: Data;
  description?: string;
}

export function Asking() {
  const { waiting, live } = useChat();
  if (live) return null;
  return waiting.map(w => <One key={w.id} of={w} />);
}

function One({ of }: { of: Waiting }) {
  const value = of.value;
  if (Array.isArray(value.action_requests)) return <Approve of={of} actions={value.action_requests as Action[]} />;
  if (value.own_agent) return <Draft of={of} />;
  if (value.secret) return <Secret of={of} />;
  if (value.computer === 'person') return <Yours of={of} />;
  return <Question of={of} />;
}

function Question({ of }: { of: Waiting }) {
  const [text, setText] = useState('');
  const options = (of.value.options as string[] | undefined) ?? [];
  return (
    <Card aria-label="A question for you">
      <p className="font-medium text-pretty">{String(of.value.question)}</p>
      {options.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {options.map(o => <Button key={o} onClick={() => void reply(of, o)} className="h-auto min-h-9 py-1.5 whitespace-normal">{o}</Button>)}
        </div>
      )}
      <form
        className="flex gap-2"
        onSubmit={e => {
          e.preventDefault();
          if (text.trim()) void reply(of, text.trim());
        }}
      >
        <Field aria-label="Your answer" placeholder={options.length ? 'Or in your own words' : 'Your answer'} value={text} onChange={e => setText(e.target.value)} />
        <Button type="submit" look="solid" disabled={!text.trim()} className="h-10">Answer</Button>
      </form>
      {of.value.assumption != null && <p className="text-[13px] text-quiet">Without an answer: {String(of.value.assumption)}</p>}
    </Card>
  );
}

/** An agent, or a change of one, as it would be kept. */
function Draft({ of }: { of: Waiting }) {
  const { name, changes, ...whole } = of.value.own_agent as { name: string; changes?: Data } & Data;
  const say = (v: unknown): string =>
    Array.isArray(v) ? v.map(say).filter(Boolean).join('\n')
    : v && typeof v === 'object' ? [(v as Data).goal, (v as Data).runs].filter(Boolean).join(': ') : String(v ?? '');
  const rows = Object.entries({ ...(changes ? {} : { name }), ...(changes ?? whole) }).map(([k, v]) => [k, k === 'tools' ? (v as unknown as string[]).map(words).join(', ') : say(v)]).filter(([, v]) => v);
  const SAYS: Record<string, string> = { name: 'Name', does: 'Does', instructions: 'Goes about it', tools: 'May use', depth: 'Looks', jobs: 'By itself' };
  const options = (of.value.options as string[] | undefined) ?? [];
  return (
    <Card aria-label="An agent of your own">
      <p className="flex items-center gap-2 font-medium"><BotIcon className="size-[18px] text-accent" />{String(of.value.question)}</p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-1.5 rounded-xl bg-side px-3.5 py-2.5">
        {rows.map(([k, v]) => <div key={k} className="contents"><dt className="text-quiet">{SAYS[k] ?? words(k)}</dt><dd className="whitespace-pre-wrap wrap-anywhere">{v}</dd></div>)}
      </dl>
      <div className="flex flex-wrap gap-2">
        {options.map((o, i) => <Button key={o} look={i ? 'line' : 'solid'} onClick={() => void reply(of, o)}>{o}</Button>)}
      </div>
    </Card>
  );
}

function Approve({ of, actions }: { of: Waiting; actions: Action[] }) {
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
    <Card aria-label="Needs your yes">
      <p className="flex items-center gap-2 font-medium">
        <ShieldCheckIcon className="size-[18px] text-warn" />
        {one ? `${words(one.name)}?` : `Do these ${actions.length} things?`}
      </p>
      {actions.map((a, i) => (
        <dl key={i} className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-1 rounded-xl bg-side px-3.5 py-2.5">
          {!one && <dt className="col-span-2 font-medium">{words(a.name)}</dt>}
          {Object.entries(a.args).map(([name, value]) => (
            <div key={name} className="contents">
              <dt className="text-quiet">{words(name)}</dt>
              <dd className="wrap-anywhere whitespace-pre-wrap">{typeof value === 'string' ? value : JSON.stringify(value)}</dd>
            </div>
          ))}
        </dl>
      ))}
      {outside && <p className="text-[13px] text-pretty text-warn">It read text from outside before it asked for this. Check that it is what you wanted.</p>}
      {one && can('rules') && <Always tool={one.name} on={always} set={setAlways} />}
      {not === null ? (
        <div className="flex flex-wrap gap-2">
          <Button look="solid" onClick={() => void yes()}>Yes, do it</Button>
          <Button onClick={() => setNot('')}>No</Button>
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
    <label className="flex items-center gap-2.5 text-[13px]">
      <input type="checkbox" checked={on} onChange={e => set(e.target.checked)} className="size-4 accent-accent" />
      Don’t ask me about this again
    </label>
  );
}

const WANTS: Record<string, string> = {
  sign_in: 'needs you to sign in', captcha: 'asks for a human', payment: 'asks for a payment', other: 'needs you',
};
function Yours({ of }: { of: Waiting }) {
  const wall = of.value.wall as { wants: string; site: string } | undefined;
  const done = (of.value.options as string[] | undefined)?.[0] ?? 'Done';
  return (
    <Card aria-label="The computer is yours" className="border-accent/50">
      <p className="flex items-center gap-2 font-medium">
        <MonitorIcon className="size-[18px] text-accent" />
        {wall?.site ? `${wall.site} ${WANTS[wall.wants] ?? WANTS.other}` : 'The computer is yours for a moment'}
      </p>
      <p className="text-pretty">{String(of.value.question)}</p>
      <p className="text-[13px] text-pretty text-quiet">While you have it, the agent sees nothing of what you type or do.</p>
      <div className="flex flex-wrap gap-2">
        <Button look="accent" onClick={() => go({ panel: 'computer' })}>Open the computer</Button>
        <Button onClick={() => void reply(of, done)}>{done}</Button>
      </div>
    </Card>
  );
}

function Secret({ of }: { of: Waiting }) {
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
