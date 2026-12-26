/** What stands at the end of an answer for whoever wants to know exactly: it is folded away. */
const ASIDE = /^\*\*(Caveats|Scope|Not covered|Sources)\*\*\s*$/m;
const OF = /_Data as of ([^_]+?)\.?_\s*$/;

export function split(text: string) {
  const of = OF.exec(text)?.[1];
  const all = text.replace(OF, '').trim();
  const at = all.search(ASIDE);
  if (at < 0) return { main: all, aside: '', missing: '', of };
  // what was asked for and is not there is said at once, never folded away
  const parts = all.slice(at).split(/^(?=\*\*(?:Caveats|Scope|Not covered|Sources)\*\*\s*$)/m);
  const isMissing = (part: string) => part.startsWith('**Not covered**');
  return {
    main: all.slice(0, at).trim(), of,
    missing: parts.filter(isMissing).join('\n').trim(),
    aside: parts.filter(p => !isMissing(p)).map(p => p.trim()).join('\n\n'),
  };
}
