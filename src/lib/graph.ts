/* Who worked on a question and what they used, as a picture: nodes, lines and where they stand. It is read from the run's record at a
   moment, so that a run at work, a finished one and one that is played again are the same thing. */
import { words } from './format';
import { type Helper, type Run, type Step } from './run';

export type Kind = 'web' | 'computer' | 'held' | 'sums' | 'files' | 'notes' | 'plans' | 'data';
export type State = 'working' | 'waiting' | 'done' | 'failed';
export interface Node {
  key: string;
  /** An agent, several of one agent, or what they used. */
  what: 'agent' | 'team' | 'tool';
  name: string;
  /** The agent's name, for its face. */
  of?: string;
  kind?: Kind;
  /** How often it was used, or what it did itself. */
  calls: number;
  state: State;
  /** Has something in hand right now; without it, it thinks or writes. */
  busy?: boolean;
  team?: { helper: Helper; state: State | 'next' }[];
}
export interface Line {
  key: string;
  from: string;
  to: string;
  working: boolean;
}
export interface Graph {
  nodes: Node[];
  lines: Line[];
}

const KINDS: [Kind, string, RegExp][] = [
  ['web', 'The web', /^(web_search|fetch_page|research)$/],
  ['computer', 'Computer', /^(browser_|screen_|terminal$|hand_over$)/],
  ['held', 'What it holds', /^(query|read_back)$/],
  ['sums', 'Calculations', /^calculate$/],
  ['files', 'Files', /^(make_artifact|open_file|list_files|read_attachment|save_)/],
  ['notes', 'Notes and lists', /^(read_notes|add_todo|todos|write_todos|skill|remember|recall)/],
  ['plans', 'Jobs and chats', /^(propose_standing_agent|open_thread|follow_up|change_work|work_status|make_agent|change_agent)$/],
];
/** More sources than this stand together as one. */
const MOST = 7;
const LEAD = 'lead';

interface Use {
  id: string;
  from: string;
  to: string;
  at: number;
  ended?: number;
  ok?: boolean;
}
/** Every piece of work and every use of a tool: who, what, from when to when. */
function usesOf(run: Run) {
  const teams = run.flows.flatMap((f, i) => f.phases.map(p => ({ key: `team:${i}:${p.id}`, member: p.member, pieces: p.pieces, title: f.phases.length > 1 ? words(p.id) : words(p.member) })));
  const place = new Map<string, string>();
  for (const t of teams) for (const h of t.pieces) place.set(h.call, t.key);
  for (const h of run.helpers) place.set(h.call, `agent:${h.member}`);
  const own = [...new Set(run.steps.map(s => s.tool).filter(t => !KINDS.some(([, , is]) => is.test(t))))];
  const toolOf = (tool: string): Pick<Node, 'key' | 'name' | 'kind'> => {
    const known = KINDS.find(([, , is]) => is.test(tool));
    if (known) return { key: `tool:${known[0]}`, kind: known[0], name: known[1] };
    return own.length > MOST && own.indexOf(tool) >= MOST - 1 ? { key: 'tool:more', kind: 'data', name: `${own.length - MOST + 1} more sources` }
      : { key: `tool:${tool}`, kind: 'data', name: words(tool) };
  };
  const from = (s: Step) => (s.helper ? (place.get(s.helper) ?? LEAD) : LEAD);
  const work: Use[] = [...teams.flatMap(t => t.pieces), ...run.helpers].flatMap(h =>
    h.at === undefined ? [] : [{ id: h.call, from: LEAD, to: place.get(h.call)!, at: h.at, ended: h.ended, ok: h.state !== 'failed' && h.state !== 'stopped' }]);
  const used: Use[] = run.steps.map(s => ({ id: s.id, from: from(s), to: toolOf(s.tool).key, at: s.at, ended: s.ended, ok: s.ok }));
  return { teams, work, used, toolOf };
}

const LIVE = { working: 'working', waiting: 'waiting', done: 'done', failed: 'failed', stopped: 'failed' } as const;

