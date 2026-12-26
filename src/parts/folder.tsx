/* The files a person and their agents share. */
import { DownloadIcon, FileTextIcon, Trash2Icon, UploadIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { call, send, why } from '@/lib/api';
import { download, useDo, useFolder } from '@/lib/data';
import { place as at } from '@/lib/board';
import { cn, size, when, words } from '@/lib/format';
import { Empty, Icon, Large, Lines, Page, Row, Sure } from '@/ui';
import { canShow, Preview } from './preview';

const put = (act: ReturnType<typeof useDo>, files: FileList | null) =>
  [...(files ?? [])].forEach(f => void act(() => send(at(f.name), { method: 'PUT', body: f }), `${f.name} is in your folder.`));

export function Folder() {
  return (
    <Page title="Folder"><FolderFiles /></Page>
  );
}
/** The list alone, as in the computer beside a chat. Files can be dropped on it. */
export function FolderFiles() {
  const { data, error } = useFolder();
  const act = useDo();
  const pick = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [open, setOpen] = useState<string>();
  return (
    <div
      className={cn('grid gap-3 rounded-xl', over && 'bg-accent-soft outline-2 outline-offset-4 outline-accent outline-dashed')}
      onDragOver={e => (e.preventDefault(), setOver(true))}
      onDragLeave={e => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(false)}
      onDrop={e => (e.preventDefault(), setOver(false), put(act, e.dataTransfer.files))}
    >
      <input ref={pick} type="file" multiple hidden onChange={e => (put(act, e.target.files), (e.target.value = ''))} />
      <button onClick={() => pick.current?.click()} className="flex min-h-14 items-center justify-center gap-2.5 rounded-xl border border-dashed px-4 text-quiet transition-colors hover:bg-soft hover:text-ink [&_svg]:size-[18px]">
        <UploadIcon /> Drop files here, or choose some
      </button>
      {error ? <Empty>{why(error)}</Empty> : !data ? <Lines /> : data.length > 0 && (
        <ul>
          {data.map(f => (
            <Row
              key={f.path}
              icon={<FileTextIcon />}
              title={f.path}
              go={canShow(f.path) ? () => setOpen(f.path) : undefined}
              say={`${size(f.size)}, ${f.by ? `from ${words(f.by)}` : 'from you'}, ${when(f.at)}`}
              end={
                <>
                  <Icon name={`Download ${f.path}`} onClick={() => void act(() => download(at(f.path), f.path.split('/').pop()!))}><DownloadIcon /></Icon>
                  <Sure name={`Delete ${f.path}`} icon={<Trash2Icon />} go={() => void act(() => call(at(f.path), { method: 'DELETE' }))} />
                </>
              }
            />
          ))}
        </ul>
      )}
      {open && <Large name={open} close={() => setOpen(undefined)}><Preview at={at(open)} name={open} /></Large>}
    </div>
  );
}
