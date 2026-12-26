import { useChat, useRoom } from './chat';
import { useCompanion } from './companion';
import { useAgents } from './data';

/** Who answers in a chat: `of` gives the face, `name` is for people. */
export interface Face {
  of: string;
  name: string;
}
/** The face of the person's assistant, which has a look of its own (companion.ts). */
export const ASSISTANT = 'assistant';
export const useIts = (): Face => ({ of: ASSISTANT, name: useCompanion(s => s.name) });

/** Who answers in the open chat, or who would in a new one. */
export function useFace(): Face {
  const { data: agents } = useAgents();
  const its = useIts();
  const room = useRoom();
  const own = useChat(s => s.own?.name);
  const agent = useChat(s => s.agent) ?? agents?.[0]?.name ?? '';
  if (room.with === 'assistant') return its;
  return own ? { of: own, name: own } : { of: agent, name: agents?.find(a => a.name === agent)?.label ?? '' };
}
