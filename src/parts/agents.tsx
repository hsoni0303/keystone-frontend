/* The agents a person made for themselves: what each does, how it stands, and a form to make or change one. */
import { BotIcon, MessageSquareIcon, PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { call, why } from '@/lib/api';
import { newChat } from '@/lib/chat';
import { useDo, useOwn, type OwnAgent } from '@/lib/data';
import { when, words } from '@/lib/format';
import { go } from '@/lib/nav';
import { Button, Empty, Field, Icon, Lines, Page, Row, Sure } from '@/ui';

const STATE: Record<OwnAgent['state'], string> = {
  waits: 'Waits for you', trouble: 'Something went wrong', working: 'At work', on: 'Works by itself', paused: 'Paused', ready: 'Ready',
};
const talk = (a: OwnAgent) => {
  newChat({ id: a.id, name: a.name });
  go({ page: 'chat', chat: null, panel: null });
};

export function Agents() {
  const { data, error } = useOwn();
  const act = useDo();
  const [edits, setEdits] = useState<OwnAgent | 'new'>();
  if (edits) return <Form of={edits === 'new' ? undefined : edits} close={() => setEdits(undefined)} />;
  return (
    <Page
      title="Your agents"
      say="Agents you made for yourself. Each has its own instructions and only the tools you gave it."
      buttons={<Button look="solid" onClick={() => setEdits('new')}><PlusIcon /> Make one</Button>}
    >
      {error ? <Empty>{why(error)}</Empty> : !data ? <Lines /> : !data.length ? (
        <Empty><BotIcon className="mx-auto mb-3 size-6" />None yet. Make one here, or say in a chat what you want looked after.</Empty>
      ) : (
        <ul>
          {data.map(a => (
            <Row
              key={a.id}
              icon={<BotIcon className={a.state === 'trouble' || a.state === 'waits' ? 'text-warn' : ''} />}
              title={a.name}
              say={<>{a.does}<br />{[STATE[a.state], ...a.jobs.map(j => [j.runs, j.next_at && `next ${when(j.next_at)}`, j.trouble].filter(Boolean).join(', '))].join(' · ')}</>}
              go={() => talk(a)}
              end={
                <>
                  <Icon name={`Talk with ${a.name}`} className="max-sm:hidden" onClick={() => talk(a)}><MessageSquareIcon /></Icon>
                  <Icon name={`Change ${a.name}`} onClick={() => setEdits(a)}><PencilIcon /></Icon>
                  <Sure name={`Delete ${a.name}`} icon={<Trash2Icon />} go={() => void act(() => call(`/own-agents/${a.id}`, { method: 'DELETE' }))} />
                </>
              }
            />
          ))}
        </ul>
      )}
    </Page>
  );
}

interface About {
  tools: { name: string; label: string; about: string }[];
  depths: string[];
  instructions_chars: number;
}
interface Tried {
  text: string;
  report: string;
  would: unknown[];
  error: string | null;
}
function Form({ of, close }: { of?: OwnAgent; close: () => void }) {
  const act = useDo();
  const { data: about } = useQuery({ queryKey: ['own-about'], queryFn: () => call<About>('/own-agents/about') });
  const [draft, setDraft] = useState({
    name: of?.name ?? '', does: of?.does ?? '', instructions: of?.instructions ?? '', tools: of?.tools ?? [], depth: of?.depth ?? null,
  });
  const [question, setQuestion] = useState('');
  const [tried, setTried] = useState<Tried | 'busy'>();
  const set = (more: Partial<typeof draft>) => setDraft({ ...draft, ...more });
  const whole = !!draft.name.trim() && !!draft.does.trim();
  const save = async () => {
    const path = of ? `/own-agents/${of.id}` : '/own-agents';
    if (await act(() => call(path, { method: of ? 'PATCH' : 'POST', json: draft }), of ? 'Changed.' : `${draft.name} is ready.`)) close();
  };
  const trial = async () => {
    setTried('busy');
    setTried(await act(() => call<Tried>('/own-agents/try', { json: { ...draft, question } })));
  };
  return (
    <Page title={of ? `Change ${of.name}` : 'Make an agent'}>
      <form className="grid gap-5" onSubmit={e => (e.preventDefault(), void save())}>
        <Label say="Name"><Field autoFocus required value={draft.name} onChange={e => set({ name: e.target.value })} /></Label>
        <Label say="What it does, in a sentence"><Field required value={draft.does} onChange={e => set({ does: e.target.value })} /></Label>
        <Label say="How it should go about it">
          <textarea rows={5} maxLength={about?.instructions_chars} value={draft.instructions} onChange={e => set({ instructions: e.target.value })}
            className="field-sizing-content max-h-80 min-h-28 w-full resize-none rounded-xl border bg-card px-3.5 py-2.5 focus:border-accent pointer-coarse:text-base" />
        </Label>
        <fieldset className="grid gap-1">
          <legend className="pb-1 text-[13px] font-semibold text-quiet">What it may use</legend>
          {!about ? <Lines n={2} /> : about.tools.map(t => (
            <label key={t.name} className="flex min-h-9 items-start gap-3 rounded-xl px-2 py-1.5 hover:bg-soft pointer-coarse:min-h-11">
              <input type="checkbox" className="mt-1 size-4 shrink-0 accent-accent" checked={draft.tools.includes(t.name)}
                onChange={e => set({ tools: e.target.checked ? [...draft.tools, t.name] : draft.tools.filter(n => n !== t.name) })} />
              <span>{t.label}<span className="line-clamp-2 text-[13px] text-quiet">{t.about}</span></span>
            </label>
          ))}
        </fieldset>
        {!!about?.depths.length && (
          <fieldset className="flex flex-wrap items-center gap-2">
            <legend className="pb-1.5 text-[13px] font-semibold text-quiet">How deep it looks</legend>
            {[null, ...about.depths].map(d => (
              <Button key={d ?? ''} small look={draft.depth === d ? 'solid' : 'line'} aria-pressed={draft.depth === d} onClick={() => set({ depth: d })}>{d ? words(d) : 'As usual'}</Button>
            ))}
          </fieldset>
        )}
        <div className="flex gap-2">
          <Button type="submit" look="solid" disabled={!whole}>{of ? 'Save' : 'Make it'}</Button>
          <Button look="quiet" onClick={close}>Back</Button>
        </div>
      </form>
      <section className="grid gap-3 border-t pt-5">
        <h2 className="text-[13px] font-semibold text-quiet">Try it before you keep it</h2>
        <form className="flex gap-2" onSubmit={e => (e.preventDefault(), void trial())}>
          <Field aria-label="A question to try it with" placeholder="Ask it something" value={question} onChange={e => setQuestion(e.target.value)} />
          <Button type="submit" className="h-10" disabled={!whole || !question.trim() || tried === 'busy'}>Try it</Button>
        </form>
        {tried === 'busy' ? <Lines n={2} /> : tried && (
          <div className="rise grid gap-2 border-l-2 pl-4">
            <p className="whitespace-pre-wrap wrap-anywhere">{tried.error ?? tried.text}</p>
            {tried.would.length > 0 && <p className="text-[13px] whitespace-pre-wrap text-quiet">{tried.report}</p>}
          </div>
        )}
      </section>
    </Page>
  );
}
const Label = ({ say, children }: { say: string; children: React.ReactNode }) => (
  <label className="grid gap-1.5"><span className="text-[13px] font-semibold text-quiet">{say}</span>{children}</label>
);
