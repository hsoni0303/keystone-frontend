/* Where the person is: a page, a chat, and what stands beside it. It lives in the address, so a link leads back. */
import { create } from 'zustand';

export interface Place {
  page: string;
  chat: string | null;
  /** The panel beside the chat, or none. */
  panel: string | null;
  /** The agent that is open on the page of agents: the id of a person's own, or the name of one of the project. */
  agent: string | null;
  /** What is open in the settings, which stand over the page. */
  settings: string | null;
}
const read = (): Place => {
  const at = new URLSearchParams(location.search);
  return { page: at.get('page') ?? 'chat', chat: at.get('chat'), panel: at.get('panel'), agent: at.get('agent'), settings: at.get('settings') };
};
export const usePlace = create<Place>(read);

export function go(to: Partial<Place>, { replace = false } = {}) {
  const next = { ...usePlace.getState(), ...(to.page && to.page !== 'agents' && { agent: null }), ...to };
  usePlace.setState(next);
  const at = new URLSearchParams(location.search);
  for (const [name, value] of Object.entries({ ...next, page: next.page === 'chat' ? null : next.page }))
    if (value) at.set(name, value);
    else at.delete(name);
  const address = `${location.pathname}${at.size ? `?${at}` : ''}`;
  history[replace ? 'replaceState' : 'pushState'](null, '', address);
}
export const beside = (panel: string | null) => go({ panel }, { replace: true });
export const toChat = (chat: string, panel: string | null = null) => go({ page: 'chat', chat, panel });
addEventListener('popstate', () => usePlace.setState(read()));
