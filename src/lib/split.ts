/** What stands at the end of an answer for whoever wants to know exactly: it is folded away. */
const ASIDE = /^\*\*(Caveats|Scope|Not covered|Sources)\*\*\s*$/m;
const OF = /^_Data as of ([^_\n]+?)\.?_\s*$/m;
const LEFT_OUT = /^- \d+ statements? (?:is|are) left out/;
const DOUBT = /^_(Not fully checked: .+)_\s*$/m;

export function split(text: string) {
  const of = OF.exec(text)?.[1];
  const doubt = DOUBT.exec(text)?.[1] ?? '';   // that there is one is said at once, what it is with the rest
  const all = text.replace(OF, '').replace(DOUBT, '').trim();
  const at = all.search(ASIDE);
  if (at < 0) return { main: all, aside: '', missing: '', doubt, of };
  // what was asked for and is not there is said at once, never folded away
  const parts = all.slice(at).split(/^(?=\*\*(?:Caveats|Scope|Not covered|Sources)\*\*\s*$)/m);
  const isMissing = (part: string) => part.startsWith('**Not covered**');
  const aside = parts.filter(p => !isMissing(p));
  // how many statements the checks took out is for whoever wants to know exactly
  const missing = parts.filter(isMissing).join('\n').split('\n').filter(line => !(LEFT_OUT.test(line) && aside.push(line)));
  return {
    main: all.slice(0, at).trim(), of, doubt,
    missing: missing.some(line => line.startsWith('- ')) ? missing.join('\n').trim() : '',
    aside: aside.map(p => p.trim()).join('\n\n'),
  };
}
