/* Tables: those that stand in an answer, and how one is sorted and taken along. */
export interface Table {
  title: string;
  head: string[];
  rows: string[][];
  /** It only backs the answer up: it stands on the board. Its title is in italics then. */
  beside?: boolean;
  /** How many rows there are, where not all of them are here. */
  total?: number;
}
/** The text without the tables that stand on the board. */
export function without(text: string): string {
  const lines = text.split('\n');
  const kept: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const last = kept.findLastIndex(l => l.trim());
    if (!lines[i].includes('|') || !RULE.test(lines[i + 1] ?? '') || !ITALIC.test(kept[last] ?? '')) { kept.push(lines[i]); continue; }
    kept.length = last; // its title goes along
    for (i += 2; lines[i]?.includes('|'); i++);
    i--;
  }
  return kept.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
const cells = (line: string) => line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => c.trim().replaceAll('\\|', '|'));
const RULE = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;
const ITALIC = /^\s*(\*(?!\*)[^*]+\*|_(?!_).+_)\s*$/;
const bare = (text: string) => text.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*`#]|(?<!\w)_|_(?!\w)/g, '').trim();

/** What a line over a table calls it; nothing where it is a sentence, or a row of the table before. */
function titleOf(line: string): string {
  const over = bare(line);
  return over.length < 60 && !/[.!?|]$/.test(over) && !/^[-*] /.test(line.trim()) ? over.replace(/:$/, '') : '';
}

/** `otherwise`: its title where no line over it says what it is. */
export function tables(text: string, otherwise: string): Table[] {
  const lines = text.split('\n');
  const found: Table[] = [];
  for (let i = 1; i < lines.length; i++) {
    if (!RULE.test(lines[i]) || !lines[i - 1].includes('|')) continue;
    let end = i + 1;
    while (lines[end]?.includes('|')) end++;
    const over = lines.slice(0, i - 1).findLast(l => l.trim()) ?? '';
    found.push({ title: titleOf(over) || otherwise, beside: ITALIC.test(over), head: cells(lines[i - 1]).map(bare), rows: lines.slice(i + 1, end).map(l => cells(l).map(bare)) });
    i = end;
  }
  return found;
}

const quoted = (cell: string) => (/[",\n]/.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell);
export const csv = (t: Table) => [t.head, ...t.rows].map(r => r.map(quoted).join(',')).join('\n');
export const markdown = (t: Table) => [t.head, t.head.map(() => '---'), ...t.rows].map(r => `| ${r.map(c => c.replaceAll('|', '\\|')).join(' | ')} |`).join('\n');

const FIGURE = /^[-−+]?\s?[£$€₹¥]?\s?[-−]?\d[\d.,]*\s?(%|[a-zA-Zµ°²³/€]{1,8}|days?)?$/;
const EMPTY = /^[–—-]?$/;
/** Whether a column holds figures: then it stands to the right. */
export const isFigures = (cells: string[]) => cells.some(c => FIGURE.test(c)) && cells.every(c => EMPTY.test(c) || FIGURE.test(c));

/** What a cell counts as when a column is put in order: a figure, a day, or its words. */
function rank(cell: string): number | string | null {
  if (EMPTY.test(cell)) return null;
  if (/^\d{1,2}:\d\d/.test(cell)) return cell;
  if (FIGURE.test(cell)) return Number(cell.replace('−', '-').replace(/[^\d.-]/g, ''));
  const day = /\b\d{4}\b/.test(cell) ? Date.parse(cell) : NaN;
  return Number.isNaN(day) ? cell : day;
}
const TOTAL = /^(total|sum|all|average)\b/i;
/** The places of the rows in the order of a column; without a value they come last, and a total stays below. */
export function sorted(rows: string[][], by: number, down: boolean): number[] {
  const last = rows.length - 1;
  const total = TOTAL.test(rows[last]?.[0] ?? '') ? [last] : [];
  const rest = rows.map((_, n) => n).slice(0, rows.length - total.length).sort((a, b) => {
    const [x, y] = [rank(rows[a][by] ?? ''), rank(rows[b][by] ?? '')];
    if (x === null || y === null) return Number(x === null) - Number(y === null);
    const way = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true });
    return down ? -way : way;
  });
  return [...rest, ...total];
}
