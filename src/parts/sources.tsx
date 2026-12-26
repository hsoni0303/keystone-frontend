/* What the answers of a chat rest on, the newest first: what was read for each, its figures, and what to be careful with. */
import { ChevronRightIcon, GlobeIcon, TriangleAlertIcon } from 'lucide-react';
import { useMemo } from 'react';
import { create } from 'zustand';
import { useChat, type Message } from '@/lib/chat';
import { count, did, hostOf, lasted, when } from '@/lib/format';
import { go } from '@/lib/nav';
import type { Run, Step } from '@/lib/run';
import { split } from '@/lib/split';
import { Empty } from '@/ui';
import { useRecord } from './chat';
import { Text } from './text';

const useShown = create<{ question: string | null }>(() => ({ question: null }));
/** Opens the tab at one answer. */
export const showSources = (question: string) => {
  useShown.setState({ question });
  go({ panel: 'sources' }, { replace: true });
};

const PAGES = new Set(['fetch_page', 'browser_open']);
/** What was read: the same thing once, with how often. */
function read(run: Run) {
  const pages = new Map<string, string>();
  for (const p of run.research?.pages ?? []) if (p.read) pages.set(p.url, p.title || hostOf(p.url));
  const said = new Map<string, { step: Step; times: number }>();
  for (const s of run.steps) {
    if (s.ok === false) continue;
    if (PAGES.has(s.tool) && s.args.url) pages.set(String(s.args.url), pages.get(String(s.args.url)) ?? hostOf(s.args.url));
    else if (s.holds.length) said.set(did(s.tool, s.args), { step: s, times: (said.get(did(s.tool, s.args))?.times ?? 0) + 1 });
  }
  return { pages: [...pages], said: [...said] };
}

export function Sources() {
  const messages = useChat(s => s.messages);
  const asked = messages.filter(m => m.role === 'user');
  if (!asked.length) return <Empty>No sources yet.</Empty>;
  return <div className="grid gap-1 px-4 pb-8">{[...asked].reverse().map((q, n) => <Of key={q.id} question={q} first={!n} />)}</div>;
}
function Of({ question, first }: { question: Message; first: boolean }) {
  const run = useChat(s => s.runs[question.id]);
  const shown = useShown(s => s.question);
  const place = useRecord(question.id, !!run);
  const open = shown ? shown === question.id : first;
  const { pages, said } = useMemo(() => (run ? read(run) : { pages: [], said: [] }), [run]);
  const answer = run?.answer;
  const from = (ref: string) => run?.steps.find(s => s.holds.includes(ref.split(/[.[]/)[0]));
  const aside = answer && split(answer.text).aside;
  return (
    <section ref={place} className="border-b last:border-0">
      <button aria-expanded={open} onClick={() => useShown.setState({ question: open ? '-' : question.id })} className="group flex w-full items-start gap-2 py-3 text-left">
        <ChevronRightIcon className={`mt-1 size-4 shrink-0 text-quiet transition-transform ${open ? 'rotate-90' : ''}`} />
        <span className="min-w-0"><span className="line-clamp-2 font-medium text-pretty">{question.content.split('\n')[0]}</span>
          <span className="nums block text-[12.5px] text-quiet">{question.at && when(question.at)}{run?.endedAt && `, took ${lasted(run.endedAt - run.startedAt)}`}{!!(pages.length + said.length) && `, ${count(pages.length + said.length, 'source')}`}</span></span>
      </button>
      {open && (
        <div className="rise grid gap-5 pb-5 pl-6">
          {!run && <p className="text-quiet">What it rests on is not kept any more.</p>}
          {run && !pages.length && !said.length && <p className="text-quiet">Nothing was looked up for it.</p>}
          {said.length > 0 && <Part name="Looked up"><ul className="grid gap-1">{said.map(([text, { times }]) => <li key={text} className="text-pretty">{text}{times > 1 && <span className="text-quiet">, {times} times</span>}</li>)}</ul></Part>}
          {pages.length > 0 && <Part name="Pages"><ul className="grid gap-1.5">{pages.map(([url, name]) => (
            <li key={url} className="flex gap-2"><GlobeIcon className="mt-1 size-4 shrink-0 text-quiet" /><a href={url} target="_blank" rel="noreferrer" className="min-w-0 text-pretty wrap-anywhere hover:text-accent">{name}<span className="block truncate text-[12.5px] text-quiet">{hostOf(url)}</span></a></li>
          ))}</ul></Part>}
          {!!answer?.figures.length && (
            <Part name="Figures">
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2">{answer.figures.map(f => {
                const step = from(f.ref);
                return <div key={f.ref} className="contents"><dt className="nums font-medium whitespace-nowrap">{f.reads}</dt><dd className="text-pretty text-quiet">{[f.meaning, step && did(step.tool, step.args)].filter(Boolean).join('. ') || 'From what it read'}</dd></div>;
              })}</dl>
            </Part>
          )}
          {aside && <Part name="Good to know"><div className="answer text-[13px]! text-quiet"><Text>{aside}</Text></div></Part>}
          {!!answer?.flags.length && !aside && <p className="flex gap-2 text-warn"><TriangleAlertIcon className="mt-0.5 size-4 shrink-0" /> Its checks were not sure of everything in it.</p>}
        </div>
      )}
    </section>
  );
}
const Part = ({ name, children }: { name: string; children: React.ReactNode }) => <div className="grid gap-1.5"><h4 className="text-[12.5px] text-quiet">{name}</h4>{children}</div>;
