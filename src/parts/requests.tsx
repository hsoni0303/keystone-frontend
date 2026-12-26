/* Requests: what somebody else has to approve. An agent prepares one; the person sends it, and an approver says yes or sends it back. */
import { ClipboardListIcon } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { call, why } from '@/lib/api';
import { useDo } from '@/lib/data';
import { cn, count, when } from '@/lib/format';
import { go } from '@/lib/nav';
import { Button, Card, Empty, Field, Lines, Page, Row, Section } from '@/ui';

type Can = 'edit' | 'send' | 'withdraw' | 'discard' | 'approve' | 'send_back' | 'record';
interface Value {
  value: string | number | null;
  shown?: string;
}
interface Summary {
  id: string;
  label: string;
  title: string;
  status: string;
  version: number;
  mine: boolean;
  can: Can[];
  lines: number;
  updated_at: string;
  owner: { name?: string; user_id?: string } | string;
}
interface Whole extends Omit<Summary, 'lines'> {
  reason: string;
  labels: Record<string, string>;
  fields: Record<string, Value>;
  lines: { id: string; left_out?: boolean; values: Record<string, Value> }[];
  totals: Record<string, Value>;
  thread_id: string | null;
}
const STANDS: Record<string, string> = { draft: 'Not sent yet', sent: 'Waits for approval', approved: 'Approved', sent_back: 'Sent back', done: 'Done', discarded: 'Dropped' };
const DOES: [Can, string][] = [['approve', 'Approve'], ['send', 'Send for approval'], ['record', 'It is done'], ['send_back', 'Send back'], ['withdraw', 'Take it back'], ['discard', 'Drop it']];
const who = (o: Summary['owner']) => (typeof o === 'string' ? o : (o.name ?? o.user_id ?? ''));

export function Requests() {
  const { data, error } = useQuery({ queryKey: ['requests'], queryFn: async () => (await call<{ requests: Summary[] }>('/requests')).requests, refetchInterval: 15_000 });
  const [open, setOpen] = useState<string>();
  const list = (title: string, of: Summary[]) => of.length > 0 && (
    <Section title={title} n={of.length}>
      <ul>{of.map(r => open === r.id ? <li key={r.id} className="py-2"><One id={r.id} close={() => setOpen(undefined)} /></li> : (
        <Row key={r.id} icon={<ClipboardListIcon />} title={r.title || r.label} go={() => setOpen(r.id)}
          say={[STANDS[r.status] ?? r.status, !r.mine && `from ${who(r.owner)}`, when(r.updated_at)].filter(Boolean).join(', ')} />
      ))}</ul>
    </Section>
  );
  const waits = data?.filter(r => r.can.includes('approve')) ?? [];
  return (
    <Page title="Requests">
      {error ? <Empty>{why(error)}</Empty> : !data ? <Lines /> : !data.length ? <Empty>No requests.</Empty> : <>{list('Waits for you', waits)}{list('Yours', data.filter(r => !waits.includes(r)))}</>}
    </Page>
  );
}
function One({ id, close }: { id: string; close: () => void }) {
  const act = useDo();
  const [note, setNote] = useState('');
  const { data: r } = useQuery({ queryKey: ['requests', id], queryFn: () => call<Whole>(`/requests/${id}`) });
  if (!r) return <Lines />;
  const reads = (v?: Value) => v?.shown ?? String(v?.value ?? '');
  const names = [...new Set(r.lines.flatMap(l => Object.keys(l.values)))];
  const step = (what: Can) => void act(() => call(`/requests/${id}/${what.replace('_', '-')}`, { json: { version: r.version, note } }), what === 'approve' ? 'Approved.' : undefined);
  return (
    <Card className="gap-4 p-5">
      <header className="flex items-start justify-between gap-3"><div><h3 className="text-[17px] font-semibold text-pretty">{r.title || r.label}</h3><p className="text-[12.5px] text-quiet">{STANDS[r.status] ?? r.status}{!r.mine && `, from ${who(r.owner)}`}</p></div><Button small look="quiet" onClick={close}>Close</Button></header>
      {r.reason && <p className="text-pretty">{r.reason}</p>}
      <dl className="grid gap-1 text-[13px]">{Object.entries(r.fields).map(([k, v]) => <div key={k} className="flex gap-2"><dt className="text-quiet">{r.labels[k] ?? k}</dt><dd>{reads(v)}</dd></div>)}</dl>
      {names.length > 0 && (
        <div className="overflow-x-auto"><table className="nums w-full text-left text-[13px]">
          <thead><tr>{names.map(n => <th key={n} className="border-b py-1.5 pr-4 font-medium text-quiet">{r.labels[n] ?? n}</th>)}</tr></thead>
          <tbody>{r.lines.map(l => <tr key={l.id} className={cn(l.left_out && 'text-quiet line-through')}>{names.map(n => <td key={n} className="border-b py-1.5 pr-4">{reads(l.values[n])}</td>)}</tr>)}</tbody>
          {Object.keys(r.totals).length > 0 && <tfoot><tr>{names.map((n, i) => <td key={n} className="py-1.5 pr-4 font-semibold">{r.totals[n] ? reads(r.totals[n]) : i ? '' : count(r.lines.length, 'line')}</td>)}</tr></tfoot>}
        </table></div>
      )}
      {r.can.some(c => c === 'send_back' || c === 'approve') && <Field aria-label="Note" placeholder="A note. To send it back, say what should change" value={note} onChange={e => setNote(e.target.value)} />}
      <div className="flex flex-wrap gap-2">
        {DOES.filter(([c]) => r.can.includes(c)).map(([c, say], i) => <Button key={c} look={i ? 'line' : 'solid'} disabled={c === 'send_back' && !note.trim()} onClick={() => step(c)}>{say}</Button>)}
        {r.thread_id && <Button look="quiet" onClick={() => go({ page: 'chat', chat: r.thread_id })}>To the chat</Button>}
      </div>
    </Card>
  );
}
