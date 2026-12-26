/* The helpers at work: how many, what each does now, and a way to stop or steer one of them. */
import { CornerDownRightIcon, SquareIcon } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { useChat, useRoom } from '@/lib/chat';
import { useCan, useDo } from '@/lib/data';
import { count, did, lasted, words } from '@/lib/format';
import { go } from '@/lib/nav';
import { atWork, crew, through, type Helper, type Run } from '@/lib/run';
import { Button, Empty, Field, Icon, useNow } from '@/ui';
import { Figure, type Mood } from '@/ui/figure';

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
    <button onClick={() => go({ panel: 'helpers' })} className="rise flex h-9 max-w-full items-center gap-2.5 justify-self-start rounded-full border bg-card pr-4 pl-2.5 text-[12.5px] hover:bg-soft">
      <Faces of={working} />
      <span className="truncate">
        <b className="font-semibold">{count(working.length, 'helper')} at work</b>
        {all.length > working.length && <span className="nums text-quiet"> · {ready} of {all.length} ready</span>}
      </span>
    </button>
  );
}
const Faces = ({ of }: { of: Helper[] }) => (
  <span aria-hidden className="flex -space-x-1">{of.slice(0, 5).map(h => <Figure key={h.call} of={h.member} piece={h.label} mood="working" size={20} />)}</span>
);

export function Helpers() {
  const run = useChat(lastRun);
  const now = useNow(run?.state === 'working');
  if (!run || !crew(run).length)
    return <Empty>No helpers yet.</Empty>;
  return (
    <div className="grid content-start gap-6">
      {run.flows.map((f, i) => (
        <section key={i} className="grid gap-4">
          <h3 className="font-semibold text-pretty">{f.title}</h3>
          {f.phases.map(p => {
            const ready = through(run, p.pieces);
            return (
              <div key={p.id} className="grid gap-1">
                <p className="nums flex justify-between text-[12.5px] text-quiet">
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

const STATE: Record<Helper['state'], { say: string; mood: Mood }> = {
  next: { say: 'Waits its turn', mood: 'asleep' },
  working: { say: 'Has begun', mood: 'working' },
  done: { say: 'Ready', mood: 'done' },
  failed: { say: 'Came to no result', mood: 'blocked' },
  stopped: { say: 'Stopped', mood: 'asleep' },
};
function One({ of: h, run, now }: { of: Helper; run: Run; now: number }) {
  const { steer, stopHelper } = useRoom();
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
        <Figure of={h.member} piece={h.label} mood={STATE[h.state].mood} still={!working} size={26} />
        <span className="grid min-w-0 flex-1">
          <span className="truncate" title={h.need}>{h.label ?? words(h.member)}</span>
          <span aria-live="off" className="truncate text-[12.5px] text-quiet">{say}</span>
        </span>
        {h.at && <span className="nums text-[12.5px] text-quiet">{lasted((h.ended ?? (working ? now : run.clock)) - h.at)}</span>}
        {working && can('steering') && (
          <>
            <Icon name={`Tell ${h.label ?? words(h.member)} something`} className="size-8" onClick={() => setTells(!tells)}><CornerDownRightIcon /></Icon>
            <Icon name={`Stop ${h.label ?? words(h.member)}`} className="size-8" onClick={() => void act(() => stopHelper(h.call))}><SquareIcon className="size-3! fill-current" /></Icon>
          </>
        )}
      </div>
      {tells && working && (
        <form
          className="rise mt-1.5 flex gap-2 pl-10"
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
