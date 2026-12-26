/* The open chat: its messages, the record of each question, what waits for the person, and the queue. */
import { create } from 'zustand';
import { call, Refused, send, why } from './api';
import { go, usePlace } from './nav';
import { add, newRun, stopped, type Run, type Waiting } from './run';
import { events, nameOf, type StreamEvent } from './stream';

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  at?: string;
  /** News that a job told by itself; it stands in the lasting chat. */
  news?: { id: string; name: string; thread_id: string | null };
}
export interface Queued {
  id: string;
  text: string;
  position: number;
  run_id: string;
}
export interface Queue {
  paused: boolean;
  paused_because: string | null;
  running: string | null;
  items: Queued[];
  unread: { id: string; text: string; why: string }[];
}
interface Live {
  /** The run that streams now; the question it belongs to has the record. */
  run: string;
  question: string;
  hangUp: AbortController;
}
interface Chat {
  thread: string | null;
  agent: string | null;
  /** The person's own agent whose chat this is. */
  own: { id: string; name: string } | null;
  messages: Message[];
  /** The record of each question, by the question's id. */
  runs: Record<string, Run>;
  live: Live | null;
  waiting: Waiting[];
  queue: Queue | null;
  loading: boolean;
  problem: string | null;
}
const EMPTY: Chat = {
  thread: null, agent: null, own: null, messages: [], runs: {}, live: null, waiting: [], queue: null, loading: false, problem: null,
};
export const useChat = create<Chat>(() => EMPTY);
const { getState: get, setState: set } = useChat;

/** Called when something that lists show has changed. The app has the lists read again. */
let changed: (what?: string) => void = () => {};
export const onChange = (tell: typeof changed) => void (changed = tell);

const id = () => crypto.randomUUID().replaceAll('-', '').slice(0, 12);
export const answerOf = (question: string) => `${question}-answer`;
const patch = (question: string, change: (r: Run) => Run) =>
  set(s => ({ runs: { ...s.runs, [question]: change(s.runs[question] ?? newRun(question)) } }));

export function newChat(own: Chat['own'] = null) {
  get().live?.hangUp.abort();
  set({ ...EMPTY, own });
}

/** Opens a chat as it stands, and follows what goes on in it. */
export async function openChat(thread: string) {
  if (get().thread === thread) return;
  get().live?.hangUp.abort();
  set({ ...EMPTY, thread, loading: true });
  try {
    await read(thread);
  } catch (e) {
    if (get().thread === thread) set({ loading: false, problem: why(e) });
  }
}

async function read(thread: string) {
  type Kept = { messages: Message[]; waiting: Waiting[]; running: string | null };
  type Summary = { agent: string; run_id: string | null; status: string | null; own_agent?: string | null };
  const lasting = usePlace.getState().page === 'assistant' ? await call<Kept & Summary & { thread_id: string }>('/assistant') : null;
  const [kept, summary]: [Kept, Summary] = lasting?.thread_id === thread ? [lasting, { ...lasting, status: null }] : await Promise.all([
    call<Kept>(`/threads/${thread}/messages`),
    call<Summary>(`/threads/${thread}`),
  ]);
  if (get().thread !== thread) return;
  const whose = summary.own_agent;
  if (whose && get().own?.id !== whose)
    void call<{ id: string; name: string }>(`/own-agents/${whose}`).then(own => get().thread === thread && set({ own }), () => undefined);
  // a question that failed before it was begun is kept nowhere
  const problem = !kept.messages.length && summary.status === 'failed' ? 'This question could not be worked on. Please ask it again.' : null;
  set({ messages: kept.messages, waiting: kept.waiting, agent: summary.agent, loading: false, problem });
  void readQueue(thread);
  const question = kept.messages.findLast(m => m.role === 'user')?.id;
  if (kept.running && !get().live) void attach(thread, kept.running, question ?? kept.running.replace(/^q-/, ''));
}

