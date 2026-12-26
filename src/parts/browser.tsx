/* What agents may do in the browser: get past captchas, act on a site without asking, and which sites they leave alone. */
import { GlobeIcon, GlobeLockIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import { useState } from 'react';
import { call } from '@/lib/api';
import { useDo } from '@/lib/data';
import { Button, Empty, Field, Icon, Lines, OnOff, Page, Row, Sure } from '@/ui';
import { Group, Set, usePreferences } from './settings';

export function Browser() {
  const act = useDo();
  const { settings, keep } = usePreferences();
  const value = (name: string) => settings?.find(s => s.name === name)?.value;
  const captchas = value('captchas');
  return (
    <Page title="Browser">
      {!settings ? <Lines /> : !captchas ? <Empty>What bots may do in the browser is set by this project.</Empty> : (
        <>
          <Group title="Captchas">
            <Set name="Solve captchas" say="Hands over to you when it can’t. Some sites forbid it.">
              <OnOff name="Solve captchas" on={captchas !== 'person'} set={on => keep('captchas', on ? 'agent' : 'person')} />
            </Set>
            {captchas !== 'person' && (
              <Set name="Ask me first" say="Before it tries on a site."><OnOff name="Ask me first" on={captchas === 'ask'} set={on => keep('captchas', on ? 'ask' : 'agent')} /></Set>
            )}
          </Group>
          <Sites title="May act without asking" say="Buying, sending and deleting always need your yes."
            icon={<GlobeIcon />} of={value('trusted_sites')} set={sites => keep('trusted_sites', sites)} />
          <Sites title="Leave alone" icon={<GlobeLockIcon />} of={value('closed_sites')} set={sites => keep('closed_sites', sites)} />
        </>
      )}
      <Group title="Browser data">
        <Set name="Sign-ins, history and downloads" say="Also deletes the files on their computer.">
          <Sure name="Clear" icon={<Trash2Icon />} say="Clear all?" go={() => void act(() => call('/computer', { method: 'DELETE' }), 'Cleared.')} />
        </Set>
      </Group>
    </Page>
  );
}

function Sites({ title, say, icon, of, set }: { title: string; say?: string; icon: React.ReactNode; of?: string | string[] | null; set: (sites: string[]) => void }) {
  const [text, setText] = useState('');
  const sites = Array.isArray(of) ? of : [];
  return (
    <Group title={title} say={say}>
      <div className="grid gap-1 py-2.5">
        <form className="flex gap-2" onSubmit={e => (e.preventDefault(), set([...sites, text.trim()]), setText(''))}>
          <Field aria-label={`${title}: add a site`} placeholder="example.org" value={text} onChange={e => setText(e.target.value)} className="h-9 max-w-72" />
          <Button type="submit" className="h-9" disabled={!text.trim()}><PlusIcon /> Add</Button>
        </form>
        <ul>{sites.map(s => <Row key={s} icon={icon} title={s} end={<Icon name={`Remove ${s}`} className="size-8" onClick={() => set(sites.filter(o => o !== s))}><Trash2Icon className="size-4!" /></Icon>} />)}</ul>
      </div>
    </Group>
  );
}
