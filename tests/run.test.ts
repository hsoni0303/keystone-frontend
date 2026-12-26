import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { framesOf, graphOf, layoutOf, signalsOf } from '../src/lib/graph';
import { add, atWork, crew, newRun, through, type Run } from '../src/lib/run';
import { split } from '../src/lib/split';
import { events, type StreamEvent } from '../src/lib/stream';

/** Streams of the festival demo, recorded from the server. */
const read = (name: string): StreamEvent[] =>
  readFileSync(new URL(name, import.meta.url), 'utf8').trim().split('\n').map(line => JSON.parse(line));
const after = (told: StreamEvent[]) => told.reduce<Run>((run, e, i) => add(run, e, i + 1), newRun('q'));
const swarm = read('./swarm.jsonl');
const upTo = (name: string, nr = 1) => {
  let seen = 0;
  return swarm.slice(0, swarm.findIndex(e => e.name === name && ++seen === nr) + 1);
};

test('a question split among twelve helpers', () => {
  const run = after(swarm);
  expect(run.state).toBe('done');
  expect(crew(run)).toHaveLength(12);
  expect(crew(run).every(h => h.state === 'done')).toBe(true);
  expect(crew(run)[0].label).toBe('Smoke & Rye');
  expect(run.answer?.text).toContain('Four of the 12 stalls');
  expect(run.steps.filter(s => s.tool === 'read_application')).toHaveLength(12);
  expect(new Set(run.steps.filter(s => s.tool === 'read_application').map(s => s.helper)).size).toBe(12);
  expect(run.steps.some(s => /submit|run_phases/.test(s.tool))).toBe(false);
});

test('six work at once and the others wait their turn', () => {
  const run = after(upTo('keystone.workflow.piece_started', 6));
  expect(atWork(run)).toHaveLength(6);
  expect(crew(run).filter(h => h.state === 'next')).toHaveLength(6);
  expect(through(run, crew(run))).toBe(0);
});

test('times are those of the server when it is read again later', () => {
  const run = after(swarm);
  expect(run.endedAt! - run.startedAt).toBeGreaterThan(20_000);
  expect(run.endedAt! - run.startedAt).toBeLessThan(60_000);
});

test('an event that was read before changes nothing', () => {
  const run = after(swarm);
  expect(add(run, swarm[5], 6)).toBe(run);
});

test('an approval waits for the person', () => {
  const run = after(read('./approval.jsonl'));
  expect(run.state).toBe('waiting');
  expect(run.steps).toHaveLength(0); // nothing is done before the yes
});

test('events are whole however the stream is cut', async () => {
  const bytes = new TextEncoder().encode('id: 1\ndata: {"type":"A","say":"café"}\n\nid: 2\r\ndata: {"type":"B"}\r\n\r\n');
  for (const size of [1, 3, 17, 500]) {
    const cut = new ReadableStream({
      start(to) {
        for (let i = 0; i < bytes.length; i += size) to.enqueue(bytes.slice(i, i + size));
        to.close();
      },
    });
    const found = [];
    for await (const one of events(new Response(cut))) found.push(one);
    expect(found).toEqual([[1, { type: 'A', say: 'café' }], [2, { type: 'B' }]]);
  }
});

test('says at once what is not covered, and folds the rest away', () => {
  const { main, missing, aside, of } = split('Sold: 5.\n\n**Caveats**\n- old\n\n**Not covered**\n- the PDF\n\n**Sources**\n- shop\n\n_Data as of 25 Dec 2026 23:52 IST._');
  expect([main, missing, of]).toEqual(['Sold: 5.', '**Not covered**\n- the PDF', '25 Dec 2026 23:52 IST']);
  expect(aside).toBe('**Caveats**\n- old\n\n**Sources**\n- shop');
  const doubted = split('Sold: 5.\n\n_Data as of 25 Dec 2026._\n\n_Not fully checked: a comparison here could not be confirmed._');
  expect([doubted.main, doubted.doubt, doubted.of]).toEqual(['Sold: 5.', 'Not fully checked: a comparison here could not be confirmed.', '25 Dec 2026']);
});

test('marks only the words that were read', () => {
  const say = (name: string, value: object) => ({ type: 'CUSTOM', name: `keystone.${name}`, value: { data: value } });
  const told = [say('steer.received', { id: 'a', text: 'also this' }), say('steer.received', { id: 'b', text: 'and you', target: 'call1' }), say('steer.delivered', { ids: ['b'] })];
  const run = told.reduce((r, e, n) => add(r, e as never, n + 1), newRun('q'));
  expect(run.steered.map(s => [s.text, s.read, s.helper])).toEqual([['also this', false, undefined], ['and you', true, 'call1']]);
});

