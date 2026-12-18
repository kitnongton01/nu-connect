import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import type { AvatarConfig, ChatMessage, Point2D, RoomId } from '../types';
import { liveClient } from '../live/client';

export interface RealtimePlayer {
  playerId: string;
  nickname: string;
  avatarConfig: AvatarConfig;
  roomId: RoomId;
  pos: Point2D;
  moving: boolean;
  updatedAt: number;
}

export interface LocalRealtimePlayer extends RealtimePlayer {}

export interface RealtimeStateHandlers {
  onChatMessage: (msg: ChatMessage) => void;
  onPlayerPosition: (playerId: string, pos: Point2D) => void;
  onRemoteRoomChange?: (senderName: string, roomId: RoomId) => void;
  onRemoteReaction?: (actorId: string, emoji: string) => void;
  onPlayersChange?: (players: RealtimePlayer[]) => void;
}

type BroadcastPacket =
  | { type: 'chat'; payload: ChatMessage }
  | { type: 'presence'; payload: RealtimePlayer }
  | { type: 'room_switch'; payload: { senderName: string; roomId: RoomId; playerId?: string } }
  | { type: 'reaction'; payload: { actorId: string; emoji: string } }
  | { type: 'leave'; payload: { playerId: string } };

export interface RealtimeAdapter {
  readonly mode: 'mock' | 'supabase';
  connect: (handlers: RealtimeStateHandlers, localPlayer?: LocalRealtimePlayer) => void;
  disconnect: () => void;
  setLocalPlayer?: (player: LocalRealtimePlayer) => void;
  sendChatMessage: (senderId: string, senderName: string, text: string, roomId?: RoomId) => void;
  broadcastPosition: (playerId: string, pos: Point2D, roomId?: RoomId, moving?: boolean) => void;
  broadcastRoomSwitch: (senderName: string, roomId: RoomId) => void;
  broadcastReaction: (actorId: string, emoji: string) => void;
}

const CHANNEL_NAME = 'nu-connect-demo';
export const POSITION_THROTTLE_MS = 120;
export const POSITION_MIN_DELTA = 8;

function validPoint(pos: Point2D): boolean {
  return Number.isFinite(pos?.x) && Number.isFinite(pos?.y) && Math.abs(pos.x) < 100_000 && Math.abs(pos.y) < 100_000;
}

function cleanPlayer(value: unknown): RealtimePlayer | null {
  if (!value || typeof value !== 'object') return null;
  const p = value as Partial<RealtimePlayer>;
  const config = p.avatarConfig as Partial<AvatarConfig> | undefined;
  if (typeof p.playerId !== 'string' || !p.playerId || typeof p.nickname !== 'string' ||
      typeof p.roomId !== 'string' || !p.roomId || !p.pos || !validPoint(p.pos) ||
      !config || typeof config.presetId !== 'string' || !Array.isArray(config.enabledLayerIds)) return null;
  return {
    playerId: p.playerId.slice(0, 100), nickname: p.nickname.slice(0, 40), roomId: p.roomId,
    avatarConfig: { presetId: config.presetId.slice(0, 100), enabledLayerIds: config.enabledLayerIds.filter((id): id is string => typeof id === 'string').slice(0, 80), flipped: config.flipped === true, walkBounce: config.walkBounce === true },
    pos: { x: p.pos.x, y: p.pos.y }, moving: p.moving === true, updatedAt: Number.isFinite(p.updatedAt) ? Number(p.updatedAt) : Date.now(),
  };
}

export class MockRealtimeAdapter implements RealtimeAdapter {
  public readonly mode = 'mock' as const;
  private handlers: RealtimeStateHandlers | null = null;
  private channel: BroadcastChannel | null = null;
  private localPlayer: LocalRealtimePlayer | undefined;
  private readonly instanceId = Math.random().toString(36).slice(2, 10);
  private players = new Map<string, RealtimePlayer>();

  connect(handlers: RealtimeStateHandlers, localPlayer?: LocalRealtimePlayer): void {
    this.handlers = handlers;
    if (localPlayer) this.setLocalPlayer(localPlayer);
    if (typeof BroadcastChannel === 'undefined') return;
    try {
      this.channel = new BroadcastChannel(CHANNEL_NAME);
      this.channel.onmessage = (event: MessageEvent<BroadcastPacket & { origin?: string }>) => {
        const data = event.data;
        if (!data || data.origin === this.instanceId || !this.handlers) return;
        if (data.type === 'chat') this.handlers.onChatMessage(data.payload);
        else if (data.type === 'presence') {
          const player = cleanPlayer(data.payload);
          if (!player || player.playerId === this.localPlayer?.playerId) return;
          this.players.set(player.playerId, player);
          this.handlers.onPlayerPosition(player.playerId, player.pos);
          this.handlers.onPlayersChange?.([...this.players.values()]);
        } else if (data.type === 'leave') {
          this.players.delete(data.payload.playerId);
          this.handlers.onPlayersChange?.([...this.players.values()]);
        } else if (data.type === 'room_switch') this.handlers.onRemoteRoomChange?.(data.payload.senderName, data.payload.roomId);
        else if (data.type === 'reaction') this.handlers.onRemoteReaction?.(data.payload.actorId, data.payload.emoji);
      };
      if (this.localPlayer) this.postPacket({ type: 'presence', payload: this.localPlayer });
    } catch { this.channel = null; }
  }

