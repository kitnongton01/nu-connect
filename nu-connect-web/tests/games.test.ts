import { expect, it } from 'vitest';
import { applyPlayCard, createInitialUnoState, applyDrawCard, applyUnoPenalty, applyShoutUno, chooseBotMove } from '../src/utils/unoEngine';

it.each([['draw2', 2], ['wild4', 4]] as const)('applies a final %s before declaring victory', (value, count) => {
  const state = createInitialUnoState();
  const human = state.players[0]!;
  human.hand = [{ id: 'last', color: count === 2 ? state.activeColor : 'wild', value }];
  const result = applyPlayCard(state, human.id, 'last', 'blue');
  expect(result.winnerId).toBe(human.id);
  expect(result.players[1]?.hand).toHaveLength(7);
  expect(result.pendingDrawCount).toBe(0);
  expect(result.drawPile).toHaveLength(state.drawPile.length);
  expect(state.players[1]?.hand).toHaveLength(7);
});

it('deals 108 unique cards and recycles discards without drawing the top card', () => {
  const state = createInitialUnoState();
  const cards = [...state.drawPile, ...state.discardPile, ...state.players.flatMap(p => p.hand)];
  expect(new Set(cards.map(c => c.id)).size).toBe(108);
  const recycled = applyDrawCard({ ...state, drawPile: [], discardPile: [...state.drawPile, ...state.discardPile] }, 'human');
  expect(recycled.discardPile).toEqual(state.discardPile);
  expect(recycled.players[0]?.hand).toHaveLength(8);
  expect(chooseBotMove(recycled).wildColor).toBeTruthy();
});

it('allows the player to avoid a two-card penalty by calling UNO', () => {
  const state = createInitialUnoState();
  state.players[0]!.hand = [{ id: 'one', color: 'wild', value: 'wild' }, { id: 'two', color: 'blue', value: '2' }];
  const pending = applyPlayCard(state, 'human', 'one', 'red');
  expect(pending.pendingUnoPenaltyPlayerId).toBe('human');
  expect(applyUnoPenalty(pending, 'human').players[0]?.hand).toHaveLength(3);
  const called = applyShoutUno(pending, 'human');
  expect(applyUnoPenalty(called, 'human')).toBe(called);
});


it.each(['skip', 'reverse'] as const)('resolves %s during play in reverse order', value => {
  const state = createInitialUnoState();
  state.direction = -1;
  state.players[0]!.hand = [
    { id: 'action', color: value === 'wild4' ? 'wild' : state.activeColor, value },
    ...state.players[0]!.hand,
  ];
  const result = applyPlayCard(state, 'human', 'action', 'green');
  expect(result.currentPlayerIndex).toBe(value === 'reverse' ? 1 : 2);
  expect(result.players[0]?.hand).toHaveLength(7);
});

it('waits for a wild color and rejects out-of-turn actions', () => {
  const state = createInitialUnoState();
  state.players[0]!.hand = [{ id: 'wild', color: 'wild', value: 'wild' }];
  expect(applyDrawCard(state, 'bot_ton')).toBe(state);
  expect(applyPlayCard(state, 'bot_ton', 'wild')).toBe(state);
  const pending = applyPlayCard(state, 'human', 'wild');
  expect(pending.status).toBe('choosing_color');
  expect(applyPlayCard(pending, 'human', 'wild', 'blue').activeColor).toBe('blue');
});


