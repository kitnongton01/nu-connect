// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { GameHub } from '../src/games/GameHub';
import { createGame } from '../src/games/rules';

let root: ReturnType<typeof createRoot>;
const host = vi.fn();
const container = document.createElement('div');

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers();
  vi.setSystemTime(1000);
  root = createRoot(container);
  act(() => root.render(<GameHub onClose={() => {}} onHost={host} />));
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const cells = (prefix: string) => [...container.querySelectorAll<HTMLButtonElement>(`button[aria-label^="${prefix}"]`)];
const click = (text: string) => act(() => {
  const control = [...container.querySelectorAll('button')].find(button => button.textContent === text);
  if (!control) throw Error(text);
  control.click();
});

it('replays on the same board, hosts only three and cancels stale bot timers', () => {
  click('ชวนเพื่อนออนไลน์');
  expect(host).toHaveBeenCalledWith('three');
  const grid = cells('ช่อง');
  expect(grid).toHaveLength(9);
  act(() => container.querySelector('input')!.click());
  act(() => grid[0]!.click());
  expect(grid.every(cell => cell.disabled)).toBe(true);
  click('เริ่มใหม่');
  act(() => { vi.advanceTimersByTime(500); });
  expect(grid.every(cell => !cell.disabled)).toBe(true);
  act(() => grid[0]!.click());
  act(() => { vi.advanceTimersByTime(500); });
  expect(grid[4]?.disabled).toBe(true);
  click('หย่อนสี่');
  expect(container.textContent).not.toContain('ชวนเพื่อนออนไลน์');
  const columns = cells('คอลัมน์');
  expect(columns).toHaveLength(7);
  for (let i = 0; i < 6; i++) act(() => columns[0]!.click());
  expect(columns[0]?.disabled).toBe(true);
  click('เริ่มใหม่');
  expect(columns.every(col => !col.disabled)).toBe(true);
});

it('conceals face-down symbols, locks all input during mismatch and passes the turn', () => {
  click('จับคู่ มน.');
  const cards = cells('ใบที่');
  expect(cards).toHaveLength(16);
  expect(cards.every(card => card.textContent === 'NU')).toBe(true);
  const { cells: deck } = createGame('memory', Date.now());
  const other = deck.findIndex(v => v !== deck[0]);
  act(() => cards[0]!.click());
  act(() => cards[other]!.click());
  expect(cards.every(card => card.disabled)).toBe(true);
  act(() => { vi.advanceTimersByTime(950); });
  expect(cards.every(card => !card.disabled)).toBe(true);
  expect(container.querySelector('[role="status"]')?.textContent).toContain('ใบไม้');
});