test('what came of a question beside its answer', () => {
  const say = (name: string, value: object) => ({ type: 'CUSTOM', name: `keystone.${name}`, value: { data: value } });
  const told = [
    say('thread.opened', { thread_id: 't2', title: 'The bar', takes: null }), say('agent.made', { id: 'a', name: 'Quay' }),
    say('rule.offered', { id: 'r', tool: 'confirm_stall', may: 'ask' }), say('action.checked', { id: 'c', tool: 'mail', worked: null }),
    say('folder.saved', { path: 'a.csv' }), say('folder.saved', { path: 'a.csv' }),
    say('standing.proposed', { standing: { id: 's', title: 'Tickets left', runs: 'every day at 08:00' } }),
  ];
  const run = told.reduce((r, e, n) => add(r, e as never, n + 1), newRun('q'));
  expect(run.came.map(c => c.what)).toEqual(['chat', 'agent', 'rule', 'file', 'job']);
});

test('a question handed to a colleague stays one question', () => {
  const told = [{ type: 'RUN_STARTED' }, { type: 'CUSTOM', name: 'keystone.work.handed_on', value: { data: { agent: 'helper', run_id: 'q-1' } } }, { type: 'RUN_FINISHED' }, { type: 'RUN_STARTED' }];
  const run = told.reduce((r, e, n) => add(r, e as never, n + 1), newRun('q'));
  expect([run.handedTo, run.id]).toEqual(['helper', 'q']);
});

test('the graph has each who worked and what they used, and grows as it is played', () => {
  const run = after(swarm);
  const whole = graphOf(run, 'festival');
  const team = whole.nodes.find(n => n.what === 'team')!;
  expect(whole.nodes[0]).toMatchObject({ key: 'lead', name: 'Festival', state: 'done' });
  expect(team).toMatchObject({ of: 'reader', state: 'done', calls: run.steps.filter(s => s.helper).length });
  expect(team.team).toHaveLength(12);
  expect(whole.lines.map(l => l.key)).toContain(`${team.key}>tool:read_application`);
  expect(whole.lines.some(l => l.working)).toBe(false);
  expect(graphOf(run, 'festival', run.startedAt).nodes).toHaveLength(1);
  const frames = framesOf(run);
  expect(frames.at(-1)!.show).toBeCloseTo(9000);
  const sizes = frames.map(f => graphOf(run, 'festival', f.at).nodes.length);
  expect(sizes).toEqual(sizes.toSorted((a, b) => a - b));
  expect(sizes.at(-1)).toBe(whole.nodes.length);
  const signals = signalsOf(run);
  expect(new Set(signals.map(s => s.id)).size).toBe(signals.length);
});

test('nothing of the graph stands over another, however narrow it is', () => {
  const whole = graphOf(after(swarm), 'festival');
  for (const width of [300, 420, 900]) {
    const sizes = Object.fromEntries(whole.nodes.map(n => [n.key, { width: n.team ? 220 : 130, height: n.team ? 90 : 40 }]));
    const { nodes, lines, height } = layoutOf(whole, sizes, width);
    const all = Object.entries(nodes).map(([key, at]) => ({ ...at, ...sizes[key] }));
    for (const [i, a] of all.entries()) {
      expect(a.x).toBeGreaterThanOrEqual(0);
      expect(a.x + a.width).toBeLessThanOrEqual(width);
      expect(a.y + a.height).toBeLessThanOrEqual(height);
      for (const b of all.slice(i + 1)) expect(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y).toBe(true);
    }
    expect(Object.keys(lines)).toHaveLength(whole.lines.length);
  }
});

test('research tells what it reads, what is missing, and when it needs the person', () => {
  const told = (name: string, data: object): StreamEvent => ({ type: 'CUSTOM', name: `keystone.${name}`, value: { type: name, data, at: '2026-12-26T10:00:00Z' } });
  const all = [
    told('research.started', { title: 'Trams', questions: [{ id: 'q1', text: 'What does it cost?' }, { id: 'q2', text: 'When does it run?' }] }),
    told('research.read', { url: 'https://a.example', title: 'A' }),
    told('research.not_read', { url: 'https://b.example' }),
    told('research.wants_person', { site: 'b.example' }),
    told('research.read', { url: 'https://b.example', title: 'B', shown: true }),
    told('research.round_ended', { evidence: 7, states: [{ question: 'q1', state: 'answered', missing: '' }] }),
    told('research.ended', { evidence: 9 }),
  ];
  const r = after(all).research!;
  expect(r.pages.map(p => [p.title, p.read, p.shown])).toEqual([['A', true, false], ['B', true, true]]);
  expect(r.questions.map(q => q.state)).toEqual(['answered', undefined]);
  expect([r.found, r.ended]).toEqual([9, true]);
});
