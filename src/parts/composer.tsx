/* The line to type in. While an answer is made, what is typed waits in line or goes into the work. */
import { ArrowUpIcon, AudioLinesIcon, ChevronDownIcon, CornerDownRightIcon, EllipsisIcon, FolderKanbanIcon, PaperclipIcon, PauseIcon, PencilIcon, PlayIcon, PlusIcon, SparklesIcon, SquareIcon, TelescopeIcon, Trash2Icon, XIcon } from 'lucide-react';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { toast } from 'sonner';
import { startCall, useCall } from '@/lib/call';
import { main, useChat, useRoom, type Queued } from '@/lib/chat';
import { depthChoices, firstAgent, RESEARCH, useAgents, useCan, useDepths, useDo, useParts, useResearch } from '@/lib/data';
import { UNNAMED } from '@/lib/companion';
import { ASSISTANT, useFace } from '@/lib/face';
import { cn, plain, size, words } from '@/lib/format';
import { usePlace } from '@/lib/nav';
import { Button, CHOICE, Icon, Menu, useNow, type Choice } from '@/ui';
import { HelpersLine, lastRun } from './helpers';
import { useProjects } from './projects';
import { useSkills } from './skills';
import { Dictate } from './voice';

const PATIENCE = 20_000;
/** What can be reached by typing "/" and its name. */
type Named = Choice & { name: string };

