import { expect, test } from 'vitest';
import { csv, isFigures, sorted, tables, without } from '../src/lib/tables';

const TEXT = `Two fit.

**Flights**

| Offer | for_all | Price |
|---|---|---|
| LIS-F1 | €2,016 | €168 |
| *LIS-F3* | €1,164 | €97 |
| Total | €3,180 | – |

- Cheapest: €97
- Nothing to count: none`;

test('a table is read with the line over it as its title, and names keep their underscores', () => {
  const [one] = tables(TEXT, 'Table');
  expect(one.title).toBe('Flights');
  expect(one.head).toEqual(['Offer', 'for_all', 'Price']);
  expect(one.rows[1]).toEqual(['LIS-F3', '€1,164', '€97']);
  expect(csv(one).split('\n')[1]).toBe('LIS-F1,"€2,016",€168');
});
test('rows are put in order by what a figure counts, and the total stays below', () => {
  const [one] = tables(TEXT, 'Table');
  expect(sorted(one.rows, 2, false)).toEqual([1, 0, 2]);
  expect(sorted(one.rows, 2, true)).toEqual([0, 1, 2]);
  expect(isFigures(one.rows.map(r => r[1]))).toBe(true);
  expect(isFigures(one.rows.map(r => r[0]))).toBe(false);
});
test('a table that only backs the answer up has its title in italics, and leaves the text', () => {
  const both = `${TEXT}\n\n*All stays*\n\n| Name | Night |\n|---|---|\n| Casa | €118 |\n\nThat is all.`;
  expect(tables(both, 'Table').map(t => t.beside)).toEqual([false, true]);
  expect(without(both)).toBe(`${TEXT}\n\nThat is all.`);
});
