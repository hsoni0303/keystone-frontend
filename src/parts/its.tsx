/* Beside the conversation with the assistant: what it looks after and did, and how it looks and works. */
import { useInfiniteQuery } from '@tanstack/react-query';
import { call } from '@/lib/api';
import { dress, UNNAMED, useCompanion } from '@/lib/companion';
import { useAssistant, useCan, useDo, useJobs, useOpened, useParts, type ChatRow, type Job } from '@/lib/data';
import { when } from '@/lib/format';
import { go } from '@/lib/nav';
import { Button, Empty, Field, Lines, OnOff, Section } from '@/ui';
import { Background } from './assistant';
import { Looks } from './looks';
import { JobList } from './pages';
import { Preferences, Set, Voices } from './settings';

/** What it looks after now, and what it did. */
export function Its() {
  const has = useParts();
  const thread = useAssistant(false).data?.thread_id ?? null;
  const { data: jobs, error } = useJobs(has('jobs'));
  const { data: works = [] } = useOpened(thread);
  if (has('jobs') && !jobs && !error) return <Lines />;
  const calls = (j: Job) => j.state === 'proposed' || !!j.trouble;
  const rest = (jobs ?? []).filter(j => !calls(j));
  const groups: [string, Job[], ChatRow[]][] = [
    ['Needs you', (jobs ?? []).filter(calls), works.filter(w => w.status === 'waiting')],
    ['At work', [], works.filter(w => w.status === 'working')],
    ['Scheduled', rest.filter(j => j.state === 'on'), []],
    ['Paused', rest.filter(j => j.state === 'paused'), []],
    ['Done', rest.filter(j => j.state !== 'on' && j.state !== 'paused'), works.filter(w => w.status !== 'waiting' && w.status !== 'working').slice(0, 10)],
  ];
  return (
    <div className="grid grid-cols-1 content-start gap-6 px-4 pt-1 pb-6">
      {!jobs?.length && !works.length && <Empty>Nothing at work.</Empty>}
      {groups.map(([name, its, list]) => its.length + list.length > 0 && (
        <Section key={name} title={name} n={its.length + list.length}>
          {its.length > 0 && <JobList of={its} />}
          {list.map(w => <Background key={w.id} of={w} />)}
        </Section>
      ))}
      <Did />
    </div>
  );
}

interface Done {
  kind: 'run' | 'paused' | 'chat' | 'remembered';
  id: string;
  title: string;
  text?: string;
  because: string;
  at: string;
  told?: boolean;
  words?: string;
  error?: string | null;
  thread_id?: string | null;
}
const KIND: Record<Done['kind'], string> = { run: 'Looked', paused: 'Paused', chat: 'Worked in the background', remembered: 'Remembered' };
/** Everything it did, and why, the newest first. */
function Did() {
  const { data, hasNextPage, fetchNextPage, isFetching } = useInfiniteQuery({
    queryKey: ['did'], initialPageParam: '', refetchInterval: 20_000,
    queryFn: ({ pageParam }) => call<{ did: Done[]; next: string | null }>(`/did?limit=20${pageParam && `&after=${encodeURIComponent(pageParam)}`}`),
    getNextPageParam: last => last.next,
  });
  const all = data?.pages.flatMap(p => p.did) ?? [];
  const says = (d: Done) => [d.words ?? (d.kind === 'run' ? (d.error ?? (d.told ? 'Told you' : 'Nothing new')) : KIND[d.kind]), d.kind !== 'remembered' && d.because].filter(Boolean).join(', ');
  const open = (d: Done) => (d.kind === 'remembered' ? () => go({ settings: 'memory' }) : d.thread_id ? () => go({ page: 'chat', chat: d.thread_id! }) : undefined);
  if (!all.length) return null;
  return (
    <Section title="What it did">
      <ul>
        {all.map(d => (
          <li key={d.kind + d.id}>
            <button disabled={!open(d)} onClick={open(d)} className="-mx-2 flex w-[calc(100%+1rem)] items-baseline gap-3 rounded-lg px-2 py-1.5 text-left enabled:hover:bg-soft">
              <span className="min-w-0 flex-1"><span className="line-clamp-2 wrap-anywhere">{d.kind === 'remembered' ? d.text || d.title : d.title}</span><span className="line-clamp-2 text-[12.5px] text-quiet">{says(d)}</span></span>
              <span className="nums shrink-0 text-[12.5px] text-quiet">{when(d.at)}</span>
            </button>
          </li>
        ))}
      </ul>
      {hasNextPage && <Button small look="quiet" className="justify-self-start" disabled={isFetching} onClick={() => void fetchNextPage()}>Earlier</Button>}
    </Section>
  );
}

/** Its name and look, and how it is to work. */
export function Customize() {
  const its = useCompanion();
  const has = useParts();
  const can = useCan();
  const act = useDo();
  const { data: jobs = [] } = useJobs(has('jobs'));
  const paused = jobs.some(j => j.state === 'paused') && !jobs.some(j => j.state === 'on');
  return (
    <div className="grid grid-cols-1 content-start gap-6 px-4 pt-1 pb-8">
      <Section title="Name">
        <Field aria-label="Its name" placeholder="Give it a name" maxLength={24} defaultValue={its.name === UNNAMED ? '' : its.name} onChange={e => dress({ name: e.target.value.trim() || UNNAMED })} />
      </Section>
      <Looks look={its} set={dress} />
      <Section title="How it works">
        <div className="divide-y rounded-xl border bg-card px-4">
          {has('jobs') && (
            <Set name="Pause all its jobs">
              <OnOff name="Pause all its jobs" on={paused} disabled={!paused && !jobs.some(j => j.state === 'on')} set={on => void act(() => call(on ? '/pause' : '/resume', { json: on ? {} : undefined, method: 'POST' }), on ? 'Nothing runs without you now.' : 'Jobs go on from now.')} />
            </Set>
          )}
          {can('rules') && <Set name="What it may do without asking"><Button small onClick={() => go({ settings: 'rules' })}>Permissions</Button></Set>}
          {has('voice') && <Voices />}
          {can('preferences') && <Preferences />}
        </div>
      </Section>
    </div>
  );
}
