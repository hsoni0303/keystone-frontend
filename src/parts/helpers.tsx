/* The helpers at work: how many, what each does now, and a way to stop or steer one of them. */
import { CheckIcon, CircleDashedIcon, CornerDownRightIcon, SquareIcon, TriangleAlertIcon, XIcon } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { steer, stopHelper, useChat } from '@/lib/chat';
import { useCan, useDo } from '@/lib/data';
import { cn, count, did, lasted, words } from '@/lib/format';
import { go } from '@/lib/nav';
import { atWork, crew, through, type Helper, type Run } from '@/lib/run';
import { Button, Empty, Field, Icon, useNow } from '@/ui';

export const lastRun = (s: { messages: { id: string; role: string }[]; runs: Record<string, Run> }) => {
  const question = s.messages.findLast(m => m.role === 'user')?.id;
  return question ? s.runs[question] : undefined;
};

/** One line over the composer while helpers work: how many, and the way to all of them. */
export function HelpersLine({ open }: { open: boolean }) {
  const run = useChat(lastRun);
  const working = run ? atWork(run) : [];
  if (!run || run.state !== 'working' || !working.length || open) return null;
  const all = crew(run);
  const ready = through(run, all);
  return (
    <button onClick={() => go({ panel: 'helpers' })} className="rise flex h-9 max-w-full items-center gap-2.5 justify-self-start rounded-full border bg-card pr-4 pl-2.5 text-[13px] hover:bg-soft">
      <Dots all={all} />
      <span className="truncate">
        <b className="font-semibold">{count(working.length, 'helper')} at work</b>
        {all.length > working.length && <span className="nums text-quiet"> · {ready} of {all.length} ready</span>}
      </span>
    </button>
  );
}
const Dots = ({ all }: { all: Helper[] }) => (
  <span aria-hidden className="flex gap-[3px]">
    {all.slice(0, 14).map(h => (
      <i key={h.call} className={cn('size-[7px] rounded-full bg-line', h.state === 'working' && 'busy bg-accent', h.state === 'done' && 'bg-accent', (h.state === 'failed' || h.state === 'stopped') && 'bg-warn')} />
    ))}
  </span>
);

export function Helpers() {
  const run = useChat(lastRun);
  const now = useNow(run?.state === 'working');
  if (!run || !crew(run).length)
    return <Empty>When a question is split among several helpers, each of them stands here with what it is doing.</Empty>;
  return (
    <div className="grid content-start gap-6 p-4">
      {run.flows.map((f, i) => (
        <section key={i} className="grid gap-4">
          <h3 className="font-semibold text-pretty">{f.title}</h3>
          {f.phases.map(p => {
            const ready = through(run, p.pieces);
            return (
              <div key={p.id} className="grid gap-1">
                <p className="nums flex justify-between text-[13px] text-quiet">
                  <span>{f.phases.length > 1 ? words(p.id) : 'Ready'}</span>
                  <span>{p.pieces.length ? `${ready} of ${p.pieces.length}` : 'Comes next'}</span>
                </p>
                <progress aria-label={words(p.id)} max={p.pieces.length || 1} value={ready} className="h-1 w-full overflow-hidden rounded-full accent-accent [&::-webkit-progress-bar]:bg-soft [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-accent [&::-webkit-progress-value]:transition-[inline-size]" />
                <ul>{p.pieces.map(h => <One key={h.call} of={h} run={run} now={now} />)}</ul>
              </div>
            );
          })}
        </section>
      ))}
      {run.helpers.length > 0 && <ul>{run.helpers.map(h => <One key={h.call} of={h} run={run} now={now} />)}</ul>}
    </div>
  );
}

const STATE = {
  next: { say: 'Waits its turn', icon: <CircleDashedIcon className="text-quiet" /> },
  working: { say: 'Has begun', icon: <i className="busy size-2.5 rounded-full bg-accent" /> },
  done: { say: 'Ready', icon: <CheckIcon className="text-accent" /> },
  failed: { say: 'Came to no result', icon: <TriangleAlertIcon className="text-warn" /> },
  stopped: { say: 'Stopped', icon: <XIcon className="text-quiet" /> },
};
function One({ of: h, run, now }: { of: Helper; run: Run; now: number }) {
  const act = useDo();
  const can = useCan();
  const [tells, setTells] = useState(false);
  const [text, setText] = useState('');
  const last = run.steps.findLast(s => s.helper === h.call);
  const working = h.state === 'working' && run.state === 'working';
  const say = h.state === 'failed' && h.problem ? h.problem : working && last ? did(last.tool, last.args)
    : h.state === 'next' && run.state !== 'working' ? 'Was not begun' : STATE[h.state].say;
  return (
    <li className="border-b py-2 last:border-0">
      <div className="flex min-h-9 items-center gap-3">
        <span className="grid size-5 shrink-0 place-items-center [&_svg]:size-4">{STATE[h.state].icon}</span>
        <span className="grid min-w-0 flex-1">
          <span className="truncate" title={h.need}>{h.label ?? words(h.member)}</span>
          <span aria-live="off" className="truncate text-[13px] text-quiet">{say}</span>
        </span>
        {h.at && <span className="nums text-[12px] text-quiet">{lasted((h.ended ?? (working ? now : run.clock)) - h.at)}</span>}
        {working && can('steering') && (
          <>
            <Icon name={`Tell ${h.label ?? words(h.member)} something`} className="size-8" onClick={() => setTells(!tells)}><CornerDownRightIcon /></Icon>
            <Icon name={`Stop ${h.label ?? words(h.member)}`} className="size-8" onClick={() => void act(() => stopHelper(h.call))}><SquareIcon className="size-3! fill-current" /></Icon>
          </>
        )}
      </div>
      {tells && working && (
        <form
          className="rise mt-1.5 flex gap-2 pl-8"
          onSubmit={async e => {
            e.preventDefault();
            const read = text.trim() && (await act(() => steer(text.trim(), h.call)));
            setTells(false);
            setText('');
            toast(read ? 'It reads that before its next step.' : 'It was ready before it could read that.');
          }}
        >
          <Field autoFocus aria-label="What should it know?" placeholder="What should it know?" value={text} onChange={e => setText(e.target.value)} className="h-9" />
          <Button small type="submit" look="solid" className="h-9">Tell it</Button>
        </form>
      )}
    </li>
  );
}
