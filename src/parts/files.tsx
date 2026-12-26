/* What agents made in the chat: a picture is shown, a small app opens in a frame of its own, the rest is downloaded. */
import { DownloadIcon, FileTextIcon, Maximize2Icon, PlayIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { call, send } from '@/lib/api';
import { useChat } from '@/lib/chat';
import { config } from '@/lib/config';
import { download, useDo, useFiles } from '@/lib/data';
import { size, words } from '@/lib/format';
import type { MadeFile } from '@/lib/run';
import { Button, Empty, Lines } from '@/ui';

const path = (thread: string, made: MadeFile, name: string) =>
  `/threads/${thread}/artifacts/${made.id}/files/${encodeURIComponent(name)}`;

/** A file as an address for `<img>`: the request needs our headers, which a picture can't send. */
function useBlob(at: string | null) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!at) return;
    let made: string | undefined;
    const quit = new AbortController();
    send(at, { signal: quit.signal }).then(r => r.blob()).then(b => setUrl((made = URL.createObjectURL(b))), () => {});
    return () => {
      quit.abort();
      if (made) URL.revokeObjectURL(made);
    };
  }, [at]);
  return url;
}

/** `whole`: there is room to read a report, as in the panel beside the chat. */
export function Made({ made, whole }: { made: MadeFile; whole?: boolean }) {
  const thread = useChat(s => s.thread)!;
  const act = useDo();
  const picture = made.files.find(f => f.media_type === 'image/svg+xml') ?? made.files.find(f => f.media_type.startsWith('image/'));
  const url = useBlob(picture ? path(thread, made, picture.name) : null);
  const report = whole ? made.files.find(f => f.media_type === 'application/pdf') : undefined;
  const sheet = useBlob(report ? path(thread, made, report.name) : null);
  const [page, setPage] = useState<string>();
  const open = async () => {
    const found = await act(() => call<{ url: string }>(`/threads/${thread}/artifacts/${made.id}/page`, { method: 'POST' }));
    if (found) setPage(new URL(found.url, `${config().server}/`).href);
  };
  return (
    <figure className="rise grid gap-3 rounded-2xl border bg-card p-4">
      <figcaption className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="grid min-w-0 flex-1 basis-40">
          <span className="truncate font-medium">{made.title}</span>
          <span className="text-[13px] text-quiet">{made.kind === 'app' ? 'Small app' : words(made.kind)}</span>
        </span>
        {made.kind === 'app' && !page && <Button small look="solid" onClick={() => void open()}><PlayIcon /> Open</Button>}
        {page && <Button small onClick={() => window.open(page, '_blank', 'noopener')}><Maximize2Icon /> In a tab</Button>}
        {made.files.map(f => (
          <Button key={f.name} small onClick={() => void act(() => download(path(thread, made, f.name), f.name))} title={`${f.name}, ${size(f.size)}`}>
            <DownloadIcon /> {f.name.split('.').pop()!.toUpperCase()}
          </Button>
        ))}
      </figcaption>
      {url && <img src={url} alt={made.title} className="max-h-[360px] w-full rounded-xl bg-white object-contain" />}
      {sheet && <iframe src={`${sheet}#toolbar=0&view=FitH`} title={made.title} className="h-[68vh] w-full rounded-xl border bg-white" />}
      {page && <iframe src={page} title={made.title} sandbox="allow-scripts" className="h-[420px] w-full rounded-xl border bg-white" />}
    </figure>
  );
}

export function Files() {
  const thread = useChat(s => s.thread);
  const { data } = useFiles(thread);
  if (thread && !data) return <Lines />;
  if (!data?.length) return <Empty><FileTextIcon className="mx-auto mb-3 size-6" />Charts, reports, spreadsheets and small apps made in this chat stand here.</Empty>;
  return <div className="grid content-start gap-3 p-4">{data.toReversed().map(m => <Made key={m.id} made={m} whole />)}</div>;
}
