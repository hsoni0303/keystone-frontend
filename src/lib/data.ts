/* The lists of the pages, kept fresh. */
import { QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { toast } from 'sonner';
import { call, send, why } from './api';
import { onChange, type Message } from './chat';
import { config, PARTS, type PartId } from './config';
import { HERE, words } from './format';
import type { MadeFile } from './run';

export const client = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 5_000, refetchOnWindowFocus: true } },
});
/** What each event of an answer changes: only those lists are read again while it is written. */
const CHANGES: [RegExp, string[]][] = [
  [/^RUN_STARTED$/, ['chats', 'waiting']],
  [/^chat\.titled$/, ['chats']],
  [/^thread\.opened$/, ['chats', 'opened']],
  [/^agent\.(made|changed|deleted)$/, ['own', 'agents']],
  [/^(folder\.saved|artifact\.made)$/, ['folder', 'files']],
  [/^standing\./, ['jobs', 'runs', 'unread']],
  [/^todo\./, ['todos']],
  [/^note\./, ['notes']],
  [/^memory\.saved$/, ['memory']],
  [/^draft\./, ['draft', 'waiting']],
  [/^connection\./, ['connections', 'waiting']],
  [/^computer\.used$/, ['computer']],
  [/^research\.(wants_person|person_over)$/, ['computer', 'waiting']],
];
/** An answer changes none of these. */
const FIXED = new Set(['can', 'speech', 'words', 'own-about', 'inside', 'page', 'came']);
const readAgain = () => client.invalidateQueries({ predicate: q => !FIXED.has(String(q.queryKey[0])) });
const waits = new Set<string>();
onChange(event => {
  if (!event) return void readAgain(); // the answer is there
  const keys = CHANGES.find(([names]) => names.test(event))?.[1] ?? [];
  if (keys.length && !waits.size)
    setTimeout(() => {
      waits.forEach(key => void client.invalidateQueries({ queryKey: [key] }));
      waits.clear();
    }, 400); // several at once are one change
  keys.forEach(key => waits.add(key));
});

export interface Agent {
  name: string;
  label: string;
  description: string;
  role?: string | null;
}
export interface OwnAgent {
  id: string;
  name: string;
  /** Its trade in a word or two. */
  label: string;
  does: string;
  instructions: string;
  tools: string[];
  depth: string | null;
  /** How it looks: shape, colour and what it wears, as the person chose them. */
  look: string;
  state: 'waits' | 'trouble' | 'working' | 'on' | 'paused' | 'ready';
  /** Its one lasting chat. */
  thread_id: string;
  /** What was said last with it. */
  last: { text: string; at: string } | null;
  /** A group chat of these bots, if any. */
  members: string[];
  created_at: string;
  jobs: { id: string; name: string; goal: string; runs: string; state: string; trouble: string | null; next_at: string | null; thread_id: string | null }[];
}
export interface FolderFile {
  path: string;
  size: number;
  by: string | null;
  at: string;
  as_of: string | null;
  /** The chat it was written in. */
  thread_id?: string | null;
}
export interface ChatRow {
  id: string;
  /** The person's own agent that it is with. */
  own_agent?: string | null;
  title: string;
  agent: string;
  pinned: boolean;
  archived: boolean;
  created_at: string;
  updated_at: string;
  run_id: string | null;
  status: 'working' | 'waiting' | 'finished' | 'failed' | 'cancelled' | null;
}
export interface Waits {
  kind: 'chat' | 'request' | 'standing' | 'todo' | 'draft' | 'account' | 'computer';
  what: string;
  id: string;
  title: string;
  since: string;
  detail: string | null;
}
export interface Went {
  kind: 'standing' | 'chat';
  id: string;
  title: string;
  at: string;
  outcome?: string | null;
  because?: string | null;
  told?: string | boolean | null;
  why?: string | null;
  moved?: string[];
  error?: string | null;
  thread_id?: string | null;
  when?: string | null;
}
export interface Activity {
  waiting: Waits[];
  coming: Went[];
  done: Went[];
  working: Went[];
}
export interface Job {
  id: string;
  name: string;
  goal: string;
  state: string;
  runs: string;
  trouble: string | null;
  next_at: string | null;
  last_run_at: string | null;
  thread_id: string | null;
  created_at: string;
  /** Whether each run is told, or only what is new. */
  tell: 'changes' | 'always';
  /** It may ask the person, and waits for the answer. */
  asks: boolean;
  trigger: { kind: string; schedule?: Schedule };
  can: string[];
}
/** When something is done again. */
export interface Schedule {
  every: 'day' | 'workday' | 'week' | 'month' | 'minutes';
  at?: string[];
  on?: string[];
  day?: number | 'last' | null;
  minutes?: number | null;
  timezone?: string;
}
/** One time that a job worked. */
export interface JobRun {
  id: string;
  thread_id: string;
  cause: { kind: string; words: string };
  due_at: string;
  started_at: string | null;
  asked_at: string | null;
  ended_at: string | null;
  outcome: 'finished' | 'waiting' | 'failed' | 'cancelled' | null;
  text: string;
  moved: { words: string }[];
  told: boolean;
  error: string | null;
}
export interface Todo {
  id: string;
  title: string;
  note: string;
  state: string;
  due: string | null;
  report: string | null;
  by_agent: boolean;
}
export const COLOURS = ['white', 'red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink'] as const;
export type Colour = (typeof COLOURS)[number];
export interface Note {
  id: string;
  title: string;
  text: string;
  colour?: Colour | null;
  updated_at?: string;
  created_at: string;
  thread_id: string | null;
}
export interface Remembered {
  id: string;
  kind: string;
  title: string;
  text: string;
  part: string | null;
  at: string;
  changed_at: string | null;
  source: string;
  editable: string[];
}