export function graphOf(run: Run, lead: string, at = Infinity): Graph {
  const { teams, work, used, toolOf } = usesOf(run);
  const on = at === Infinity ? run.state === 'working' : at < (run.endedAt ?? Infinity);
  const begun = <T extends { at: number }>(all: T[]) => all.filter(u => u.at <= at);
  const open = (u: { ended?: number }) => on && (u.ended === undefined || u.ended > at);
  const stateOf = (h: Helper): State | 'next' =>
    h.at === undefined || h.at > at ? 'next' : open(h) ? 'working' : h.state === 'failed' || h.state === 'stopped' ? 'failed' : 'done';
  const now = [...begun(work), ...begun(used)];
  const nodes: Node[] = [{
    key: LEAD, what: 'agent', name: words(lead), of: lead, calls: now.filter(u => u.from === LEAD).length,
    state: on ? (begun(work).some(open) ? 'waiting' : 'working') : LIVE[run.state], busy: begun(used).some(u => u.from === LEAD && open(u)),
  }];
  const mine = (key: string) => begun(used).filter(u => u.from === key);
  for (const t of teams) {
    if (!t.pieces.some(h => h.at !== undefined && h.at <= at)) continue;
    const team = t.pieces.map(helper => ({ helper, state: stateOf(helper) }));
    const busy = team.some(h => h.state === 'working');
    nodes.push({ key: t.key, what: 'team', name: t.title, of: t.member, calls: mine(t.key).length, team, busy: mine(t.key).some(open),
      state: busy ? 'working' : team.every(h => h.state === 'failed') ? 'failed' : 'done' });
  }
  for (const member of new Set(run.helpers.map(h => h.member))) {
    const its = run.helpers.filter(h => h.member === member).map(stateOf).filter(s => s !== 'next');
    if (its.length) nodes.push({ key: `agent:${member}`, what: 'agent', name: words(member), of: member, calls: mine(`agent:${member}`).length,
      state: its.includes('working') ? 'working' : its.at(-1)!, busy: mine(`agent:${member}`).some(open) });
  }
  if (run.handedTo && at === Infinity)
    nodes.push({ key: 'agent:next', what: 'agent', name: words(run.handedTo), of: run.handedTo, calls: 0, state: on ? 'working' : LIVE[run.state] });
  for (const tool of new Map(run.steps.map(s => [toolOf(s.tool).key, toolOf(s.tool)])).values()) {
    const its = begun(used).filter(u => u.to === tool.key);
    if (its.length) nodes.push({ ...tool, what: 'tool', calls: its.length, state: its.some(open) ? 'working' : its.every(u => u.ok === false) ? 'failed' : 'done' });
  }
  const lines = new Map<string, Line>();
  for (const u of now) {
    const key = `${u.from}>${u.to}`;
    lines.set(key, { key, from: u.from, to: u.to, working: open(u) || !!lines.get(key)?.working });
  }
  if (nodes.some(n => n.key === 'agent:next')) lines.set('next', { key: 'next', from: LEAD, to: 'agent:next', working: on });
  return { nodes, lines: [...lines.values()] };
}

/** What runs along a line: work on its way out, and what came back. */
export interface Signal {
  id: string;
  line: string;
  back: boolean;
  ok: boolean;
}
export function signalsOf(run: Run, at = Infinity): Signal[] {
  const { work, used } = usesOf(run);
  return [...work, ...used].filter(u => u.at <= at).flatMap(u => {
    const line = `${u.from}>${u.to}`;
    const out: Signal[] = [{ id: `${u.id}>`, line, back: false, ok: true }];
    if (u.ended !== undefined && u.ended <= at) out.push({ id: `${u.id}<`, line, back: true, ok: u.ok !== false });
    return out;
  });
}

