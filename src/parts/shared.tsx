/* A chat that somebody shared, to be read. The key stands behind the # of the address, which no server is told. */
import { DownloadIcon } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { send, why } from '@/lib/api';
import { config } from '@/lib/config';
import { size, when } from '@/lib/format';
import { Button, Empty, Lines } from '@/ui';
import { Mark } from '@/ui/mark';
import { Answer } from './answer';

export const keyOf = () => new URLSearchParams(location.hash.slice(1)).get('shared');
interface Said {
  title: string;
  said: { question: string; answer: string }[];
  files: { id: string; name: string; size: number }[];
  created_at: string;
}
export function Shared() {
  const headers = { 'x-keystone-share': keyOf() ?? '' };
  const { data, error } = useQuery({ queryKey: ['shared'], queryFn: async () => (await send('/shared', { headers })).json() as Promise<Said>, retry: false });
  const save = async (f: Said['files'][0]) => {
    const url = URL.createObjectURL(await (await send(`/shared/files/${f.id}`, { headers })).blob());
    Object.assign(document.createElement('a'), { href: url, download: f.name }).click();
  };
  return (
    <main className="ks min-h-dvh">
      <div className="mx-auto grid max-w-[48rem] grid-cols-1 gap-8 px-5 py-8">
        <p className="flex items-center gap-2.5 font-semibold"><Mark size={24} /> {config().name}</p>
        {error ? <Empty>{why(error)}</Empty> : !data ? <Lines n={4} /> : (
          <>
            <header>
              <h1 className="wide text-[26px] leading-tight font-semibold">{data.title}</h1>
              <p className="mt-1 text-quiet">Shared to be read, as it was on {when(data.created_at)}</p>
            </header>
            {data.said.map((s, i) => (
              <article key={i} className="grid grid-cols-1 gap-4">
                <p className="max-w-[85%] justify-self-end rounded-xl bg-soft px-4 py-2.5 whitespace-pre-wrap wrap-anywhere">{s.question}</p>
                <Answer text={s.answer} />
              </article>
            ))}
            {data.files.length > 0 && <div className="flex flex-wrap gap-2">{data.files.map(f => <Button key={f.id} onClick={() => void save(f)}><DownloadIcon /> {f.name}, {size(f.size)}</Button>)}</div>}
          </>
        )}
      </div>
    </main>
  );
}
