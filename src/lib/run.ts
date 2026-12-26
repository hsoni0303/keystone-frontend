/* The record of one question: who worked on it, what each did, and how it ended. It is made only from the run's events,
   so the same record comes out live, after a reload, and in a test. */
import { nameOf, parsed, type StreamEvent, type Told } from './stream';

type Data = Record<string, unknown>;
export interface Step {
  id: string;
  tool: string;
  args: Data;
  /** The call of the helper that did it; empty: the agent that was asked. */
  helper: string;
  at: number;
  ended?: number;
  ok?: boolean;
  /** The results it brought, by the name that figures cite. */
  holds: string[];
}
export type HelperState = 'next' | 'working' | 'done' | 'failed' | 'stopped';
export interface Helper {
  call: string;
  member: string;
  /** What it is about, where it is one of many. */
  label?: string;
  need: string;
  state: HelperState;
  at?: number;
  ended?: number;
  problem?: string | null;
}
export interface Flow {
  title: string;
  phases: { id: string; member: string; pieces: Helper[] }[];
  ended?: boolean;
}
export interface MadeFile {
  id: string;
  kind: string;
  title: string;
  files: { name: string; media_type: string; size: number }[];
  /** A picture that stands among the words. The rest opens beside the chat. */
  in_chat?: boolean;
}
export interface Researched {
  title: string;
  questions: { id: string; asks: string; state?: 'answered' | 'partly' | 'open'; missing?: string }[];
  /** `shown`: it could not be opened, and what the search service showed of it was used. */
  pages: { url: string; title: string; read: boolean; shown?: boolean }[];
  found: number;
  ended?: boolean;
}
export interface Waiting {
  id: string;
  value: Data;
}
export interface Checked {
  text: string;
  flags: string[];
  doubts: unknown[];
  data: Data;
  data_as_of?: string | null;
  figures: { ref: string; reads: string; meaning?: string | null }[];
}
export interface Run {
  id: string;
  state: 'working' | 'waiting' | 'done' | 'failed' | 'stopped';
  startedAt: number;
  endedAt?: number;
  /** The latest time known of it. */
  clock: number;
  /** Its events are read again, all at once: then only the times that the server names count. */
  late?: boolean;
  steps: Step[];
  /** Those asked one by one. Those of a flow stand in its phases. */
  helpers: Helper[];
  flows: Flow[];
  made: MadeFile[];
  /** How often its checks sent a draft back. */
  sentBack: number;
  steered: { id: string; text: string; read: boolean; helper?: string }[];
  computer?: { part: string; did: string };
  saved: { kind: string; key: string; text: string; before?: string | null }[];
  /** The agent that answers in the place of the one asked. */
  handedTo?: string;
  /** What came of it beside the answer: a chat of its own, an agent that was made, a stricter rule to keep. */
  came: Came[];
  research?: Researched;
  answer?: Checked;
  error?: string;
  /** The name of what went wrong. */
  code?: string;
  /** The arguments of calls, as they arrive. */
  typed: Record<string, string>;
  /** Up to which event it was read. */
  seen: number;
}

export type Came =
  | { what: 'chat'; id: string; title: string; takes: number | null }
  | { what: 'agent'; id: string; name: string; how: 'made' | 'changed' | 'deleted' }
  | { what: 'job'; id: string; name: string; runs: string }
  | { what: 'rule'; id: string; tool: string; may: string }
  | { what: 'doubt'; id: string; tool: string }
  | { what: 'file'; id: string; path: string }
  | { what: 'draft'; id: string }
  | { what: 'connect'; id: string; provider: string };

export const newRun = (id: string, at = Date.now()): Run => ({
  id, state: 'working', startedAt: at, clock: at, steps: [], helpers: [], flows: [], made: [], sentBack: 0,
  steered: [], saved: [], came: [], typed: {}, seen: 0,
});

/** Handing in a draft is no step a person needs to see, and helpers are shown for themselves. */
const QUIET = /^(submit|edit)_(answer|report)$|^(delegate|run_phases)$/;
const LATE = 3000;

const ended = (run: Run) => run.state !== 'working';
const every = (run: Run, change: (h: Helper) => Helper): Run => ({
  ...run,
  helpers: run.helpers.map(change),
  flows: run.flows.map(f => ({ ...f, phases: f.phases.map(p => ({ ...p, pieces: p.pieces.map(change) })) })),
});
const pieces = (run: Run) => run.flows.flatMap(f => f.phases.flatMap(p => p.pieces));