/** The moments at which something changed, and when each is shown as it is played again. Long waits are shortened more than short ones. */
export function framesOf(run: Run, lasts = 9000) {
  const end = run.endedAt ?? run.clock;
  const { work, used } = usesOf(run);
  const times = [...new Set([run.startedAt, ...[...work, ...used].flatMap(u => [u.at, u.ended ?? end]), end])].filter(t => t <= end).sort((a, b) => a - b);
  const waits = times.map((t, i) => (i ? Math.sqrt(t - times[i - 1]) : 0));
  const all = waits.reduce((a, b) => a + b, 0) || 1;
  let sum = 0;
  return times.map((at, i) => ({ at, show: ((sum += waits[i]) / all) * lasts }));
}

/* ---------- where everything stands ---------- */
export interface Size {
  width: number;
  height: number;
}
export interface Layout {
  height: number;
  nodes: Record<string, { x: number; y: number }>;
  lines: Record<string, string>;
}
const [GAP, DOWN, SIDE] = [18, 46, 16];

/** Rows from top to bottom that wrap at the width there is, so that names stay readable in a narrow panel. */
export function layoutOf({ nodes, lines }: Graph, sizes: Record<string, Size>, width: number): Layout {
  const rows: Node[][] = [];
  for (const part of [nodes.filter(n => n.key === LEAD), nodes.filter(n => n.key !== LEAD && n.what !== 'tool'), nodes.filter(n => n.what === 'tool')]) {
    let room = -1;
    for (const n of part) {
      const wide = sizes[n.key].width + GAP;
      if (room < wide) {
        rows.push([]);
        room = width - 2 * SIDE + GAP;
      }
      rows.at(-1)!.push(n);
      room -= wide;
    }
  }
  const placed: Layout['nodes'] = {};
  const middle = (key: string) => placed[key].x + sizes[key].width / 2;
  let y = SIDE;
  const spans = rows.map(row => {
    // each below those who called it, as far as the row allows
    const wish = new Map(row.map(n => {
      const above = lines.filter(l => l.to === n.key && placed[l.from]).map(l => middle(l.from));
      return [n, above.length ? above.reduce((a, b) => a + b, 0) / above.length : width / 2];
    }));
    row.sort((a, b) => wish.get(a)! - wish.get(b)!);
    let x = (width - row.reduce((sum, n) => sum + sizes[n.key].width + GAP, -GAP)) / 2;
    const top = y;
    const tall = Math.max(...row.map(n => sizes[n.key].height));
    for (const n of row) {
      placed[n.key] = { x, y: top + (tall - sizes[n.key].height) / 2 };
      x += sizes[n.key].width + GAP;
    }
    y += tall + DOWN;
    return { top, bottom: top + tall };
  });
  const gaps = rows.map(row => [placed[row[0].key].x - GAP / 2, ...row.map(n => placed[n.key].x + sizes[n.key].width + GAP / 2)]);
  const rowOf = (key: string) => rows.findIndex(row => row.some(n => n.key === key));
  const drawn: Layout['lines'] = {};
  for (const l of lines) {
    const [a, b] = [rowOf(l.from), rowOf(l.to)];
    const [start, end] = [middle(l.from), middle(l.to)];
    let [x, down] = [start, placed[l.from].y + sizes[l.from].height];
    let d = `M${x} ${down}`;
    const bend = (nx: number, ny: number) => {
      const half = (down + ny) / 2;
      d += `C${x} ${half} ${nx} ${half} ${nx} ${ny}`;
      [x, down] = [nx, ny];
    };
    // through the gaps of the rows between
    for (let r = a + 1; r < b; r++) {
      const straight = start + ((end - start) * (r - a)) / (b - a);
      bend(gaps[r].reduce((best, g) => (Math.abs(g - straight) < Math.abs(best - straight) ? g : best)), spans[r].top);
      down = spans[r].bottom;
      d += `V${down}`;
    }
    bend(end, placed[l.to].y);
    drawn[l.key] = d;
  }
  return { nodes: placed, lines: drawn, height: y - DOWN + SIDE };
}
