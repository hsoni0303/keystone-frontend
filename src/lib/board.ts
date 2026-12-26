/* What is open on the board, and the pages that a person and their bots write together: texts in their folder. */
import { create } from 'zustand';
import { call, send } from './api';
import { client, useParts, type FolderFile } from './data';
import { main, useRoom } from './chat';
import { beside } from './nav';

/** Every chat has a board of its own: what is open on each. `there`: whether boards are drawn at all; a chat that stands
 *  alone in a page of somebody else has none, and keeps its tables. */
export const useBoard = create<{ open: Record<string, string | null>; there: boolean }>(() => ({ open: {}, there: false }));
export const setOpen = (what: string | null) => {
  const { thread } = main.useIt.getState();
  if (thread) useBoard.setState(s => ({ open: { ...s.open, [thread]: what } }));
};
/** Whether what stands here has a board beside it. The one with the assistant has none: all of it stands in what is said. */
export const useHasBoard = () => {
  const { lasting } = useRoom();
  return useParts()('board') && !lasting;
};
/** Opens something on the board: `page:` and its path, `made:` or `given:` and its id, or `at:` and the question whose things to go to. */
export const show = (open: string) => {
  setOpen(open);
  beside('board');
};

export const PAGE = /\.(md|txt)$/i;
export const place = (path: string) => `/folder/${path.split('/').map(encodeURIComponent).join('/')}`;
/** Keeps a page: the bots may write on it too. */
export const keep = (path: string, text: string, thread: string) =>
  send(`${place(path)}?shared=true&thread=${thread}`, { method: 'PUT', body: new Blob([text]) });

/** Makes a page and opens it. */
export async function newPage(name: string, text: string, thread: string) {
  const all = await call<{ files: FolderFile[] }>('/folder');
  const plain = name.replace(/[^\p{L}\p{N} .,()&+'-]/gu, ' ').replace(/\s+/g, ' ').replace(/^[^\p{L}\p{N}]+/u, '').slice(0, 60).replace(/[ .]+$/, '') || 'Page';
  const taken = new Set(all.files.map(f => f.path.toLowerCase()));
  let path = `${plain}.md`;
  for (let n = 2; taken.has(path.toLowerCase()); n++) path = `${plain} ${n}.md`;
  await keep(path, text, thread);
  await client.invalidateQueries({ queryKey: ['folder'] });
  show(`page:${path}`);
}
