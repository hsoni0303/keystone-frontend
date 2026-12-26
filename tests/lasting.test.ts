import { expect, test } from 'vitest';
import { born, WHO } from '../src/lib/companion';
import { inOrder, opening } from '../src/lib/lasting';
import type { Message } from '../src/lib/chat';

const at = (time: string) => `2026-12-26T${time}:00Z`;

test('calls and background work stand where they happened', () => {
  const said = [
    { id: 'q1', role: 'user', at: at('08:00') }, { id: 'a1', role: 'assistant', at: at('08:01') },
    { id: 'n1', role: 'assistant', news: { }, at: at('08:30') },
    { id: 'q2', role: 'user', at: at('10:00') }, { id: 'a2', role: 'assistant', at: at('10:01') },
  ] as unknown as Message[];
  const lines = inOrder(said, [{ at: at('09:00'), seconds: 60 }], [{ id: 'w', created_at: at('08:10') }]);
  expect(lines.map(l => l.key)).toEqual(['q1', 'work-w', 'n1', `call-${at('09:00')}`, 'q2']);
  expect(lines.filter(l => 'answer' in l && l.answer).length).toBe(2);
});

test('the opening of an answer has no tables and ends with a sentence', () => {
  expect(opening('**Three** fit.\n\n| a | b |')).toBe('Three fit.');
  const long = `${'One short sentence stands here. '.repeat(12)}`;
  expect(opening(long).length).toBeLessThanOrEqual(220);
  expect(opening(long)).toMatch(/\.$/);
});

test('a name always gives the same character, and never a dark one by itself', () => {
  expect(born('planner')).toEqual(born('planner'));
  const all = Array.from({ length: 300 }, (_, i) => born(`agent ${i}`).who);
  expect(all).not.toContain('shadow');
  expect(all).not.toContain('warden');
  expect(new Set(all).size).toBe(Object.keys(WHO).length - 2);
});
