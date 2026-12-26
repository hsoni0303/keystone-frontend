/* What the person is told without asking: the short message each morning, and what is sent outside this page. */
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { call } from '@/lib/api';
import { useCan, useDo } from '@/lib/data';
import { when, words } from '@/lib/format';
import { Button, Card, Field, OnOff, Page, Pills } from '@/ui';
import { tell, tells } from './alerts';
import { Answer } from './answer';
import { Group, Preferences, Set, usePreferences } from './settings';

interface Written {
  title: string;
  text: string;
}
interface Brief {
  on: boolean;
  at: string;
  every: 'day' | 'workday';
  next_at: string | null;
  last: Written | null;
  sections: { name: string; title: string; wanted: boolean }[];
}
export function Telling() {
  const can = useCan();
  return (
    <Page title="Notifications">
      {'Notification' in window && <Here />}
      {can('brief') && <Morning />}
      {can('preferences') && <Group title="Messages"><Preferences of={['notify']} all /><Quiet /></Group>}
    </Page>
  );
}
const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
/** When nothing is sent: hours of the night, and whole days. */
function Quiet() {
  const { settings, keep } = usePreferences();
  const value = (name: string) => settings?.find(s => s.name === name)?.value;
  const hours = /^(\d\d:\d\d)-(\d\d:\d\d)$/.exec(String(value('quiet_hours') ?? ''));
  const days = (value('quiet_days') as string[] | undefined) ?? [];
  if (!settings) return null;
  const at = (n: 1 | 2) => <Field key={hours?.[n]} type="time" aria-label={n === 1 ? 'Quiet from' : 'Quiet until'} defaultValue={hours![n]} className="h-9 w-28" onBlur={e => e.target.value && e.target.value !== hours![n] && keep('quiet_hours', n === 1 ? `${e.target.value}-${hours![2]}` : `${hours![1]}-${e.target.value}`)} />;
  return (
    <>
      <Set name="Quiet hours" say="Sent together afterwards."><span className="flex items-center gap-2">{hours && <>{at(1)}<span className="text-quiet">to</span>{at(2)}</>}<OnOff name="Quiet hours" on={!!hours} set={on => keep('quiet_hours', on ? '22:00-07:00' : 'none')} /></span></Set>
      <Set name="Quiet days"><span role="group" aria-label="Quiet days" className="flex gap-1">{DAYS.map(d => (
        <button key={d} aria-pressed={days.includes(d)} title={words(d)} aria-label={words(d)} onClick={() => keep('quiet_days', days.includes(d) ? days.filter(x => x !== d) : [...days, d])}
          className="size-9 rounded-full text-[12.5px] font-medium text-quiet hover:bg-soft aria-pressed:bg-accent aria-pressed:text-ground">{words(d).slice(0, 2)}</button>
      ))}</span></Set>
    </>
  );
}

/** What this browser tells while the page is behind another one. */
function Here() {
  const [on, setOn] = useState(tells);
  const shut = Notification.permission === 'denied';
  return (
    <Group title="In this browser">
      <Set name="Tell me when I’m needed" say={shut ? 'Your browser blocks messages of this page. Allow them beside its address.' : 'While you look at another page.'}>
        <OnOff name="Tell me when I’m needed" on={on} disabled={shut} set={to => void tell(to).then(() => setOn(tells()))} />
      </Set>
    </Group>
  );
}
function Morning() {
  const act = useDo();
  const { data: b } = useQuery({ queryKey: ['brief'], queryFn: () => call<Brief>('/brief') });
  const [shown, setShown] = useState<Written | 'comes'>();
  if (!b) return null;
  const want = (json: unknown) => void act(() => call('/brief', { method: 'PATCH', json }));
  return (
    <Group title="Morning brief" say="What waits, what is due, and what your bots found.">
      <Set name="Send me one" say={b.on && b.next_at ? `The next one comes ${when(b.next_at)}.` : 'It stands under Needs you, and in your assistant’s chat.'}>
        <OnOff name="Send me a morning brief" on={b.on} set={on => on ? want({}) : void act(() => call('/brief', { method: 'DELETE' }))} />
      </Set>
      {b.on && <Set name="When"><span className="flex flex-wrap items-center gap-2">
        <Pills name="On which days" of={[['day', 'Every day'], ['workday', 'Workdays']]} value={b.every} go={every => want({ every })} />
        <Field key={b.at} type="time" aria-label="At what time" defaultValue={b.at} className="h-9 w-28" onBlur={e => e.target.value && e.target.value !== b.at && want({ at: e.target.value })} />
      </span></Set>}
      {b.on && b.sections.map(s => <Set key={s.name} name={s.title}><OnOff name={s.title} on={s.wanted} set={wanted => void act(() => call(`/brief/sections/${s.name}`, { json: { wanted } }))} /></Set>)}
      <Set name="See how it looks">
        <Button small disabled={shown === 'comes'} onClick={() => (setShown('comes'), void act(() => call<Written | null>('/brief/preview', { method: 'POST' })).then(w => setShown(w ?? undefined)))}>{shown === 'comes' ? 'Writing…' : 'Show me'}</Button>
      </Set>
      {shown && shown !== 'comes' && <div className="py-4"><Card><h3 className="font-semibold">{shown.title}</h3><Answer text={shown.text} /></Card></div>}
    </Group>
  );
}
