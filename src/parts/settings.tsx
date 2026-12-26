/* Settings: how it looks and speaks, what is remembered, and what agents may do. */
import { ChevronDownIcon, ShieldCheckIcon, Trash2Icon } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { call, why } from '@/lib/api';
import { chooseVoice, voice } from '@/lib/call';
import { useCan, useDo, useParts, useSpeech } from '@/lib/data';
import { cn, words } from '@/lib/format';
import { applyTheme, theme, type Theme } from '@/lib/theme';
import { Area, Empty, Field, Lines, Page, Pills, Row, Sure } from '@/ui';

interface Setting {
  name: string;
  type: 'text' | 'choice' | 'choices' | 'sites';
  about: string;
  options: string[];
  value: string | string[] | null;
  applied: boolean;
}
/** What the project lets a person set, and a way to set it. null goes back to what the project has. */
export function usePreferences() {
  const act = useDo();
  const { data } = useQuery({ queryKey: ['preferences'], queryFn: () => call<{ settings: Setting[] }>('/preferences') });
  return {
    settings: data?.settings,
    keep: (name: string, value: string | string[] | null) => void act(() => call('/preferences', { method: 'PATCH', json: { values: { [name]: value } } }), 'Kept.'),
  };
}
/** What the person wants kept in mind with every question. The project names a preference `instructions` for it. */
export function Instructions() {
  const { settings, keep } = usePreferences();
  const its = settings?.find(s => s.name === 'instructions');
  if (!its) return null;
  return (
    <section className="grid gap-2.5">
      <div><h2 className="text-[17px] font-semibold">Instructions</h2></div>
      <Area aria-label="Instructions" rows={4} defaultValue={String(its.value ?? '')} placeholder="Such as: keep answers short, and give prices for the whole group"
        onBlur={e => e.target.value.trim() !== (its.value ?? '') && keep('instructions', e.target.value.trim() || null)} />
    </section>
  );
}
/** What it is, what stands in the empty field, and what it does. */
const NAMES: Record<string, [string, string, string]> = {
  language: ['Language', 'As you write', 'Empty: bots answer in the language you write in.'],
  timezone: ['Time zone', 'As the project has it', 'For times in answers, and for when jobs run.'],
  currency: ['Currency', 'As it comes', 'For amounts that bots work out for you.'],
  notify: ['When you are away', '', 'What still reaches you.'],
  quiet_hours: ['Quiet hours', '22:00-07:00', 'Nothing is sent to you between these times.'],
};
const LOOKS: [Theme, string][] = [['light', 'Light'], ['auto', 'Like the system'], ['dark', 'Dark']];

export function General() {
  const can = useCan();
  const has = useParts();
  return (
    <Page title="General">
      <Appearance />
      {can('preferences') && <Group title="Language and time"><Preferences not={['instructions', 'notify', 'quiet_hours']} /></Group>}
      {has('voice') && <Speaks />}
    </Page>
  );
}

/** Settings that belong together, one under the other. */
export const Group = ({ title, say, end, children }: { title: string; say?: string; end?: React.ReactNode; children: React.ReactNode }) => (
  <section className="grid gap-1.5">
    <header className="flex items-end justify-between gap-4">
      <div><h2 className="text-[17px] font-semibold">{title}</h2>{say && <p className="text-[12.5px] text-pretty text-quiet">{say}</p>}</div>
      {end}
    </header>
    <div className="divide-y">{children}</div>
  </section>
);
/** One setting: what it is, what it does, and what sets it. */
export const Set = ({ name, say, children }: { name: string; say?: React.ReactNode; children: React.ReactNode }) => (
  <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2.5 py-3.5">
    <div className="min-w-44 flex-1"><p className="font-medium">{name}</p>{say && <p className="text-[12.5px] text-pretty text-quiet">{say}</p>}</div>
    {children}
  </div>
);

