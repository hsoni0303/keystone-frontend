/* The accounts that bots may work with: mailboxes, calendars and chat apps. */
import { CalendarIcon, MailIcon, MessageCircleIcon, Trash2Icon, TriangleAlertIcon } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { call, why } from '@/lib/api';
import { useCan, useDo } from '@/lib/data';
import { words } from '@/lib/format';
import { Button, Empty, Field, Lines, Page, Row, Sure } from '@/ui';
import { Group } from './settings';

interface Kind {
  provider: string;
  offers: string[];
  sends: boolean;
  sign_in: 'fields' | 'page';
  fields: Record<string, string>;
}
interface Connection {
  id: string;
  provider: string;
  account: string;
  sign_in_again: string | null;
}
interface ChatApp {
  name: string;
  linked: unknown;
}
const offers = (of: string[]) => of.map(o => (o === 'mail' ? 'Mail' : o === 'calendar' ? 'Calendar' : words(o))).join(' and ');

export function Accounts() {
  const can = useCan();
  return (
    <Page title="Accounts">
      {can('accounts') && <Connected />}
      {can('chat_apps') && <ChatApps />}
    </Page>
  );
}
/** Back from the sign-in page of a provider: what stands in the address goes to the server. */
function useBack(done: () => void) {
  useEffect(() => {
    const at = new URLSearchParams(location.search);
    if (!at.has('state') || !(at.has('code') || at.has('error'))) return;
    const answer = Object.fromEntries(['state', 'code', 'iss', 'error'].flatMap(k => (at.has(k) ? [[k, at.get(k)!]] : [])));
    ['state', 'code', 'iss', 'error', 'scope', 'session_state'].forEach(k => at.delete(k));
    history.replaceState(null, '', `${location.pathname}?${at}`);
    void call('/connections/finish', { json: answer }).finally(done);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}
function Connected() {
  const act = useDo();
  const { data: kinds, error } = useQuery({ queryKey: ['connectors'], queryFn: async () => (await call<{ connectors: Kind[] }>('/connectors')).connectors });
  const { data: all = [], refetch } = useQuery({ queryKey: ['connections'], queryFn: async () => (await call<{ connections: Connection[] }>('/connections')).connections });
  const [form, setForm] = useState<string>();
  useBack(() => void refetch());
  if (error) return <Empty>{why(error)}</Empty>;
  if (!kinds) return <Lines />;
  const connect = async (k: Kind, again?: string) => {
    if (k.sign_in === 'fields') return setForm(k.provider);
    const found = await act(() => call<{ authorize_url: string }>('/connections', { json: { provider: k.provider, connection: again } }));
    if (found) location.href = found.authorize_url;
  };
  return (
    <Group title="Mail and calendar">
      <ul>
        {kinds.map(k => {
          const its = all.filter(c => c.provider === k.provider);
          return its.length ? its.map(c => (
            <Row key={c.id} icon={c.sign_in_again ? <TriangleAlertIcon className="text-warn" /> : k.offers.includes('mail') ? <MailIcon /> : <CalendarIcon />} title={c.account} say={c.sign_in_again ?? `${words(k.provider)}, ${offers(k.offers).toLowerCase()}`}
              end={<>{c.sign_in_again && <Button small look="solid" onClick={() => void connect(k, c.id)}>Sign in again</Button>}
                <Sure name={`Disconnect ${c.account}`} say="Disconnect?" icon={<Trash2Icon />} go={() => void act(() => call(`/connections/${c.id}`, { method: 'DELETE' }))} /></>} />
          )) : (
            <Row key={k.provider} icon={k.offers.includes('mail') ? <MailIcon /> : <CalendarIcon />} title={words(k.provider)} say={words(k.provider) === offers(k.offers) ? undefined : offers(k.offers)}
              end={form !== k.provider && <Button small onClick={() => void connect(k)}>Connect</Button>} />
          );
        })}
      </ul>
      {form && <SignIn of={kinds.find(k => k.provider === form)!} close={() => setForm(undefined)} />}
    </Group>
  );
}
function SignIn({ of: k, close }: { of: Kind; close: () => void }) {
  const act = useDo();
  const [busy, setBusy] = useState(false);
  return (
    <form className="rise grid gap-3 rounded-xl border bg-card p-4" onSubmit={async e => {
      e.preventDefault();
      setBusy(true);
      const fields = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
      if (await act(() => call('/connections', { json: { provider: k.provider, fields } }), 'Connected.')) close();
      setBusy(false);
    }}>
      <h3 className="font-semibold">{words(k.provider)}</h3>
      {Object.entries(k.fields).map(([name, about], n) => (
        <label key={name} className="grid gap-1 text-[12.5px]">{words(name)}
          <Field name={name} required autoFocus={!n} type={/pass|secret|token/.test(name) ? 'password' : 'text'} autoComplete={/pass/.test(name) ? 'current-password' : 'username'} placeholder={about} /></label>
      ))}
      <span className="flex gap-2"><Button type="submit" look="solid" disabled={busy}>{busy ? 'Signing in…' : 'Connect'}</Button><Button look="quiet" onClick={close}>Cancel</Button></span>
    </form>
  );
}

function ChatApps() {
  const act = useDo();
  const { data, error } = useQuery({ queryKey: ['chat-apps'], queryFn: () => call<{ apps: ChatApp[] }>('/chat-apps') });
  const [code, setCode] = useState<{ app: string; code: string; address?: string | null }>();
  if (error) return <Empty>{why(error)}</Empty>;
  const apps = data?.apps ?? [];
  return (
    <Group title="Chat apps" say="Ask your assistant from your phone.">
      <ul>{apps.map(a => (
        <Row key={a.name} icon={<MessageCircleIcon />} title={words(a.name)} say={a.linked ? 'Linked' : code?.app === a.name ? <>Send <b className="nums text-ink">{code.code}</b> to the bot, or open it.</> : 'Not linked'}
          end={a.linked ? <Sure name={`Unlink ${a.name}`} say="Unlink?" icon={<Trash2Icon />} go={() => void act(() => call(`/chat-apps/${a.name}`, { method: 'DELETE' }))} />
            : code?.app === a.name ? code.address && <Button small look="solid" onClick={() => open(code.address!, '_blank', 'noopener')}>Open {words(a.name)}</Button>
            : <Button small onClick={() => void act(() => call<{ code: string; address?: string | null }>(`/chat-apps/${a.name}/code`, { method: 'POST' })).then(c => c && setCode({ app: a.name, ...c }))}>Link</Button>} />
      ))}</ul>
    </Group>
  );
}