interface Feature {
  id: string;
  on: boolean;
  /** The optional parts of it that are on, such as `try` of `standing`. */
  parts: string[] | null;
  steps: string[] | null;
}
function useFeatures() {
  return useQuery({
    queryKey: ['can'],
    queryFn: async () => new Map((await call<Feature[]>('/capabilities')).filter(f => f.on).map(f => [f.id, f])),
    staleTime: 60_000,
  }).data;
}
/** Whether the server has a feature on for this person, and with a second word whether that part of it is. */
export function useCan() {
  const features = useFeatures();
  return (feature: string, part?: string) =>
    !!features?.has(feature) && (!part || !!features.get(feature)!.parts?.includes(part));
}
/** How deep a question can be looked into: the steps of the project. */
export const RESEARCH = 'research';
export const useDepths = () => (useFeatures()?.get('depth')?.steps ?? []).filter(s => s !== RESEARCH);
/** The same as choices, the lightest first. No step is how the bot works anyway. */
export const depthChoices = (steps: string[]) => {
  const at = steps.indexOf('quick') + 1;
  return [...steps.slice(0, at), undefined, ...steps.slice(at)].map(step => ({ step, say: step ? words(step) : 'Normal' }));
};
/** Whether a question can be looked into in many sources, over several rounds. */
export const useResearch = () => !!useFeatures()?.get('depth')?.steps?.includes(RESEARCH);
/** What each part needs of the server. */
const NEEDS: Partial<Record<PartId, string>> = {
  jobs: 'standing', projects: 'binders', requests: 'requests', skills: 'skills', agents: 'own_agents', folder: 'folder', todos: 'todos', notes: 'notes', memory: 'memory', computer: 'computer', board: 'artifacts', voice: 'voice',
};
/** Whether a part is chosen and the server has it. */
export function useParts() {
  const can = useCan();
  const { data: agents } = useAgents();
  const chosen = config().parts ?? PARTS;
  return (part: PartId) =>
    chosen.includes(part) && (!NEEDS[part] || can(NEEDS[part])) &&
    (part !== 'assistant' || !!agents?.some(a => a.role === 'assistant'));
}

