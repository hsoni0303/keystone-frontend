import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { config } from './config';

export const cn = (...of: ClassValue[]) => twMerge(clsx(of));

/** `ticket_sales` as words. */
export const words = (name: string) => {
  const said = name.replace(/[_-]+/g, ' ').trim();
  return said.charAt(0).toUpperCase() + said.slice(1);
};
/** With a capital, to stand at the beginning. */
export const first = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
export const HERE = Intl.DateTimeFormat().resolvedOptions().timeZone;
/** Times of the person's own zone need no zone behind them. */
const OFFSET = new Intl.DateTimeFormat('en', { timeZoneName: 'longOffset' }).formatToParts().find(p => p.type === 'timeZoneName')!.value.replace('GMT', '') || '+00:00';
export const here = (text: string) => text.replace(` (${HERE})`, '').replace(` ${OFFSET}`, '');
export const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

/** How long something took, or takes. */
export function lasted(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s} s`;
  return s < 3600 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`;
}
const clock = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' });
const day = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
/** A time as a person says it: the hour today, the day otherwise. */
export function when(at: string | number | Date, now = new Date()) {
  const d = new Date(at);
  const days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 86_400_000);
  if (days === 0) return clock.format(d);
  if (days === -1) return `Yesterday, ${clock.format(d)}`;
  if (days === 1) return `Tomorrow, ${clock.format(d)}`;
  return days < 0 ? day.format(d) : `${day.format(d)}, ${clock.format(d)}`;
}
export const size = (bytes: number) =>
  bytes < 1024 ? `${bytes} B` : bytes < 1_048_576 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1_048_576).toFixed(1)} MB`;

export const hostOf = (url: unknown) => {
  try {
    return new URL(String(url)).host.replace(/^www\./, '');
  } catch {
    return 'a page';
  }
};
const short = (x: unknown, most = 60) => {
  const said = String(x ?? '');
  return said.length > most ? `${said.slice(0, most - 1).trimEnd()}…` : said;
};
/** What it does right now: `did`, for what takes long enough to be read while it is under way. */
export const does = (tool: string, args: Record<string, unknown>): string =>
  tool === 'make_artifact' ? (args.title ? `Making “${short(args.title)}”` : 'Making a file')
  : tool === 'hand_over' ? 'Waits for you at the computer' : did(tool, args);

/** What a tool did, in words. Keystone's own have theirs here; a project's are named in the settings. */
export function did(tool: string, args: Record<string, unknown>): string {
  const own: Record<string, () => string> = {
    query: () => 'Looked through what it holds',
    calculate: () => (args.label ? `Worked out: ${short(args.label)}` : 'Worked out a figure'),
    read_back: () => (args.search ? `Looked for “${short(args.search, 40)}” in what it read` : 'Read something again'),
    web_search: () => `Searched for “${short(args.query)}”`,
    fetch_page: () => `Read ${hostOf(args.url)}`,
    browser_open: () => `Opened ${hostOf(args.url)}`,
    browser_look: () => 'Looked at the page',
    browser_act: () => 'Used the page',
    screen_look: () => 'Looked at the screen',
    screen_act: () => 'Used the screen',
    terminal: () => 'Ran a command',
    hand_over: () => 'Handed you the computer',
    make_artifact: () => 'Made a file',
    ask_user: () => 'Asked you',
    propose_standing_agent: () => (args.asked_for ? 'Set up a job' : 'Suggested a job'),
    open_screen: () => `Opened ${short(args.place, 40)}`,
    open_thread: () => `Began in the background: ${short(args.title, 40)}`,
    make_agent: () => `Made the bot ${short(args.name, 40)}`,
    change_agent: () => `Changed the bot ${short(args.name, 40)}`,
    message_agent: () => `Wrote to ${short(args.to, 40)}`,
    page_figure: () => `Read ${short(args.what, 40) || 'a figure'} on ${hostOf(args.url)}`,
    add_todo: () => 'Wrote on your to-do list',
    todos: () => 'Read your to-do list',
    read_notes: () => 'Read your notes',
    skill: () => 'Looked up how you want it done',
    write_todos: () => 'Made a plan',
  };
  if (own[tool]) return own[tool]();
  const about = Object.values(args).find(v => typeof v === 'string' && v.length < 60);
  return `${config().tools?.[tool] ?? words(tool)}${about ? `: ${about}` : ''}`;
}
/** A text without its tables and the marks of its headings, lists and figures. */
export const plain = (text: string) => text.replace(/^\s*\|.*$/gm, '').replace(/^[#>\-*\s]+/gm, '').replace(/[*_`]+|\[\^?[\w.-]+\]/g, '').replace(/\s+/g, ' ').trim();
