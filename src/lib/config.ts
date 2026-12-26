/** The settings of the frontend (`keystone.config.ts`, or the props of `<Keystone>` in an app of your own). */
export const PARTS = [
  'assistant', 'needs', 'away', 'agents', 'jobs', 'todos', 'folder', 'notes', 'memory', 'computer', 'helpers', 'activity', 'files', 'voice',
] as const;
export type PartId = (typeof PARTS)[number];

export interface Config {
  server: string;
  headers?: () => Record<string, string> | Promise<Record<string, string>>;
  name?: string;
  parts?: readonly PartId[];
  starters?: readonly string[];
  tools?: Record<string, string>;
}

let now: Config = { server: '' };
export const configure = (config: Config) => {
  now = { ...config, server: config.server.replace(/\/+$/, '') };
};
export const config = () => now;
