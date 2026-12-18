import type {
  UnoActionBanner,
  UnoCard,
  UnoCardColor,
  UnoCardValue,
  UnoColor,
  UnoGameState,
  UnoPlayer,
} from '../types';

export const UNO_COLORS: UnoColor[] = ['red', 'yellow', 'green', 'blue'];

export const UNO_COLOR_LABELS: Record<UnoColor, string> = {
  red: 'แดง',
  yellow: 'เหลือง',
  green: 'เขียว',
  blue: 'น้ำเงิน',
};

const COLOR_SORT_ORDER: Record<UnoCardColor, number> = {
  red: 0,
  yellow: 1,
  green: 2,
  blue: 3,
  wild: 4,
};

const VALUE_SORT_ORDER: Record<UnoCardValue, number> = {
  '0': 0,
  '1': 1,
  '2': 2,
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
  '7': 7,
  '8': 8,
  '9': 9,
  skip: 10,
  reverse: 11,
  draw2: 12,
  wild: 13,
  wild4: 14,
};

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function createUnoDeck(): UnoCard[] {
  const deck: UnoCard[] = [];
  let seq = 1;
  const pushCard = (color: UnoCardColor, value: UnoCardValue, count = 1) => {
    for (let i = 0; i < count; i += 1) {
      deck.push({ id: `c_${seq++}_${color}_${value}`, color, value });
    }
  };

  for (const color of UNO_COLORS) {
    pushCard(color, '0', 1);
    const doubles: UnoCardValue[] = [
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
      '7',
      '8',
      '9',
      'skip',
      'reverse',
      'draw2',
    ];
    for (const val of doubles) {
      pushCard(color, val, 2);
    }
  }
  pushCard('wild', 'wild', 4);
  pushCard('wild', 'wild4', 4);

  return shuffle(deck);
}

export function getCardLabel(card: UnoCard): string {
  switch (card.value) {
    case 'skip':
      return 'ข้าม';
    case 'reverse':
      return 'ย้อน';
    case 'draw2':
      return '+2';
    case 'wild':
      return 'Wild';
    case 'wild4':
      return '+4';
    default:
      return card.value;
  }
}

export function getCardPoints(card: UnoCard): number {
  if (card.value === 'wild' || card.value === 'wild4') return 50;
  if (card.value === 'skip' || card.value === 'reverse' || card.value === 'draw2') return 20;
  return Number.parseInt(card.value, 10) || 0;
}

export function calculateHandPoints(hand: UnoCard[]): number {
  return hand.reduce((sum, card) => sum + getCardPoints(card), 0);
}

export function sortUnoHand(hand: UnoCard[]): UnoCard[] {
  return [...hand].sort((a, b) => {
    const cDiff = COLOR_SORT_ORDER[a.color] - COLOR_SORT_ORDER[b.color];
    if (cDiff !== 0) return cDiff;
    return VALUE_SORT_ORDER[a.value] - VALUE_SORT_ORDER[b.value];
  });
}

export function canPlayCard(
  card: UnoCard,
  topCard: UnoCard,
  activeColor: UnoColor,
  pendingDrawCount = 0,
  stackingEnabled = true
): boolean {
  if (pendingDrawCount > 0 && stackingEnabled) {
    if (topCard.value === 'draw2') {
      return card.value === 'draw2' || card.value === 'wild4';
    }
    if (topCard.value === 'wild4') {
      return card.value === 'wild4';
    }
    return false;
  }
  if (card.color === 'wild') return true;
  if (card.color === activeColor) return true;
  if (card.value === topCard.value) return true;
  return false;
}

function nextIndex(current: number, direction: 1 | -1, total: number, steps = 1): number {
  return (((current + direction * steps) % total) + total) % total;
}

function drawFromPile(
  drawPile: UnoCard[],
  discardPile: UnoCard[],
  count: number
): { drawn: UnoCard[]; drawPile: UnoCard[]; discardPile: UnoCard[] } {
  let currentDraw = [...drawPile];
  let currentDiscard = [...discardPile];
  const drawn: UnoCard[] = [];

  for (let i = 0; i < count; i += 1) {
    if (currentDraw.length === 0) {
      if (currentDiscard.length <= 1) break;
      const top = currentDiscard[currentDiscard.length - 1];
      const recycled = shuffle(currentDiscard.slice(0, -1));
      currentDraw = recycled;
      currentDiscard = [top];
    }
    const nextCard = currentDraw.pop();
    if (nextCard) drawn.push(nextCard);
  }

  return { drawn, drawPile: currentDraw, discardPile: currentDiscard };
}

