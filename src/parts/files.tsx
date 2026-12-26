/* What agents made in the chat: pictures are shown, a small app opens in a frame of its own, the rest can be looked into. */
import { DownloadIcon, EllipsisIcon, FileSpreadsheetIcon, FileTextIcon, Maximize2Icon, PlayIcon, PresentationIcon } from 'lucide-react';
import { useEffect, useEffectEvent, useState } from 'react';
import { call } from '@/lib/api';
import { show, useHasBoard } from '@/lib/board';
import { useChat } from '@/lib/chat';
import { config } from '@/lib/config';
import { download, useDo } from '@/lib/data';
import { cn, size, words } from '@/lib/format';
import type { MadeFile } from '@/lib/run';
import { Button, Empty, Icon, Menu } from '@/ui';
import { canShow, isPicture, Picture, Preview } from './preview';

export const madeAt = (thread: string, made: MadeFile, name: string) => `/threads/${thread}/artifacts/${made.id}/files/${encodeURIComponent(name)}`;
const ICONS: Record<string, typeof FileTextIcon> = { workbook: FileSpreadsheetIcon, export: FileSpreadsheetIcon, slides: PresentationIcon };
/** One picture of each: of a drawing there are two kinds of file. */
const picturesOf = (made: MadeFile) => {
  const all = made.files.filter(f => isPicture(f.name));
  const sharp = all.filter(f => f.name.endsWith('.svg'));
  return sharp.length ? sharp : all;
};

/** `whole`: it has a place of its own, as on the board. */
export function Made({ made, whole }: { made: MadeFile; whole?: boolean }) {
  const thread = useChat(s => s.thread)!;
  const act = useDo();
  const board = useHasBoard();
  const [page, setPage] = useState<string>();
  const pictures = picturesOf(made);
  const among = !!made.in_chat && !whole; // a picture that belongs to the words
  const run = async () => {
    const found = await act(() => call<{ url: string }>(`/threads/${thread}/artifacts/${made.id}/page`, { method: 'POST' }));
    if (found) setPage(new URL(found.url, `${config().server}/`).href);
  };
  const starts = useEffectEvent(() => { if (whole && made.kind === 'app') void run(); });
  useEffect(() => starts(), [made.id]);
  const open = !whole && board ? () => show(`made:${made.id}`) : undefined;
  const read = whole && !pictures.length && made.kind !== 'app' ? made.files.find(f => canShow(f.name)) : undefined;
  const Kind = ICONS[made.kind] ?? FileTextIcon;
  const frame = page && <iframe src={page} title={made.title} sandbox="allow-scripts" className={cn('w-full border-y bg-white', whole ? 'min-h-0 flex-1' : 'h-[420px]')} />;
  return (
    <figure className={cn('min-w-0', whole ? 'flex min-h-0 flex-1 flex-col' : cn('rise overflow-hidden rounded-xl border', among ? 'group/pic relative bg-white' : 'justify-self-start bg-card', !among && open && 'w-full max-w-[26rem]'))}>
      {!whole && (among || !open) && pictures[0] && (
        <button onClick={open} disabled={!open} aria-label={`Open ${made.title}`} className={cn('block w-full bg-white p-3', !among && 'border-b')}>
          <Picture at={madeAt(thread, made, pictures[0].name)} name={pictures[0].name} className="mx-auto max-h-[380px] max-w-full object-contain" />
        </button>
      )}
      <figcaption className={cn('flex shrink-0 items-center gap-2', whole ? 'px-4 pb-2' : 'px-4 py-2.5', among && 'absolute top-1.5 right-1.5 rounded-lg bg-white p-0 text-[#1d1712] transition-opacity group-hover/pic:opacity-100 focus-within:opacity-100 pointer-fine:opacity-0')}>
        {!whole && !among && (open || !pictures.length) && <Kind className="size-5 shrink-0 text-accent" />}
        <span className={cn('grid min-w-0 flex-1', among && 'sr-only')}>
          {!whole && <span className="truncate font-medium">{made.title}</span>}
          <span className="text-[12.5px] text-quiet">{made.kind === 'app' ? 'Small app' : words(made.kind)}{pictures.length > 1 && `, ${pictures.length} sheets`}</span>
        </span>
        {made.kind === 'app' && !page && !whole && !open && <Button small look="solid" onClick={() => void run()}><PlayIcon /> Start</Button>}
        {page && <Button small onClick={() => window.open(page, '_blank', 'noopener')}><Maximize2Icon /> In a tab</Button>}
        {open && !among && <Button small look={made.kind === 'app' ? 'solid' : undefined} onClick={open}>{made.kind === 'app' && <PlayIcon />} Open</Button>}
        <Menu choices={made.files.map(f => ({ say: <><DownloadIcon /> {f.name.split('.').pop()!.toUpperCase()} <span className="ml-auto pl-4 text-quiet">{size(f.size)}</span></>, go: () => void act(() => download(madeAt(thread, made, f.name), f.name)) }))}>
          <Icon name={`Download ${made.title}`} className="size-8">{made.files.length > 1 ? <DownloadIcon /> : <EllipsisIcon />}</Icon>
        </Menu>
      </figcaption>
      {frame}
      {whole && pictures.length > 0 && <div className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto px-4 pb-4">{pictures.map(f => <Picture key={f.name} at={madeAt(thread, made, f.name)} name={f.name} className="mx-auto max-w-full rounded-lg border bg-white" />)}</div>}
      {read ? <Preview at={madeAt(thread, made, read.name)} name={read.name} /> : whole && !pictures.length && made.kind !== 'app' && !page && <Empty>No preview. Download it to open it.</Empty>}
    </figure>
  );
}
