import { useEffect, useReducer, useRef, useState, type RefObject } from 'react';
import type { AvatarConfig, CampusRoom, ChatMessage, Point2D, RoomId } from '../types';
import { createRealtimeAdapter, type RealtimeAdapter, type RealtimePlayer } from '../services/realtimeAdapter';

type History = Partial<Record<RoomId, ChatMessage[]>>;
const HISTORY_LIMIT = 36;

function append(history: History, message: ChatMessage): History {
  if (!message.roomId) return history;
  const previous = history[message.roomId] ?? [];
  if (previous.some(item => item.id === message.id)) return history;
  return { ...history, [message.roomId]: [...previous.slice(1 - HISTORY_LIMIT), message] };
}

interface UseRoomChatOptions {
  currentRoomId: RoomId;
  unlockedRoomIds: RoomId[];
  rooms: CampusRoom[];
  initialMessages: ChatMessage[];
  realtimeRef: RefObject<RealtimeAdapter | null>;
  spawnReaction: (emoji: string, actor: string, broadcast: boolean, sound: boolean) => void;
  playerId: string;
  nickname: string;
  avatarConfig: AvatarConfig;
  position: Point2D;
  moving: boolean;
}

export function useRoomChat(options: UseRoomChatOptions) {
  const [history, appendMessage] = useReducer(append, options.initialMessages, messages => messages.reduce<History>(append, {}));
  const [remotePlayers, setRemotePlayers] = useState<RealtimePlayer[]>([]);
  const [remoteBubbles, setRemoteBubbles] = useState<Record<string, { text: string; expiresAt: number; roomId: RoomId }>>({});
  const latest = useRef(options);
  latest.current = options;

  useEffect(() => {
    const adapter = createRealtimeAdapter();
    options.realtimeRef.current = adapter;
    const o = latest.current;
    adapter.connect({
      onChatMessage: message => {
        const current = latest.current;
        if (!message.roomId || !current.rooms.some(room => room.id === message.roomId)) return;
        const room = current.rooms.find(item => item.id === message.roomId);
        if (room?.isPrivate && !current.unlockedRoomIds.includes(room.id)) return;
        appendMessage(message);
        if (!message.isSystem && message.senderId !== current.playerId && message.roomId === current.currentRoomId) {
          const expiresAt = Date.now() + 4500;
          setRemoteBubbles(previous => ({ ...previous, [message.senderId]: { text: message.text, expiresAt, roomId: message.roomId! } }));
          window.setTimeout(() => setRemoteBubbles(previous => {
            if (previous[message.senderId]?.expiresAt !== expiresAt) return previous;
            const next = { ...previous }; delete next[message.senderId]; return next;
          }), 4550);
        }
      },
      onPlayerPosition: () => undefined,
      onPlayersChange: players => setRemotePlayers(players),
      onRemoteRoomChange: (senderName, roomId) => {
        const current = latest.current;
        const room = current.rooms.find(item => item.id === roomId);
        if (!room || (room.isPrivate && !current.unlockedRoomIds.includes(room.id))) return;
        appendMessage({
          id: `msg_remote_room_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          senderId: 'system', senderName: 'ระบบห้อง', text: `${senderName} ย้ายไปที่ห้อง “${room.name}”`,
          timestamp: Date.now(), isSystem: true, isMock: adapter.mode === 'mock', roomId,
        });
      },
      onRemoteReaction: (actorId, emoji) => latest.current.spawnReaction(emoji, actorId, false, false),
    }, {
      playerId: o.playerId, nickname: o.nickname, avatarConfig: o.avatarConfig,
      roomId: o.currentRoomId, pos: o.position, moving: o.moving, updatedAt: Date.now(),
    });
    return () => {
      adapter.disconnect();
      if (options.realtimeRef.current === adapter) options.realtimeRef.current = null;
      setRemotePlayers([]);
      setRemoteBubbles({});
    };
  }, [options.realtimeRef]);

  useEffect(() => {
    options.realtimeRef.current?.setLocalPlayer?.({
      playerId: options.playerId, nickname: options.nickname, avatarConfig: options.avatarConfig,
      roomId: options.currentRoomId, pos: options.position, moving: options.moving, updatedAt: Date.now(),
    });
  }, [options.realtimeRef, options.playerId, options.nickname, options.avatarConfig, options.currentRoomId]);

  return { chatMessages: history[options.currentRoomId] ?? [], appendMessage, remotePlayers, remoteBubbles };
}
