import { initialState, type GameRules, type GameState } from './lineGame.ts';

// Deterministic Fisher-Yates for replayable local matches. Never expose a
// hidden deck or its seed to remote clients if online play is added.
function shuffled(seed: number) {
  const cells = Array.from({ length: 16 }, (_, i) => 1 + (i % 8));
  let rng = seed >>> 0;
  for (let i = cells.length - 1; i > 0; i--) {
    rng = (Math.imul(1664525, rng) + 1013904223) >>> 0;
    const j = Math.floor((rng / 2 ** 32) * (i + 1));
    // Fisher-Yates always selects a filled slot in [0, i].
    [cells[i], cells[j]] = [cells[j]!, cells[i]!];
  }
  return cells;
}

export const memory: GameRules = {
  width: 4,
  gravity: false,
  start: (seed = 1) => initialState('memory', shuffled(seed)),
  move(state, seat, index) {
    if (state.id !== 'memory' || state.turn !== seat || state.result !== null) return state;
    if (!Number.isInteger(index) || !state.cells[index] || state.revealed.length === 2 ||
      state.matched.includes(index) || state.revealed.includes(index)) return state;

    const first = state.revealed[0];
    if (first === undefined || state.cells[first] !== state.cells[index]) {
      return { ...state, revealed: [...state.revealed, index] };
    }
    const matched = [...state.matched, first, index];
    const scores: [number, number] = [...state.scores];
    scores[seat]++;
    let result: GameState['result'] = null;
    if (matched.length === state.cells.length) {
      result = scores[0] === scores[1] ? 'draw' : scores[0] > scores[1] ? 0 : 1;
    }
    return { ...state, matched, scores, result, revealed: [] };
  },
};

export function clearMismatch(state: GameState): GameState {
  if (state.id !== 'memory' || state.revealed.length !== 2) return state;
  return { ...state, revealed: [], turn: state.turn === 0 ? 1 : 0 };
}