const AGENTS = { queryKey: ['agents'], queryFn: () => call<Agent[]>('/agents'), staleTime: 60_000 };
export const useAgents = () => useQuery(AGENTS);
/** The agent that is asked when none was chosen; waits for the list where it isn't there yet. */
export const firstAgent = async () => (await client.ensureQueryData(AGENTS))[0].name;
export function useChats(search = '', archived = false) {
  return useQuery({
    queryKey: ['chats', search, archived],
    queryFn: async () => {
      const at = new URLSearchParams({ ...(search && { search }), ...(archived && { archived: 'true' }) });
      const found = await call<{ chats: ChatRow[] }>(`/threads${at.size ? `?${at}` : ''}`);
      return found.chats;
    },
    refetchInterval: q => (q.state.data?.some(c => c.status === 'working') ? 3_000 : 20_000),
    placeholderData: before => before,
  });
}
export const useWaiting = () =>
  useQuery({
    queryKey: ['waiting'],
    queryFn: async () => (await call<{ waiting: Waits[] }>('/waiting')).waiting,
    refetchInterval: 10_000,
    refetchIntervalInBackground: true, // they may be needed while they look elsewhere
  });
const list = <T,>(key: string, path: string, field: string, every?: number) =>
  function useList(on = true) {
    return useQuery({
      queryKey: [key],
      queryFn: async () => (await call<Record<string, T[]>>(path))[field],
      refetchInterval: every,
      enabled: on,
    });
  };
export const useJobs = list<Job>('jobs', '/standing', 'standing', 20_000);
/** What jobs told that the person has not looked at: how many, by the job's id. */
export function useUnread() {
  const on = useCan()('standing');
  const { data = [] } = useQuery({
    queryKey: ['unread'], queryFn: async () => (await call<{ news: { agent: string }[] }>('/standing/news?unseen=true')).news, enabled: on, refetchInterval: 20_000,
  });
  return (job: string) => data.filter(n => n.agent === job).length;
}
/** What these jobs did, the last first. */
export function useRuns(jobs: string[]) {
  return useQuery({
    queryKey: ['runs', jobs.join()],
    queryFn: async () => (await Promise.all(jobs.map(j => call<{ runs: JobRun[] }>(`/standing/${j}/runs`)))).flatMap(r => r.runs).sort((a, b) => b.due_at.localeCompare(a.due_at)),
    enabled: jobs.length > 0,
    refetchInterval: q => (q.state.data?.some(r => !r.ended_at && !r.asked_at) ? 3_000 : 20_000),
  });
}
export const useTodos = list<Todo>('todos', '/todos', 'todos', 30_000);
export const useNotes = list<Note>('notes', '/notes', 'notes');
export interface Channel {
  id: string;
  name: string;
  chats: string[];
}
/** The groups of chats, each with the chats in it. */
export function useChannels() {
  const on = useCan()('channels');
  return useQuery({
    queryKey: ['channels'],
    queryFn: async (): Promise<Channel[]> => {
      const all = (await call<{ id: string; name: string; archived: boolean }[]>('/channels')).filter(c => !c.archived);
      return Promise.all(all.map(async c => ({ ...c, chats: (await call<{ threads: ChatRow[] }>(`/channels/${c.id}/threads`)).threads.map(t => t.id) })));
    },
    enabled: on,
  });
}
/** Makes a link to what is answered in a chat until now, and copies it. */
export async function share(chat: string) {
  const { link, key } = await call<{ link: string | null; key: string }>(`/threads/${chat}/shares`, { json: {} });
  const at = link ?? `${location.origin}${location.pathname}#shared=${key}`;
  await navigator.clipboard.writeText(at).then(() => toast('The link is copied. You can end it under Chats, Shared.'), () => toast(at, { duration: 30_000 }));
}
/** The one lasting chat with the project's assistant, looked at now and then for news. */
export interface Lasting { thread_id: string; agent: string; messages: Message[]; running: string | null }
export const useAssistant = (on: boolean) =>
  useQuery({ queryKey: ['assistant'], queryFn: () => call<Lasting>(`/assistant?timezone=${encodeURIComponent(HERE)}`), enabled: on, refetchInterval: 10_000 });
