/* The files a person and their agents share. */
import { DownloadIcon, FileTextIcon, FolderIcon, Trash2Icon, UploadIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { call, send, why } from '@/lib/api';
import { download, useDo, useFolder } from '@/lib/data';
import { cn, size, when, words } from '@/lib/format';
import { Button, Empty, Icon, Lines, Page, Row, Sure } from '@/ui';

const at = (path: string) => `/folder/${path.split('/').map(encodeURIComponent).join('/')}`;

export function Folder() {
  const { data, error } = useFolder();
  const act = useDo();
  const pick = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const put = (files: FileList | null) =>
    [...(files ?? [])].forEach(f => void act(() => send(at(f.name), { method: 'PUT', body: f }), `${f.name} is in your folder.`));
  return (
    <div
      className={cn('flex min-h-0 flex-1 flex-col', over && 'bg-accent-soft')}
      onDragOver={e => (e.preventDefault(), setOver(true))}
      onDragLeave={e => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(false)}
      onDrop={e => (e.preventDefault(), setOver(false), put(e.dataTransfer.files))}
    >
      <Page
        title="Folder"
        say="Files you share with your agents. They read what you put here, and save here what you ask them to keep."
        buttons={<Button look="solid" onClick={() => pick.current?.click()}><UploadIcon /> Add files</Button>}
      >
        <input ref={pick} type="file" multiple hidden onChange={e => (put(e.target.files), (e.target.value = ''))} />
        {error ? <Empty>{why(error)}</Empty> : !data ? <Lines /> : !data.length ? (
          <Empty><FolderIcon className="mx-auto mb-3 size-6" />Empty so far. Drop files here, or ask an agent to save something.</Empty>
        ) : (
          <ul>
            {data.map(f => (
              <Row
                key={f.path}
                icon={<FileTextIcon />}
                title={f.path}
                say={[size(f.size), f.by ? `from ${words(f.by)}` : 'from you', when(f.at)].join(' · ')}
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
      </Page>
    </div>
  );
}