/** All who work on it, or did. */
export const crew = (run: Run) => [...run.helpers, ...pieces(run)];
/** How many of them are through; where the person stopped it all, only those that came to an end before. */
export const through = (run: Run, of: Helper[]) =>
  of.filter(h => h.state === 'done' || h.state === 'failed' || (h.state === 'stopped' && run.state === 'working')).length;
export const atWork = (run: Run) => crew(run).filter(h => h.state === 'working');

function finish(run: Run, state: Exclude<Run['state'], 'working'>, more: Partial<Run> = {}): Run {
  const left = state === 'waiting' ? run : every(run, h => (h.state === 'working' ? { ...h, state: 'stopped' } : h));
  return { ...left, state, endedAt: run.clock, typed: {}, ...more };
}

/** The state of a helper whose work ended; one that the person stopped is no failure. */
const endState = (status: unknown, was: Helper): HelperState =>
  status === 'done' || status === 'handoff' ? 'done'
  : was.state === 'stopped' || status === 'not_run' || status === 'stopped' ? 'stopped' : 'failed';

/** The last phase of this name in the flow that goes on. */
function inPhase(run: Run, id: unknown, change: (p: Flow['phases'][0]) => Flow['phases'][0]): Run {
  const flow = run.flows.length - 1;
  return {
    ...run,
    flows: run.flows.map((f, i) => (i === flow ? { ...f, phases: f.phases.map(p => (p.id === id ? change(p) : p)) } : f)),
  };
}

const looked = (run: Run, change: (r: Researched) => Partial<Researched>): Run =>
  run.research ? { ...run, research: { ...run.research, ...change(run.research) } } : run;

const came = (run: Run, it: Came): Run => ({ ...run, came: [...run.came.filter(c => c.what !== it.what || c.id !== it.id), it] });

