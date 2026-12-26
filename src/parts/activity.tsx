/* What was done for a question: a picture of who worked, the helpers, and every step in the order it happened. */
import { RotateCcwIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useChat, useRoom } from '@/lib/chat';
import { useFace } from '@/lib/face';
import { useParts } from '@/lib/data';
import { count, did, does, lasted, words } from '@/lib/format';
import { crew, type Run, type Step } from '@/lib/run';
import { Empty, Lines, Pills, useNow } from '@/ui';
import { Figure } from '@/ui/figure';
import { Graph } from './graph';
import { Helpers, lastRun } from './helpers';

/** What goes on right now, in a few words. */
export function doing(run: Run): string {
  if (run.research && !run.research.ended) return 'Looking into it';
  const last = run.steps.findLast(s => !s.helper);
  const busy = crew(run).filter(h => h.state === 'working');
  if (busy.length > 1) return `${count(busy.length, 'helper')} at work`;
  if (busy.length) {
    const its = run.steps.findLast(s => s.helper === busy[0].call);
    return its ? `${words(busy[0].member)}: ${(its.ended ? did : does)(its.tool, its.args)}` : `${words(busy[0].member)} is at work`;
  }
  if (run.sentBack) return 'Checking the figures of the answer';
  if (last) return last.ended ? 'Thinking about what it found' : does(last.tool, last.args);
  return 'Thinking';
}

/** The same thing done several times in a row is one line. */
function lines(steps: Step[]) {
  const found: (Step & { say: string; times: number })[] = [];
  for (const s of steps) {
    const say = did(s.tool, s.args);
    const last = found.findLast(f => f.helper === s.helper);
    if (last?.say === say && last.ok === s.ok) last.times++;
    else found.push({ ...s, say, times: 1 });
  }
  return found;
}

type View = 'activity' | 'helpers';
const VIEWS: Record<View, string> = { activity: 'Graph', helpers: 'Helpers' };

/** Who worked on the last question and how: as a picture with every step under it, and each helper with what it does. `view`: the one shown first. */
export function Activity({ view = 'activity' }: { view?: View }) {
  const { useIt, readRecord } = useRoom();
  const run = useChat(lastRun);
  const question = useChat(s => s.messages.findLast(m => m.role === 'user')?.id);
  const { of: agent } = useFace();
  const has = useParts();
  const [chosen, setChosen] = useState<View>();
  const [gone, setGone] = useState(false);
  const now = useNow(run?.state === 'working');
  useEffect(() => setChosen(undefined), [view]);
  useEffect(() => {
    setGone(false);
    if (question && !useIt.getState().runs[question]) void readRecord(question).then(there => setGone(!there));
  }, [question, readRecord, useIt]);
  if (!question) return <Empty>Nothing at work.</Empty>;
  if (!run) return gone ? <Empty>How this answer was made is not kept any more.</Empty> : <Lines />;
  const views = (['activity', 'helpers'] as const).filter(v => (v === 'helpers' ? has('helpers') && crew(run).length > 0 : has('activity')));
  const shown = views.includes(chosen ?? view) ? (chosen ?? view) : views[0];
  return (
    <div className="grid grid-cols-1 content-start gap-4 px-4 pt-1 pb-6">
      {views.length > 1 && <Pills name="How to look at it" of={views.map(v => [v, VIEWS[v]])} value={shown} go={v => setChosen(v as View)} />}
      {shown === 'helpers' ? <Helpers /> : <><Graph key={run.id} run={run} lead={agent} now={now} /><Steps run={run} /></>}
    </div>
  );
}

function Steps({ run }: { run: Run }) {
  const { of: agent } = useFace();
  const names = new Map(crew(run).map(h => [h.call, h]));
  return (
    <div className="grid content-start gap-1">
      {run.steps.length > 0 && (
        <p className="nums text-[12.5px] text-quiet">
          {count(run.steps.length, 'step')}{run.sentBack > 0 && `, checked and corrected ${run.sentBack === 1 ? 'once' : `${run.sentBack} times`}`}
        </p>
      )}
      <ol className="grid">
        {lines(run.steps).map(s => {
          const helper = names.get(s.helper);
          const who = helper && (helper.label ?? words(helper.member));
          return (
            <li key={s.id} className="flex min-h-11 items-center gap-3 border-b py-2 last:border-0">
              <Figure of={helper?.member ?? agent} piece={helper?.label} size={22} still={s.ok !== undefined} mood={s.ok === undefined ? 'working' : s.ok ? 'idle' : 'blocked'} />
              <span className="min-w-0 flex-1">
                <span className="wrap-anywhere">{s.say}{s.times > 1 && <span className="nums text-quiet">, {s.times} times</span>}</span>
                {who && names.size > 1 && !s.say.includes(who) && <span className="block text-[12.5px] text-quiet">{who}</span>}
                {s.ok === false && <span className="block text-[12.5px] text-warn">Came to no result</span>}
              </span>
              <span className="nums text-[12.5px] text-quiet">{lasted(s.at - run.startedAt)}</span>
            </li>
          );
        })}
      </ol>
      {run.steered.map((s, i) => (
        <p key={i} className="flex items-center gap-2 text-[12.5px] text-quiet"><RotateCcwIcon className="size-3.5" /> You said: “{s.text}” {s.read ? '(read)' : '(not read yet)'}</p>
      ))}
    </div>
  );
}