/** `over`: files are held over the chat and can be let go. */
export function Composer({ over }: { over?: boolean }) {
  const { ask, steer, stop, answerNow, useWords, lasting, with: with_room } = useRoom();
  const { live, thread, agent: with_ } = useChat(useShallow(s => ({ live: s.live, thread: s.thread, agent: s.agent })));
  const run = useChat(lastRun);
  const { data: agents = [] } = useAgents();
  const has = useParts();
  const can = useCan();
  const act = useDo();
  const panel = usePlace(s => s.panel);
  const calls = useCall(s => !!s.state);
  const ended = useCall(s => s.ended);
  const own = useChat(s => s.own);
  // what is typed waits in its chat until it is sent
  const place = `keystone.typed.${thread ?? own?.id ?? 'new'}`;
  const [text, write] = useState('');
  const setText = (to: string | ((was: string) => string)) => write(was => {
    const now = typeof to === 'string' ? to : to(was);
    if (now) sessionStorage.setItem(place, now);
    else sessionStorage.removeItem(place);
    return now;
  });
  useEffect(() => write(sessionStorage.getItem(place) ?? ''), [place]);
  const box = useRef<HTMLTextAreaElement>(null);
  const [records, setRecords] = useState(false);
  const [hurried, setHurried] = useState<string>();
  const steps = useDepths();
  const depths = lasting ? [] : steps; // it finds out itself how much a thing needs
  const canSearch = useResearch();
  const project = useChat(s => s.project);
  const { data: projects = [] } = useProjects();
  const skills = (useSkills().data ?? []).filter(s => s.on).slice(0, 6);
  const { text: draft, quote } = useWords();
  useEffect(() => void (quote && box.current?.focus()), [quote]);
  const take = useEffectEvent((said: string) => {
    setText(said);
    useWords.setState({ text: '' });
    box.current?.focus();
  });
  useEffect(() => void (draft && take(draft)), [draft]);
  const open = useFace();
  const face = !thread && !own && with_ ? { of: with_, name: agents.find(a => a.name === with_)?.label ?? '' } : open;
  const [depth, setDepth] = useState<string>();
  const [files, setFiles] = useState<File[]>([]);
  const pick = useRef<HTMLInputElement>(null);
  const attach = (more: Iterable<File> | null | undefined) => can('files') && setFiles(was => [...was, ...(more ?? [])]);
  const agent = with_ || agents[0]?.name;
  const typed = !!text.trim();
  /** In a bot's chat an empty line is for talking. */
  const calling = with_room === 'bot' && has('voice') && can('calls') && !calls && !live && !typed && !files.length;
  const [at, setAt] = useState(0);
  const [shut, setShut] = useState(false);
  const now = useNow(!!live);
  const long = !!live && !!run && now - run.startedAt > PATIENCE && hurried !== live.run;

  useEffect(() => {
    if (matchMedia('(pointer: fine)').matches) box.current?.focus();
  }, [thread]);
  useEffect(() => void (ended && toast(ended)), [ended]);
  const send = () => {
    if (!typed) return;
    const deep = depth === RESEARCH;
    const about = quote && `${quote.split('\n').map(l => `> ${l}`).join('\n')}\n\n`;
    setText('');
    setFiles([]);
    useWords.setState({ quote: '' });
    if (deep) setDepth(undefined); // it is chosen for one question
    void act(async () => {
      try {
        await ask(about + text, { agent: agent ?? (await firstAgent()), depth, files });
      } catch (e) {
        setText(text); // nothing that was typed or chosen is lost
        setFiles(files);
        useWords.setState({ quote });
        if (deep) setDepth(RESEARCH);
        throw e;
      }
    });
  };
  const more: Named[] = [
    ...(can('files') ? [{ name: 'Add files', say: <><PaperclipIcon /> Add files</>, go: () => pick.current?.click() }] : []),
    ...(canSearch ? [{ name: 'Deep research', say: <><TelescopeIcon /> Deep research</>, about: 'Reads many sources over several rounds. Takes a few minutes.', on: depth === RESEARCH, go: () => setDepth(depth === RESEARCH ? undefined : RESEARCH) }] : []),
    ...skills.map((s, i) => ({ name: s.name, head: i ? undefined : 'Use a skill', say: <><SparklesIcon /> {s.name}</>, go: () => (setText(was => `Use my skill “${s.name}”. ${was}`), setTimeout(() => box.current?.focus())) })),
    ...(thread || own ? [] : projects.map((p, i) => ({ name: p.name, head: i ? undefined : 'In a project', say: <><FolderKanbanIcon /> {p.name}</>, on: project?.id === p.id, go: () => main.useIt.setState({ project: project?.id === p.id ? null : { id: p.id, name: p.name } }) }))),
  ];
  const slash = !records && !shut ? /^\/([^\n]*)$/.exec(text)?.[1].toLowerCase() : undefined;
  const reached = slash === undefined ? [] : more.filter(m => m.name.toLowerCase().includes(slash.trim()));
  const nr = Math.min(at, reached.length - 1);
  const reach = (m: Named) => (setText(''), setAt(0), m.go?.());
  const deeper: Choice[] = depths.length ? depthChoices(depths).map(({ step, say }, i) => ({ say, on: depth === step, go: () => setDepth(step), head: i ? undefined : 'How deep it looks' })) : [];
  const into = async () => {
    const said = text.trim();
    setText('');
    if (!(await act(() => steer(said)))) toast('The answer was ready before it could read that. It stands over the line now.');
  };
  const small = !matchMedia('(min-width: 40rem)').matches; // there the depth has no room in the line
  const plus = !records && more.length > 0 && <Menu align="start" choices={small && deeper.length ? [...more, { say: `Depth: ${depth && depth !== RESEARCH ? words(depth) : 'Normal'}`, of: deeper }] : more}><Icon name="Add files, or look deeper" className="rounded-full"><PlusIcon /></Icon></Menu>;
  return (
    <div className="mx-auto grid w-full max-w-[48rem] grid-cols-1 gap-2 px-4 pb-4" onDragOver={e => e.preventDefault()}>
      {over && can('files') && <div onDragOver={e => e.preventDefault()} onDrop={e => (e.preventDefault(), attach(e.dataTransfer.files))} className="absolute inset-2 z-30 grid place-items-center rounded-xl border-2 border-dashed border-accent bg-ground/90 text-lg font-medium">Drop the files here</div>}
      {has('helpers') && !lasting && <HelpersLine open={panel === 'helpers'} />}
      <InLine />
      <form
        className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-end gap-1 rounded-[1.75rem] border bg-card p-2 shadow-low transition focus-within:border-quiet/40 focus-within:shadow-high"
        onSubmit={e => (e.preventDefault(), send())}
        onDragOver={e => e.preventDefault()}
        onDrop={e => (e.preventDefault(), attach(e.dataTransfer.files))}
      >
        {reached.length > 0 && (
          <ul id="reached" role="listbox" aria-label="What you can reach from here" className="rise col-span-full border-b pb-1.5">
            {reached.map((m, i) => (
              <li key={m.name + i} id={`reached-${i}`} role="option" aria-selected={i === nr} onPointerDown={e => (e.preventDefault(), reach(m))} onPointerEnter={() => setAt(i)}
                className={cn(CHOICE, 'cursor-pointer', i === nr && 'bg-soft')}>{m.say}</li>
            ))}
          </ul>
        )}
        {quote && (
          <p className="col-span-full flex items-start gap-1 rounded-lg bg-soft py-1 pr-1 pl-3 text-[12.5px] text-quiet"><span className="line-clamp-2 flex-1 py-1.5">{quote}</span><Icon name="Without these words" className="size-8" onClick={() => useWords.setState({ quote: '' })}><XIcon className="size-3.5!" /></Icon></p>
        )}
        {files.length > 0 && (
          <ul aria-label="Files that go along" className="col-span-full flex flex-wrap gap-1.5 px-1 pt-1">
            {files.map((f, i) => (
              <li key={i} className="flex h-8 items-center gap-1.5 rounded-full bg-soft pl-3 text-[12.5px]">
                <span className="max-w-48 truncate">{f.name}</span><span className="text-quiet">{size(f.size)}</span>
                <Icon name={`Leave out ${f.name}`} className="size-8" onClick={() => setFiles(files.filter(o => o !== f))}><XIcon className="size-3.5!" /></Icon>
              </li>
            ))}
          </ul>
        )}
        {plus || <span />}
        <input ref={pick} type="file" multiple hidden onChange={e => (attach([...(e.target.files ?? [])]), (e.target.value = ''))} />
        <textarea
          ref={box}
          hidden={records}
          value={text}
          onChange={e => (setText(e.target.value), setAt(0), setShut(shut && !!e.target.value))}
          onPaste={e => e.clipboardData.files.length && (e.preventDefault(), attach([...e.clipboardData.files]))}
          onKeyDown={e => {
            if (reached.length && !e.nativeEvent.isComposing) {
              const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
              if (step) return e.preventDefault(), setAt((nr + step + reached.length) % reached.length);
              if (e.key === 'Escape') return e.preventDefault(), setShut(true);
              if (e.key === 'Tab' || e.key === 'Enter' && !e.shiftKey) return e.preventDefault(), reach(reached[nr]);
            }
            if (e.key !== 'Enter' || e.shiftKey && !(e.ctrlKey || e.metaKey) || e.nativeEvent.isComposing) return;
            e.preventDefault();
            if (live && (e.ctrlKey || e.metaKey) && typed && can('steering')) void into();
            else send();
          }}
          aria-label="Your question"
          aria-controls={reached.length ? 'reached' : undefined}
          aria-activedescendant={reached.length ? `reached-${nr}` : undefined}
          placeholder={live ? 'Ask the next thing, or add something to this' : depth === RESEARCH ? 'What should be looked into?' : face.of === ASSISTANT ? `Message ${face.name === UNNAMED ? 'your assistant' : face.name}` : lasting ? `Message ${face.name}` : 'Ask something'}
          rows={1}
          className="field-sizing-content max-h-48 min-h-10 w-full resize-none bg-transparent py-2 pr-2 pl-1 text-base placeholder:text-quiet"
        />
        <div className={cn('flex items-center gap-1', records && 'col-span-2')}>
          {!records && depth === RESEARCH && (
            <Button small className="rise border-0 bg-accent-soft text-accent hover:bg-accent-soft" aria-label="Without deep research" onClick={() => setDepth(undefined)}><TelescopeIcon /> <span className="max-sm:hidden">Deep research</span> <XIcon className="size-3.5!" /></Button>
          )}
          {!records && !live && depth !== RESEARCH && deeper.length > 0 && (
            <Menu choices={deeper}><Button small look="quiet" aria-label={`How deep it looks: ${depth ? words(depth) : 'Normal'}`} className="max-sm:hidden">{depth ? words(depth) : 'Normal'} <ChevronDownIcon className="size-3.5!" /></Button></Menu>
          )}
          <span className={cn('ml-auto flex items-center gap-1 [&_button]:rounded-full', records && 'flex-1')}>
            {!records && long && !typed && can('steering') && (
              <Button small className="rise" title="Stop looking, and answer with what it has" onClick={() => (setHurried(live.run), void act(answerNow))}>Answer now</Button>
            )}
            {has('voice') && !calls && !(live && typed) && (
              <Dictate busy={setRecords} write={said => (setText(was => (was.trim() ? `${was.trimEnd()} ${said}` : said)), setTimeout(() => box.current?.focus()))} />
            )}
            {!records && has('voice') && can('calls') && !lasting && !calls && !live && !typed && (
              <Icon name="Call" onClick={() => void startCall(face, agent)}><AudioLinesIcon /></Icon>
            )}
            {!records && live && typed && can('steering') && (
              <Icon name="Send it into this answer" onClick={() => void into()}><CornerDownRightIcon /></Icon>
            )}
            {!records && calling ? <Icon name={`Call ${face.name}`} look="solid" onClick={() => void startCall({ of: face.of, name: face.name }, agent)}><AudioLinesIcon /></Icon> : !records && (
              <span className="swap">
                <Icon name="Ask" type="submit" look="solid" className={face.of === ASSISTANT ? 'bg-(--dot) text-[#1d1712] hover:bg-(--dot)/85' : undefined} disabled={!typed} data-off={live && !typed ? '' : undefined} inert={!!live && !typed}><ArrowUpIcon /></Icon>
                <Icon name="Stop" look="solid" data-off={live && !typed ? undefined : ''} inert={!(live && !typed)} onClick={() => void act(stop)}><SquareIcon className="size-3! fill-current" /></Icon>
              </span>
            )}
          </span>
        </div>
      </form>
      <p className="px-4 text-center text-[12.5px] text-quiet empty:hidden max-sm:hidden">{live && typed && 'Enter: next in line. Ctrl Enter: into this answer.'}</p>
    </div>
  );
}

