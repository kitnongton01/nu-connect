import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowUpDown,
  Layers,
  Megaphone,
  RotateCcw,
  RotateCw,
  Siren,
  Trophy,
} from 'lucide-react';
import type { UnoCard, UnoColor, UnoGameState, UnoPlayer } from '../../types';
import {
  UNO_COLOR_LABELS,
  applyAcceptPendingDraw,
  applyCatchBotUno,
  applyDrawCard,
  applyPassAfterDraw,
  applyPlayCard,
  applyShoutUno,
  applySortHumanHand,
  applyToggleStacking,
  applyUnoPenalty,
  calculateHandPoints,
  canPlayCard,
  chooseBotMove,
  createInitialUnoState,
  getCardLabel,
} from '../../utils/unoEngine';
import { soundEffects } from '../../services/soundEffects';
import { ModalShell } from './ModalShell';

interface UnoPartyModalProps {
  unoState: UnoGameState;
  setUnoState: React.Dispatch<React.SetStateAction<UnoGameState>>;
  onClose: () => void;
}

const CARD_BG: Record<UnoColor | 'wild', string> = {
  red: '#E11D48',
  yellow: '#F59E0B',
  green: '#10B981',
  blue: '#2563EB',
  wild: '#1E293B',
};

const ACTIVE_RING_CLASS: Record<UnoColor, string> = {
  red: 'ring-rose-500 border-rose-400',
  yellow: 'ring-amber-400 border-amber-300',
  green: 'ring-emerald-400 border-emerald-300',
  blue: 'ring-sky-400 border-sky-300',
};

const COLOR_DOT_BG: Record<UnoColor, string> = {
  red: 'bg-rose-600',
  yellow: 'bg-amber-400',
  green: 'bg-emerald-500',
  blue: 'bg-blue-600',
};

interface UnoCardViewProps {
  card?: UnoCard;
  faceDown?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  playable?: boolean;
  highlighted?: boolean;
  activeWildColor?: UnoColor;
  tiltDeg?: number;
  onClick?: () => void;
  disabled?: boolean;
}

const SIZE_CLASSES: Record<'xs' | 'sm' | 'md' | 'lg', string> = {
  xs: 'h-12 w-8 rounded-lg border-[1.5px]',
  sm: 'h-20 w-14 rounded-[20px] border-2',
  md: 'h-26 w-18 rounded-2xl border-[3px]',
  lg: 'h-30 w-21 rounded-2xl border-[3px]',
};

function cornerIndexText(card: UnoCard): string {
  switch (card.value) {
    case 'skip':
      return '⊘';
    case 'reverse':
      return '⇄';
    case 'draw2':
      return '+2';
    case 'wild':
      return 'W';
    case 'wild4':
      return '+4';
    default:
      return card.value;
  }
}

