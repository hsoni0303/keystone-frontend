/* How much was used: today, what is left of a limit, and the days before. */
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { call, why } from '@/lib/api';
import { words } from '@/lib/format';
import { Empty, Lines, Page } from '@/ui';
import { Group } from './settings';

interface Day {
  day: string;
  tokens: number;
  read: number;
  written: number;
  cost: number | null;
  reads: string | null;
}
interface Used {
  today: Day;
  limit: Record<string, number> | null;
  left: Record<string, number> | null;
  days: Day[];
}
const short = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 });
const dayOf = (d: string) => new Date(`${d}T12:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const DAYS = 30;

export function Usage() {
  const { data, error } = useQuery({ queryKey: ['spending'], queryFn: () => call<Used>(`/spending?days=${DAYS}`) });
  const [at, setAt] = useState<number>();
  if (error) return <Page title="Usage"><Empty>{why(error)}</Empty></Page>;
  if (!data) return <Page title="Usage"><Lines /></Page>;
  const known = new Map(data.days.map(d => [d.day, d]));
  const days = Array.from({ length: DAYS }, (_, n) => {
    const day = new Date(Date.parse(`${data.today.day}T12:00Z`) - (DAYS - 1 - n) * 86_400_000).toISOString().slice(0, 10);
    return { day, tokens: known.get(day)?.tokens ?? 0, reads: known.get(day)?.reads };
  });
  const most = Math.max(1, ...days.map(d => d.tokens));
  const shown = days[at ?? DAYS - 1];
  return (
    <Page title="Usage">
      <Group title="Today">
        <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-lg border bg-line">
          {[['Tokens', short.format(data.today.tokens)], ['Read', short.format(data.today.read)], data.today.reads ? ['Cost', data.today.reads] : ['Written', short.format(data.today.written)]].map(([name, value]) => (
            <div key={name} className="grid bg-card px-3.5 py-3"><dt className="text-[12.5px] text-quiet">{name}</dt><dd className="nums order-first text-xl font-semibold">{value}</dd></div>
          ))}
        </dl>
        {data.limit && Object.entries(data.limit).map(([what, limit]) => {
          const used = limit - (data.left?.[what] ?? 0);
          return <label key={what} className="grid gap-1.5 pt-2 text-[12.5px]"><span className="flex justify-between"><span>{words(what)}</span><span className="nums text-quiet">{short.format(used)} of {short.format(limit)}</span></span><progress max={limit} value={used} className="h-2 w-full overflow-hidden rounded-full accent-accent" /></label>;
        })}
      </Group>
      <Group title="The last 30 days">
        <p className="nums text-[12.5px] text-quiet"><b className="font-medium text-ink">{dayOf(shown.day)}</b>: {shown.tokens.toLocaleString()} tokens{shown.reads && `, ${shown.reads}`}</p>
        <div role="img" aria-label={`Tokens of each day, at most ${short.format(most)}`} className="flex h-36 items-end gap-0.5 border-b" onPointerLeave={() => setAt(undefined)}>
          {days.map((d, n) => <i key={d.day} onPointerEnter={() => setAt(n)} className="group/bar flex h-full flex-1 items-end"><i className="block w-full rounded-t-[3px] bg-accent/75 transition-colors group-hover/bar:bg-accent" style={{ height: d.tokens ? `max(3px, ${(d.tokens / most) * 100}%)` : 0 }} /></i>)}
        </div>
        <p className="nums flex justify-between text-[12.5px] text-quiet"><span>{dayOf(days[0].day)}</span><span>Today</span></p>
      </Group>
    </Page>
  );
}