/** The record of an earlier question, as long as the server keeps its events. */
export async function readRecord(question: string) {
  const { thread, runs } = get();
  if (!thread || runs[question]) return;
  const last = await call<{ run_id: string | null }>(`/threads/${thread}`).catch(() => null);
  const isLast = get().messages.findLast(m => m.role === 'user')?.id === question;
  const tries = new Set([question, `q-${question}`, ...(isLast && last?.run_id ? [last.run_id] : [])]);
  let run: Run | undefined;
  for (const one of tries) {
    if (run && one === `q-${question}`) continue; // it was asked at once, and not from the queue
    try {
      const answer = await send(`/threads/${thread}/runs/${one}/stream?after=0`);
      run = run ? { ...run, state: 'working', seen: 0 } : undefined;
      for await (const [nr, event] of events(answer)) {
        run = add(run ?? newRun(question), event, nr);
      }
    } catch {
      continue; // not kept any more
    }
  }
  if (run && get().thread === thread) patch(question, () => run);
  return !!run;
}
/** Reads a stream into the record of its question until the run ends; a lost connection is taken up where it broke. */
async function follow(thread: string, question: string, run: string, open: (after: number, signal: AbortSignal) => Promise<Response>) {
  const hangUp = new AbortController();
  get().live?.hangUp.abort();
  set({ live: { run, question, hangUp }, waiting: [], problem: null });
  patch(question, r => ({ ...r, state: 'working', seen: 0, endedAt: undefined, clock: Math.max(r.clock, r.endedAt ?? 0) }));
  let pending: [number, StreamEvent][] = [];
  let timer = 0;
  const flush = () => {
    timer = 0;
    const those = pending;
    pending = [];
    if (hangUp.signal.aborted || !those.length) return;
    patch(question, r => those.reduce((was, [nr, e]) => add(was, e, nr), r));
    for (const [, e] of those) heard(thread, e);
  };
  const isOver = () => (flush(), get().runs[question]?.state !== 'working');
  for (let tries = 0; !hangUp.signal.aborted; tries++) {
    try {
      const answer = await open(tries ? (get().runs[question]?.seen ?? 0) : 0, hangUp.signal);
      for await (const one of events(answer)) {
        tries = 0;
        pending.push(one);
        timer ||= window.setTimeout(flush, 40);
      }
      if (isOver()) break;
    } catch (e) {
      if (hangUp.signal.aborted) return;
      if (e instanceof Refused && e.status && e.status !== 503) {
        fail(question, e);
        break;
      }
    }
    if (tries >= 6) {
      fail(question, new Refused(0, 'offline', 'The connection was lost. The work goes on; open the chat again to see it.'));
      break;
    }
    await new Promise(later => setTimeout(later, 400 * 2 ** tries));
  }
  window.clearTimeout(timer);
  if (hangUp.signal.aborted) return;
  set({ live: null });
  changed();
  await after(thread, question);
}

const fail = (question: string, e: unknown) =>
  patch(question, r => ({ ...r, state: 'failed', endedAt: r.clock, error: why(e) }));

function withNews(before: Message[], now: Message[]) {
  const out = [...now];
  before.forEach((m, i) => {
    if (!m.news) return;
    const at = out.findIndex(o => o.id === before[i - 1]?.id);
    out.splice(at + 1 || (i ? out.length : 0), 0, m);
  });
  return out;
}

/** What an event means for more than the record. */
function heard(thread: string, e: StreamEvent) {
  if (get().thread !== thread) return;
  const name = nameOf(e);
  // the snapshot has no news and no times: what is known of them stays, in its place
  if (name === 'MESSAGES_SNAPSHOT') set(s => ({ messages: withNews(s.messages, e.messages as Message[]) }));
  if (name === 'RUN_STARTED') changed('chats');
  if (/^(chat\.titled|standing\.|todo\.|thread\.opened|note\.|agent\.|folder\.|artifact\.made|computer\.used)/.test(name)) changed(name.split('.')[0]);
}

/** After a run: what waits for the person, and the next question of the queue, which starts by itself. */
async function after(thread: string, question: string) {
  await readQueue(thread);
  await read(thread).catch(() => {});
  if (get().runs[question]?.handedTo && !get().live) return keepUp(thread); // its colleague begins in a moment
  if (get().queue?.items.length && !get().queue?.paused && !get().live)
    setTimeout(() => void (get().thread === thread && !get().live && read(thread).catch(() => {})), 700);
}

const attach = (thread: string, run: string, question: string) =>
  follow(thread, question, run, (after, signal) => send(`/threads/${thread}/runs/${run}/stream?after=${after}`, { signal }));

/** Something else than this page asks in a chat (a call): opens it, and follows the answer as soon as it is begun. */
export async function keepUp(thread: string, tries = 8) {
  if (!get().thread) {
    set({ ...EMPTY, thread, agent: get().agent });
    go({ page: 'chat', chat: thread });
  }
  if (get().thread !== thread || get().live) return;
  await read(thread).catch(() => {});
  if (tries && !get().live) setTimeout(() => void keepUp(thread, tries - 1), 250);
}

