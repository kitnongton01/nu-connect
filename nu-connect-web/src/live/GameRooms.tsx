import { useEffect, useState } from 'react';
import { GameBoard } from '../games/GameHub';
import { createGame, type GameState } from '../games/rules';
import { liveClient } from './client';

interface Room {
  id: string;
  nickname: string;
  hosting: boolean;
  joined: boolean;
  cells: number[];
  revision: number;
  winner: 0 | 1 | 2 | null;
}

const button = 'min-h-11 rounded-xl bg-teal-700 px-3 text-sm font-bold text-white disabled:opacity-50';

export function InviteToGame({ peer }: { peer: string }) {
  const [notice, setNotice] = useState('');
  async function invite() {
    const response = await liveClient?.rpc('nu_host', { p_peer: peer });
    setNotice(response && !response.error ? 'ดูโต๊ะเรียงสามด้านล่าง' : 'เปิดโต๊ะไม่ได้ ลองอีกครั้ง');
  }
  return <div>
    <button type="button" className={button} onClick={invite}>ชวนเล่นเรียงสาม</button>
    <p role="status">{notice}</p>
  </div>;
}

export function GameRooms() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [version, refresh] = useState(0);
  useEffect(() => {
    let active = true;
    let timer: number;
    async function load() {
      const response = await liveClient?.rpc('nu_rooms');
      if (!active) return;
      setRooms(response?.data ?? []);
      if (response?.error) setError('โหลดโต๊ะไม่สำเร็จ');
      timer = window.setTimeout(load, 3000);
    }
    void load();
    return () => { active = false; window.clearTimeout(timer); };
  }, [version]);

  async function act(room: Room, cell?: number) {
    setBusy(true);
    const response = cell === undefined
      ? await liveClient?.rpc('nu_join', { p_room: room.id })
      : await liveClient?.rpc('nu_move', { p_room: room.id, p_revision: room.revision, p_cell: cell });
    setError(response?.error ? 'โต๊ะเปลี่ยนแล้ว กรุณาตรวจสอบตาเดิน' : '');
    refresh(v => v + 1);
    setBusy(false);
  }

  return <section className="space-y-3">
    {error && <p role="alert">{error}</p>}
    {rooms.map(room => {
      const seat = room.hosting ? 0 : 1;
      const state: GameState = {
        ...createGame('three'), cells: room.cells, turn: room.revision % 2 ? 1 : 0,
        result: room.winner === null ? null : room.winner === 0 ? 'draw' : room.winner === 1 ? 0 : 1,
      };
      return <article className="space-y-2 rounded-xl border border-teal-200 p-3" key={room.id}>
        <h3 className="font-bold">เรียงสาม · {room.nickname}</h3>
        {!room.joined ? room.hosting ? <p>รอเพื่อนตอบรับภายใน 5 นาที</p>
          : <button className={button} onClick={() => act(room)} disabled={busy}>เข้าร่วมเกม</button>
          : <>
            <p>{state.result === 'draw' ? 'เสมอ' : state.result !== null
              ? state.result === seat ? 'คุณชนะ' : 'เพื่อนชนะ'
              : state.turn === seat ? 'ตาของคุณ' : 'รอเพื่อนเดิน'}</p>
            <GameBoard state={state} disabled={busy || state.turn !== seat} onMove={cell => act(room, cell)} />
          </>}
      </article>;
    })}
  </section>;
}