export function createInitialUnoState(
  playerName = 'คุณ (นิสิต มน.)',
  options?: { existingPlayers?: UnoPlayer[]; stackingEnabled?: boolean }
): UnoGameState {
  const deck = createUnoDeck();
  const prevScore = (id: string) =>
    options?.existingPlayers?.find((p) => p.id === id)?.score ?? 0;

  const players: UnoPlayer[] = [
    {
      id: 'human',
      name: playerName,
      faculty: 'ผู้เล่น',
      isHuman: true,
      hand: [],
      saidUno: false,
      score: prevScore('human'),
    },
    {
      id: 'bot_ton',
      name: 'ต้นกล้า',
      faculty: 'วิศวะ ปี 3',
      isHuman: false,
      hand: [],
      saidUno: false,
      score: prevScore('bot_ton'),
    },
    {
      id: 'bot_fern',
      name: 'เฟิร์น',
      faculty: 'วิทยาฯ ปี 2',
      isHuman: false,
      hand: [],
      saidUno: false,
      score: prevScore('bot_fern'),
    },
    {
      id: 'bot_khao',
      name: 'ข้าวปั้น',
      faculty: 'บริหารฯ ปี 1',
      isHuman: false,
      hand: [],
      saidUno: false,
      score: prevScore('bot_khao'),
    },
  ];

  for (let i = 0; i < 7; i += 1) {
    for (const p of players) {
      const card = deck.pop();
      if (card) p.hand.push(card);
    }
  }
  players[0].hand = sortUnoHand(players[0].hand);

  const starterIdx = deck.findIndex(
    (c) => c.color !== 'wild' && !['skip', 'reverse', 'draw2'].includes(c.value)
  );
  const starterCard = starterIdx >= 0 ? deck.splice(starterIdx, 1)[0] : (deck.pop() as UnoCard);
  const activeColor: UnoColor = starterCard.color === 'wild' ? 'red' : starterCard.color;

  return {
    status: 'playing',
    players,
    currentPlayerIndex: 0,
    direction: 1,
    drawPile: deck,
    discardPile: [starterCard],
    activeColor,
    pendingDrawCount: 0,
    stackingEnabled: options?.stackingEnabled ?? true,
    drawnPlayableCardId: null,
    pendingUnoPenaltyPlayerId: null,
    catchableBotId: null,
    roundPointsWon: 0,
    lastBanner: null,
    winnerId: null,
    lastActionText: 'เริ่มเกม UNO Party! ตาของคุณ — ลงไพ่สีหรือเลขที่ตรงกัน หรือจั่ว 1 ใบ',
    turnCount: 1,
  };
}

export function applySortHumanHand(state: UnoGameState): UnoGameState {
  return {
    ...state,
    players: state.players.map((p) =>
      p.isHuman ? { ...p, hand: sortUnoHand(p.hand) } : p
    ),
  };
}

export function applyToggleStacking(state: UnoGameState): UnoGameState {
  const nextStacking = !state.stackingEnabled;
  return {
    ...state,
    stackingEnabled: nextStacking,
    lastActionText: nextStacking
      ? 'เปิดโหมด Stacking (+2 / +4 ต่อคอมโบได้แล้ว!)'
      : 'สลับเป็นกติกาคลาสสิก (ไม่ต่อคอมโบ +2 / +4)',
  };
}