const WHY: Record<string, string> = {
  person: 'You paused it.', signed_out: 'Sign in again to go on.', stopped: 'The answer was stopped.', cancelled: 'The answer was stopped.',
  failed: 'The answer broke off.', waiting: 'A question for you comes first.',
};
/** What waits for its turn, and words that came too late to be read. */
function InLine() {
  const { unread, queue } = useRoom();
  const held = useChat(s => s.queue);
  const live = useChat(s => !!s.live);
  const act = useDo();
  if (!held || (!held.items.length && !held.unread.length)) return null;
  return (
    <section aria-label="Next in line" className="rise rounded-xl border bg-card px-3 py-1.5">
      {held.unread.map(u => (
        <div key={u.id} className="flex min-h-10 items-center gap-2">
          <span className="min-w-0 flex-1 truncate">{u.text} <span className="text-[12.5px] text-quiet">came too late to be read</span></span>
          <Button small onClick={() => void act(() => unread(u.id, 'ask'))}>Ask it</Button>
          <Icon name="Drop it" className="size-8" onClick={() => void act(() => unread(u.id, 'drop'))}><Trash2Icon /></Icon>
        </div>
      ))}
      {held.items.length > 0 && (
        <p className="flex min-h-8 items-center text-[12.5px] text-quiet">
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
  const { queue } = useRoom();
  const act = useDo();
  const can = useCan();
  const [text, setText] = useState<string>();
  const change = (json: unknown) => void act(() => queue(q.id, { method: 'PATCH', json }));
  if (text !== undefined)
    return (
      <li className="py-1">
        <form className="flex items-center gap-2" onSubmit={e => (e.preventDefault(), change({ text }), setText(undefined))}>
          <input autoFocus aria-label="Change the question" value={text} onChange={e => setText(e.target.value)} onKeyDown={e => e.key === 'Escape' && setText(undefined)} className="h-9 min-w-0 flex-1 rounded-lg border bg-ground px-3" />
          <Button small type="submit" look="solid" disabled={!text.trim()}>Save</Button>
        </form>
      </li>
    );
  return (
    <li className="group flex min-h-10 items-center gap-1 border-t">
      <span className="nums w-5 text-[12.5px] text-quiet">{q.position}</span>
      <span className="min-w-0 flex-1 truncate" title={q.text}>{plain(q.text)}</span>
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