/** The run after one more event. */
export function add(before: Run, event: StreamEvent, id = 0, now = Date.now()): Run {
  if (id && id <= before.seen) return before;
  const told = (event.type === 'CUSTOM' && typeof event.value === 'object' ? event.value : {}) as Partial<Told>;
  const sent = told.at ? Date.parse(told.at) : 0;
  const late = sent ? now - sent > LATE : before.late;
  const from = sent && sent < before.startedAt ? { ...before, startedAt: sent, clock: sent } : before;
  const clock = Math.max(from.clock, sent || (late ? 0 : now));
  const run: Run = { ...from, clock, late, seen: Math.max(before.seen, id) };
  if (ended(before)) return run;
  const data = told.data ?? {};
  const name = nameOf(event);

  switch (name) {
    case 'TOOL_CALL_ARGS': {
      const call = String(event.toolCallId);
      return { ...run, typed: { ...run.typed, [call]: (run.typed[call] ?? '') + String(event.delta ?? '') } };
    }
    case 'tool.called': {
      const step = String(data.id);
      if (QUIET.test(String(data.tool)) || run.steps.some(s => s.id === step)) return run;
      const args = parsed(run.typed[step]);
      return {
        ...run,
        steps: [...run.steps, {
          id: step, tool: String(data.tool), args: args && typeof args === 'object' ? (args as Data) : {},
          helper: told.call_id ?? '', at: clock, holds: [],
        }],
      };
    }
    case 'TOOL_CALL_RESULT': {
      const meta = (event.metadata as { langgraph?: { artifact?: Data } } | undefined)?.langgraph?.artifact ?? {};
      const ok = !meta.not_done && !/^(can't |\w+ (says: |can't be reached|failed \(|broke off))/i.test(String(event.content));
      return { ...run, steps: run.steps.map(s => (s.id === event.toolCallId ? { ...s, ended: clock, ok, holds: (meta.result_ids as string[] | undefined) ?? [] } : s)) };
    }
    case 'delegation.started': {
      const call = String(data.call_id);
      const need = String(data.need ?? '');
      if (pieces(run).some(h => h.call === call)) return every(run, h => (h.call === call ? { ...h, need } : h));
      const helper: Helper = { call, member: String(data.member), need, state: 'working', at: clock };
      return { ...run, helpers: [...run.helpers.filter(h => h.call !== call), helper] };
    }
    case 'delegation.finished':
      return every(run, h =>
        h.call === data.call_id && h.state === 'working' && !pieces(run).includes(h)
          ? { ...h, state: endState(data.status, h), ended: clock } : h);
    case 'workflow.started': {
      const phases = (data.phases as { id: string; member: string }[]).map(p => ({ id: p.id, member: p.member, pieces: [] }));
      return { ...run, flows: [...run.flows, { title: String(data.title), phases }] };
    }
    case 'workflow.phase_started':
      return inPhase(run, data.id, p => ({
        ...p,
        pieces: ((data.labels as (string | null)[] | undefined) ?? []).map((label, i): Helper => ({
          call: `${p.id}:${i + 1}`, member: p.member, label: label ?? `${i + 1}`, need: '', state: 'next',
        })),
      }));
    case 'workflow.piece_started':
      return inPhase(run, data.phase, p => ({
        ...p,
        pieces: p.pieces.map((h, i) => (i + 1 === data.nr
          ? { ...h, call: String(data.call_id ?? h.call), state: 'working', at: clock } : h)),
      }));
    case 'workflow.piece_ended':
      return inPhase(run, data.phase, p => ({
        ...p,
        pieces: p.pieces.map((h, i) => (i + 1 === data.nr
          ? { ...h, state: endState(data.status, h), problem: data.problem as string | null, ended: clock } : h)),
      }));
    case 'workflow.ended':
      return { ...run, flows: run.flows.map((f, i) => (i === run.flows.length - 1 ? { ...f, ended: true } : f)) };
    case 'artifact.made':
      return { ...run, made: [...run.made, data.artifact as MadeFile] };
    case 'computer.used':
      return { ...run, computer: { part: String(data.part), did: String(data.did) } };
    case 'memory.saved':
      return {
        ...run,
        saved: [...run.saved, {
          kind: String(data.kind), key: String(data.key), text: String(data.text ?? data.title ?? ''), before: data.before as string | null,
        }],
      };
    case 'research.started':
      return { ...run, research: { title: String(data.title), questions: data.questions as Researched['questions'], pages: [], found: 0 } };
    case 'research.read':
    case 'research.not_read':
      return looked(run, r => ({
        pages: [...r.pages.filter(p => p.url !== data.url), { url: String(data.url), title: String(data.title ?? ''), read: name === 'research.read', shown: data.shown === true }],
      }));
    case 'research.round_ended': {
      const states = new Map((data.states as { question: string; state: 'open'; missing: string }[]).map(s => [s.question, s]));
      return looked(run, r => ({
        found: Number(data.evidence),
        questions: r.questions.map(q => ({ ...q, state: states.get(q.id)?.state ?? q.state, missing: states.get(q.id)?.missing ?? q.missing })),
      }));
    }
    case 'research.ended':
      return looked(run, () => ({ ended: true, found: Number(data.evidence) }));
    case 'thread.opened':
      return came(run, { what: 'chat', id: String(data.thread_id), title: String(data.title), takes: (data.takes as number | null) ?? null });
    case 'standing.proposed': {
      const job = data.standing as { id: string; title: string; runs: string };
      return came(run, { what: 'job', id: job.id, name: job.title, runs: job.runs });
    }
    case 'work.handed_on':
      return { ...run, handedTo: String(data.agent) };
    case 'agent.made':
    case 'agent.changed':
    case 'agent.deleted':
      return came(run, { what: 'agent', id: String(data.id), name: String(data.name), how: name.slice(6) as 'made' });
    case 'rule.offered':
      return came(run, { what: 'rule', id: String(data.id), tool: String(data.tool), may: String(data.may) });
    case 'action.checked':
      return data.worked === false ? came(run, { what: 'doubt', id: String(data.id), tool: String(data.tool) }) : run;
    case 'folder.saved':
      return came(run, { what: 'file', id: String(data.path), path: String(data.path) });
    case 'draft.made':
      return came(run, { what: 'draft', id: String((data.draft as Data).id) });
    case 'connection.needed':
      return came(run, { what: 'connect', id: String(data.provider), provider: String(data.provider) });
    case 'steer.received':
      return { ...run, steered: [...run.steered, { id: String(data.id), text: String(data.text), read: false, helper: (data.target as string | null) ?? undefined }] };
    case 'steer.delivered':
      return { ...run, steered: run.steered.map(s => ((data.ids as string[]).includes(s.id) ? { ...s, read: true } : s)) };
    case 'answer.refused':
      return { ...run, sentBack: run.sentBack + 1 };
    case 'answer':
      return { ...run, answer: data as unknown as Checked };
    case 'on_interrupt':
      return finish(run, 'waiting');
    case 'RUN_FINISHED':
      return finish(run, 'done');
    case 'RUN_ERROR':
      return event.code === 'run.cancelled' ? finish(run, 'stopped') : finish(run, 'failed', { error: String(event.message), code: String(event.code) });
  }
  return run;
}

/** Marks a helper as stopped at once; the server's word follows. */
export const stopped = (run: Run, call: string) =>
  every(run, h => (h.call === call && h.state === 'working' ? { ...h, state: 'stopped' } : h));
