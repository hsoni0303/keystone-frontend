/* A mail or an event that a bot drafted: the person reads it, changes it, and sends it themselves. */
import { CalendarIcon, MailIcon, PaperclipIcon, PencilIcon, SendHorizontalIcon, TriangleAlertIcon } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { call, why } from '@/lib/api';
import { useDo } from '@/lib/data';
import { when } from '@/lib/format';
import { Area, Button, Card, Empty, Field, Lines } from '@/ui';

interface Draft {
  id: string;
  account: string;
  content: {
    kind: 'mail'; to: string[]; cc: string[]; subject: string; body: string; attachments: { name: string }[];
  } | { kind: 'event'; title: string; start: string; end: string; place: string; note: string; guests: string[] };
  notes: string[];
  suggested: string[];
  outcome: string | null;
  state: string;
  digest: string;
}
const OVER: Record<string, string> = { sent: 'It is sent.', discarded: 'It is thrown away.', unknown: 'It may or may not have gone out.', failed: 'Nothing went out.' };
const list = (text: string) => text.split(/[,;\s]+/).filter(Boolean);
/** A moment for a field of the browser, in the person's own time. */
const local = (at: string) => new Date(Date.parse(at) - new Date(at).getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

export function DraftCard({ id }: { id: string }) {
  const act = useDo();
  const { data: d, error } = useQuery({ queryKey: ['draft', id], queryFn: () => call<Draft>(`/outbox/${id}`) });
  const [edits, setEdits] = useState(false);
  const [sends, setSends] = useState(false);
  if (error) return <Empty>{why(error)}</Empty>;
  if (!d) return <Lines />;
  const c = d.content;
  const mail = c.kind === 'mail';
  const open = d.state === 'draft' || d.state === 'failed' || d.state === 'old';
  const send = async () => {
    setSends(true);
    await act(() => call(`/outbox/${id}/send`, { json: { digest: d.digest } }));
    setSends(false);
  };
  const people = mail ? [...c.to, ...c.cc] : c.guests;
  const pick = (who: string) => void act(() => call(`/outbox/${id}`, { method: 'PATCH', json: mail ? { to: [...c.to, who] } : { guests: [...c.guests, who] } }));
  return (
    <Card aria-label={mail ? 'A drafted mail' : 'A drafted event'} className="gap-0 p-0">
      <header className="flex items-center gap-2.5 border-b px-4 py-3">
        {mail ? <MailIcon className="size-[18px] text-accent" /> : <CalendarIcon className="size-[18px] text-accent" />}
        <span className="min-w-0 flex-1 truncate font-medium">{mail ? c.subject || 'Without a subject' : c.title}</span>
        <span className="truncate text-[12.5px] text-quiet max-sm:hidden">from {d.account}</span>
      </header>
      {edits ? <Edit of={d} close={() => setEdits(false)} /> : (
        <>
          <div className="grid gap-3 px-4 py-3">
            <p className="text-[12.5px] text-quiet">{mail ? <>To <span className="text-ink">{people.join(', ') || 'nobody yet'}</span></> : <><span className="nums text-ink">{when(c.start)} to {new Date(c.end).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}</span>{c.place && `, ${c.place}`}{people.length > 0 && <>, with <span className="text-ink">{people.join(', ')}</span></>}</>}</p>
            {(mail ? c.body : c.note) && <p className="max-h-80 overflow-y-auto text-pretty whitespace-pre-wrap">{mail ? c.body : c.note}</p>}
            {mail && c.attachments.length > 0 && <p className="flex items-center gap-2 text-[12.5px]"><PaperclipIcon className="size-4 text-quiet" />{c.attachments.map(a => a.name).join(', ')}</p>}
            {d.suggested.length > 0 && open && <p className="flex flex-wrap items-center gap-1.5 text-[12.5px] text-quiet">Also to? {d.suggested.map(s => <Button key={s} small onClick={() => pick(s)}>{s}</Button>)}</p>}
            {d.notes.map(n => <p key={n} className="flex gap-2 text-[12.5px] text-warn"><TriangleAlertIcon className="mt-0.5 size-4 shrink-0" />{n}</p>)}
          </div>
          <footer className="flex min-h-14 flex-wrap items-center gap-2 border-t px-4 py-2">
            {OVER[d.state] && <span className="text-quiet">{d.outcome || OVER[d.state]}</span>}
            {open && <>
              <Button look="solid" disabled={sends || (mail && !people.length)} onClick={() => void send()}><SendHorizontalIcon /> {sends ? 'Sending…' : mail ? 'Send' : 'Put in the calendar'}</Button>
              <Button onClick={() => setEdits(true)}><PencilIcon /> Change</Button>
              <Button look="quiet" className="ml-auto" onClick={() => void act(() => call(`/outbox/${id}/discard`, { method: 'POST' }))}>Throw away</Button>
            </>}
          </footer>
        </>
      )}
    </Card>
  );
}
function Edit({ of: d, close }: { of: Draft; close: () => void }) {
  const act = useDo();
  const c = d.content;
  const save = (form: HTMLFormElement) => {
    const f = Object.fromEntries(new FormData(form)) as Record<string, string>;
    const json = c.kind === 'mail' ? { to: list(f.to), subject: f.subject, body: f.body }
      : { title: f.title, start: new Date(f.start).toISOString(), end: new Date(f.end).toISOString(), place: f.place, note: f.note, guests: list(f.guests) };
    void act(() => call(`/outbox/${d.id}`, { method: 'PATCH', json })).then(done => done && close());
  };
  const line = (name: string, say: string, value: string, type = 'text') => <label className="grid gap-1 text-[12.5px]">{say}<Field name={name} defaultValue={value} type={type} /></label>;
  return (
    <form className="grid gap-3 p-4" onSubmit={e => (e.preventDefault(), save(e.currentTarget))}>
      {c.kind === 'mail' ? <>{line('to', 'To', c.to.join(', '))}{line('subject', 'Subject', c.subject)}<label className="grid gap-1 text-[12.5px]">Text<Area name="body" rows={9} defaultValue={c.body} className="text-[15px]" /></label></> : <>
        {line('title', 'Title', c.title)}<span className="grid gap-3 sm:grid-cols-2">{line('start', 'From', local(c.start), 'datetime-local')}{line('end', 'Until', local(c.end), 'datetime-local')}</span>{line('place', 'Place', c.place)}{line('guests', 'With', c.guests.join(', '))}<label className="grid gap-1 text-[12.5px]">Note<Area name="note" rows={3} defaultValue={c.note} className="text-[15px]" /></label></>}
      <span className="flex gap-2"><Button type="submit" look="solid">Save</Button><Button look="quiet" onClick={close}>Cancel</Button></span>
    </form>
  );
}
