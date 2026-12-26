/* A look into a file without the program it belongs to. */
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { call, send, why } from '@/lib/api';
import type { Table } from '@/lib/tables';
import { Empty, Lines, Pills } from '@/ui';
import { DataTable } from '@/ui/table';
import { Text } from './text';

const ending = (name: string) => name.split('.').pop()!.toLowerCase();
const PICTURE: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml' };
const READ = new Set(['xlsx', 'xlsm', 'xls', 'xlsb', 'ods', 'csv', 'tsv', 'docx', 'pptx', 'log', 'html', 'htm']);
/** Shown letter by letter, with the lines they have. */
const PLAIN = new Set(['txt', 'py', 'js', 'ts', 'sh', 'sql', 'json', 'yaml', 'yml', 'toml', 'css', 'xml', 'r']);
export const isPicture = (name: string) => ending(name) in PICTURE;
/** Whether a file can be looked at here. */
export const canShow = (name: string) => isPicture(name) || READ.has(ending(name)) || PLAIN.has(ending(name)) || ['pdf', 'md'].includes(ending(name));

/** A file as an address for the page: the request needs our headers, which a picture can't send. */
export function useBlob(at: string | null, type: string) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!at) return;
    let made: string | undefined;
    const quit = new AbortController();
    send(at, { signal: quit.signal }).then(r => r.blob()).then(b => setUrl((made = URL.createObjectURL(new Blob([b], { type })))), () => {});
    return () => {
      quit.abort();
      if (made) URL.revokeObjectURL(made);
    };
  }, [at, type]);
  return url;
}
export function Picture({ at, name, className }: { at: string; name: string; className?: string }) {
  const url = useBlob(at, PICTURE[ending(name)]);
  return url ? <img src={url} alt={name} className={className} /> : <Lines />;
}

/** `at`: where the server has the file. It fills the place it is given. */
export function Preview({ at, name }: { at: string; name: string }) {
  const kind = ending(name);
  if (isPicture(name)) return <div className="min-h-0 flex-1 overflow-auto p-4"><Picture at={at} name={name} className="mx-auto max-w-full rounded-lg bg-white" /></div>;
  if (kind === 'pdf') return <Pdf at={at} name={name} />;
  if (kind === 'md' || PLAIN.has(kind)) return <Words at={at} plain={kind !== 'md'} />;
  return READ.has(kind) ? <Read at={at} name={name} /> : <Empty>No preview. Download it to open it.</Empty>;
}

function Pdf({ at, name }: { at: string; name: string }) {
  const url = useBlob(at, 'application/pdf');
  return url ? <iframe src={`${url}#toolbar=0&view=FitH`} title={name} className="min-h-[60vh] w-full flex-1 bg-white" /> : <Lines />;
}

function Words({ at, plain }: { at: string; plain: boolean }) {
  const { data, error } = useQuery({ queryKey: ['words', at], queryFn: async () => (await send(at)).text() });
  if (error) return <Empty>{why(error)}</Empty>;
  if (data !== undefined && plain) return <pre className="min-h-0 flex-1 overflow-auto px-6 py-4 font-mono text-[12.5px] leading-relaxed">{data}</pre>;
  return data === undefined ? <Lines /> : <div className="answer min-h-0 flex-1 overflow-y-auto px-6 py-4"><Text>{data}</Text></div>;
}

interface Inside {
  kind: string;
  notes: string[];
  parts: { text: string; page: number | null; heading: string | null }[];
  tables: { title: string | null; page: number | null; columns: string[]; rows: string[][]; total: number }[];
}
/** A spreadsheet as its tables, a document as its text, slides one by one. */
function Read({ at, name }: { at: string; name: string }) {
  const { data, error } = useQuery({ queryKey: ['inside', at], queryFn: () => call<Inside>(`${at}?preview=true`), staleTime: Infinity, retry: false });
  const [sheet, setSheet] = useState('0');
  if (error) return <Empty>{why(error)}</Empty>;
  if (!data) return <Lines />;
  const all = data.tables.map((t, n): Table => ({ title: t.title ?? `Table ${n + 1}`, head: t.columns, rows: t.rows, total: t.total }));
  const isBook = data.kind === 'sheet' || data.kind === 'csv';
  const now = all[Number(sheet)] ?? all[0];
  const pages = Map.groupBy(data.parts, p => p.page);
  return (
    <div aria-label={name} className="grid min-h-0 flex-1 content-start gap-4 overflow-auto px-5 py-4">
      {isBook && all.length > 1 && <Pills name="Sheets" of={all.map((t, n) => [String(n), t.title])} value={sheet} go={setSheet} />}
      {isBook ? now && <DataTable key={sheet} of={now} whole /> : (
        <>
          {[...pages].map(([page, parts]) => (
            <section key={page ?? 0} className="grid gap-2 border-b pb-4 last:border-0">
              {page && pages.size > 1 && <p className="nums text-[12.5px] text-quiet">{data.kind === 'slides' ? 'Slide' : 'Page'} {page}</p>}
              {parts.map((p, n) => <div key={n} className="grid gap-1">{p.heading && p.heading !== parts[n - 1]?.heading && <h3 className="font-semibold">{p.heading}</h3>}<p className="text-pretty whitespace-pre-line">{p.text}</p></div>)}
            </section>
          ))}
          {all.map(t => <DataTable key={t.title} of={t} />)}
        </>
      )}
      {!all.length && !data.parts.length && <Empty>There is nothing to read in it.</Empty>}
      {data.notes.length > 0 && <p className="text-[12.5px] text-pretty text-quiet">{data.notes.join('. ')}.</p>}
    </div>
  );
}
