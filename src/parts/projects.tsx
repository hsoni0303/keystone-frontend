/* Projects: what several chats should know. How the person wants to be answered there, files, and the chats themselves.
   The server calls one a binder. */
import { FileTextIcon, FolderKanbanIcon, PlusIcon, Trash2Icon, UploadIcon } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { call, send, why } from '@/lib/api';
import { newChat } from '@/lib/chat';
import { useCan, useDo, type ChatRow } from '@/lib/data';

import { go } from '@/lib/nav';
import { Area, Button, Empty, Field, Lines, Page, Row, Section, Sure } from '@/ui';
import { ChatList } from './chats';

export interface Project {
  id: string;
  name: string;
  about: string;
  instructions: string;
}
export const useProjects = () => {
  const on = useCan()('binders');
  return useQuery({ queryKey: ['binders'], queryFn: () => call<Project[]>('/binders'), enabled: on });
};

export function Projects() {
  const act = useDo();
  const { data, error } = useProjects();
  const [open, setOpen] = useState<string>();
  const [makes, setMakes] = useState(false);
  const one = data?.find(p => p.id === open);
  if (one) return <One of={one} back={() => setOpen(undefined)} />;
  return (
    <Page title="Projects"
      buttons={<Button look="solid" onClick={() => setMakes(true)}><PlusIcon /> New project</Button>}>
      {makes && (
        <form className="flex flex-wrap gap-2" onSubmit={e => {
          e.preventDefault();
          const name = String(new FormData(e.currentTarget).get('name')).trim();
          if (name) void act(() => call<Project>('/binders', { json: { name } })).then(p => (setMakes(false), p && setOpen(p.id)));
        }}>
          <Field autoFocus name="name" required maxLength={80} aria-label="Name of the project" placeholder="Name, such as: Spring launch" className="min-w-0 flex-1 basis-60" />
          <Button type="submit" look="solid" className="h-10">Make it</Button><Button look="quiet" className="h-10" onClick={() => setMakes(false)}>Cancel</Button>
        </form>
      )}
      {error ? <Empty>{why(error)}</Empty> : !data ? <Lines /> : data.length ? (
        <ul className="grid gap-3 sm:grid-cols-2">{data.map(p => (
          <li key={p.id}><button onClick={() => setOpen(p.id)} className="grid size-full content-start gap-1 rounded-xl border bg-card p-4 text-left hover:bg-side">
            <FolderKanbanIcon className="mb-2 size-5 text-accent" /><span className="truncate font-semibold">{p.name}</span>
            <span className="line-clamp-2 text-[12.5px] text-pretty text-quiet">{p.about || p.instructions || 'No instructions yet'}</span>
          </button></li>
        ))}</ul>
      ) : !makes && <Empty>No project yet.</Empty>}
    </Page>
  );
}

function One({ of: p, back }: { of: Project; back: () => void }) {
  const act = useDo();
  const input = useRef<HTMLInputElement>(null);
  const files = useQuery({ queryKey: ['binders', p.id, 'files'], queryFn: () => call<{ id: string; name: string; size: number }[]>(`/binders/${p.id}/files`) });
  const chats = useQuery({ queryKey: ['binders', p.id, 'chats'], queryFn: () => call<{ threads: ChatRow[] }>(`/binders/${p.id}/threads`) });
  const keep = (what: 'name' | 'about' | 'instructions') => (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const text = e.target.value.trim();
    if (text !== p[what] && (text || what !== 'name')) void act(() => call(`/binders/${p.id}`, { method: 'PATCH', json: { [what]: text } }), 'Kept.');
  };
  return (
    <Page title={p.name} back={{ say: 'Projects', go: back }}
      buttons={<>
        <Button look="solid" onClick={() => (newChat(null, { id: p.id, name: p.name }), go({ page: 'chat', chat: null, panel: null }))}><PlusIcon /> New chat here</Button>
        <Sure name="Delete the project" icon={<Trash2Icon />} say="Delete? Its chats stay" go={() => void act(() => call(`/binders/${p.id}`, { method: 'DELETE' })).then(back)} />
      </>}>
      <Section title="Instructions">
        <Area aria-label="Instructions" defaultValue={p.instructions} maxLength={4000} rows={3} onBlur={keep('instructions')} placeholder="How its chats should be answered, such as: short, with the figures first" />
      </Section>
      <Section title="Files" n={files.data?.length} end={<Button small onClick={() => input.current?.click()}><UploadIcon /> Add</Button>}>
        <input ref={input} type="file" hidden multiple onChange={e => {
          const all = [...(e.target.files ?? [])];
          e.target.value = '';
          void act(async () => { for (const f of all) await send(`/binders/${p.id}/files?name=${encodeURIComponent(f.name)}`, { body: f }); });
        }} />
        {files.data?.length ? <ul>{files.data.map(f => (
          <Row key={f.id} icon={<FileTextIcon />} title={f.name} end={<Sure name="Delete" icon={<Trash2Icon />} go={() => void act(() => call(`/binders/${p.id}/files/${f.id}`, { method: 'DELETE' }))} />} />
        ))}</ul> : <p className="text-[12.5px] text-quiet">No files yet.</p>}
      </Section>
      <Section title="Chats" n={chats.data?.threads.length}>
        {chats.data?.threads.length ? <ChatList of={chats.data.threads} /> : <p className="text-[12.5px] text-quiet">None yet.</p>}
      </Section>
    </Page>
  );
}
