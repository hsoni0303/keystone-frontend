/* An agent as somebody of its own: what it looks after and did, beside the chat with it, and how it looks. */
import { MessageSquareIcon, PencilIcon, PhoneIcon, PlusIcon } from 'lucide-react';
import { useMemo } from 'react';
import { startCall, useCall } from '@/lib/call';
import { newChat, useChat } from '@/lib/chat';
import { useCan, useChats, useJobs, useOwn, useParts, type OwnAgent } from '@/lib/data';
import { when, words } from '@/lib/format';
import { go } from '@/lib/nav';
import { Button, Icon, Row, Section } from '@/ui';
import { Figure, type Mood } from '@/ui/figure';
import { Looks, useDressing } from './looks';
import { JobList } from './pages';

export const STATE: Record<OwnAgent['state'], string> = {
  waits: 'Waits for you', trouble: 'Something went wrong', working: 'At work', on: 'Works by itself', paused: 'Paused', ready: 'Ready',
};
export const MOOD: Record<OwnAgent['state'], Mood> = { waits: 'waiting', trouble: 'blocked', working: 'working', on: 'idle', paused: 'asleep', ready: 'idle' };

/** The person's own agent that the open chat is with. */
export function useBot() {
  const id = useChat(s => s.own?.id);
  const has = useParts();
  return useOwn(has('agents') && !!id).data?.find(a => a.id === id);
}

/** The faces of a group, one before the other. */
export const Faces = ({ of, size = 30 }: { of: string[]; size?: number }) => <span aria-hidden className="flex shrink-0 justify-center -space-x-4">{of.slice(0, 2).map(name => <Figure key={name} of={name} mood="idle" still size={size} />)}</span>;
/** The names of those in the group chat that is open; none in any other chat. */
export function useGroup() {
  const { data: all = [] } = useOwn(useParts()('agents'));
  const id = useChat(s => s.own?.id);
  return useMemo(() => all.filter(a => all.find(o => o.id === id)?.members.includes(a.id)).map(a => a.name), [all, id]);
}

export function CallBot({ of: a }: { of: { name: string } }) {
  const has = useParts();
  const can = useCan();
  const calls = useCall(s => !!s.state);
  const agent = useChat(s => s.agent);
  const thread = useChat(s => s.thread);
  return thread && has('voice') && can('calls') && !calls && <Icon name={`Call ${a.name}`} onClick={() => void startCall({ of: a.name, name: a.name }, agent ?? undefined)}><PhoneIcon /></Icon>;
}

/** What it does by itself, the chats with it, and what it may use. */
export function BotActivity() {
  const a = useBot();
  const has = useParts();
  const { data: jobs = [] } = useJobs(has('jobs'));
  const { data: chats = [] } = useChats();
  if (!a) return null;
  const its = jobs.filter(j => a.jobs.some(o => o.id === j.id));
  const talks = chats.filter(c => c.own_agent === a.id);
  return (
    <div className="grid grid-cols-1 content-start gap-6 px-4 pt-1 pb-6">
      <p className="text-center text-pretty text-quiet">{a.does}</p>
      <Section title="By itself" n={its.length}>
        {its.length ? <JobList of={its} /> : <p className="text-[12.5px] text-pretty text-quiet">Nothing yet.</p>}
      </Section>
      <Section title="Chats with it" n={talks.length} end={<Button small onClick={() => (newChat({ id: a.id, name: a.name }), go({ chat: null, panel: null }))}><PlusIcon /> New</Button>}>
        <ul>{talks.map(c => <Row key={c.id} icon={<MessageSquareIcon />} title={c.title} say={when(c.updated_at)} go={() => go({ chat: c.id })} />)}</ul>
      </Section>
      {a.tools.length > 0 && (
        <Section title="May use">
          <ul className="flex flex-wrap gap-1.5 pt-1">{a.tools.map(t => <li key={t} className="rounded-full bg-soft px-3 py-1 text-[12.5px]">{words(t)}</li>)}</ul>
        </Section>
      )}
    </div>
  );
}

/** How it looks. It is kept on the server, so that it looks the same everywhere. */
export function BotLook() {
  const a = useBot();
  const { look, set } = useDressing(a?.name ?? '');
  if (!a) return null;
  return (
    <div className="grid grid-cols-1 content-start gap-6 px-4 pt-1 pb-8">
      <Looks look={look} set={set} />
      <Section title="What it does and may use">
        <p className="pb-1 text-pretty text-quiet">{a.does}</p>
        <Button small className="justify-self-start" onClick={() => go({ page: 'agents', chat: null, panel: null })}><PencilIcon /> Change it</Button>
      </Section>
    </div>
  );
}