export function applyPlayCard(
  state: UnoGameState,
  playerId: string,
  cardId: string,
  chosenWildColor?: UnoColor
): UnoGameState {
  if (state.status !== 'playing' && state.status !== 'choosing_color') return state;

  const playerIdx = state.players.findIndex((p) => p.id === playerId);
  if (playerIdx !== state.currentPlayerIndex) return state;

  const player = state.players[playerIdx];
  const card = player.hand.find((c) => c.id === cardId);
  const topCard = state.discardPile[state.discardPile.length - 1];
  if (
    !card ||
    !topCard ||
    !canPlayCard(card, topCard, state.activeColor, state.pendingDrawCount, state.stackingEnabled)
  ) {
    return state;
  }

  if (card.color === 'wild' && !chosenWildColor) {
    return {
      ...state,
      status: 'choosing_color',
      lastActionText: `${player.name} ลงการ์ด ${getCardLabel(card)} — กำลังเลือกสี`,
    };
  }

  const nextPlayers = state.players.map((p, idx) =>
    idx === playerIdx
      ? {
          ...p,
          hand: p.hand.filter((c) => c.id !== cardId),
          saidUno: p.hand.length - 1 === 1 ? p.saidUno : false,
        }
      : { ...p }
  );

  let nextDrawPile = [...state.drawPile];
  let nextDiscardPile = [...state.discardPile, card];
  const nextActiveColor: UnoColor =
    card.color === 'wild' ? chosenWildColor || 'red' : card.color;

  const updatedPlayer = nextPlayers[playerIdx];
  if (updatedPlayer.hand.length === 0) {
    const roundPointsWon = nextPlayers.reduce(
      (sum, opp, idx) => (idx === playerIdx ? sum : sum + calculateHandPoints(opp.hand)),
      0
    );
    const scoredPlayers = nextPlayers.map((p, idx) =>
      idx === playerIdx ? { ...p, score: p.score + roundPointsWon } : p
    );

    return {
      ...state,
      status: 'finished',
      players: scoredPlayers,
      drawPile: nextDrawPile,
      discardPile: nextDiscardPile,
      activeColor: nextActiveColor,
      pendingDrawCount: 0,
      drawnPlayableCardId: null,
      pendingUnoPenaltyPlayerId: null,
      catchableBotId: null,
      roundPointsWon,
      lastBanner: {
        id: state.turnCount + 1,
        text: `${updatedPlayer.name} ชนะ! +${roundPointsWon} แต้ม`,
        tone: 'win',
      },
      winnerId: updatedPlayer.id,
      lastActionText: `🎉 ${updatedPlayer.name} ลงการ์ดหมดมือก่อน! ชนะรอบนี้ (+${roundPointsWon} คะแนน)`,
      turnCount: state.turnCount + 1,
    };
  }

  let nextDir = state.direction;
  let stepAdvance = 1;
  let nextPendingDraw = state.pendingDrawCount;
  let actionDesc = `${player.name} ลง ${UNO_COLOR_LABELS[nextActiveColor]} ${getCardLabel(card)}`;
  let banner: UnoActionBanner | null = null;

  if (card.value === 'reverse') {
    nextDir = (state.direction * -1) as 1 | -1;
    actionDesc = `${player.name} ลง Reverse สลับทิศทางวง!`;
    banner = { id: state.turnCount + 1, text: 'REVERSE!', tone: 'reverse' };
  } else if (card.value === 'skip') {
    const skipped = nextPlayers[nextIndex(playerIdx, nextDir, nextPlayers.length, 1)];
    stepAdvance = 2;
    actionDesc = `${player.name} ลง Skip ข้ามตาของ ${skipped.name}`;
    banner = { id: state.turnCount + 1, text: `SKIP! (${skipped.name})`, tone: 'skip' };
  } else if (card.value === 'draw2') {
    if (state.stackingEnabled) {
      nextPendingDraw += 2;
      stepAdvance = 1;
      const nextVictim = nextPlayers[nextIndex(playerIdx, nextDir, nextPlayers.length, 1)];
      actionDesc = `${player.name} ลง +2! (สะสม ${nextPendingDraw} ใบ) ตาของ ${nextVictim.name} ต่อคอมโบหรือรับไพ่`;
      banner = { id: state.turnCount + 1, text: `STACK +${nextPendingDraw}!`, tone: 'draw2' };
    } else {
      const victimIdx = nextIndex(playerIdx, nextDir, nextPlayers.length, 1);
      const drawRes = drawFromPile(nextDrawPile, nextDiscardPile, 2);
      nextDrawPile = drawRes.drawPile;
      nextDiscardPile = drawRes.discardPile;
      nextPlayers[victimIdx] = {
        ...nextPlayers[victimIdx],
        hand: [...nextPlayers[victimIdx].hand, ...drawRes.drawn],
        saidUno: false,
      };
      nextPendingDraw = 0;
      stepAdvance = 2;
      actionDesc = `${player.name} ลง +2! ${nextPlayers[victimIdx].name} จั่ว 2 ใบและถูกข้ามตา`;
      banner = { id: state.turnCount + 1, text: `+2 ${nextPlayers[victimIdx].name}!`, tone: 'draw2' };
    }
  } else if (card.value === 'wild4') {
    if (state.stackingEnabled) {
      nextPendingDraw += 4;
      stepAdvance = 1;
      const nextVictim = nextPlayers[nextIndex(playerIdx, nextDir, nextPlayers.length, 1)];
      actionDesc = `${player.name} ลง Wild +4 เปลี่ยนสีเป็น${UNO_COLOR_LABELS[nextActiveColor]}! (สะสม ${nextPendingDraw} ใบ) ตาของ ${nextVictim.name}`;
      banner = { id: state.turnCount + 1, text: `WILD +${nextPendingDraw}!`, tone: 'wild4' };
    } else {
      const victimIdx = nextIndex(playerIdx, nextDir, nextPlayers.length, 1);
      const drawRes = drawFromPile(nextDrawPile, nextDiscardPile, 4);
      nextDrawPile = drawRes.drawPile;
      nextDiscardPile = drawRes.discardPile;
      nextPlayers[victimIdx] = {
        ...nextPlayers[victimIdx],
        hand: [...nextPlayers[victimIdx].hand, ...drawRes.drawn],
        saidUno: false,
      };
      nextPendingDraw = 0;
      stepAdvance = 2;
      actionDesc = `${player.name} ลง +4 เปลี่ยนสีเป็น${UNO_COLOR_LABELS[nextActiveColor]}! ${nextPlayers[victimIdx].name} จั่ว 4 ใบ`;
      banner = { id: state.turnCount + 1, text: `WILD +4!`, tone: 'wild4' };
    }
  } else if (card.value === 'wild') {
    actionDesc = `${player.name} ลง Wild เปลี่ยนสีเป็น${UNO_COLOR_LABELS[nextActiveColor]}`;
    banner = {
      id: state.turnCount + 1,
      text: `สี${UNO_COLOR_LABELS[nextActiveColor]}!`,
      tone: 'wild',
    };
  }

  let pendingUno: string | null = null;
  let catchableBotId: string | null = null;

  if (updatedPlayer.hand.length === 1) {
    if (!updatedPlayer.isHuman) {
      // Bots remember ~70% of the time, ~30% chance to forget so player can catch & penalize!
      const botRemembers = Math.random() < 0.7;
      updatedPlayer.saidUno = botRemembers;
      if (botRemembers) {
        actionDesc += ' และตะโกน UNO!';
        banner = { id: state.turnCount + 1, text: `${updatedPlayer.name} UNO!`, tone: 'uno' };
      } else {
        catchableBotId = updatedPlayer.id;
        actionDesc += ' (ลืมตะโกน UNO! กดจับปรับ +2 ได้!)';
      }
    } else if (!updatedPlayer.saidUno) {
      pendingUno = updatedPlayer.id;
      actionDesc += ' (เหลือ 1 ใบ! รีบกด UNO!)';
    } else {
      actionDesc += ' พร้อมตะโกน UNO!';
      banner = { id: state.turnCount + 1, text: 'UNO!', tone: 'uno' };
    }
  }

  const nextPlayerIdx = nextIndex(playerIdx, nextDir, nextPlayers.length, stepAdvance);

  return {
    ...state,
    status: 'playing',
    players: nextPlayers,
    currentPlayerIndex: nextPlayerIdx,
    direction: nextDir,
    drawPile: nextDrawPile,
    discardPile: nextDiscardPile,
    activeColor: nextActiveColor,
    pendingDrawCount: nextPendingDraw,
    drawnPlayableCardId: null,
    pendingUnoPenaltyPlayerId: pendingUno,
    catchableBotId,
    lastBanner: banner,
    lastActionText: actionDesc,
    turnCount: state.turnCount + 1,
  };
}

