/* Where the person is: a page, a chat, and what stands beside it. It lives in the address, so a link leads back. */
import { create } from 'zustand';

export interface Place {
  page: string;
  chat: string | null;
  /** The panel beside the chat, or none. */
  panel: string | null;
}
const read = (): Place => {
  const at = new URLSearchParams(location.search);
  return { page: at.get('page') ?? 'chat', chat: at.get('chat'), panel: at.get('panel') };
};
export const usePlace = create<Place>(read);

export function go(to: Partial<Place>, { replace = false } = {}) {
  const next = { ...usePlace.getState(), ...to };
  usePlace.setState(next);
  const at = new URLSearchParams(location.search);
  for (const [name, value] of Object.entries({ ...next, page: next.page === 'chat' ? null : next.page }))
    if (value) at.set(name, value);
    else at.delete(name);
  const address = `${location.pathname}${at.size ? `?${at}` : ''}`;
  history[replace ? 'replaceState' : 'pushState'](null, '', address);
}
addEventListener('popstate', () => usePlace.setState(read()));
