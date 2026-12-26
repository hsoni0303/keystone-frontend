/* The sources of a paragraph. Agents write them behind each statement, in brackets; here they stand once, at its end. */
import type { Element, ElementContent, Root, Text } from 'hast';
import { hostOf } from './format';

const said = (node?: ElementContent) => (node?.type === 'text' ? node.value : undefined);
/** An address that is not part of the sentence: it reads as itself, or as the name of its site. */
const isSource = (node?: ElementContent): node is Element =>
  node?.type === 'element' && node.tagName === 'a' && [node.properties.href, hostOf(node.properties.href)].includes(said(node.children[0]));

function gather(of: Element) {
  const found = new Map<unknown, Element>();
  for (let i = 0; i < of.children.length; i++) {
    if (!/\($/.test(said(of.children[i]) ?? '')) continue;
    let end = i + 1;
    while (isSource(of.children[end]) || /^[\s,;]+$/.test(said(of.children[end]) ?? '')) end++;
    if (end === i + 1 || !said(of.children[end])?.startsWith(')')) continue;
    for (const one of of.children.slice(i + 1, end)) if (isSource(one)) found.set(one.properties.href, one);
    const joined: Text = { type: 'text', value: said(of.children[i])!.replace(/\s*\($/, '') + said(of.children[end])!.slice(1) };
    of.children.splice(i, end - i + 1, joined);
    i--; // the next bracket may stand in the same text
  }
  if (found.size) of.children.push({ type: 'element', tagName: 'span', properties: { className: ['sources'] }, children: [...found.values()] });
}
export const cited = () => (tree: Root) => {
  const walk = (node: Root | Element) => {
    for (const one of node.children) if (one.type === 'element') walk(one);
    if (node.type === 'element' && ['p', 'li', 'td'].includes(node.tagName)) gather(node);
  };
  walk(tree);
};