export function applyAcceptPendingDraw(state: UnoGameState, playerId: string): UnoGameState {
  if (state.status !== 'playing' || state.pendingDrawCount <= 0) return state;
  const playerIdx = state.players.findIndex((p) => p.id === playerId);
  if (playerIdx !== state.currentPlayerIndex) return state;

  const amount = state.pendingDrawCount;
  const drawRes = drawFromPile(state.drawPile, state.discardPile, amount);
  const nextPlayers = state.players.map((p, idx) =>
    idx === playerIdx
      ? { ...p, hand: [...p.hand, ...drawRes.drawn], saidUno: false }
      : { ...p }
  );
  const nextIdx = nextIndex(playerIdx, state.direction, nextPlayers.length, 1);

  return {
    ...state,
    players: nextPlayers,
    currentPlayerIndex: nextIdx,
    drawPile: drawRes.drawPile,
    discardPile: drawRes.discardPile,
    pendingDrawCount: 0,
    drawnPlayableCardId: null,
    catchableBotId: null,
    lastBanner: {
      id: state.turnCount + 1,
      text: `${state.players[playerIdx].name} จั่ว +${drawRes.drawn.length}`,
      tone: 'draw2',
    },
    lastActionText: `${state.players[playerIdx].name} รับไพ่ +${drawRes.drawn.length} ใบและข้ามตา`,
    turnCount: state.turnCount + 1,
  };
}