/** The one with a bot of the person's own. */
export const useTheirs = (id: string) =>
  useQuery({ queryKey: ['theirs', id], queryFn: () => call<Lasting>(`/own-agents/${id}/chat`), refetchInterval: 4_000 });
export interface ComputerState { running: boolean; hand: 'agent' | 'person'; shows: boolean; /** The chats that have a page open there, each its own. */ desks?: { thread_id: string; site: string }[] }
export const useComputer = (thread: string | null, on = true) =>
  useQuery({ queryKey: ['computer', thread], queryFn: () => call<ComputerState>(`/computer${thread ? `?thread_id=${thread}` : ''}`), enabled: on, refetchInterval: 3_000 });
/** The chats that agents opened from this one, to work in the background. */
export function useOpened(thread: string | null) {
  const can = useCan();
  return useQuery({
    queryKey: ['opened', thread], queryFn: () => call<ChatRow[]>(`/threads/${thread}/opened`), enabled: !!thread && can('channels'),
    refetchInterval: q => (q.state.data?.some(w => w.status === 'working') ? 3_000 : 15_000),
  });
}
export const useOwn = list<OwnAgent>('own', '/own-agents', 'agents', 20_000);
export const useFolder = list<FolderFile>('folder', '/folder', 'files', 20_000);
/** Whether answers can be read aloud here, and by whom. */
export const useSpeech = (on: boolean) =>
  useQuery({ queryKey: ['speech'], queryFn: () => call<{ speaks: boolean; voices: { name: string; from: string }[] }>('/speech'), enabled: on, staleTime: Infinity }).data;
/** What was said of the answers of a chat, by the answer's id. */
export const useRatings = (thread: string | null, on: boolean) =>
  useQuery({
    queryKey: ['ratings', thread],
    queryFn: async () => {
      type Said = { message_ids: string[]; scores: { name: string; value: unknown }[] };
      const { answers } = await call<{ answers: Said[] }>(`/threads/${thread}/feedback`);
      return new Map(answers.flatMap(a => a.message_ids.map(id => [id, a.scores] as const)));
    },
    enabled: on && !!thread,
  }).data;
export interface Given {
  id: string;
  name: string;
  size: number;
  added_at: string;
}
/** The files that the person gave a chat. */
export const useGiven = (thread: string | null) =>
  useQuery({ queryKey: ['given', thread], queryFn: () => call<Given[]>(`/threads/${thread}/attachments`), enabled: !!thread });
export const useFiles = (thread: string | null) =>
  useQuery({
    queryKey: ['files', thread],
    queryFn: () => call<(MadeFile & { made_at: string; revises: string | null })[]>(`/threads/${thread}/artifacts`),
    enabled: !!thread,
  });

export async function download(at: string, name: string) {
  saveAs(await (await send(at)).blob(), name);
}
export function saveAs(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Does something at the server, has the lists read again, and says so when it did not work. */
export function useDo() {
  const lists = useQueryClient();
  return async <T,>(what: () => Promise<T>, done?: string): Promise<T | undefined> => {
    try {
      const found = await what();
      if (done) toast(done);
      return found;
    } catch (e) {
      toast.error(why(e));
    } finally {
      void lists.invalidateQueries();
    }
  };
}

/** Tells the server once where the person is, so that "every morning at 8" is their morning. What they set stays. */
export function useHere() {
  const on = useCan()('preferences');
  useEffect(() => {
    if (!on) return;
    void call<{ settings: { name: string; set: boolean }[] }>('/preferences')
      .then(({ settings }) => {
        if (!settings.some(s => s.name === 'timezone' && !s.set)) return;
        return call('/preferences', { method: 'PATCH', json: { values: { timezone: HERE } } });
      })
      .catch(() => undefined); // times are then the project's own
  }, [on]);
}