const UnoCardCenterGlyph: React.FC<{ card: UnoCard; size: 'xs' | 'sm' | 'md' | 'lg' }> = ({
  card,
  size,
}) => {
  if (card.value === 'skip') {
    return (
      <svg viewBox="0 0 36 36" className={size === 'md' ? 'h-8 w-8' : 'h-9 w-9'} aria-hidden="true">
        <circle cx="18" cy="18" r="12" fill="none" stroke="currentColor" strokeWidth="4" />
        <line x1="9" y1="27" x2="27" y2="9" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
      </svg>
    );
  }
  if (card.value === 'reverse') {
    return (
      <svg viewBox="0 0 36 36" className={size === 'md' ? 'h-8 w-8' : 'h-9 w-9'} aria-hidden="true">
        <path
          d="M9 14 H25 L20 9 M27 22 H11 L16 27"
          fill="none"
          stroke="currentColor"
          strokeWidth="3.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (card.value === 'draw2') {
    return (
      <div className="flex flex-col items-center leading-none">
        <svg viewBox="0 0 36 26" className="h-5 w-7" aria-hidden="true">
          <rect x="7" y="4" width="11" height="16" rx="2" fill="currentColor" opacity="0.7" />
          <rect x="16" y="2" width="12" height="17" rx="2" fill="currentColor" stroke="#FFFFFF" strokeWidth="1.5" />
        </svg>
        <span className="text-sm font-black tracking-tight">+2</span>
      </div>
    );
  }
  if (card.value === 'wild') {
    return (
      <svg viewBox="0 0 40 40" className={size === 'md' ? 'h-8 w-8' : 'h-10 w-10'} aria-hidden="true">
        <circle cx="20" cy="20" r="16" fill="#FFFFFF" />
        <path d="M20,20 L20,5 A15,15 0 0,1 35,20 Z" fill="#E11D48" />
        <path d="M20,20 L35,20 A15,15 0 0,1 20,35 Z" fill="#2563EB" />
        <path d="M20,20 L20,35 A15,15 0 0,1 5,20 Z" fill="#F59E0B" />
        <path d="M20,20 L5,20 A15,15 0 0,1 20,5 Z" fill="#10B981" />
      </svg>
    );
  }
  if (card.value === 'wild4') {
    return (
      <div className="flex flex-col items-center leading-none">
        <svg viewBox="0 0 40 28" className="h-6 w-8" aria-hidden="true">
          <rect x="4" y="8" width="9" height="14" rx="2" fill="#E11D48" stroke="#FFF" strokeWidth="1.2" />
          <rect x="11" y="5" width="9" height="14" rx="2" fill="#2563EB" stroke="#FFF" strokeWidth="1.2" />
          <rect x="18" y="8" width="9" height="14" rx="2" fill="#F59E0B" stroke="#FFF" strokeWidth="1.2" />
          <rect x="25" y="4" width="9" height="14" rx="2" fill="#10B981" stroke="#FFF" strokeWidth="1.2" />
        </svg>
        <span className="text-xs font-black tracking-tight text-white">+4</span>
      </div>
    );
  }

  return (
    <span
      className={`font-black leading-none tracking-tight ${
        size === 'lg' ? 'text-2xl' : 'text-xl'
      }`}
    >
      {card.value}
    </span>
  );
};

const UnoCardView: React.FC<UnoCardViewProps> = ({
  card,
  faceDown = false,
  size = 'md',
  playable = false,
  highlighted = false,
  activeWildColor,
  tiltDeg = 0,
  onClick,
  disabled = false,
}) => {
  const styleTransform = tiltDeg ? { transform: `rotate(${tiltDeg}deg)` } : undefined;

  if (faceDown || !card) {
    const inner = (
      <div
        style={styleTransform}
        className={`relative flex select-none items-center justify-center overflow-hidden border-white bg-slate-900 shadow-md ${SIZE_CLASSES[size]}`}
      >
        <div
          className="flex h-[74%] w-[84%] -rotate-18 items-center justify-center rounded-full bg-rose-600 shadow-inner"
        >
          <span
            className={`font-black italic tracking-tighter text-amber-300 ${
              size === 'xs' ? 'text-[8px]' : size === 'sm' ? 'text-xs' : 'text-base'
            }`}
          >
            UNO
          </span>
        </div>
      </div>
    );

    if (onClick) {
      return (
        <button
          type="button"
          onClick={onClick}
          disabled={disabled}
          className={`transition ${
            disabled
              ? 'cursor-not-allowed opacity-65'
              : 'cursor-pointer hover:-translate-y-1 active:scale-95'
          }`}
        >
          {inner}
        </button>
      );
    }
    return inner;
  }

  const baseHex =
    card.color === 'wild' && activeWildColor
      ? CARD_BG[activeWildColor]
      : CARD_BG[card.color];
  const cornerText = cornerIndexText(card);

  const cardSurface = (
    <div
      style={{ backgroundColor: baseHex, ...styleTransform }}
      className={`relative flex select-none items-center justify-center overflow-hidden border-white text-white shadow-md ${SIZE_CLASSES[size]} ${
        highlighted ? 'ring-3 ring-amber-300 ring-offset-2 ring-offset-emerald-900' : ''
      }`}
    >
      {/* Tilted Inner White Oval */}
      <div
        className="pointer-events-none absolute inset-x-1.5 inset-y-2.5 -rotate-16 rounded-[999px] border-2 border-white/85 bg-white/15"
      />

      {/* Top-left & Bottom-right corner numbers/symbols */}
      <span className="absolute top-1 left-1.5 text-[10px] font-black leading-none drop-shadow-xs">
        {cornerText}
      </span>
      <span className="absolute right-1.5 bottom-1 rotate-180 text-[10px] font-black leading-none drop-shadow-xs">
        {cornerText}
      </span>

      {/* Center Symbol */}
      <div className="relative z-10 flex items-center justify-center rounded-full px-1 text-white drop-shadow-xs">
        <UnoCardCenterGlyph card={card} size={size} />
      </div>
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={`การ์ด ${card.color === 'wild' ? 'Wild' : UNO_COLOR_LABELS[card.color]} ${getCardLabel(card)}`}
        className={`shrink-0 transition ${
          playable
            ? '-translate-y-1.5 cursor-pointer rounded-2xl ring-2 ring-amber-300 ring-offset-2 ring-offset-emerald-950 hover:-translate-y-3 active:scale-95'
            : 'cursor-not-allowed opacity-45'
        }`}
      >
        {cardSurface}
      </button>
    );
  }

  return cardSurface;
};