export function applyDrawCard(state: UnoGameState, playerId: string): UnoGameState {
  if (state.status !== 'playing') return state;
  const playerIdx = state.players.findIndex((p) => p.id === playerId);
  if (playerIdx !== state.currentPlayerIndex) return state;

  if (state.pendingDrawCount > 0) {
    return applyAcceptPendingDraw(state, playerId);
  }
  if (state.drawnPlayableCardId) return state;

  const drawRes = drawFromPile(state.drawPile, state.discardPile, 1);
  if (drawRes.drawn.length === 0) {
    const nextIdx = nextIndex(playerIdx, state.direction, state.players.length, 1);
    return {
      ...state,
      currentPlayerIndex: nextIdx,
      drawnPlayableCardId: null,
      catchableBotId: null,
      lastActionText: `${state.players[playerIdx].name} ผ่านตา (กองจั่วหมด)`,
      turnCount: state.turnCount + 1,
    };
  }

  const drawnCard = drawRes.drawn[0];
  const nextPlayers = state.players.map((p, idx) =>
    idx === playerIdx
      ? { ...p, hand: [...p.hand, drawnCard], saidUno: false }
      : { ...p }
  );

  const topCard = state.discardPile[state.discardPile.length - 1];
  const isPlayable = topCard
    ? canPlayCard(drawnCard, topCard, state.activeColor, 0, state.stackingEnabled)
    : false;

  // Official UNO Draw-and-Play rule for Human: hold turn so they can play drawn card immediately or pass
  if (state.players[playerIdx].isHuman && isPlayable) {
    return {
      ...state,
      players: nextPlayers,
      drawPile: drawRes.drawPile,
      discardPile: drawRes.discardPile,
      drawnPlayableCardId: drawnCard.id,
      pendingUnoPenaltyPlayerId: null,
      catchableBotId: null,
      lastActionText: `คุณจั่วได้ ${drawnCard.color === 'wild' ? 'Wild' : UNO_COLOR_LABELS[drawnCard.color]} ${getCardLabel(drawnCard)} — เลือกลงใบนี้ทันทีหรือเก็บไว้/ผ่านตา`,
    };
  }

  // Bot Draw-and-Play: if playable, immediately play drawn card
  if (!state.players[playerIdx].isHuman && isPlayable) {
    const counts: Record<UnoColor, number> = { red: 0, yellow: 0, green: 0, blue: 0 };
    for (const c of nextPlayers[playerIdx].hand) {
      if (c.color !== 'wild') counts[c.color] += 1;
    }
    const bestColor = (Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ||
      'red') as UnoColor;
    const intermediateState: UnoGameState = {
      ...state,
      players: nextPlayers,
      drawPile: drawRes.drawPile,
      discardPile: drawRes.discardPile,
      catchableBotId: null,
    };
    return applyPlayCard(intermediateState, playerId, drawnCard.id, bestColor);
  }

  const nextIdx = nextIndex(playerIdx, state.direction, nextPlayers.length, 1);

  return {
    ...state,
    players: nextPlayers,
    currentPlayerIndex: nextIdx,
    drawPile: drawRes.drawPile,
    discardPile: drawRes.discardPile,
    drawnPlayableCardId: null,
    pendingUnoPenaltyPlayerId:
      state.pendingUnoPenaltyPlayerId === playerId ? null : state.pendingUnoPenaltyPlayerId,
    catchableBotId: null,
    lastActionText: `${state.players[playerIdx].name} จั่วการ์ด 1 ใบ (ยังลงไม่ได้)`,
    turnCount: state.turnCount + 1,
  };
}

