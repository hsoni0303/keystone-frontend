/* What was done for a question, step by step, in the order it happened. */
import { CheckIcon, RotateCcwIcon, XIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { readRecord, useChat } from '@/lib/chat';
import { count, did, does, lasted, words } from '@/lib/format';
import { crew, type Run, type Step } from '@/lib/run';
import { Empty, Lines, useNow } from '@/ui';
import { lastRun } from './helpers';

/** What goes on right now, in a few words. */
export function doing(run: Run): string {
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

export function Activity() {
  const run = useChat(lastRun);
  const question = useChat(s => s.messages.findLast(m => m.role === 'user')?.id);
  const [gone, setGone] = useState(false);
  const now = useNow(run?.state === 'working');
  useEffect(() => {
    setGone(false);
    if (question && !useChat.getState().runs[question]) void readRecord(question).then(there => setGone(!there));
  }, [question]);
  if (!question) return <Empty>Ask something, and each step that is taken for it stands here.</Empty>;
  if (!run) return gone ? <Empty>The steps of this answer are not kept any more.</Empty> : <Lines />;
  const names = new Map(crew(run).map(h => [h.call, h.label ?? words(h.member)]));
  return (
    <div className="grid content-start gap-4 p-4">
      <p className="nums text-[13px] text-quiet">
        {count(run.steps.length, 'step')}
        {names.size > 0 && ` · ${count(names.size, 'helper')}`} · {lasted((run.endedAt ?? now) - run.startedAt)}
        {run.sentBack > 0 && ` · checked and corrected ${run.sentBack === 1 ? 'once' : `${run.sentBack} times`}`}
      </p>
      <ol className="grid">
        {lines(run.steps).map(s => (
          <li key={s.id} className="flex min-h-9 items-start gap-3 border-b py-2 last:border-0">
            <span className="mt-1 grid size-4 shrink-0 place-items-center [&_svg]:size-4">
              {s.ok === undefined ? <i className="busy size-2 rounded-full bg-accent" />
                : s.ok ? <CheckIcon className="text-accent" /> : <XIcon className="text-quiet" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="wrap-anywhere">{s.say}{s.times > 1 && <span className="nums text-quiet"> · {s.times} times</span>}</span>
              {s.helper && <span className="block text-[13px] text-quiet">{names.get(s.helper) ?? 'A helper'}</span>}
            </span>
            <span className="nums text-[12px] text-quiet">{lasted(s.at - run.startedAt)}</span>
          </li>
        ))}
      </ol>
      {run.steered.map((s, i) => (
        <p key={i} className="flex items-center gap-2 text-[13px] text-quiet"><RotateCcwIcon className="size-3.5" /> You said: “{s.text}” {s.read ? '(read)' : '(not read yet)'}</p>
      ))}
    </div>
  );
}
