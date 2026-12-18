import { expect, it } from 'vitest';
import { createLineGame } from '../src/games/lineGame';
import { clearMismatch, createGame, playMove, chooseThreeMove } from '../src/games/rules';

const sample = createLineGame({ width: 2, height: 2, goal: 2, gravity: false });
it('rejects invalid turns, cells and moves after victory and resets cleanly', () => {
  const start = sample.start();
  const one = sample.move(start, 0, 0);
  for (const index of [-1, 4, 1.5, NaN, 0]) expect(sample.move(one, 1, index)).toBe(one);
  expect(sample.move(one, 0, 1)).toBe(one);
  const win = sample.move(sample.move(one, 1, 1), 0, 2);
  expect(win.result).toBe(0);
  expect(sample.move(win, 1, 3)).toBe(win);
  expect(sample.start()).toEqual(start);
});
it('reports a full board with no line as a draw', () => {
  const game = createLineGame({ width: 3, height: 2, goal: 3, gravity: false });
  const state = [0,1,2,3,4,5].reduce((s, i) => game.move(s, s.turn, i), game.start());
  expect(state.result).toBe('draw');
});

it.each([[0,1,2], [3,4,5], [6,7,8], [0,3,6], [1,4,7], [2,5,8], [0,4,8], [2,4,6]])(
  'wins along %i-%i-%i', (a, b, c) => {
    const rest = [...Array(9).keys()].filter(i => ![a,b,c].includes(i));
    const end = [a, rest[0]!, b, rest[1]!, c].reduce((s,i) => playMove(s, s.turn, i), createGame('three'));
    expect(end.result).toBe(0);
  }
);

it('draws a three by three game and lets the bot block a threat', () => {
  const start = createGame('three');
  const threat = [0,4,1].reduce((s,i) => playMove(s,s.turn,i), start);
  expect(chooseThreeMove(threat)).toBe(2);
  const draw = [0,1,2,4,3,5,7,6,8].reduce((s,i) => playMove(s,s.turn,i), start);
  expect(draw.result).toBe('draw');
  expect(chooseThreeMove(draw)).toBeNull();
});
it.each([false,true])('recognizes a four-piece diagonal (mirror %s)', mirror => {
  const moves = [0,1,1,2,3,2,2,3,4,3,3].map(c => mirror ? 6 - c : c);
  const end = moves.reduce((s,i) => playMove(s, s.turn, i), createGame('four'));
  expect(end.result).toBe(0);
});

it('fills a gravity board, refuses full columns and resets a draw', () => {
  const fresh = createGame('four');
  let state = fresh;
  for (const [col, times] of [[0,6],[1,5],[2,6],[3,6],[1,1],[4,6],[5,5],[6,6],[5,1]] as const) {
    for (let i = 0; i < times; i++) state = playMove(state, state.turn, col);
    if (times === 6) expect(playMove(state, state.turn, col)).toBe(state);
  }
  expect(state.cells).not.toContain(0);
  expect(state.result).toBe('draw');
  expect(fresh.cells.every(value => value === 0)).toBe(true);
});

it('shuffles eight pairs reproducibly and locks a mismatch until cleared', () => {
  const start = createGame('memory', 10);
  expect(createGame('memory', 10)).toEqual(start);
  expect(createGame('memory', 11).cells).not.toEqual(start.cells);
  expect([...start.cells].sort()).toEqual([1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8]);
  const first = playMove(start, 0, 0);
  expect(playMove(first, 0, 0)).toBe(first);
  const second = start.cells.findIndex(v => v !== start.cells[0]);
  const locked = playMove(first, 0, second);
  expect(playMove(locked, locked.turn, 4)).toBe(locked);
  expect(clearMismatch(locked)).toMatchObject({ turn: 1, revealed: [] });
});

it.each([true, false])('scores memory pairs and resolves tie=%s', tie => {
  let state = createGame('memory', 32);
  for (let icon = 1; icon <= 8; icon++) {
    if (tie && icon === 5) {
      state = playMove(state, 0, state.cells.indexOf(5));
      state = clearMismatch(playMove(state, 0, state.cells.indexOf(6)));
    }
    const first = state.cells.indexOf(icon);
    state = playMove(state, state.turn, first);
    state = playMove(state, state.turn, state.cells.lastIndexOf(icon));
    expect(playMove(state, state.turn, first)).toBe(state);
  }
  expect(state.scores).toEqual(tie ? [4,4] : [8,0]);
  expect(state.result).toBe(tie ? 'draw' : 0);
  expect(createGame('memory', 33).scores).toEqual([0,0]);
});
