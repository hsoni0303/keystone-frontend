/* Text as agents write it: with tables, links and lists. */
import { CheckIcon, CopyIcon } from 'lucide-react';
import { createElement, memo, useState, type ReactNode } from 'react';
import Markdown, { type ExtraProps } from 'react-markdown';
import gfm from 'remark-gfm';
import { hostOf } from '@/lib/format';
import { cited } from '@/lib/cited';
import type { Table } from '@/lib/tables';
import { Icon } from '@/ui';
import { DataTable } from '@/ui/table';

type Node = NonNullable<ExtraProps['node']>['children'][number];
const textOf = (node: Node): string => (node.type === 'text' ? node.value : 'children' in node ? node.children.map(textOf).join('tagName' in node && node.properties.className ? ' ' : '') : '');
const within = (node: Node, tag: string): Extract<Node, { type: 'element' }>[] =>
  node.type !== 'element' ? [] : node.tagName === tag ? [node] : node.children.flatMap(c => within(c, tag));

// an address that is written out reads as the name of its site
const Link = ({ href, children }: { href?: string; children?: ReactNode }) =>
  <a href={href} title={href} target="_blank" rel="noreferrer">{children === href ? hostOf(href!) : children}</a>;
/** What stands in a cell: words, links and what is marked. */
const drawn = (node: Node, key: number): ReactNode => {
  if (node.type !== 'element') return textOf(node);
  const inner = node.children.map(drawn);
  if (node.tagName === 'a') return <Link key={key} href={String(node.properties.href)}>{inner.length === 1 ? inner[0] : inner}</Link>;
  return createElement(['strong', 'em', 'code', 'del'].includes(node.tagName) ? node.tagName : 'span', { key, className: node.properties.className }, ...inner);
};
function TableOf({ node }: ExtraProps) {
  if (!node) return null;
  const [top, ...rows] = within(node, 'tr').map(r => [...within(r, 'th'), ...within(r, 'td')]);
  const of: Table = { title: '', head: top.map(textOf), rows: rows.map(r => r.map(textOf)) };
  const plain = (r: number, c: number) => !rows[r][c]?.children.some(n => n.type === 'element');
  const SAID: Record<string, string> = { True: 'Yes', False: 'No', true: 'Yes', false: 'No' };
  return <DataTable of={of} cell={(r, c) => (plain(r, c) ? (SAID[of.rows[r][c]] ?? of.rows[r][c]) : rows[r][c].children.map(drawn))} />;
}

/** Code as it was written, with a button that copies it. */
function Code({ node, children }: ExtraProps & { children?: ReactNode }) {
  const [copied, setCopied] = useState(false);
  const copy = () => void navigator.clipboard.writeText(node ? textOf(node).trimEnd() : '').then(() => (setCopied(true), setTimeout(() => setCopied(false), 1500)));
  return (
    <div className="group relative">
      <pre>{children}</pre>
      <Icon name={copied ? 'Copied' : 'Copy the code'} className="absolute top-1.5 right-1.5 size-8 bg-card transition-opacity group-hover:opacity-100 focus-visible:opacity-100 pointer-fine:opacity-0" onClick={copy}>{copied ? <CheckIcon /> : <CopyIcon />}</Icon>
    </div>
  );
}

export const Text = memo(function Text({ children }: { children: string }) {
  return (
    <Markdown remarkPlugins={[gfm]} rehypePlugins={[cited]} components={{ a: ({ href, children }) => <Link href={href}>{children}</Link>, img: ({ alt }) => <span className="text-quiet">{alt}</span>, table: TableOf, pre: Code }}>
      {children}
    </Markdown>
  );
});
