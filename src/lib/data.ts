/* The lists of the pages, kept fresh. */
import { QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { toast } from 'sonner';
import { call, send, why } from './api';
import { onChange, type Message } from './chat';
import { config, PARTS, type PartId } from './config';
import type { MadeFile } from './run';

export const client = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 5_000, refetchOnWindowFocus: true } },
});
onChange(() => void client.invalidateQueries());

export interface Agent {
  name: string;
  label: string;
  description: string;
  role?: string | null;
}
export interface OwnAgent {
  id: string;
  name: string;
  does: string;
  instructions: string;
  tools: string[];
  depth: string | null;
  state: 'waits' | 'trouble' | 'working' | 'on' | 'paused' | 'ready';
  jobs: { id: string; name: string; goal: string; runs: string; state: string; trouble: string | null; next_at: string | null; thread_id: string | null }[];
}
export interface FolderFile {
  path: string;
  size: number;
  by: string | null;
  at: string;
  as_of: string | null;
}
export interface ChatRow {
  id: string;
  title: string;
  agent: string;
  pinned: boolean;
  archived: boolean;
  updated_at: string;
  status: 'working' | 'waiting' | 'finished' | 'failed' | 'cancelled' | null;
}
export interface Waits {
  kind: 'chat' | 'request' | 'standing' | 'todo' | 'draft' | 'account';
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
  can: string[];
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
export interface Note {
  id: string;
  title: string;
  text: string;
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
export const useDepths = () => useFeatures()?.get('depth')?.steps ?? [];
/** What each part needs of the server. */
const NEEDS: Partial<Record<PartId, string>> = {
  jobs: 'standing', agents: 'own_agents', folder: 'folder', todos: 'todos', notes: 'notes', memory: 'memory', computer: 'computer', files: 'artifacts', voice: 'voice',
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
    refetchInterval: 15_000,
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
export const useTodos = list<Todo>('todos', '/todos', 'todos', 30_000);
export const useNotes = list<Note>('notes', '/notes', 'notes');
/** The one lasting chat with the project's assistant, looked at now and then for news. */
export const useAssistant = (on: boolean) =>
  useQuery({ queryKey: ['assistant'], queryFn: () => call<{ thread_id: string; messages: Message[] }>('/assistant'), enabled: on, refetchInterval: 10_000 });
export const useOwn = list<OwnAgent>('own', '/own-agents', 'agents', 20_000);
export const useFolder = list<FolderFile>('folder', '/folder', 'files', 20_000);
/** Whether answers can be read aloud here. */
export const useSpeaks = (on: boolean) =>
  useQuery({ queryKey: ['speech'], queryFn: () => call<{ speaks: boolean }>('/speech'), enabled: on, staleTime: Infinity }).data?.speaks ?? false;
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
export const useFiles = (thread: string | null) =>
  useQuery({
    queryKey: ['files', thread],
    queryFn: () => call<(MadeFile & { made_at: string; revises: string | null })[]>(`/threads/${thread}/artifacts`),
    enabled: !!thread,
  });

export async function download(at: string, name: string) {
  const url = URL.createObjectURL(await (await send(at)).blob());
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
        const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        return call('/preferences', { method: 'PATCH', json: { values: { timezone } } });
      })
      .catch(() => undefined); // times are then the project's own
  }, [on]);
}