interface BotSeatCardProps {
  bot: UnoPlayer;
  isTurn: boolean;
  isCatchable: boolean;
  onCatchBot: () => void;
}

const BotSeatCard: React.FC<BotSeatCardProps> = ({
  bot,
  isTurn,
  isCatchable,
  onCatchBot,
}) => {
  const previewCardCount = Math.min(4, Math.max(1, bot.hand.length));

  return (
    <div
      className={`relative flex flex-col justify-between rounded-2xl border p-2 transition sm:p-2.5 ${
        isTurn
          ? 'border-amber-400 bg-[#fffaf2]/95 ring-2 ring-amber-400'
          : 'border-emerald-700/60 bg-emerald-950/75 text-white'
      }`}
    >
      <div className="flex items-center justify-between gap-1">
        <span
          className={`truncate text-[11px] font-extrabold sm:text-xs ${
            isTurn ? 'text-[#50484b]' : 'text-white'
          }`}
        >
          {bot.name}
        </span>
        {bot.hand.length === 1 && bot.saidUno && (
          <span className="shrink-0 rounded-full bg-rose-600 px-1.5 py-0.5 text-[9px] font-black text-white">
            UNO!
          </span>
        )}
      </div>

      <p
        className={`truncate text-[9.5px] sm:text-[10.5px] ${
          isTurn ? 'text-amber-800' : 'text-emerald-200/80'
        }`}
      >
        {bot.faculty}
      </p>

      {/* Mini fanned backs + count */}
      <div className="mt-1.5 flex items-center justify-between gap-1">
        <div className="flex items-center -space-x-4 overflow-hidden py-0.5 pl-0.5">
          {Array.from({ length: previewCardCount }).map((_, idx) => (
            <UnoCardView
              key={idx}
              faceDown
              size="xs"
              tiltDeg={(idx - (previewCardCount - 1) / 2) * 7}
            />
          ))}
        </div>
        <span
          className={`shrink-0 rounded-lg px-1.5 py-0.5 font-mono text-[11px] font-black tabular-nums ${
            isTurn ? 'bg-amber-200 text-amber-950' : 'bg-emerald-800 text-emerald-100'
          }`}
        >
          {bot.hand.length} ใบ
        </span>
      </div>

      {isCatchable && (
        <button
          type="button"
          onClick={onCatchBot}
          className="mt-1.5 inline-flex min-h-[44px] w-full animate-pulse items-center justify-center gap-1 rounded-full bg-rose-600 px-2 text-[10.5px] font-extrabold text-white shadow hover:bg-rose-700"
        >
          <Siren className="h-3.5 w-3.5" />
          <span>จับลืม UNO! +2</span>
        </button>
      )}
    </div>
  );
};