/** Light and dark as small pictures of this page. */
function Appearance() {
  const [look, setLook] = useState(theme);
  return (
    <section className="grid gap-3">
      <h2 className="text-[17px] font-semibold">Appearance</h2>
      <div role="radiogroup" aria-label="Appearance" className="grid grid-cols-3 gap-3">
        {LOOKS.map(([id, name]) => (
          <button key={id} role="radio" aria-checked={look === id} onClick={() => (applyTheme(id), setLook(id))} className="group grid gap-2 rounded-xl text-center text-[12.5px]">
            <span className="relative block h-24 overflow-hidden rounded-xl border-2 border-line transition-colors group-hover:border-quiet group-aria-checked:border-accent">
              {(id === 'auto' ? ['light', 'dark'] : [id]).map((t, n) => <Small key={t} dark={t === 'dark'} half={n === 1} />)}
            </span>
            <span className="text-quiet group-aria-checked:font-medium group-aria-checked:text-ink">{name}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
const Small = ({ dark, half }: { dark: boolean; half: boolean }) => {
  const [ground, side, line, own] = dark ? ['#1c201a', '#121510', '#30362c', '#86d0a1'] : ['#ffffff', '#f7f8f4', '#dde1d5', '#1f6b47'];
  return (
    <svg viewBox="0 0 160 96" preserveAspectRatio="xMidYMid slice" aria-hidden className="absolute inset-0 size-full" style={half ? { clipPath: 'polygon(100% 0, 100% 100%, 0 100%)' } : undefined}>
      <rect width="160" height="96" fill={ground} /><rect width="42" height="96" fill={side} />
      {[14, 26, 38].map(y => <rect key={y} x="8" y={y} width={y === 26 ? 20 : 26} height="5" rx="2.5" fill={line} />)}
      <rect x="104" y="16" width="44" height="14" rx="7" fill={own} />{[42, 52].map(y => <rect key={y} x="54" y={y} width={y === 42 ? 72 : 52} height="5" rx="2.5" fill={line} />)}
      <rect x="54" y="72" width="94" height="14" rx="7" fill="none" stroke={line} strokeWidth="1.5" />
    </svg>
  );
};
const Speaks = () => ((useSpeech(true)?.voices.length ?? 0) > 1 ? <Group title="Voice" say="Who speaks in a call, and when an answer is read aloud."><Voices /></Group> : null);

/** Who speaks in a call and reads aloud, where there is a choice. */
export function Voices() {
  const voices = useSpeech(true)?.voices ?? [];
  const [chosen, setChosen] = useState(voice);
  if (voices.length < 2) return null;
  return <Set name="The voice you hear" say="It counts for this browser."><Pills name="The voice you hear" of={voices.map(v => [v.name, words(v.name)])} value={chosen ?? voices[0].name} go={v => (chooseVoice(v), setChosen(v))} /></Set>;
}

/** What the project lets a person set. `of`: only these; `not`: all but these; `all`: also those that change no answers. */
export function Preferences({ of, not, all }: { of?: string[]; not?: string[]; all?: boolean }) {
  const { settings, keep } = usePreferences();
  if (!settings) return <Lines n={2} />;
  return settings.filter(s => (all || s.applied) && (s.type === 'text' || s.type === 'choice') && (!of || of.includes(s.name)) && !not?.includes(s.name)).map(s => (
    <Set key={s.name} name={NAMES[s.name]?.[0] ?? words(s.name)} say={NAMES[s.name]?.[2] ?? s.about}>
      {s.type === 'choice' ? <Pills name={s.name} of={s.options.map(o => [o, words(o)])} value={String(s.value ?? '')} go={v => keep(s.name, v)} /> : (
        <Field aria-label={NAMES[s.name]?.[0] ?? words(s.name)} defaultValue={String(s.value ?? '')} placeholder={NAMES[s.name]?.[1]} className="h-9 max-w-64"
          onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()} onBlur={e => e.target.value.trim() !== (s.value ?? '') && keep(s.name, e.target.value.trim() || null)} />
      )}
    </Set>
  ));
}

interface Action {
  tool: string;
  description: string;
  waits: boolean;
  may: ('allow' | 'ask' | 'never')[];
}
interface Rule {
  id: string;
  tool: string;
  may: 'allow' | 'ask' | 'never';
  where: Record<string, unknown>;
  chat: string | null;
  said: string;
}
const MAY = { allow: 'Go ahead', ask: 'Ask me first', never: 'Never' };
/** What agents may do without a yes, one line for each action of the project. */
export function Permissions() {
  const act = useDo();
  const on = useCan()('rules');
  const actions = useQuery({ queryKey: ['rules', 'actions'], queryFn: () => call<Action[]>('/rules/actions'), enabled: on });
  const rules = useQuery({ queryKey: ['rules'], queryFn: () => call<Rule[]>('/rules'), enabled: on });
  const known = rules.data ?? [];
  const special = known.filter(r => Object.keys(r.where).length || r.chat);
  const put = (a: Action, rule: Rule | undefined, to: string) =>
    void act(() => (to === 'usual' ? (rule ? call(`/rules/${rule.id}`, { method: 'DELETE' }) : Promise.resolve()) : call('/rules', { json: { tool: a.tool, may: to, where: {} } })));
  const [tab, setTab] = useState('waits');
  const all = actions.data ?? [];
  const those = all.filter(a => a.waits === (tab === 'waits'));
  const tabs: [string, string, number][] = [['waits', 'Wait for you', all.filter(a => a.waits).length], ['free', 'Go ahead', all.filter(a => !a.waits).length], ['cases', 'Special cases', special.length]];
  return (
    <Page title="Permissions">
      {!on ? <Empty>This server has no rules to set.</Empty> : actions.error ? <Empty>{why(actions.error)}</Empty> : !actions.data ? <Lines /> : (
        <>
          <Pills name="Permissions" value={tab} go={setTab} of={tabs.map(([id, say, n]) => [id, <>{say} <span className="nums font-normal text-quiet">{n}</span></>])} />
          {tab === 'cases' ? (
            special.length ? <ul>{special.map(r => (
              <Row key={r.id} icon={<ShieldCheckIcon />} title={`${words(r.tool)}: ${MAY[r.may].toLowerCase()}`}
                say={[r.chat && 'in one chat', ...Object.entries(r.where).map(([k, v]) => `${words(k)} is ${String(v)}`), r.said && `you said “${r.said}”`].filter(Boolean).join(', ')}
                end={<Sure name="Delete" icon={<Trash2Icon />} go={() => void act(() => call(`/rules/${r.id}`, { method: 'DELETE' }))} />} />
            ))}</ul> : <Empty>No exceptions yet.</Empty>
          ) : those.length ? <div className="divide-y">{those.map(a => <May key={a.tool} a={a} rule={known.find(r => r.tool === a.tool && !Object.keys(r.where).length && !r.chat)} put={put} />)}</div> : <Empty>Nothing here.</Empty>}
        </>
      )}
    </Page>
  );
}

/** One thing agents can do, and whether they may. */
function May({ a, rule, put }: { a: Action; rule?: Rule; put: (a: Action, rule: Rule | undefined, to: string) => void }) {
  const about = a.description.split('`')[0].split('. ')[0].replace(/\.?$/, '.');
  return (
    <Set name={words(a.tool)} say={<span title={about} className="line-clamp-1">{about}</span>}>
      <span className="relative">
        <select aria-label={`May it: ${words(a.tool)}`} value={rule?.may ?? 'usual'} onChange={e => put(a, rule, e.target.value)}
          className={cn('h-9 appearance-none rounded-full border bg-card pr-8 pl-3.5 text-[12.5px] transition hover:border-quiet/45 pointer-coarse:h-11', rule && 'border-accent font-medium')}>
          <option value="usual">{a.waits ? 'Ask me first' : 'Go ahead'}</option>
          {a.may.filter(m => m !== (a.waits ? 'ask' : 'allow')).map(m => <option key={m} value={m}>{MAY[m]}</option>)}
        </select>
        <ChevronDownIcon className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-quiet" />
      </span>
    </Set>
  );
}
