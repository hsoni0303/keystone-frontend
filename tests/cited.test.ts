import type { Element, Root } from 'hast';
import { expect, test } from 'vitest';
import { cited } from '../src/lib/cited';

const link = (href: string, says: string): Element => ({ type: 'element', tagName: 'a', properties: { href }, children: [{ type: 'text', value: says }] });
const text = (value: string) => ({ type: 'text' as const, value });
const read = (node: Element | Root): string => node.children.map(c => (c.type === 'text' ? c.value : c.type === 'element' ? `<${read(c)}>` : '')).join('');

test('sources in brackets stand once at the end of their paragraph, and a link in a sentence stays there', () => {
  const [a, b] = [link('https://one.example/x', 'one.example'), link('https://two.example/', 'two.example')];
  const p: Element = { type: 'element', tagName: 'p', properties: {}, children: [
    text('It opens at 9 ('), a, text('). It closes at 5 ('), a, text(', '), b, text('), as '), link('https://one.example/x', 'they say'), text(' (mostly).')] };
  const tree: Root = { type: 'root', children: [p] };
  cited()(tree);
  expect(read(p)).toBe('It opens at 9. It closes at 5, as <they say> (mostly).<<one.example><two.example>>');
});

test('a cell has its sources at its end too', () => {
  const td: Element = { type: 'element', tagName: 'td', properties: {}, children: [text('Two bags ('), link('https://one.example/x', 'one.example'), text(')')] };
  cited()({ type: 'root', children: [td] });
  expect(read(td)).toBe('Two bags<<one.example>>');
});
