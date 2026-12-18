import { useEffect, useState } from 'react';
import { Leaf, Sun } from 'lucide-react';
import { ModalShell } from '../components/modals/ModalShell';
import { CampusIcon, campusSymbols } from './CampusIcon';
import { clearMismatch, chooseThreeMove, createGame, playMove, registry, type GameState } from './rules';

interface BoardProps {
  state: GameState;
  disabled: boolean;
  onMove: (index: number) => void;
}

const seats = ['ดวงอาทิตย์', 'ใบไม้'] as const;
const button = 'min-h-[44px] rounded-[20px] border border-[#eadcc9] px-3 py-2 font-semibold hover:bg-[#fffaf2]';
const gameIds = Object.keys(registry) as Array<keyof typeof registry>;

function Piece({ value }: { value: number }) {
  if (!value) return null;
  const Icon = value === 1 ? Sun : Leaf;
  return <Icon aria-hidden className={`h-3/5 w-3/5 ${value === 1 ? 'text-orange-700' : 'text-teal-700'}`} />;
}

export function GameBoard({ state, disabled, onMove }: BoardProps) {
  const { width } = registry[state.id];
  if (state.id === 'memory') {
    return <div className="mx-auto grid w-full max-w-sm grid-cols-4 gap-2">
      {state.cells.map((value, index) => {
        const matched = state.matched.includes(index);
        const visible = matched || state.revealed.includes(index);
        const palette = matched ? 'bg-[#e4f2e7] text-teal-700' :
          visible ? 'bg-orange-100 text-orange-700' : 'bg-[#d26488] text-teal-50 enabled:hover:bg-teal-800';
        return <button key={index} className={`flex aspect-square min-h-[44px] items-center justify-center rounded-[20px] font-semibold ${palette}`}
          onClick={() => onMove(index)}
          aria-label={`ใบที่ ${index + 1} ${visible ? campusSymbols[value - 1]?.name : 'ยังไม่เปิด'} ${matched ? 'จับคู่แล้ว' : ''}`}
          disabled={disabled || visible || state.revealed.length === 2}>
          {visible ? <CampusIcon value={value} /> : 'NU'}
        </button>;
      })}
    </div>;
  }
  if (registry[state.id].gravity) {
    const columns = Array.from({ length: width }, (_, col) => state.cells.filter((_, i) => i % width === col));
    return <div className="-mx-3 overflow-x-auto sm:mx-0">
      <div className="mx-auto grid min-w-[308px] max-w-sm grid-cols-7 rounded-[20px] bg-slate-100 py-1">
        {columns.map((column, col) => (
          <button key={col} className="rounded-[20px] p-0.5 enabled:hover:bg-[#e4f2e7]"
            aria-label={`คอลัมน์ ${col + 1} จากบนลงล่าง ${column.map(value => seats[value - 1] ?? 'ว่าง').join(' ')}`}
            onClick={() => onMove(col)} disabled={disabled || state.result !== null || column[0] !== 0}>
            <span className="text-xs font-semibold text-teal-800">{col + 1} ↓</span>
            {column.map((value, row) => (
              <span key={row} className="my-1 flex aspect-square items-center justify-center rounded-full bg-white shadow-inner">
                <Piece value={value} />
              </span>
            ))}
          </button>
        ))}
      </div>
    </div>;
  }
  return (
    <div className="mx-auto grid w-full max-w-sm gap-1.5 rounded-2xl bg-slate-100 p-2"
      style={{ gridTemplateColumns: `repeat(${width}, minmax(0,1fr))` }}>
      {state.cells.map((value, index) => (
        <button key={index} type="button" onClick={() => onMove(index)}
          aria-label={`ช่อง ${index + 1} ${seats[value - 1] ?? 'ว่าง'}`}
          disabled={disabled || state.result !== null || value !== 0}
          className="flex aspect-square min-h-[44px] items-center justify-center rounded-[20px] bg-white shadow-sm enabled:hover:bg-[#fffaf2]">
          <Piece value={value} />
        </button>
      ))}
    </div>
  );
}

interface HubProps {
  onClose: () => void;
  onHost?: (gameId: string) => void;
}

export function GameHub({ onClose, onHost }: HubProps) {
  const [state, setState] = useState(() => createGame('three'));
  const start = (id: keyof typeof registry) => setState(createGame(id, Date.now()));
  const [bot, setBot] = useState(false);
  const thinking = bot && state.id === 'three' && state.turn === 1 && state.result === null;
  useEffect(() => {
    if (!thinking) return;
    const timer = window.setTimeout(() => {
      const move = chooseThreeMove(state);
      if (move !== null) setState(prev => prev === state ? playMove(prev, 1, move) : prev);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [state, thinking]);
  useEffect(() => {
    if (state.revealed.length !== 2) return;
    const timer = window.setTimeout(() => setState(clearMismatch), 950);
    return () => window.clearTimeout(timer);
  }, [state]);
  const status = state.result === 'draw' ? 'เสมอกัน' :
    state.result !== null ? `${seats[state.result]} ชนะ!` : `ตาของ${seats[state.turn]}`;

  return (
    <ModalShell title="โต๊ะเกม" subtitle="เลือกเกมแล้วผลัดกันเล่นบนเครื่องนี้" onClose={onClose} maxWidthClass="max-w-lg">
      <div className="space-y-3 text-sm text-[#50484b]">
        <div className="flex flex-wrap gap-2">
          {gameIds.map(id => <button key={id} type="button" className={button + ' aria-pressed:border-teal-700 aria-pressed:bg-[#e4f2e7]'}
            aria-pressed={state.id === id} onClick={() => { if (id !== state.id) start(id); }}>{registry[id].title}</button>)}
        </div>
        <p className="text-slate-600">{registry[state.id].instructions}</p>
        <p className="text-center text-base font-bold" role="status">{thinking ? "บอตกำลังคิด…" : status}</p>
        {state.id === 'memory' && <p className="text-center">
          {seats[0]} {state.scores[0]} · {seats[1]} {state.scores[1]}
        </p>}
        <GameBoard state={state} disabled={thinking}
          onMove={index => setState(s => playMove(s, s.turn, index))} />
        <div className="flex flex-wrap justify-center gap-2">
          <button className={button} onClick={() => start(state.id)}>เริ่มใหม่</button>
          {state.id === 'three' && <label className="flex min-h-[44px] items-center gap-2 px-2">
            <input type="checkbox" className="size-5" checked={bot} onChange={e => setBot(e.currentTarget.checked)} />
            เล่นกับบอต
          </label>}
          {state.id === 'three' && onHost && <button className={button} onClick={() => onHost(state.id)}>ชวนเพื่อนออนไลน์</button>}
        </div>
      </div>
    </ModalShell>
  );
}
