import { memory } from './memory.ts';
export { clearMismatch } from './memory.ts';
import { createLineGame, type GameId, type GameRules, type GameState, type Seat } from './lineGame.ts';
export type { GameId, GameState, Seat } from './lineGame.ts';

interface Entry extends GameRules {
  title: string;
  instructions: string;
}

export const registry = {
  three: {
    title: 'เรียงสาม',
    instructions: 'สลับกันวางหมากให้ครบสามช่องในแนวตรงหรือแนวทแยง',
    ...createLineGame({ width: 3, height: 3, goal: 3, gravity: false }),
  },
  four: {
    title: 'หย่อนสี่',
    instructions: 'เลือกคอลัมน์เพื่อหย่อนหมาก เรียงสี่ชิ้นในแนวตรงหรือแนวทแยงเพื่อชนะ',
    ...createLineGame({ width: 7, height: 6, goal: 4, gravity: true }, 'four'),
  },
  memory: {
    title: 'จับคู่ มน.',
    instructions: 'เปิดสองใบให้ภาพตรงกัน จับคู่ได้เล่นต่อ จับคู่มากที่สุดชนะ',
    ...memory,
  },
} satisfies Record<GameId, Entry>;

export function createGame(id: GameId, seed = 1) {
  return registry[id].start(seed);
}

export function playMove(state: GameState, seat: Seat, index: number) {
  return registry[state.id].move(state, seat, index);
}

export function chooseThreeMove(state: GameState): number | null {
  if (state.id !== 'three' || state.result !== null) return null;
  const choices = [4, 0, 2, 6, 8, 1, 3, 5, 7].filter(i => state.cells[i] === 0);
  const opponent: Seat = state.turn === 0 ? 1 : 0;
  const threat = { ...state, turn: opponent };
  return choices.find(i => playMove(state, state.turn, i).result === state.turn)
    ?? choices.find(i => playMove(threat, opponent, i).result === opponent)
    ?? choices[0] ?? null;
}