  disconnect(): void {
    if (this.localPlayer) this.postPacket({ type: 'leave', payload: { playerId: this.localPlayer.playerId } });
    this.handlers = null;
    this.players.clear();
    this.channel?.close();
    this.channel = null;
  }

  setLocalPlayer(player: LocalRealtimePlayer): void {
    this.localPlayer = cleanPlayer(player) ?? player;
    if (this.channel) this.postPacket({ type: 'presence', payload: this.localPlayer });
  }

  private postPacket(packet: BroadcastPacket): void {
    try { this.channel?.postMessage({ ...packet, origin: this.instanceId }); } catch { /* Best-effort demo transport. */ }
  }

  sendChatMessage(senderId: string, senderName: string, text: string, roomId?: RoomId): void {
    const trimmed = text.trim().slice(0, 500);
    if (!trimmed || !this.handlers) return;
    const message: ChatMessage = { id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, senderId, senderName, text: trimmed, timestamp: Date.now(), isMock: true, roomId };
    this.handlers.onChatMessage(message);
    this.postPacket({ type: 'chat', payload: message });
  }

  broadcastPosition(playerId: string, pos: Point2D, roomId?: RoomId, moving = false): void {
    if (!validPoint(pos)) return;
    const player = this.localPlayer;
    if (player) {
      this.localPlayer = { ...player, playerId, pos: { ...pos }, moving, roomId: roomId ?? player.roomId, updatedAt: Date.now() };
      this.handlers?.onPlayerPosition(playerId, pos);
      this.postPacket({ type: 'presence', payload: this.localPlayer });
    } else {
      this.handlers?.onPlayerPosition(playerId, pos);
      this.postPacket({ type: 'presence', payload: { playerId, nickname: playerId, avatarConfig: { presetId: '', enabledLayerIds: [], flipped: false, walkBounce: false }, roomId: roomId ?? 'nu_plaza', pos, moving, updatedAt: Date.now() } });
    }
  }

  broadcastRoomSwitch(senderName: string, roomId: RoomId): void { this.postPacket({ type: 'room_switch', payload: { senderName, roomId, playerId: this.localPlayer?.playerId } }); }
  broadcastReaction(actorId: string, emoji: string): void { this.postPacket({ type: 'reaction', payload: { actorId, emoji: emoji.slice(0, 8) } }); }
}

