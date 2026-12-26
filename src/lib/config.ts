/** The settings of the frontend (`keystone.config.ts`, or the props of `<Keystone>` in an app of your own). */
export const PARTS = [
  'assistant', 'needs', 'away', 'agents', 'jobs', 'projects', 'requests', 'skills', 'todos', 'folder', 'notes', 'memory', 'computer', 'helpers', 'activity', 'board', 'sources', 'voice', 'settings',
] as const;
export type PartId = (typeof PARTS)[number];

export interface Config {
  server: string;
  headers?: () => Record<string, string> | Promise<Record<string, string>>;
  name?: string;
  parts?: readonly PartId[];
  starters?: readonly string[];
  /** Work that the assistant offers to take over: each is a sentence that is asked when it is handed over. */
  ideas?: readonly string[];
  tools?: Record<string, string>;
  /** In an app of your own: what the person has open, and what the assistant can open for them (`places`, by their names). */
  screen?: () => { at: string; shows?: string; places: string[] };
  /** Opens one of these places. */
  open?: (place: string) => void;
  /** How the assistant is called and looks until the person changes it (`WHO`, `COLOURS` in lib/companion.ts). */
  assistant?: { name?: string; who?: string; colour?: string };
}

let now: Config = { server: '' };
export const whenConfigured: (() => void)[] = [];
export const configure = (config: Config) => {
  now = { ...config, server: config.server.replace(/\/+$/, '') };
  whenConfigured.forEach(f => f());
};
export const config = () => now;