function start(thread: string, agent: string, run: string, question: string, more: Record<string, unknown>) {
  const json = {
    threadId: thread, runId: run, state: {}, messages: [], tools: [], context: [], forwardedProps: {}, ...more,
  };
  return follow(thread, question, run, (after, signal) =>
    after || get().runs[question]?.seen
      ? send(`/threads/${thread}/runs/${run}/stream?after=${after}`, { signal })
      : send(`/agents/${agent}`, { json, signal }));
}

export interface Asked {
  agent: string;
  /** What was said rather than written: the answer is made to be heard. */
  spoken?: boolean;
  /** How deep to look: a step of the project's. */
  depth?: string;
  files?: File[];
}
/** Asks. While an answer is made, the question goes in line. */
export async function ask(text: string, { agent, spoken, depth, files = [] }: Asked) {
  const said = text.trim();
  if (!said) return;
  const thread = get().thread ?? id();
  const run = id();
  const { own } = get();
  if (own && !get().thread) await call(`/threads/${thread}/own-agent`, { method: 'PUT', json: { agent: own.id } });
  // the files are there before the question that is about them
  for (const file of files) await send(`/threads/${thread}/attachments?name=${encodeURIComponent(file.name)}`, { body: file });
  if (get().live && get().thread) return void (await enqueue(said, agent, depth));
  if (!get().thread) {
    set({ ...EMPTY, thread, agent, own });
    go({ page: 'chat', chat: thread });
  }
  const message = { id: run, role: 'user' as const, content: said };
  set(s => ({ messages: [...s.messages, message], waiting: [] }));
  patch(run, () => newRun(run));
  await start(thread, get().agent ?? agent, run, run, {
    messages: [message],
    forwardedProps: { ...(spoken && { spoken }), ...(depth && { depth }) },
  });
}

/** Answers what a run waits for: a text, or `{decisions}` for an approval. */
export async function reply(to: Waiting, payload: unknown) {
  const { thread, agent, messages } = get();
  if (!thread || !agent) return;
  const question = messages.findLast(m => m.role === 'user')?.id ?? to.id;
  await start(thread, agent, id(), question, { resume: [{ interruptId: to.id, status: 'resolved', payload }] });
}

export async function stop() {
  const { thread, live } = get();
  if (thread && live) await call(`/threads/${thread}/runs/${live.run}/cancel`, { method: 'POST' });
}
export async function stopHelper(callId: string) {
  const { thread, live } = get();
  if (!thread || !live) return;
  const done = await call<{ stopped: boolean }>(`/threads/${thread}/calls/${callId}/stop`, { method: 'POST' });
  if (done.stopped) patch(live.question, r => stopped(r, callId));
}
/** A word to the agents at work; with `helper`, to that one alone. False: it came too late to be read. */
export async function steer(text: string, helper?: string) {
  const { thread } = get();
  return !!thread && (await call<{ delivered: boolean }>(`/threads/${thread}/steer`, { json: { text, call_id: helper } })).delivered;
}
export const answerNow = () => call(`/threads/${get().thread}/answer-now`, { method: 'POST' });

export async function readQueue(thread = get().thread) {
  if (!thread) return;
  const queue = await call<Queue>(`/threads/${thread}/queue`).catch(() => null);
  if (get().thread === thread) set({ queue });
}
async function enqueue(text: string, agent: string, depth?: string) {
  const { thread } = get();
  const put = await call<{ started: boolean; run_id: string; id: string }>(`/threads/${thread}/queue`, { json: { text, agent: get().agent ?? agent, depth } });
  if (put.started && thread) return void (await read(thread));
  await readQueue();
}
/** One change of the queue: `''` for all of it, else a question's id with what to do with it. */
export async function queue(path: string, ask: { method?: 'POST' | 'PATCH' | 'DELETE'; json?: unknown } = { method: 'POST' }) {
  const { thread } = get();
  await call(`/threads/${thread}/queue${path && `/${path}`}`, ask);
  await readQueue();
  if (/run$|pause$/.test(path) && thread && !get().live) await read(thread);
}
export async function unread(letter: string, what: 'ask' | 'drop') {
  const { thread } = get();
  await call(`/threads/${thread}/unread/${letter}${what === 'ask' ? '/ask' : ''}`, { method: what === 'ask' ? 'POST' : 'DELETE' });
  await read(thread!);
}
