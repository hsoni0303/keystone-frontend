/* A table to work with: each column as wide as it needs, the names stay in view, and a click puts it in order. */
import { ArrowDownIcon, ArrowUpIcon, ChevronLeftIcon, ChevronRightIcon, CopyIcon, DownloadIcon, Maximize2Icon } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { cn, words } from '@/lib/format';
import { saveAs } from '@/lib/data';
import { csv, isFigures, sorted, type Table } from '@/lib/tables';
import { Icon, Large } from '.';

/** A name of a column as it comes from code reads as words. */
const plain = (name: string) => (/^[a-z0-9]+(_[a-z0-9]+)*$/.test(name) ? words(name) : name);
const SAID: Record<string, string> = { True: 'Yes', False: 'No', true: 'Yes', false: 'No' };
/** Rows at a time; a longer table is turned over like pages. */
const FEW = 5;

interface Props {
  of: Table;
  /** A cell as it is to be drawn; without it, its text. */
  cell?: (row: number, column: number) => ReactNode;
  /** All of its rows, for a place of its own that scrolls. */
  whole?: boolean;
  /** More that can be done with it. */
  more?: ReactNode;
}
export function DataTable({ of, cell, whole, more }: Props) {
  const [large, setLarge] = useState(false);
  const acts = (
    <span className="flex">
      {more}
      <Icon name="Copy the table" className="size-8" onClick={() => void navigator.clipboard.writeText([of.head, ...of.rows].map(r => r.join('\t')).join('\n')).then(() => toast('Copied. It pastes into a spreadsheet as cells.'))}><CopyIcon /></Icon>
      <Icon name="Download as CSV" className="size-8" onClick={() => saveAs(new Blob(['\ufeff', csv(of)], { type: 'text/csv' }), `${of.title.slice(0, 60) || 'Table'}.csv`)}><DownloadIcon /></Icon>
      {!whole && <Icon name="Open it large" className="size-8" onClick={() => setLarge(true)}><Maximize2Icon /></Icon>}
    </span>
  );
  return (
    <div className="group/table grid min-w-0 gap-1">
      <Body of={of} cell={cell} few={whole ? Infinity : FEW} acts={<span className="ml-auto transition-opacity group-hover/table:opacity-100 focus-within:opacity-100 pointer-fine:opacity-0">{acts}</span>} />
      {large && <Large name={of.title || 'Table'} close={() => setLarge(false)} acts={acts}><div className="min-h-0 flex-1 overflow-auto px-5 pb-5"><Body of={of} cell={cell} few={Infinity} free /></div></Large>}
    </div>
  );
}

function Body({ of, cell, few, free, acts }: Pick<Props, 'of' | 'cell'> & { few: number; free?: boolean; acts?: ReactNode }) {
  const [by, setBy] = useState<{ column: number; down: boolean }>();
  const [page, setPage] = useState(0);
  const figures = useMemo(() => of.head.map((_, c) => isFigures(of.rows.map(r => r[c] ?? ''))), [of]);
  const order = useMemo(() => (by ? sorted(of.rows, by.column, by.down) : of.rows.map((_, n) => n)), [of, by]);
  const from = page * few || 0;
  const shown = order.slice(from, from + few);
  const pages = Math.ceil(order.length / few);
  const total = of.total ?? order.length;
  // figures from the most, words from A; then the other way round; then as it was
  const click = (c: number) => (setPage(0), setBy(by?.column !== c ? { column: c, down: figures[c] } : by.down === figures[c] ? { column: c, down: !by.down } : undefined));
  return (
    <div className={cn('grid min-w-0 gap-2', free && 'min-h-0')}>
      <div className={cn('data-table', !free && 'overflow-x-auto')}>
        <table className="nums w-full border-separate border-spacing-0 text-[13px]">
          <thead>
            <tr>
              {of.head.map((h, c) => (
                <th key={c} aria-sort={by?.column === c ? (by.down ? 'descending' : 'ascending') : undefined} className={cn(free && 'top-0 z-10', c === 0 && 'left-0 z-20', (free || c === 0) && 'sticky')}>
                  <button onClick={() => click(c)} title="Put in this order" className={cn('group/sort flex w-full items-center gap-1 px-3 py-2 text-[12.5px] font-semibold whitespace-nowrap hover:text-accent', figures[c] && 'flex-row-reverse')}>
                    {plain(h)}
                    <span className={cn('size-3 [&_svg]:size-3', by?.column !== c && 'opacity-0 group-hover/sort:opacity-40')}>{by?.column === c && !by.down ? <ArrowUpIcon /> : <ArrowDownIcon />}</span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map(r => (
              <tr key={r}>
                {of.head.map((_, c) => {
                  const text = of.rows[r][c] ?? '';
                  return <td key={c} className={cn('px-3 py-2 align-top', figures[c] ? 'text-right whitespace-nowrap' : text.length < 26 ? 'whitespace-nowrap' : 'min-w-56', c === 0 && 'sticky left-0 font-medium')}>{cell ? cell(r, c) : (SAID[text] ?? text)}</td>;
                })}
              </tr>
            ))}
            {/* the last page is as high as the others, so that nothing jumps */}
            {from > 0 && Array.from({ length: few - shown.length }, (_, n) => <tr key={`e${n}`} aria-hidden className="invisible"><td className="px-3 py-2">.</td></tr>)}
          </tbody>
        </table>
      </div>
      {(acts || pages > 1) && (
        <div className="flex h-8 items-center gap-1 text-[12.5px] text-quiet pointer-fine:-mb-2">
          {pages > 1 && <>
            <Icon name="Rows before" className="-ml-2 size-8" disabled={!page} onClick={() => setPage(page - 1)}><ChevronLeftIcon /></Icon>
            <span className="nums" role="status">{from + 1}–{from + shown.length} of {total.toLocaleString()}</span>
            <Icon name="Next rows" className="size-8" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}><ChevronRightIcon /></Icon>
          </>}
          {acts}
        </div>
      )}
    </div>
  );
}