export function applyPassAfterDraw(state: UnoGameState, playerId: string): UnoGameState {
  if (state.status !== 'playing' || !state.drawnPlayableCardId) return state;
  const playerIdx = state.players.findIndex((p) => p.id === playerId);
  if (playerIdx !== state.currentPlayerIndex) return state;

  const nextIdx = nextIndex(playerIdx, state.direction, state.players.length, 1);
  return {
    ...state,
    currentPlayerIndex: nextIdx,
    drawnPlayableCardId: null,
    lastActionText: `${state.players[playerIdx].name} เก็บไพ่ที่จั่วไว้และผ่านตา`,
    turnCount: state.turnCount + 1,
  };
}

export function applyShoutUno(state: UnoGameState, playerId: string): UnoGameState {
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.hand.length > 2) return state;

  const nextPlayers = state.players.map((p) =>
    p.id === playerId ? { ...p, saidUno: true } : p
  );

  return {
    ...state,
    players: nextPlayers,
    pendingUnoPenaltyPlayerId:
      state.pendingUnoPenaltyPlayerId === playerId ? null : state.pendingUnoPenaltyPlayerId,
    lastBanner: { id: state.turnCount + 1, text: 'UNO!', tone: 'uno' },
    lastActionText: `📣 ${player.name} ตะโกน "UNO!" ทันเวลา!`,
  };
}

export function applyCatchBotUno(state: UnoGameState): UnoGameState {
  if (!state.catchableBotId || state.status !== 'playing') return state;
  return applyUnoPenalty(state, state.catchableBotId, true);
}

export function applyUnoPenalty(
  state: UnoGameState,
  playerId: string,
  caughtByHuman = false
): UnoGameState {
  const playerIdx = state.players.findIndex((p) => p.id === playerId);
  if (playerIdx < 0) return state;
  const player = state.players[playerIdx];
  if (player.saidUno || player.hand.length !== 1) return state;

  const drawRes = drawFromPile(state.drawPile, state.discardPile, 2);
  const nextPlayers = state.players.map((p, idx) =>
    idx === playerIdx
      ? { ...p, hand: [...p.hand, ...drawRes.drawn], saidUno: false }
      : p
  );

  return {
    ...state,
    players: nextPlayers,
    drawPile: drawRes.drawPile,
    discardPile: drawRes.discardPile,
    pendingUnoPenaltyPlayerId:
      state.pendingUnoPenaltyPlayerId === playerId ? null : state.pendingUnoPenaltyPlayerId,
    catchableBotId: state.catchableBotId === playerId ? null : state.catchableBotId,
    lastBanner: {
      id: state.turnCount + 1,
      text: caughtByHuman ? `จับได้! ${player.name} +2` : `ลืม UNO! +2`,
      tone: 'catch',
    },
    lastActionText: caughtByHuman
      ? `🎯 จับได้คาหนังคาเขา! ${player.name} ลืมตะโกน UNO โดนปรับจั่ว +2 ใบ!`
      : `⚠️ ${player.name} ลืมตะโกน UNO! โดนปรับจั่วเพิ่ม +2 ใบ`,
  };
}

export function chooseBotMove(state: UnoGameState): {
  card: UnoCard | null;
  wildColor: UnoColor;
} {
  const bot = state.players[state.currentPlayerIndex];
  const topCard = state.discardPile[state.discardPile.length - 1];
  const playable = bot.hand.filter((c) =>
    canPlayCard(c, topCard, state.activeColor, state.pendingDrawCount, state.stackingEnabled)
  );

  // Prefer colored action/number cards over wilds unless stacking forces wild4
  const nonWild = playable.filter((c) => c.color !== 'wild');
  const picked = nonWild[0] || playable[0] || null;

  const counts: Record<UnoColor, number> = { red: 0, yellow: 0, green: 0, blue: 0 };
  for (const c of bot.hand) {
    if (c.color !== 'wild') counts[c.color] += 1;
  }
  const bestColor = (Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ||
    'red') as UnoColor;

  return { card: picked, wildColor: bestColor };
}
