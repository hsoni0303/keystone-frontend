/* The line to type in. While an answer is made, what is typed waits in line or goes into the work. */
import { ArrowUpIcon, AudioLinesIcon, CornerDownRightIcon, EllipsisIcon, PaperclipIcon, PauseIcon, PencilIcon, PlayIcon, SquareIcon, TelescopeIcon, Trash2Icon, XIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { startCall, useCall } from '@/lib/call';
import { answerNow, ask, queue, steer, stop, unread, useChat, type Queued } from '@/lib/chat';
import { firstAgent, useAgents, useCan, useDepths, useDo, useParts } from '@/lib/data';
import { cn, size, words } from '@/lib/format';
import { usePlace } from '@/lib/nav';
import { Button, Icon, Menu, useNow } from '@/ui';
import { HelpersLine, lastRun } from './helpers';
import { CallBar, Dictate } from './voice';

const PATIENCE = 20_000;

export function Composer() {
  const { live, thread, agent: with_ } = useChat();
  const run = useChat(lastRun);
  const { data: agents = [] } = useAgents();
  const has = useParts();
  const can = useCan();
  const act = useDo();
  const panel = usePlace(s => s.panel);
  const calls = useCall(s => !!s.state);
  const ended = useCall(s => s.ended);
  const [text, setText] = useState('');
  const [chosen, setChosen] = useState<string>();
  const [records, setRecords] = useState(false);
  const [hurried, setHurried] = useState<string>();
  const depths = useDepths();
  const own = useChat(s => !!s.own);
  const [depth, setDepth] = useState<string>();
  const [files, setFiles] = useState<File[]>([]);
  const pick = useRef<HTMLInputElement>(null);
  const attach = (more: Iterable<File> | null | undefined) => can('files') && setFiles(was => [...was, ...(more ?? [])]);
  const box = useRef<HTMLTextAreaElement>(null);
  const agent = (thread && with_) || chosen || agents[0]?.name;
  const typed = !!text.trim();
  const now = useNow(!!live);
  const long = !!live && !!run && now - run.startedAt > PATIENCE && hurried !== live.run;

  useEffect(() => {
    if (matchMedia('(pointer: fine)').matches) box.current?.focus();
  }, [thread]);
  useEffect(() => void (ended && toast(ended)), [ended]);
  const send = () => {
    if (!typed) return;
    setText('');
    setFiles([]);
    void act(async () => {
      try {
        await ask(text, { agent: agent ?? (await firstAgent()), depth, files });
      } catch (e) {
        setText(text); // nothing that was typed or chosen is lost
        setFiles(files);
        throw e;
      }
    });
  };
  const into = async () => {
    const said = text.trim();
    setText('');
    if (!(await act(() => steer(said)))) toast('The answer was ready before it could read that. It stands over the line now.');
  };
  return (
    <div className="mx-auto grid w-full max-w-[46rem] gap-2 px-4 pb-4">
      {has('helpers') && <HelpersLine open={panel === 'helpers'} />}
      <InLine />
      <CallBar />
      <form
        hidden={calls}
        className="not-[[hidden]]:grid gap-1 rounded-[20px] border bg-card p-2.5 shadow-sm transition-colors focus-within:border-accent"
        onSubmit={e => (e.preventDefault(), send())}
        onDragOver={e => e.preventDefault()}
        onDrop={e => (e.preventDefault(), attach(e.dataTransfer.files))}
      >
        {files.length > 0 && (
          <ul aria-label="Files that go along" className="flex flex-wrap gap-1.5 px-1 pt-1">
            {files.map((f, i) => (
              <li key={i} className="flex h-8 items-center gap-1.5 rounded-full bg-soft pl-3 text-[13px]">
                <span className="max-w-48 truncate">{f.name}</span><span className="text-quiet">{size(f.size)}</span>
                <Icon name={`Leave out ${f.name}`} className="size-8" onClick={() => setFiles(files.filter(o => o !== f))}><XIcon className="size-3.5!" /></Icon>
              </li>
            ))}
          </ul>
        )}
        <input ref={pick} type="file" multiple hidden onChange={e => (attach([...(e.target.files ?? [])]), (e.target.value = ''))} />
        <textarea
          ref={box}
          hidden={records}
          value={text}
          onChange={e => setText(e.target.value)}
          onPaste={e => e.clipboardData.files.length && (e.preventDefault(), attach([...e.clipboardData.files]))}
          onKeyDown={e => {
            if (e.key !== 'Enter' || e.shiftKey && !(e.ctrlKey || e.metaKey) || e.nativeEvent.isComposing) return;
            e.preventDefault();
            if (live && (e.ctrlKey || e.metaKey) && typed && can('steering')) void into();
            else send();
          }}
          aria-label="Your question"
          placeholder={live ? 'Ask the next thing, or add something to this' : 'Ask something'}
          rows={1}
          className="field-sizing-content max-h-48 min-h-10 w-full resize-none bg-transparent px-2 py-2 text-base placeholder:text-quiet"
        />
        <div className="flex items-center gap-1">
          {!records && can('files') && <Icon name="Add files" onClick={() => pick.current?.click()}><PaperclipIcon /></Icon>}
          {!records && depths.length > 0 && (
            <Menu align="start" choices={[undefined, ...depths].map(d => ({ say: d ? words(d) : 'As usual', go: () => setDepth(d) }))}>
              <Button small look="quiet"><TelescopeIcon /> {depth ? words(depth) : 'Depth'}</Button>
            </Menu>
          )}
          {!records && !thread && !own && agents.length > 1 && (
            <Menu align="start" choices={agents.map(a => ({ say: a.label, go: () => setChosen(a.name) }))}>
              <Button small look="quiet">{agents.find(a => a.name === agent)?.label}</Button>
            </Menu>
          )}
          {!records && live && typed && <span className="truncate pl-2 text-[13px] text-quiet max-sm:hidden">Enter: next in line. Ctrl Enter: into this answer.</span>}
          <span className={cn('ml-auto flex items-center gap-1', records && 'flex-1')}>
            {!records && long && !typed && can('steering') && (
              <Button small className="rise" title="Stop looking, and answer with what it has" onClick={() => (setHurried(live.run), void act(answerNow))}>Answer now</Button>
            )}
            {has('voice') && !(live && typed) && (
              <Dictate busy={setRecords} write={said => (setText(was => (was.trim() ? `${was.trimEnd()} ${said}` : said)), setTimeout(() => box.current?.focus()))} />
            )}
            {!records && has('voice') && can('calls') && !live && !typed && (
              <Icon name="Call" onClick={() => void startCall(agent)}><AudioLinesIcon /></Icon>
            )}
            {!records && live && typed && can('steering') && (
              <Icon name="Send it into this answer" onClick={() => void into()}><CornerDownRightIcon /></Icon>
            )}
            {!records && (
              <span className="swap">
                <Icon name="Ask" type="submit" look="solid" disabled={!typed} data-off={live && !typed ? '' : undefined} inert={!!live && !typed}><ArrowUpIcon /></Icon>
                <Icon name="Stop" look="solid" data-off={live && !typed ? undefined : ''} inert={!(live && !typed)} onClick={() => void act(stop)}><SquareIcon className="size-3! fill-current" /></Icon>
              </span>
            )}
          </span>
        </div>
      </form>
    </div>
  );
}

const WHY: Record<string, string> = {
  person: 'You paused it.', signed_out: 'Sign in again to go on.', stopped: 'The answer was stopped.', cancelled: 'The answer was stopped.',
  failed: 'The answer broke off.', waiting: 'A question for you comes first.',
};
/** What waits for its turn, and words that came too late to be read. */
function InLine() {
  const held = useChat(s => s.queue);
  const live = useChat(s => !!s.live);
  const act = useDo();
  if (!held || (!held.items.length && !held.unread.length)) return null;
  return (
    <section aria-label="Next in line" className="rise rounded-2xl border bg-card px-3 py-1.5">
      {held.unread.map(u => (
        <div key={u.id} className="flex min-h-10 items-center gap-2">
          <span className="min-w-0 flex-1 truncate">{u.text} <span className="text-[13px] text-quiet">came too late to be read</span></span>
          <Button small onClick={() => void act(() => unread(u.id, 'ask'))}>Ask it</Button>
          <Icon name="Drop it" className="size-8" onClick={() => void act(() => unread(u.id, 'drop'))}><Trash2Icon /></Icon>
        </div>
      ))}
      {held.items.length > 0 && (
        <p className="flex min-h-8 items-center text-[13px] text-quiet">
          <span className="flex-1">Next in line{held.paused && `, on hold. ${WHY[held.paused_because ?? ''] ?? ''}`}</span>
          <Button small look="quiet" onClick={() => void act(() => queue('pause', { method: 'POST', json: { paused: !held.paused } }))}>
            {held.paused ? <><PlayIcon /> Go on</> : <><PauseIcon /> Hold</>}
          </Button>
        </p>
      )}
      <ol>{held.items.map(q => <Item key={q.id} of={q} live={live} last={q.position === held.items.length} />)}</ol>
    </section>
  );
}
function Item({ of: q, live, last }: { of: Queued; live: boolean; last: boolean }) {
  const act = useDo();
  const can = useCan();
  const [text, setText] = useState<string>();
  const change = (json: unknown) => void act(() => queue(q.id, { method: 'PATCH', json }));
  if (text !== undefined)
    return (
      <li className="py-1">
        <form className="flex items-center gap-2" onSubmit={e => (e.preventDefault(), change({ text }), setText(undefined))}>
          <input autoFocus aria-label="Change the question" value={text} onChange={e => setText(e.target.value)} onKeyDown={e => e.key === 'Escape' && setText(undefined)} className="h-9 min-w-0 flex-1 rounded-xl border bg-ground px-3" />
          <Button small type="submit" look="solid" disabled={!text.trim()}>Save</Button>
        </form>
      </li>
    );
  return (
    <li className="group flex min-h-10 items-center gap-1 border-t">
      <span className="nums w-5 text-[13px] text-quiet">{q.position}</span>
      <span className="min-w-0 flex-1 truncate" title={q.text}>{q.text}</span>
      <Icon name="Change it" className="size-8" onClick={() => setText(q.text)}><PencilIcon className="size-4!" /></Icon>
      <Menu
        choices={[
          ...(live && can('steering') ? [{ say: 'Send it into this answer', go: () => void act(() => queue(`${q.id}/steer`)) }] : []),
          ...(live ? [] : [{ say: 'Ask it now', go: () => void act(() => queue(`${q.id}/run`)) }]),
          ...(q.position > 1 ? [{ say: 'Move up', go: () => change({ position: q.position - 1 }) }] : []),
          ...(last ? [] : [{ say: 'Move down', go: () => change({ position: q.position + 1 }) }]),
          { say: 'Remove', bad: true, go: () => void act(() => queue(q.id, { method: 'DELETE' })) },
        ]}
      >
        <Icon name="More" className="size-8"><EllipsisIcon /></Icon>
      </Menu>
    </li>
  );
}
