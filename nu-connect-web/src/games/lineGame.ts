export type Seat = 0 | 1;
export type GameId = 'three' | 'four' | 'memory';

export interface GameState {
  id: GameId;
  cells: number[];
  turn: Seat;
  result: Seat | 'draw' | null;
  revealed: number[];
  matched: number[];
  scores: [number, number];
}

export function initialState(id: GameId, cells: number[]): GameState {
  return { id, cells, turn: 0, result: null, revealed: [], matched: [], scores: [0, 0] };
}

export interface GameRules {
  width: number;
  gravity: boolean;
  start: (seed?: number) => GameState;
  move: (state: GameState, seat: Seat, index: number) => GameState;
}

interface LineSpec {
  width: number;
  height: number;
  goal: number;
  gravity: boolean;
}

const directions = [[1, 0], [0, 1], [1, 1], [-1, 1]] as const;

export function createLineGame(
  { width, height, goal, gravity }: LineSpec,
  id: Exclude<GameId, 'memory'> = 'three'
): GameRules {
  function hasLine(cells: number[], last: number) {
    const col = last % width;
    const row = Math.floor(last / width);
    return directions.some(([dx, dy]) => {
      let count = 1;
      for (const sign of [-1, 1]) {
        let x = col + sign * dx;
        let y = row + sign * dy;
        while (x >= 0 && x < width && y >= 0 && y < height && cells[y * width + x] === cells[last]) {
          count++;
          x += sign * dx;
          y += sign * dy;
        }
      }
      return count >= goal;
    });
  }

  return {
    width, gravity,
    start: () => initialState(id, Array<number>(width * height).fill(0)),
    move(state, seat, index) {
      if (state.id !== id || seat !== state.turn || state.result !== null) return state;
      if (!Number.isInteger(index) || state.cells[index] !== 0) return state;
      if (gravity) {
        if (index >= width) return state;
        while (state.cells[index + width] === 0) index += width;
      }
      const cells = state.cells.slice();
      cells[index] = seat + 1;
      const result = hasLine(cells, index) ? seat : cells.includes(0) ? null : 'draw';
      return { ...state, cells, result, turn: seat === 0 ? 1 : 0 };
    },
  };
}
