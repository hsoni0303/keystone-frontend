/* Skills: how the person wants a kind of work done. Agents follow one whenever it fits. */
import { PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { call, why } from '@/lib/api';
import { useCan, useDo } from '@/lib/data';
import { Area, Button, Empty, Field, Icon, Lines, OnOff, Page, Sure } from '@/ui';
import { Group, Set } from './settings';

interface Skill {
  id: string;
  name: string;
  when: string;
  text: string;
  on: boolean;
}
export const useSkills = () => {
  const on = useCan()('skills');
  return useQuery({ queryKey: ['skills'], queryFn: async () => (await call<{ skills: Skill[] }>('/skills')).skills, enabled: on });
};
export function Skills() {
  const act = useDo();
  const [edits, setEdits] = useState<string>();
  const { data, error } = useSkills();
  const form = (was?: Skill) => (
    <form key={was?.id ?? 'new'} className="grid gap-2.5 py-4" onSubmit={e => {
      e.preventDefault();
      const json = Object.fromEntries(new FormData(e.currentTarget));
      void act(() => call(`/skills${was ? `/${was.id}` : ''}`, { method: was ? 'PATCH' : 'POST', json }), 'Kept.').then(kept => kept && setEdits(undefined));
    }}>
      <Field autoFocus name="name" required maxLength={80} defaultValue={was?.name} aria-label="Name" placeholder="Name, such as: Weekly report" />
      <Field name="when" required maxLength={300} defaultValue={was?.when} aria-label="When to use it" placeholder="When to use it, such as: when I ask how the week went" />
      <Area name="text" required rows={5} maxLength={6000} defaultValue={was?.text} aria-label="How it is done" placeholder={'How it is done, step by step:\n1. Begin with what changed since last week.\n2. Then what is still open, and who has it.'} />
      <div className="flex gap-2"><Button small type="submit" look="solid">Save</Button><Button small look="quiet" onClick={() => setEdits(undefined)}>Cancel</Button></div>
    </form>
  );
  return (
    <Page title="Skills"
      buttons={edits !== 'new' && <Button look="solid" onClick={() => setEdits('new')}><PlusIcon /> New skill</Button>}>
      {error ? <Empty>{why(error)}</Empty> : !data ? <Lines /> : data.length || edits === 'new' ? (
        <Group title="Yours">
          {edits === 'new' && form()}
          {data.map(s => edits === s.id ? form(s) : (
            <Set key={s.id} name={s.name} say={s.when}>
              <span className="flex items-center gap-1">
                <Icon name={`Change ${s.name}`} onClick={() => setEdits(s.id)}><PencilIcon /></Icon>
                <Sure name={`Delete ${s.name}`} icon={<Trash2Icon />} go={() => void act(() => call(`/skills/${s.id}`, { method: 'DELETE' }))} />
                <OnOff name={`Use ${s.name}`} on={s.on} set={on => void act(() => call(`/skills/${s.id}`, { method: 'PATCH', json: { on } }))} />
              </span>
            </Set>
          ))}
        </Group>
      ) : <Empty>No skill yet.</Empty>}
    </Page>
  );
}