export const UnoPartyModal: React.FC<UnoPartyModalProps> = ({
  unoState,
  setUnoState,
  onClose,
}) => {
  const [pendingWildCardId, setPendingWildCardId] = useState<string | null>(null);

  const humanPlayer = unoState.players[0];
  const bots = unoState.players.slice(1);
  const currentPlayer = unoState.players[unoState.currentPlayerIndex];
  const topCard = unoState.discardPile[unoState.discardPile.length - 1];
  const recentDiscard = unoState.discardPile.slice(-3);

  const isHumanTurn =
    unoState.status === 'playing' &&
    currentPlayer?.isHuman &&
    unoState.pendingUnoPenaltyPlayerId !== 'human';

  // Bot turn automation
  useEffect(() => {
    if (unoState.status !== 'playing') return;
    if (unoState.pendingUnoPenaltyPlayerId === 'human') return;
    const activePlayer = unoState.players[unoState.currentPlayerIndex];
    if (!activePlayer || activePlayer.isHuman) return;

    const timer = window.setTimeout(() => {
      setUnoState((prev) => {
        if (prev.status !== 'playing') return prev;
        if (prev.pendingUnoPenaltyPlayerId === 'human') return prev;
        const curr = prev.players[prev.currentPlayerIndex];
        if (!curr || curr.isHuman) return prev;
        const move = chooseBotMove(prev);
        if (move.card) {
          if (['skip', 'reverse', 'draw2', 'wild', 'wild4'].includes(move.card.value)) {
            soundEffects.playCardSpecial();
          } else {
            soundEffects.playCard();
          }
          return applyPlayCard(prev, curr.id, move.card.id, move.wildColor);
        }
        soundEffects.playDraw();
        return applyDrawCard(prev, curr.id);
      });
    }, 750);

    return () => window.clearTimeout(timer);
  }, [
    unoState.currentPlayerIndex,
    unoState.pendingUnoPenaltyPlayerId,
    unoState.players,
    unoState.status,
    unoState.turnCount,
    setUnoState,
  ]);

  // UNO! shout penalty timer if human drops to 1 card without calling UNO
  useEffect(() => {
    if (unoState.status !== 'playing') return;
    if (unoState.pendingUnoPenaltyPlayerId !== 'human') return;

    const timer = window.setTimeout(() => {
      setUnoState((prev) => {
        if (prev.pendingUnoPenaltyPlayerId !== 'human') return prev;
        soundEffects.playCardSpecial();
        return applyUnoPenalty(prev, 'human');
      });
    }, 3500);

    return () => window.clearTimeout(timer);
  }, [unoState.pendingUnoPenaltyPlayerId, unoState.status, setUnoState]);

  const playSoundForCard = (card: UnoCard, nextStatus: UnoGameState['status'], winnerId: string | null) => {
    if (nextStatus === 'finished' && winnerId === 'human') {
      soundEffects.playSuccess();
    } else if (['skip', 'reverse', 'draw2', 'wild', 'wild4'].includes(card.value)) {
      soundEffects.playCardSpecial();
    } else {
      soundEffects.playCard();
    }
  };

  const handleCardClick = (card: UnoCard) => {
    if (!isHumanTurn || !topCard) return;
    if (unoState.drawnPlayableCardId && card.id !== unoState.drawnPlayableCardId) return;
    if (
      !canPlayCard(
        card,
        topCard,
        unoState.activeColor,
        unoState.pendingDrawCount,
        unoState.stackingEnabled
      )
    ) {
      return;
    }

    if (card.color === 'wild') {
      soundEffects.playClick();
      setPendingWildCardId(card.id);
      return;
    }

    setUnoState((prev) => {
      const next = applyPlayCard(prev, 'human', card.id);
      playSoundForCard(card, next.status, next.winnerId);
      return next;
    });
  };

  const handlePickWildColor = (color: UnoColor) => {
    if (!pendingWildCardId) return;
    const cardId = pendingWildCardId;
    const card = humanPlayer.hand.find((c) => c.id === cardId);
    setPendingWildCardId(null);

    setUnoState((prev) => {
      const next = applyPlayCard(prev, 'human', cardId, color);
      if (card) playSoundForCard(card, next.status, next.winnerId);
      else soundEffects.playCardSpecial();
      return next;
    });
  };

  const handleNextRound = (keepScores: boolean) => {
    soundEffects.playClick();
    setPendingWildCardId(null);
    setUnoState((prev) =>
      createInitialUnoState(prev.players[0]?.name || 'คุณ (นิสิต มน.)', {
        existingPlayers: keepScores ? prev.players : undefined,
        stackingEnabled: prev.stackingEnabled,
      })
    );
  };

  const handleCatchBot = () => {
    soundEffects.playUnoShout();
    setUnoState((prev) => applyCatchBotUno(prev));
  };

  const canShoutUno =
    unoState.status === 'playing' &&
    humanPlayer.hand.length <= 2 &&
    !humanPlayer.saidUno;

  const drawnCard = unoState.drawnPlayableCardId
    ? humanPlayer.hand.find((c) => c.id === unoState.drawnPlayableCardId) ?? null
    : null;

  const catchableBot = unoState.catchableBotId
    ? bots.find((b) => b.id === unoState.catchableBotId) ?? null
    : null;

  const winner = unoState.winnerId
    ? unoState.players.find((p) => p.id === unoState.winnerId)
    : null;

  const sortedLeaderboard = [...unoState.players].sort((a, b) => b.score - a.score);

  return (
    <ModalShell
      title="UNO Party Official Table (1 vs 3 บอต มน.)"
      subtitle="ครบกติกา UNO จริง: Draw-and-Play, Stacking +2/+4, จับบอตลืม UNO!, และคิดคะแนนจบรอบ"
      maxWidthClass="max-w-4xl"
      onClose={onClose}
    >
      <div className="space-y-3">
        {/* Top Rules Bar: Stacking Toggle + Sort + New Game */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white bg-[#f7f2e9] px-3 py-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundEffects.playClick();
                setUnoState((prev) => applyToggleStacking(prev));
              }}
              aria-pressed={unoState.stackingEnabled}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-[20px] border px-3 text-xs font-bold transition ${
                unoState.stackingEnabled
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-[#eadcc9] bg-white text-[#655a5a]'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Stacking +2/+4: {unoState.stackingEnabled ? 'เปิด' : 'ปิด'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEffects.playClick();
                setUnoState((prev) => applySortHumanHand(prev));
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[20px] border border-[#eadcc9] bg-white px-3 text-xs font-bold text-[#50484b] hover:bg-slate-100"
            >
              <ArrowUpDown className="h-3.5 w-3.5 text-orange-500" />
              <span>เรียงไพ่</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => handleNextRound(false)}
            className="inline-flex min-h-[44px] items-center gap-1 rounded-[20px] border border-[#eadcc9] bg-white px-3 text-xs font-bold text-[#655a5a] hover:bg-slate-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>เริ่มโต๊ะใหม่</span>
          </button>
        </div>

        {/* 4-Seat UNO Table Felt Arena */}
        <div
          className={`relative rounded-3xl border-4 bg-gradient-to-br from-emerald-800 via-emerald-900 to-teal-950 p-3 text-white shadow-lg ring-2 sm:p-4 ${
            ACTIVE_RING_CLASS[unoState.activeColor]
          }`}
        >
          {/* 3 Opponents (Left / Top / Right arranged in 3-col grid on top) */}
          <div className="grid grid-cols-3 gap-2">
            {bots.map((bot) => (
              <BotSeatCard
                key={bot.id}
                bot={bot}
                isTurn={currentPlayer?.id === bot.id && unoState.status === 'playing'}
                isCatchable={unoState.catchableBotId === bot.id}
                onCatchBot={handleCatchBot}
              />
            ))}
          </div>

          {/* Center Table: Active Color, Direction, Draw Pile, Discard Stack, Action Banner */}
          <div className="mt-3 flex flex-col items-center gap-3 rounded-2xl border border-emerald-700/70 bg-emerald-950/60 px-3 py-3 sm:px-4">
            <div className="flex w-full flex-wrap items-center justify-between gap-2 text-xs">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-slate-900/80 px-3 py-1 font-bold">
                <span className="text-emerald-200">สีปัจจุบัน:</span>
                <span className={`h-3.5 w-3.5 rounded-full border border-white ${COLOR_DOT_BG[unoState.activeColor]}`} />
                <span>{UNO_COLOR_LABELS[unoState.activeColor]}</span>
              </div>

              {unoState.pendingDrawCount > 0 && (
                <span className="animate-bounce rounded-full bg-rose-600 px-3 py-1 text-xs font-black text-white shadow">
                  🔥 คอมโบ +{unoState.pendingDrawCount} ใบ!
                </span>
              )}

              <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-slate-900/80 px-3 py-1 font-bold text-emerald-100">
                {unoState.direction === 1 ? (
                  <>
                    <RotateCw className="h-3.5 w-3.5 text-amber-300" />
                    <span>ตามเข็ม</span>
                  </>
                ) : (
                  <>
                    <RotateCw className="h-3.5 w-3.5 -scale-x-100 text-orange-300" />
                    <span>ทวนเข็ม</span>
                  </>
                )}
                <span className="text-white/40">·</span>
                <span>กองจั่ว {unoState.drawPile.length}</span>
              </div>
            </div>

            {/* Center Piles & Shout UNO */}
            <div className="relative flex w-full flex-wrap items-center justify-center gap-5 py-2 sm:gap-8">
              {/* Draw Pile */}
              <div className="flex flex-col items-center gap-1">
                <UnoCardView
                  faceDown
                  size="md"
                  disabled={!isHumanTurn || Boolean(drawnCard) || unoState.pendingDrawCount > 0}
                  onClick={() => {
                    soundEffects.playDraw();
                    setUnoState((prev) => applyDrawCard(prev, 'human'));
                  }}
                />
                <span className="text-[10.5px] font-bold text-emerald-200">
                  {unoState.pendingDrawCount > 0
                    ? 'ใช้ปุ่มรับไพ่ด้านล่าง'
                    : isHumanTurn && !drawnCard
                      ? 'แตะเพื่อจั่ว 1 ใบ'
                      : `เหลือ ${unoState.drawPile.length} ใบ`}
                </span>
              </div>

              {/* Discard Pile (stacked last 3 cards) */}
              <div className="relative flex h-28 w-24 items-center justify-center">
                {recentDiscard.map((card, idx) => {
                  const tilt =
                    recentDiscard.length === 1
                      ? 0
                      : idx === 0
                        ? -8
                        : idx === 1
                          ? 6
                          : 0;
                  const isTop = idx === recentDiscard.length - 1;
                  return (
                    <div
                      key={card.id}
                      className="absolute"
                      style={{ zIndex: idx + 1 }}
                    >
                      <UnoCardView
                        card={card}
                        size="md"
                        tiltDeg={tilt}
                        activeWildColor={isTop ? unoState.activeColor : undefined}
                      />
                    </div>
                  );
                })}
              </div>

              {/* Shout UNO & Catch Bot Panel */}
              <div className="flex flex-col items-center gap-1.5">
                <button
                  type="button"
                  disabled={!canShoutUno}
                  onClick={() => {
                    soundEffects.playUnoShout();
                    setUnoState((prev) => applyShoutUno(prev, 'human'));
                  }}
                  className={`inline-flex min-h-[48px] items-center gap-1.5 rounded-2xl border-2 border-white px-4 text-sm font-black shadow-lg transition ${
                    unoState.pendingUnoPenaltyPlayerId === 'human'
                      ? 'animate-bounce bg-rose-600 text-white ring-4 ring-rose-300'
                      : canShoutUno
                        ? 'bg-[#fffaf2]0 text-slate-950 hover:bg-amber-400 active:scale-95'
                        : humanPlayer.saidUno
                          ? 'bg-[#d26488] text-white'
                          : 'cursor-not-allowed border-white/20 bg-slate-800/80 text-slate-400'
                  }`}
                >
                  <Megaphone className="h-4 w-4" />
                  <span>{humanPlayer.saidUno ? 'UNO แล้ว!' : 'ตะโกน UNO!'}</span>
                </button>
                <span className="text-[10.5px] font-semibold text-emerald-200">
                  {unoState.pendingUnoPenaltyPlayerId === 'human'
                    ? 'กดใน 3.5 วิ ไม่งั้นโดน +2!'
                    : 'กดได้เมื่อเหลือ ≤ 2 ใบ'}
                </span>
              </div>
            </div>

            {/* Center Action Banner */}
            {unoState.lastBanner && (
              <div
                key={unoState.lastBanner.id}
                className="rounded-full border border-amber-300 bg-amber-400 px-3.5 py-1 text-xs font-black tracking-wide text-slate-950 shadow"
              >
                {unoState.lastBanner.text}
              </div>
            )}

            {/* Live Action Log */}
            <p
              aria-live="polite"
              className="flex w-full items-center justify-center gap-1.5 rounded-[20px] border border-white/15 bg-slate-900/80 px-3 py-2 text-center text-xs font-semibold text-white"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-400" />
              <span>{unoState.lastActionText}</span>
            </p>
          </div>

          {/* 4-Quadrant Wild Color Wheel Overlay (opaque overlay) */}
          {pendingWildCardId && (
            <div className="mt-3 rounded-2xl border-2 border-amber-300 bg-slate-900 p-4 text-center shadow-xl">
              <p className="mb-3 text-xs font-extrabold text-amber-300 sm:text-sm">
                เลือกสีวงล้อ Wild Color Wheel
              </p>
              <div className="mx-auto grid max-w-[240px] grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => handlePickWildColor('red')}
                  className="min-h-[54px] rounded-tl-3xl rounded-br-lg border-2 border-white bg-rose-600 text-xs font-black text-white shadow hover:bg-rose-500 active:scale-95"
                >
                  แดง (Red)
                </button>
                <button
                  type="button"
                  onClick={() => handlePickWildColor('blue')}
                  className="min-h-[54px] rounded-tr-3xl rounded-bl-lg border-2 border-white bg-blue-600 text-xs font-black text-white shadow hover:bg-blue-500 active:scale-95"
                >
                  น้ำเงิน (Blue)
                </button>
                <button
                  type="button"
                  onClick={() => handlePickWildColor('yellow')}
                  className="min-h-[54px] rounded-bl-3xl rounded-tr-lg border-2 border-white bg-amber-400 text-xs font-black text-slate-950 shadow hover:bg-amber-300 active:scale-95"
                >
                  เหลือง (Yellow)
                </button>
                <button
                  type="button"
                  onClick={() => handlePickWildColor('green')}
                  className="min-h-[54px] rounded-br-3xl rounded-tl-lg border-2 border-white bg-emerald-500 text-xs font-black text-white shadow hover:bg-emerald-400 active:scale-95"
                >
                  เขียว (Green)
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Context Turn Actions (Draw-and-Play, Accept Pending Draw, Catch Forgetful Bot) */}
        {(drawnCard || (isHumanTurn && unoState.pendingDrawCount > 0) || catchableBot) && (
          <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-amber-200 bg-[#fffaf2] p-2.5">
            {drawnCard && (
              <>
                <span className="text-xs font-bold text-amber-950">
                  จั่วได้ใบที่ลงได้! ({drawnCard.color === 'wild' ? 'Wild' : UNO_COLOR_LABELS[drawnCard.color]}{' '}
                  {getCardLabel(drawnCard)})
                </span>
                <button
                  type="button"
                  onClick={() => handleCardClick(drawnCard)}
                  className="inline-flex min-h-[44px] items-center rounded-[20px] bg-emerald-600 px-4 text-xs font-extrabold text-white shadow hover:bg-emerald-700"
                >
                  ลงใบที่จั่วเลย
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEffects.playClick();
                    setUnoState((prev) => applyPassAfterDraw(prev, 'human'));
                  }}
                  className="inline-flex min-h-[44px] items-center rounded-[20px] border border-[#eadcc9] bg-white px-4 text-xs font-bold text-[#655a5a] hover:bg-slate-100"
                >
                  เก็บไว้ / ผ่านตา
                </button>
              </>
            )}

            {isHumanTurn && unoState.pendingDrawCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  soundEffects.playDraw();
                  setUnoState((prev) => applyAcceptPendingDraw(prev, 'human'));
                }}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[20px] bg-rose-600 px-4 text-xs font-extrabold text-white shadow hover:bg-rose-700"
              >
                <span>
                  รับไพ่ +{unoState.pendingDrawCount} ใบ (หรือลง +{unoState.stackingEnabled ? '2/+4' : ''} สู้)
                </span>
              </button>
            )}

            {catchableBot && (
              <button
                type="button"
                onClick={handleCatchBot}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[20px] bg-rose-600 px-4 text-xs font-extrabold text-white shadow hover:bg-rose-700"
              >
                <Siren className="h-4 w-4" />
                <span>จับ {catchableBot.name} ลืม UNO! (+2)</span>
              </button>
            )}
          </div>
        )}

        {/* Official UNO Round Finished & Scoreboard */}
        {unoState.status === 'finished' && winner && (
          <div className="space-y-3 rounded-2xl border border-amber-300 bg-[#fffaf2] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Trophy className="h-7 w-7 text-amber-500" />
                <div>
                  <h3 className="text-sm font-extrabold text-[#50484b]">
                    {winner.isHuman
                      ? `ยินดีด้วย! คุณชนะรอบนี้ (+${unoState.roundPointsWon} คะแนน)`
                      : `${winner.name} ชนะรอบนี้ (+${unoState.roundPointsWon} คะแนน)`}
                  </h3>
                  <p className="text-xs text-slate-600">
                    จบใน {unoState.turnCount} ตา · คิดคะแนนตามหน้าไพ่ที่เหลือ (0–9, Action=20, Wild=50)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleNextRound(true)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[20px] bg-[#d26488] px-4 text-xs font-extrabold text-white shadow hover:bg-[#b95076]"
              >
                <RotateCcw className="h-4 w-4" />
                <span>เล่นรอบถัดไป (สะสมคะแนน)</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {sortedLeaderboard.map((p, rank) => (
                <div
                  key={p.id}
                  className={`rounded-[20px] border p-2 text-xs ${
                    p.id === winner.id
                      ? 'border-amber-400 bg-white font-extrabold'
                      : 'border-amber-200/80 bg-white/80'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="truncate text-[#50484b]">
                      #{rank + 1} {p.name}
                    </span>
                    <span className="font-mono text-orange-600">{p.score} pts</span>
                  </div>
                  <p className="mt-0.5 text-[10.5px] font-medium text-slate-500">
                    เหลือในมือ {calculateHandPoints(p.hand)} แต้ม ({p.hand.length} ใบ)
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Human Interactive Card Hand */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <h3 className="text-xs font-bold text-[#50484b] sm:text-sm">
              ไพ่ในมือของคุณ ({humanPlayer.hand.length} ใบ) ·{' '}
              {isHumanTurn ? (
                <span className="text-emerald-700">ตาของคุณ!</span>
              ) : (
                <span className="text-slate-500">รอตา {currentPlayer?.name}</span>
              )}
            </h3>
            <span className="text-[11px] font-bold text-slate-600">
              คะแนนสะสม: <strong className="text-orange-600">{humanPlayer.score}</strong>
            </span>
          </div>

          <div className="flex gap-1.5 overflow-x-auto rounded-2xl border border-emerald-900/15 bg-emerald-950 px-3 pt-4 pb-3">
            {humanPlayer.hand.map((card) => {
              const allowedByDrawRule =
                !unoState.drawnPlayableCardId || card.id === unoState.drawnPlayableCardId;
              const playable =
                isHumanTurn &&
                allowedByDrawRule &&
                Boolean(topCard) &&
                canPlayCard(
                  card,
                  topCard,
                  unoState.activeColor,
                  unoState.pendingDrawCount,
                  unoState.stackingEnabled
                );
              return (
                <UnoCardView
                  key={card.id}
                  card={card}
                  size="md"
                  playable={playable}
                  highlighted={card.id === unoState.drawnPlayableCardId}
                  disabled={!playable}
                  onClick={() => handleCardClick(card)}
                />
              );
            })}
          </div>
        </div>
      </div>
    </ModalShell>
  );
};