export class SupabaseRealtimeAdapter implements RealtimeAdapter {
  readonly mode = 'supabase' as const;
  private channel: RealtimeChannel | null = null;
  private handlers: RealtimeStateHandlers | null = null;
  private localPlayer: LocalRealtimePlayer | undefined;
  private players = new Map<string, RealtimePlayer>();
  private lastPositionSentAt = -Infinity;
  private lastBroadcastPosition: Point2D | null = null;
  private pendingPosition: { playerId: string; pos: Point2D; roomId?: RoomId; moving: boolean } | null = null;
  private positionTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly client: SupabaseClient) {}

  connect(handlers: RealtimeStateHandlers, localPlayer?: LocalRealtimePlayer): void {
    this.handlers = handlers;
    this.localPlayer = localPlayer;
    this.channel = this.client.channel('nu-connect-campus', {
      config: { presence: { key: localPlayer?.playerId ?? crypto.randomUUID() }, broadcast: { ack: false, self: false } },
    });
    const channel = this.channel;
    channel.on('presence', { event: 'sync' }, () => this.syncPresence());
    channel.on('presence', { event: 'join' }, () => this.syncPresence());
    channel.on('presence', { event: 'leave' }, () => this.syncPresence());
    channel.on('broadcast', { event: 'position' }, ({ payload }) => this.receivePosition(payload));
    channel.on('broadcast', { event: 'chat' }, ({ payload }) => this.receiveChat(payload));
    channel.on('broadcast', { event: 'room_switch' }, ({ payload }) => this.receiveRoomSwitch(payload));
    channel.on('broadcast', { event: 'reaction' }, ({ payload }) => this.receiveReaction(payload));
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED' && this.localPlayer) void channel.track(this.localPlayer);
    });
  }

  disconnect(): void {
    if (this.positionTimer) clearTimeout(this.positionTimer);
    this.positionTimer = null;
    this.pendingPosition = null;
    const channel = this.channel;
    this.channel = null;
    this.handlers = null;
    this.players.clear();
    if (channel) void this.client.removeChannel(channel);
  }

  setLocalPlayer(player: LocalRealtimePlayer): void {
    const clean = cleanPlayer(player);
    if (!clean) return;
    this.localPlayer = clean;
    if (this.channel) void this.channel.track(clean);
  }

  private send(event: string, payload: unknown): void {
    if (!this.channel) return;
    void this.channel.send({ type: 'broadcast', event, payload });
  }

  private syncPresence(): void {
    const next = new Map<string, RealtimePlayer>();
    const states = this.channel?.presenceState<RealtimePlayer>() ?? {};
    for (const [key, entries] of Object.entries(states)) {
      const candidate = [...entries].reverse().map(cleanPlayer).find((item): item is RealtimePlayer => Boolean(item));
      if (candidate && candidate.playerId !== this.localPlayer?.playerId) next.set(candidate.playerId || key, candidate);
    }
    this.players = next;
    this.handlers?.onPlayersChange?.([...next.values()]);
  }

  private receivePosition(payload: unknown): void {
    const player = cleanPlayer(payload);
    if (!player || player.playerId === this.localPlayer?.playerId) return;
    this.players.set(player.playerId, player);
    this.handlers?.onPlayerPosition(player.playerId, player.pos);
    this.handlers?.onPlayersChange?.([...this.players.values()]);
  }

  private receiveChat(payload: unknown): void {
    if (!payload || typeof payload !== 'object') return;
    const raw = payload as Partial<ChatMessage>;
    if (typeof raw.id !== 'string' || typeof raw.senderId !== 'string' || typeof raw.senderName !== 'string' || typeof raw.text !== 'string' || typeof raw.timestamp !== 'number' || typeof raw.roomId !== 'string') return;
    this.handlers?.onChatMessage({ ...raw, id: raw.id.slice(0, 100), senderName: raw.senderName.slice(0, 80), text: raw.text.slice(0, 500), isMock: false } as ChatMessage);
  }

  private receiveRoomSwitch(payload: unknown): void {
    if (!payload || typeof payload !== 'object') return;
    const event = payload as { senderName?: unknown; roomId?: unknown };
    if (typeof event.senderName === 'string' && typeof event.roomId === 'string') this.handlers?.onRemoteRoomChange?.(event.senderName.slice(0, 80), event.roomId);
  }

  private receiveReaction(payload: unknown): void {
    if (!payload || typeof payload !== 'object') return;
    const event = payload as { actorId?: unknown; emoji?: unknown };
    if (typeof event.actorId === 'string' && typeof event.emoji === 'string') this.handlers?.onRemoteReaction?.(event.actorId, event.emoji.slice(0, 8));
  }

  sendChatMessage(senderId: string, senderName: string, text: string, roomId?: RoomId): void {
    const trimmed = text.trim().slice(0, 500);
    if (!trimmed || !roomId || !this.handlers) return;
    const message: ChatMessage = { id: crypto.randomUUID(), senderId, senderName: senderName.slice(0, 80), text: trimmed, timestamp: Date.now(), isMock: false, roomId };
    this.handlers.onChatMessage(message);
    this.send('chat', message);
  }

  broadcastPosition(playerId: string, pos: Point2D, roomId?: RoomId, moving = false): void {
    if (!validPoint(pos)) return;
    const local = this.localPlayer;
    if (!local) return;
    this.localPlayer = { ...local, playerId, pos: { ...pos }, roomId: roomId ?? local.roomId, moving, updatedAt: Date.now() };
    const delta = this.lastBroadcastPosition ? Math.hypot(pos.x - this.lastBroadcastPosition.x, pos.y - this.lastBroadcastPosition.y) : Infinity;
    const stateChanged = moving !== local.moving || (roomId !== undefined && roomId !== local.roomId);
    if (delta < POSITION_MIN_DELTA && !stateChanged) return;
    this.pendingPosition = { playerId, pos: { ...pos }, roomId, moving };
    const wait = Math.max(0, POSITION_THROTTLE_MS - (Date.now() - this.lastPositionSentAt));
    if (wait === 0) this.flushPosition();
    else if (!this.positionTimer) this.positionTimer = setTimeout(() => this.flushPosition(), wait);
  }

  private flushPosition(): void {
    if (this.positionTimer) clearTimeout(this.positionTimer);
    this.positionTimer = null;
    const pending = this.pendingPosition;
    const player = this.localPlayer;
    if (!pending || !player) return;
    this.pendingPosition = null;
    const payload: RealtimePlayer = { ...player, playerId: pending.playerId, pos: pending.pos, roomId: pending.roomId ?? player.roomId, moving: pending.moving, updatedAt: Date.now() };
    this.lastPositionSentAt = Date.now();
    this.lastBroadcastPosition = { ...pending.pos };
    this.send('position', payload);
  }

  broadcastRoomSwitch(senderName: string, roomId: RoomId): void {
    if (this.localPlayer) {
      this.localPlayer = { ...this.localPlayer, roomId, updatedAt: Date.now() };
      if (this.channel) void this.channel.track(this.localPlayer);
    }
    this.send('room_switch', { senderName: senderName.slice(0, 80), roomId, playerId: this.localPlayer?.playerId });
  }

  broadcastReaction(actorId: string, emoji: string): void { this.send('reaction', { actorId, emoji: emoji.trim().slice(0, 8) }); }
}

export function createRealtimeAdapter(client: SupabaseClient | null = liveClient): RealtimeAdapter {
  // Vitest must stay deterministic and offline even when a developer has local Supabase env vars.
  return client && import.meta.env.MODE !== 'test' ? new SupabaseRealtimeAdapter(client) : new MockRealtimeAdapter();
}
