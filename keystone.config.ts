import type { Config } from '@/lib/config';

/** What this frontend is: where the server stands, how it calls itself, and which parts it has. */
export default {
  /** The address `keystone serve` tells. */
  server: import.meta.env.VITE_KEYSTONE_SERVER ?? 'http://127.0.0.1:8000',

  /** Sent with every request. `keystone serve` with `auth: dev` takes a name; give your own token here. */
  headers: () => ({ 'x-keystone-user': import.meta.env.VITE_KEYSTONE_USER ?? 'you' }),

  /** The name over the menu. */
  name: import.meta.env.VITE_KEYSTONE_NAME ?? 'Keystone',

  /** The parts to have, in the menu's order; take out what you don't want. One that the server has switched off hides
   *  itself (`GET /capabilities`). */
  parts: [
    'assistant', 'needs', 'away', 'agents', 'jobs', 'todos', 'folder', 'notes', 'memory', 'computer', 'helpers', 'activity', 'files',
    'voice',
  ],

  /** What an empty chat offers. */
  starters: import.meta.env.VITE_KEYSTONE_STARTERS?.split('|') ?? [],

  /** How a tool reads in the list of what was done; without a word here its own name is used. */
  tools: {},
} satisfies Config;
