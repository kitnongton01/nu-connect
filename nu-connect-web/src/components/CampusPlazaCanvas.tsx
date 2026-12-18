import React, { useCallback, useEffect, useRef } from 'react';
import type {
  AvatarConfig,
  CampusRoom,
  FloatingReaction,
  MapPortalSpec,
  MapPropInteractionType,
  MapPropSpec,
  MapZonesConfig,
  NpcStudent,
  PlayerProfile,
  Point2D,
  RigClipName,
  RoomId,
} from '../types';
import {
  resolveAvailableLayers,
  type LoadedAvatarBundle,
} from '../services/avatarLoader';
import {
  drawRiggedAvatar,
  type LoadedRigBundle,
} from '../services/avatarRig';
import {
  drawFallbackBackground,
  drawFallbackProp,
  type LoadedMapBundle,
} from '../services/mapLoader';
import { soundEffects } from '../services/soundEffects';
import type { RealtimePlayer } from '../services/realtimeAdapter';
import {
  findNearestInteractableProp,
  findNearestPortal,
  findPropInteractionStandPoint,
  resolveWorldCollisions,
} from '../utils/collision';

const AVATAR_WORLD_SCALE = 0.36;
const MOVE_SPEED_PX_PER_SEC = 235;

export interface ActiveSpeechBubble {
  text: string;
  expiresAt: number;
}

export interface ActiveRigEmote {
  clip: RigClipName;
  startedAt: number;
  expiresAt: number;
}

interface CampusPlazaCanvasProps {
  mapBundle: LoadedMapBundle;
  avatarBundle: LoadedAvatarBundle | null;
  rigBundle: LoadedRigBundle | null;
  playerConfig: AvatarConfig;
  playerProfile: PlayerProfile;
  playerMoodTag?: string;
  currentRoom: CampusRoom;
  playerPosition: Point2D;
  remotePlayers: RealtimePlayer[];
  remoteBubbles: Record<string, { text: string; expiresAt: number; roomId: RoomId }>;
  targetPosition: Point2D | null;
  npcs: NpcStudent[];
  blockedNpcIds: string[];
  mutedNpcIds: string[];
  playerBubble: ActiveSpeechBubble | null;
  npcBubbleOverrides: Record<string, ActiveSpeechBubble>;
  playerEmote: ActiveRigEmote | null;
  npcEmotes: Record<string, ActiveRigEmote>;
  activeReactions: FloatingReaction[];
  roomPortals: MapPortalSpec[];
  roomTransitionAt: number;
  showBones: boolean;
  dpadVectorRef: React.MutableRefObject<Point2D>;
  modalOpen: boolean;
  onPositionCommit: (pos: Point2D, moving: boolean, target: Point2D | null) => void;
  onNearbyPropChange: (prop: MapPropSpec | null) => void;
  onNearbyPortalChange: (portal: MapPortalSpec | null) => void;
  onSetTargetPosition: (target: Point2D | null) => void;
  onInteractProp: (type: MapPropInteractionType) => void;
  onTriggerPortal: (portal: MapPortalSpec) => void;
  onSelectNpc: (npc: NpcStudent) => void;
  onPlayerClipChange?: (clip: RigClipName) => void;
  onCancelEmote?: () => void;
}

type SortableRenderItem =
  | { kind: 'prop'; sortY: number; prop: MapPropSpec }
  | { kind: 'player'; sortY: number; pos: Point2D; moving: boolean; flipped: boolean }
  | { kind: 'npc'; sortY: number; npc: NpcStudent }
  | { kind: 'remote'; sortY: number; player: RealtimePlayer };

interface CachedBubbleLayout {
  lines: string[];
  boxW: number;
  boxH: number;
}

const BUBBLE_FONT = '600 13px "Prompt", "IBM Plex Sans Thai", system-ui, sans-serif';
const NAME_FONT = '700 12px "Prompt", "IBM Plex Sans Thai", system-ui, sans-serif';
const bubbleLayoutCache = new Map<string, CachedBubbleLayout>();
const namePillWidthCache = new Map<string, number>();
const moodPillWidthCache = new Map<string, number>();

function getBubbleLayout(ctx: CanvasRenderingContext2D, text: string): CachedBubbleLayout {
  const cached = bubbleLayoutCache.get(text);
  if (cached) return cached;

  ctx.font = BUBBLE_FONT;
  const maxW = 225;
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxW && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  const textWidth = Math.min(
    maxW,
    Math.max(...lines.map((line) => ctx.measureText(line).width))
  );
  const padX = 12;
  const padY = 8;
  const lineH = 17;
  const layout: CachedBubbleLayout = {
    lines,
    boxW: Math.max(46, textWidth + padX * 2),
    boxH: lines.length * lineH + padY * 2,
  };
  bubbleLayoutCache.set(text, layout);
  return layout;
}

function drawRoundedSpeechBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  accent = '#4A3129'
) {
  ctx.save();
  const layout = getBubbleLayout(ctx, text);
  ctx.font = BUBBLE_FONT;
  const padY = 8;
  const lineH = 17;
  const boxX = x - layout.boxW / 2;
  const boxY = y - layout.boxH;

  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, layout.boxW, layout.boxH, 14);
  ctx.fill();
  ctx.stroke();

  // Tail triangle
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.beginPath();
  ctx.moveTo(x - 6, y - 1);
  ctx.lineTo(x + 6, y - 1);
  ctx.lineTo(x, y + 7);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - 6, y);
  ctx.lineTo(x, y + 7);
  ctx.lineTo(x + 6, y);
  ctx.stroke();

  ctx.fillStyle = '#1E293B';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  layout.lines.forEach((line, idx) => {
    ctx.fillText(line, x, boxY + padY + idx * lineH);
  });
  ctx.restore();
}

function drawNamePill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  name: string,
  subLabel: string,
  isPlayer: boolean
) {
  ctx.save();
  ctx.font = NAME_FONT;
  const label = subLabel ? `${name} · ${subLabel}` : name;
  let pillW = namePillWidthCache.get(label);
  if (pillW === undefined) {
    pillW = ctx.measureText(label).width + 18;
    namePillWidthCache.set(label, pillW);
  }
  const pillH = 22;
  const pillX = x - pillW / 2;
  const pillY = y;

  ctx.fillStyle = isPlayer ? 'rgba(232, 111, 31, 0.94)' : 'rgba(255, 255, 255, 0.92)';
  ctx.strokeStyle = isPlayer ? '#9A4109' : '#CBD5E1';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(pillX, pillY, pillW, pillH, 999);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = isPlayer ? '#FFFFFF' : '#1E293B';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, pillY + pillH / 2 + 0.5);
  ctx.restore();
}

function validRenderPoint(pos: Point2D, width: number, height: number): boolean {
  return Number.isFinite(pos.x) && Number.isFinite(pos.y) && pos.x >= 0 && pos.y >= 0 && pos.x <= width && pos.y <= height;
}

function hashPlayerSeed(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return Math.abs(hash % 10000) / 1000;
}

function drawFloatingReaction(
  ctx: CanvasRenderingContext2D,
  anchorX: number,
  anchorY: number,
  reaction: FloatingReaction,
  nowMs: number,
  hasBubbleAbove: boolean
): void {
  const duration = Math.max(1, reaction.expiresAt - reaction.startedAt);
  const ageMs = nowMs - reaction.startedAt;
  if (ageMs < 0 || ageMs >= duration) return;

  const p = ageMs / duration;
  const ageSec = ageMs / 1000;

  // Spring scale pop (peaks at 1.24 then settles to 1.0)
  let popScale = 1;
  if (p < 0.14) {
    popScale = 0.35 + (p / 0.14) * 0.89;
  } else if (p < 0.28) {
    popScale = 1.24 - ((p - 0.14) / 0.14) * 0.24;
  }

  // Alpha fade out in final 22%
  const alpha = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;

  // Float upward above head/speech bubble with gentle sine sway
  const baseHeadY = hasBubbleAbove ? anchorY - 196 : anchorY - 150;
  const x = anchorX + Math.sin(ageSec * 5.2) * 9;
  const y = baseHeadY - p * 48;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.scale(popScale, popScale);

  // Clean circular badge (no shadowBlur for 60 FPS)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.strokeStyle = '#FB923C';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Tiny twinkling sparkles
  const twinkle = 0.65 + 0.35 * Math.sin(ageSec * 12);
  ctx.fillStyle = `rgba(245, 158, 11, ${twinkle})`;
  ctx.beginPath();
  ctx.arc(-18, -14, 2.6, 0, Math.PI * 2);
  ctx.arc(19, -11, 2.2, 0, Math.PI * 2);
  ctx.arc(15, 15, 2.0, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = '20px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(reaction.emoji, 0, 1.5);
  ctx.restore();
}

function getNpcRoomPosition(npc: NpcStudent, roomId: RoomId): Point2D {
  return npc.roomPositions?.[roomId] ?? npc.position;
}

const portalPillWidthCache = new Map<string, number>();

function drawMapPortal(
  ctx: CanvasRenderingContext2D,
  portal: MapPortalSpec,
  isNearby: boolean,
  elapsedSec: number
): void {
  const pulse = 0.85 + 0.15 * Math.sin(elapsedSec * 4.2);
  const isClub = portal.targetRoomId === 'boardgame_club';
  const strokeColor = isClub ? '#4F46E5' : '#0D9488';
  const fillColor = isClub ? 'rgba(99, 102, 241, 0.18)' : 'rgba(13, 148, 136, 0.18)';

  ctx.save();
  // Ground portal ring
  ctx.fillStyle = isNearby ? (isClub ? 'rgba(99, 102, 241, 0.30)' : 'rgba(13, 148, 136, 0.30)') : fillColor;
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = isNearby ? 3.5 : 2.5;
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  ctx.ellipse(portal.x, portal.y, 46 * pulse, 25 * pulse, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.setLineDash([]);

  // Floating directional sign pill
  const arrowMap: Record<MapPortalSpec['directionIcon'], string> = {
    up: '↑',
    down: '↓',
    left: '←',
    right: '→',
    door: '🚪',
  };
  const labelText = `${arrowMap[portal.directionIcon]} ${portal.label}`;
  ctx.font = '700 12px "Prompt", "IBM Plex Sans Thai", system-ui, sans-serif';
  let pillW = portalPillWidthCache.get(labelText);
  if (pillW === undefined) {
    pillW = ctx.measureText(labelText).width + 20;
    portalPillWidthCache.set(labelText, pillW);
  }
  const pillH = 26;
  const hoverOffset = Math.sin(elapsedSec * 3.2) * 3;
  const boxX = portal.x - pillW / 2;
  const boxY = portal.y - 44 + hoverOffset;

  ctx.fillStyle = isNearby ? strokeColor : 'rgba(255, 255, 255, 0.96)';
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, pillW, pillH, 999);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = isNearby ? '#FFFFFF' : '#0F172A';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(labelText, portal.x, boxY + pillH / 2 + 0.5);
  ctx.restore();
}

export const CampusPlazaCanvas: React.FC<CampusPlazaCanvasProps> = React.memo(({
  mapBundle,
  avatarBundle,
  rigBundle,
  playerConfig,
  playerProfile,
  playerMoodTag = '',
  currentRoom,
  playerPosition,
  remotePlayers,
  remoteBubbles,
  targetPosition,
  npcs,
  blockedNpcIds,
  mutedNpcIds,
  playerBubble,
  npcBubbleOverrides,
  playerEmote,
  npcEmotes,
  activeReactions,
  roomPortals,
  roomTransitionAt,
  showBones,
  dpadVectorRef,
  modalOpen,
  onPositionCommit,
  onNearbyPropChange,
  onNearbyPortalChange,
  onSetTargetPosition,
  onInteractProp,
  onTriggerPortal,
  onSelectNpc,
  onPlayerClipChange,
  onCancelEmote,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const viewportRef = useRef<{ width: number; height: number; dpr: number }>({
    width: 1280,
    height: 800,
    dpr: 1,
  });

  const posRef = useRef<Point2D>({ ...playerPosition });
  const targetRef = useRef<Point2D | null>(targetPosition ? { ...targetPosition } : null);
  const facingFlipRef = useRef<boolean>(playerConfig.flipped);
  const keysPressedRef = useRef<Set<string>>(new Set());
  const cameraRef = useRef<{ x: number; y: number; zoom: number; initialized: boolean }>({
    x: 0,
    y: 0,
    zoom: 1,
    initialized: false,
  });
  const pendingPropActionRef = useRef<MapPropSpec | null>(null);
  const pendingPortalActionRef = useRef<MapPortalSpec | null>(null);
  const lastNearbyRef = useRef<MapPropSpec | null>(null);
  const lastNearbyPortalRef = useRef<MapPortalSpec | null>(null);
  const lastCommitTsRef = useRef<number>(0);
  const wasMovingRef = useRef<boolean>(false);
  const rippleRef = useRef<{ x: number; y: number; bornAt: number } | null>(null);
  const dustParticlesRef = useRef<Array<{ x: number; y: number; bornAt: number; r: number }>>([]);
  const lastDustAtRef = useRef<number>(0);
  const lastReportedClipRef = useRef<RigClipName>('idle');
  const sceneDirtyRef = useRef<boolean>(true);
  const lastLinePhaseRef = useRef<number>(-1);
  const hadPlayerBubbleRef = useRef<boolean>(false);
  const hadNpcOverrideRef = useRef<boolean>(false);
  const npcResolvedConfigCacheRef = useRef<{
    catalogVersion: string;
    layerCount: number;
    configs: Map<string, AvatarConfig>;
  }>({ catalogVersion: '', layerCount: 0, configs: new Map() });

  const latestPropsRef = useRef({
    mapBundle,
    avatarBundle,
    rigBundle,
    playerConfig,
    playerProfile,
    playerMoodTag,
    currentRoom,
    remotePlayers,
    remoteBubbles,
    npcs,
    blockedNpcIds,
    mutedNpcIds,
    playerBubble,
    npcBubbleOverrides,
    playerEmote,
    npcEmotes,
    activeReactions,
    roomPortals,
    roomTransitionAt,
    showBones,
    onPositionCommit,
    onNearbyPropChange,
    onNearbyPortalChange,
    onSetTargetPosition,
    onInteractProp,
    onTriggerPortal,
    onSelectNpc,
    onPlayerClipChange,
    onCancelEmote,
  });

  latestPropsRef.current = {
    mapBundle,
    avatarBundle,
    rigBundle,
    playerConfig,
    playerProfile,
    playerMoodTag,
    currentRoom,
    remotePlayers,
    remoteBubbles,
    npcs,
    blockedNpcIds,
    mutedNpcIds,
    playerBubble,
    npcBubbleOverrides,
    playerEmote,
    npcEmotes,
    activeReactions,
    roomPortals,
    roomTransitionAt,
    showBones,
    onPositionCommit,
    onNearbyPropChange,
    onNearbyPortalChange,
    onSetTargetPosition,
    onInteractProp,
    onTriggerPortal,
    onSelectNpc,
    onPlayerClipChange,
    onCancelEmote,
  };

  const renderScene = useCallback((now: number, isMoving: boolean) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width: viewW, height: viewH, dpr } = viewportRef.current;
    const targetCanvasW = Math.floor(viewW * dpr);
    const targetCanvasH = Math.floor(viewH * dpr);
    if (canvas.width !== targetCanvasW || canvas.height !== targetCanvasH) {
      canvas.width = targetCanvasW;
      canvas.height = targetCanvasH;
    }

    const {
      mapBundle: mb,
      avatarBundle: ab,
      rigBundle: rb,
      playerConfig: pCfg,
      playerProfile: pProf,
      currentRoom: room,
      remotePlayers: remoteList,
      remoteBubbles: remoteBubbleMap,
      npcs: npcList,
      blockedNpcIds: blockedIds,
      mutedNpcIds: mutedIds,
      playerBubble: pBubble,
      npcBubbleOverrides: npcOverrides,
      playerEmote: pEmote,
      npcEmotes: nEmotes,
      activeReactions: reactions,
      roomPortals: portals,
      roomTransitionAt: transitionAt,
      showBones: showSkeleton,
      onPlayerClipChange: notifyClip,
    } = latestPropsRef.current;

    if (ab) {
      const cache = npcResolvedConfigCacheRef.current;
      if (
        cache.catalogVersion !== ab.catalog.version ||
        cache.layerCount !== ab.catalog.layers.length
      ) {
        cache.catalogVersion = ab.catalog.version;
        cache.layerCount = ab.catalog.layers.length;
        cache.configs.clear();
        for (const npc of npcList) {
          cache.configs.set(npc.id, {
            ...npc.avatar,
            enabledLayerIds: resolveAvailableLayers(
              npc.preferredLayers,
              npc.avatar.enabledLayerIds,
              ab.catalog
            ),
          });
        }
      }
    }

    const config: MapZonesConfig = mb.config;
    const worldW = config.world.width;
    const worldH = config.world.height;
    const cam = cameraRef.current;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, viewW, viewH);

    ctx.save();
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.x, -cam.y);

    if (mb.backgroundImage) {
      ctx.drawImage(mb.backgroundImage, 0, 0, worldW, worldH);
    } else {
      drawFallbackBackground(ctx, config, room.templateId);
    }

    if (room.ambientOverlay && room.templateId !== 'nu_plaza') {
      ctx.fillStyle = room.ambientOverlay;
      ctx.fillRect(0, 0, worldW, worldH);
    }

    // Draw In-World Map Portals
    const elapsedSec = now / 1000;
    const nearbyPortal = lastNearbyPortalRef.current;
    for (const portal of portals) {
      drawMapPortal(ctx, portal, nearbyPortal?.id === portal.id, elapsedSec);
    }

    // Highlight active nearby interaction zone ring on the ground
    const nearby = lastNearbyRef.current;
    if (nearby && nearby.interaction) {
      ctx.save();
      ctx.strokeStyle = 'rgba(232, 111, 31, 0.55)';
      ctx.fillStyle = 'rgba(232, 111, 31, 0.08)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.ellipse(
        nearby.x,
        nearby.y + 8,
        nearby.interaction.radius * 0.72,
        nearby.interaction.radius * 0.42,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Tap / Click target ripple
    if (rippleRef.current) {
      const age = (now - rippleRef.current.bornAt) / 1000;
      if (age < 0.75) {
        ctx.save();
        ctx.strokeStyle = `rgba(232, 111, 31, ${1 - age / 0.75})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(
          rippleRef.current.x,
          rippleRef.current.y,
          14 + age * 28,
          8 + age * 16,
          0,
          0,
          Math.PI * 2
        );
        ctx.stroke();
        ctx.restore();
      } else {
        rippleRef.current = null;
      }
    }

    // Footstep dust puffs when walking
    if (isMoving && now - lastDustAtRef.current > 150) {
      lastDustAtRef.current = now;
      dustParticlesRef.current.push({
        x: posRef.current.x + (Math.random() - 0.5) * 14,
        y: posRef.current.y + 4,
        bornAt: now,
        r: 4 + Math.random() * 3,
      });
      if (dustParticlesRef.current.length > 10) {
        dustParticlesRef.current.shift();
      }
    }
    if (dustParticlesRef.current.length > 0) {
      const alive: typeof dustParticlesRef.current = [];
      ctx.save();
      for (const puff of dustParticlesRef.current) {
        const age = (now - puff.bornAt) / 1000;
        if (age < 0.42) {
          alive.push(puff);
          const alpha = (1 - age / 0.42) * 0.45;
          ctx.fillStyle = `rgba(245, 222, 195, ${alpha})`;
          ctx.beginPath();
          ctx.arc(puff.x, puff.y - age * 14, puff.r + age * 9, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
      dustParticlesRef.current = alive;
    }

    // Y-Sort Props, Player, and visible NPCs
    const blockedSet = new Set(blockedIds);
    const visibleNpcs = npcList.filter((n) => !blockedSet.has(n.id));
    const nowMs = Date.now();

    let playerClip: RigClipName = pCfg.walkBounce ? 'walk' : 'idle';
    let playerTimeSec = now / 1000;
    let playerLoop = true;
    if (isMoving) {
      playerClip = 'walk';
    } else if (pEmote && pEmote.expiresAt > nowMs) {
      playerClip = pEmote.clip;
      playerTimeSec = (nowMs - pEmote.startedAt) / 1000;
      playerLoop = false;
    }

    if (playerClip !== lastReportedClipRef.current) {
      lastReportedClipRef.current = playerClip;
      notifyClip?.(playerClip);
    }

    const npcIndexMap = new Map(npcList.map((n, idx) => [n.id, idx]));

    const items: SortableRenderItem[] = [
      ...config.props.map((prop) => ({
        kind: 'prop' as const,
        sortY: prop.y,
        prop,
      })),
      {
        kind: 'player',
        sortY: posRef.current.y,
        pos: posRef.current,
        moving: isMoving,
        flipped: facingFlipRef.current,
      },
      ...visibleNpcs.map((npc) => {
        const npcPos = getNpcRoomPosition(npc, room.templateId);
        return {
          kind: 'npc' as const,
          sortY: npcPos.y,
          npc,
        };
      }),
      ...remoteList.filter(player => player.roomId === room.id && validRenderPoint(player.pos, worldW, worldH)).map(player => ({
        kind: 'remote' as const,
        sortY: player.pos.y,
        player,
      })),
    ];

    items.sort((a, b) => a.sortY - b.sortY);

    for (const item of items) {
      if (item.kind === 'prop') {
        const prop = item.prop;
        const img = mb.propImages.get(prop.id);
        const drawX = prop.x - prop.width * prop.anchor.x;
        const drawY = prop.y - prop.height * prop.anchor.y;
        if (img) {
          ctx.drawImage(img, drawX, drawY, prop.width, prop.height);
        } else {
          drawFallbackProp(ctx, prop);
        }
      } else if (item.kind === 'player') {
        if (ab) {
          const { x: ax, y: ay } = ab.catalog.anchor;
          ctx.save();
          ctx.translate(
            item.pos.x - ax * AVATAR_WORLD_SCALE,
            item.pos.y - ay * AVATAR_WORLD_SCALE
          );
          ctx.scale(AVATAR_WORLD_SCALE, AVATAR_WORLD_SCALE);
          drawRiggedAvatar(
            ctx,
            ab,
            rb,
            { ...pCfg, flipped: item.flipped },
            {
              clip: playerClip,
              timeSec: playerTimeSec,
              seed: 0.25,
              showBones: showSkeleton,
              loopOneShot: playerLoop,
              qualityScale: 0.5,
            }
          );
          ctx.restore();
        }
      } else if (item.kind === 'npc') {
        const npc = item.npc;
        const npcPos = getNpcRoomPosition(npc, room.templateId);
        if (ab) {
          const npcCfg =
            npcResolvedConfigCacheRef.current.configs.get(npc.id) ?? npc.avatar;
          const { x: ax, y: ay } = ab.catalog.anchor;
          const npcIdx = npcIndexMap.get(npc.id) ?? 0;
          const activeNpcEmote = nEmotes[npc.id];
          let npcClip: RigClipName = npcCfg.walkBounce ? 'walk' : 'idle';
          let npcTimeSec = elapsedSec;
          let npcLoop = true;
          if (activeNpcEmote && activeNpcEmote.expiresAt > nowMs) {
            npcClip = activeNpcEmote.clip;
            npcTimeSec = (nowMs - activeNpcEmote.startedAt) / 1000;
            npcLoop = false;
          }

          ctx.save();
          ctx.translate(
            npcPos.x - ax * AVATAR_WORLD_SCALE,
            npcPos.y - ay * AVATAR_WORLD_SCALE
          );
          ctx.scale(AVATAR_WORLD_SCALE, AVATAR_WORLD_SCALE);
          drawRiggedAvatar(ctx, ab, rb, npcCfg, {
            clip: npcClip,
            timeSec: npcTimeSec,
            seed: npcIdx * 1.73 + 0.5,
            showBones: showSkeleton,
            loopOneShot: npcLoop,
            qualityScale: 0.5,
          });
          ctx.restore();
        }
      } else if (ab) {
        const remote = item.player;
        const remoteCfg: AvatarConfig = {
          ...remote.avatarConfig,
          enabledLayerIds: resolveAvailableLayers(remote.avatarConfig.enabledLayerIds, remote.avatarConfig.enabledLayerIds, ab.catalog),
        };
        const { x: ax, y: ay } = ab.catalog.anchor;
        ctx.save();
        ctx.translate(remote.pos.x - ax * AVATAR_WORLD_SCALE, remote.pos.y - ay * AVATAR_WORLD_SCALE);
        ctx.scale(AVATAR_WORLD_SCALE, AVATAR_WORLD_SCALE);
        drawRiggedAvatar(ctx, ab, rb, remoteCfg, {
          clip: remote.moving ? 'walk' : 'idle', timeSec: elapsedSec,
          seed: hashPlayerSeed(remote.playerId), showBones: false, loopOneShot: true, qualityScale: 0.5,
        });
        ctx.restore();
      }
    }

    // Nameplates & Speech Bubbles above sprites
    const mutedSet = new Set(mutedIds);
    const linePhase = Math.floor(elapsedSec / 6);
    lastLinePhaseRef.current = linePhase;
    let anyActiveNpcOverride = false;

    for (const npc of visibleNpcs) {
      const npcPos = getNpcRoomPosition(npc, room.templateId);
      drawNamePill(
        ctx,
        npcPos.x,
        npcPos.y + 12,
        npc.nickname,
        npc.faculty.replace('คณะ', ''),
        false
      );
      if (!mutedSet.has(npc.id)) {
        const override = npcOverrides[npc.id];
        if (override && override.expiresAt > nowMs) {
          anyActiveNpcOverride = true;
          drawRoundedSpeechBubble(ctx, npcPos.x, npcPos.y - 134, override.text, '#0D9488');
        } else {
          const roomLines = npc.roomSpeechLines?.[room.templateId];
          const activeLines = roomLines && roomLines.length > 0 ? roomLines : npc.speechLines;
          if (activeLines.length > 0) {
            const line = activeLines[linePhase % activeLines.length];
            drawRoundedSpeechBubble(ctx, npcPos.x, npcPos.y - 134, line, '#4A3129');
          }
        }
      }
    }
    for (const remote of remoteList) {
      if (remote.roomId !== room.id || !validRenderPoint(remote.pos, worldW, worldH)) continue;
      drawNamePill(ctx, remote.pos.x, remote.pos.y + 12, remote.nickname, 'ออนไลน์', false);
      const bubble = remoteBubbleMap[remote.playerId];
      if (bubble && bubble.roomId === room.id && bubble.expiresAt > nowMs) {
        drawRoundedSpeechBubble(ctx, remote.pos.x, remote.pos.y - 136, bubble.text, '#D26488');
      }
    }
    hadNpcOverrideRef.current = anyActiveNpcOverride;

    const activeMood = latestPropsRef.current.playerMoodTag.trim();
    if (activeMood) {
      ctx.save();
      ctx.font = '700 11px "Prompt", "IBM Plex Sans Thai", system-ui, sans-serif';
      let cachedMoodW = moodPillWidthCache.get(activeMood);
      if (cachedMoodW === undefined) {
        cachedMoodW = Math.min(196, ctx.measureText(activeMood).width + 20);
        moodPillWidthCache.set(activeMood, cachedMoodW);
      }
      const mx = posRef.current.x - cachedMoodW / 2;
      const my = posRef.current.y - 156;
      ctx.fillStyle = 'rgba(240, 253, 250, 0.96)';
      ctx.strokeStyle = '#0D9488';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(mx, my, cachedMoodW, 22, 999);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#115E59';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(activeMood, posRef.current.x, my + 11.5, cachedMoodW - 12);
      ctx.restore();
    }
    drawNamePill(
      ctx,
      posRef.current.x,
      posRef.current.y + 12,
      pProf.nickname,
      pProf.faculty.replace('คณะ', ''),
      true
    );
    const hasBubble = Boolean(pBubble && pBubble.expiresAt > nowMs);
    hadPlayerBubbleRef.current = hasBubble;
    if (hasBubble && pBubble) {
      drawRoundedSpeechBubble(
        ctx,
        posRef.current.x,
        posRef.current.y - (activeMood ? 164 : 136),
        pBubble.text,
        '#E86F1F'
      );
    }

    // Floating Head Reaction Stickers above player & NPCs
    for (const reaction of reactions) {
      if (reaction.expiresAt <= nowMs) continue;
      if (reaction.actorId === 'player') {
        drawFloatingReaction(
          ctx,
          posRef.current.x,
          posRef.current.y,
          reaction,
          nowMs,
          hasBubble
        );
      } else {
        const npc = visibleNpcs.find((n) => n.id === reaction.actorId);
        if (npc) {
          const npcPos = getNpcRoomPosition(npc, room.templateId);
          const npcHasBubble =
            !mutedSet.has(npc.id) &&
            (Boolean(npcOverrides[npc.id] && npcOverrides[npc.id].expiresAt > nowMs) ||
              npc.speechLines.length > 0);
          drawFloatingReaction(
            ctx,
            npcPos.x,
            npcPos.y,
            reaction,
            nowMs,
            npcHasBubble
          );
        } else {
          const remote = remoteList.find(player => player.playerId === reaction.actorId && player.roomId === room.id);
          if (remote && validRenderPoint(remote.pos, worldW, worldH)) {
            const bubble = remoteBubbleMap[remote.playerId];
            drawFloatingReaction(ctx, remote.pos.x, remote.pos.y, reaction, nowMs, Boolean(bubble && bubble.expiresAt > nowMs));
          }
        }
      }
    }

    ctx.restore();

    // Smooth room transition flash (~400ms) in screen coordinates
    if (transitionAt > 0) {
      const fadeAge = nowMs - transitionAt;
      if (fadeAge >= 0 && fadeAge < 420) {
        const alpha = Math.max(0, 1 - fadeAge / 420) * 0.55;
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = `rgba(255, 250, 242, ${alpha})`;
        ctx.fillRect(0, 0, viewW, viewH);
        ctx.restore();
      }
    }

    sceneDirtyRef.current = false;
  }, []);

  const updateCameraImmediate = useCallback(() => {
    const config = latestPropsRef.current.mapBundle.config;
    const worldW = config.world.width;
    const worldH = config.world.height;
    const { width: viewW, height: viewH } = viewportRef.current;
    const zoom =
      viewW < 640
        ? Math.max(0.74, viewH / worldH)
        : Math.max(viewW / worldW, viewH / worldH, 0.84);
    const visibleW = viewW / zoom;
    const visibleH = viewH / zoom;

    let targetCamX = posRef.current.x - visibleW / 2;
    let targetCamY = posRef.current.y - visibleH / 2;
    targetCamX =
      visibleW >= worldW
        ? (worldW - visibleW) / 2
        : Math.max(0, Math.min(worldW - visibleW, targetCamX));
    targetCamY =
      visibleH >= worldH
        ? (worldH - visibleH) / 2
        : Math.max(0, Math.min(worldH - visibleH, targetCamY));

    cameraRef.current = { x: targetCamX, y: targetCamY, zoom, initialized: true };
  }, []);

  // Track container dimensions via ResizeObserver instead of querying getBoundingClientRect every frame
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const updateSize = (w: number, h: number) => {
      const width = Math.max(320, Math.floor(w));
      const height = Math.max(320, Math.floor(h));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const prev = viewportRef.current;
      if (prev.width !== width || prev.height !== height || prev.dpr !== dpr) {
        viewportRef.current = { width, height, dpr };
        updateCameraImmediate();
        sceneDirtyRef.current = true;
        if (modalOpen) {
          renderScene(performance.now(), false);
        }
      }
    };

    const rect = container.getBoundingClientRect();
    updateSize(rect.width, rect.height);

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        updateSize(entry.contentRect.width, entry.contentRect.height);
      }
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [modalOpen, renderScene, updateCameraImmediate]);

  // Sync external teleport / prop / avatar / safety updates and trigger a single redraw if modal is open
  useEffect(() => {
    const dist = Math.hypot(
      playerPosition.x - posRef.current.x,
      playerPosition.y - posRef.current.y
    );
    if (dist > 4) {
      posRef.current = { ...playerPosition };
      const nearby = findNearestInteractableProp(posRef.current, mapBundle.config.props);
      lastNearbyRef.current = nearby;
      const nearbyPortal = findNearestPortal(posRef.current, roomPortals);
      lastNearbyPortalRef.current = nearbyPortal;
      updateCameraImmediate();
    }
    sceneDirtyRef.current = true;
  }, [playerPosition, mapBundle.config.props, roomPortals, updateCameraImmediate]);

  useEffect(() => {
    targetRef.current = targetPosition ? { ...targetPosition } : null;
    sceneDirtyRef.current = true;
  }, [targetPosition]);

  useEffect(() => {
    facingFlipRef.current = playerConfig.flipped;
    sceneDirtyRef.current = true;
  }, [playerConfig.flipped]);

  useEffect(() => {
    lastNearbyRef.current = findNearestInteractableProp(posRef.current, mapBundle.config.props);
    lastNearbyPortalRef.current = findNearestPortal(posRef.current, roomPortals);
    sceneDirtyRef.current = true;
    if (modalOpen) {
      const id = requestAnimationFrame((ts) => renderScene(ts, false));
      return () => cancelAnimationFrame(id);
    }
  }, [
    mapBundle,
    avatarBundle,
    rigBundle,
    playerConfig,
    playerProfile,
    playerMoodTag,
    currentRoom,
    remotePlayers,
    remoteBubbles,
    playerPosition,
    npcs,
    blockedNpcIds,
    mutedNpcIds,
    playerBubble,
    npcBubbleOverrides,
    playerEmote,
    npcEmotes,
    roomPortals,
    showBones,
    modalOpen,
    renderScene,
  ]);

  // Keyboard WASD / Arrow listeners
  useEffect(() => {
    if (modalOpen) {
      keysPressedRef.current.clear();
      dpadVectorRef.current = { x: 0, y: 0 };
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const key = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
        e.preventDefault();
        keysPressedRef.current.add(key);
        targetRef.current = null;
        pendingPropActionRef.current = null;
        pendingPortalActionRef.current = null;
        sceneDirtyRef.current = true;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysPressedRef.current.delete(e.key.toLowerCase());
    };

    const handleBlur = () => keysPressedRef.current.clear();

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [dpadVectorRef, modalOpen]);

  // Main 60fps simulation & render loop — COMPLETELY PAUSED when modalOpen === true
  useEffect(() => {
    if (modalOpen) {
      // Draw once on modal entry if needed, then stop rAF loop so modal UI runs at full 60fps
      if (sceneDirtyRef.current) {
        renderScene(performance.now(), false);
      }
      return;
    }

    let rafId = 0;
    let prevTs = performance.now();
    sceneDirtyRef.current = true;

    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - prevTs) / 1000));
      prevTs = now;

      const {
        mapBundle: mb,
        roomPortals: portals,
        onPositionCommit: commitPos,
        onNearbyPropChange: notifyNearby,
        onNearbyPortalChange: notifyNearbyPortal,
        onSetTargetPosition: setTarget,
        onInteractProp: interactProp,
        onTriggerPortal: triggerPortal,
      } = latestPropsRef.current;

      const config = mb.config;
      const worldW = config.world.width;
      const worldH = config.world.height;

      // 1. Movement input
      let vx = dpadVectorRef.current.x;
      let vy = dpadVectorRef.current.y;

      const keys = keysPressedRef.current;
      if (keys.has('w') || keys.has('arrowup')) vy -= 1;
      if (keys.has('s') || keys.has('arrowdown')) vy += 1;
      if (keys.has('a') || keys.has('arrowleft')) vx -= 1;
      if (keys.has('d') || keys.has('arrowright')) vx += 1;

      let isMoving = false;
      if (Math.hypot(vx, vy) > 0.05) {
        const mag = Math.hypot(vx, vy);
        const nx = vx / mag;
        const ny = vy / mag;
        const candidate = {
          x: posRef.current.x + nx * MOVE_SPEED_PX_PER_SEC * dt,
          y: posRef.current.y + ny * MOVE_SPEED_PX_PER_SEC * dt,
        };
        posRef.current = resolveWorldCollisions(candidate, config);
        if (Math.abs(nx) > 0.15) {
          facingFlipRef.current = nx < 0;
        }
        isMoving = true;
        sceneDirtyRef.current = true;
      } else if (targetRef.current) {
        const dx = targetRef.current.x - posRef.current.x;
        const dy = targetRef.current.y - posRef.current.y;
        const dist = Math.hypot(dx, dy);

        if (dist <= 6) {
          posRef.current = resolveWorldCollisions(targetRef.current, config);
          targetRef.current = null;
          setTarget(null);
          sceneDirtyRef.current = true;
          if (pendingPropActionRef.current?.interaction) {
            const propToOpen = pendingPropActionRef.current;
            pendingPropActionRef.current = null;
            const dProp = Math.hypot(
              posRef.current.x - propToOpen.x,
              posRef.current.y - propToOpen.y
            );
            if (dProp <= (propToOpen.interaction?.radius ?? 0) + 12 && propToOpen.interaction) {
              interactProp(propToOpen.interaction.type);
            }
          }
          if (pendingPortalActionRef.current) {
            const portalToTrigger = pendingPortalActionRef.current;
            pendingPortalActionRef.current = null;
            const dPortal = Math.hypot(
              posRef.current.x - portalToTrigger.x,
              posRef.current.y - portalToTrigger.y
            );
            if (dPortal <= portalToTrigger.radius + 16) {
              triggerPortal(portalToTrigger);
            }
          }
        } else {
          const stepDist = Math.min(dist, MOVE_SPEED_PX_PER_SEC * dt);
          const nx = dx / dist;
          const ny = dy / dist;
          const nextPos = resolveWorldCollisions(
            {
              x: posRef.current.x + nx * stepDist,
              y: posRef.current.y + ny * stepDist,
            },
            config
          );
          const actualStep = Math.hypot(
            nextPos.x - posRef.current.x,
            nextPos.y - posRef.current.y
          );
          posRef.current = nextPos;
          if (Math.abs(nx) > 0.15) {
            facingFlipRef.current = nx < 0;
          }
          if (actualStep < stepDist * 0.2 && dist > 14) {
            targetRef.current = null;
            pendingPropActionRef.current = null;
            pendingPortalActionRef.current = null;
            setTarget(null);
          } else {
            isMoving = true;
          }
          sceneDirtyRef.current = true;
        }
      }

      // Check proximity zone & map portals
      const nearby = findNearestInteractableProp(posRef.current, config.props);
      if ((nearby?.id ?? null) !== (lastNearbyRef.current?.id ?? null)) {
        lastNearbyRef.current = nearby;
        notifyNearby(nearby);
        sceneDirtyRef.current = true;
      }
      const nearbyPortal = findNearestPortal(posRef.current, portals);
      if ((nearbyPortal?.id ?? null) !== (lastNearbyPortalRef.current?.id ?? null)) {
        lastNearbyPortalRef.current = nearbyPortal;
        notifyNearbyPortal(nearbyPortal);
        sceneDirtyRef.current = true;
      }

      // Commit React state smoothly (on transition or throttled while moving)
      if (isMoving) {
        soundEffects.playStep();
        if (latestPropsRef.current.playerEmote) {
          latestPropsRef.current.onCancelEmote?.();
        }
      }
      if (
        isMoving !== wasMovingRef.current ||
        (isMoving && now - lastCommitTsRef.current > 90)
      ) {
        wasMovingRef.current = isMoving;
        lastCommitTsRef.current = now;
        commitPos(
          { x: Math.round(posRef.current.x), y: Math.round(posRef.current.y) },
          isMoving,
          targetRef.current
        );
      }

      // 2. Smooth Camera Follow
      const { width: viewW, height: viewH } = viewportRef.current;
      const zoom =
        viewW < 640
          ? Math.max(0.74, viewH / worldH)
          : Math.max(viewW / worldW, viewH / worldH, 0.84);
      const visibleW = viewW / zoom;
      const visibleH = viewH / zoom;

      let targetCamX = posRef.current.x - visibleW / 2;
      let targetCamY = posRef.current.y - visibleH / 2;

      targetCamX =
        visibleW >= worldW
          ? (worldW - visibleW) / 2
          : Math.max(0, Math.min(worldW - visibleW, targetCamX));
      targetCamY =
        visibleH >= worldH
          ? (worldH - visibleH) / 2
          : Math.max(0, Math.min(worldH - visibleH, targetCamY));

      const cam = cameraRef.current;
      if (!cam.initialized) {
        cam.x = targetCamX;
        cam.y = targetCamY;
        cam.zoom = zoom;
        cam.initialized = true;
      } else {
        if (Math.abs(cam.zoom - zoom) > 0.0005) {
          cam.zoom = zoom;
        }
        const diffX = targetCamX - cam.x;
        const diffY = targetCamY - cam.y;
        if (Math.abs(diffX) > 0.15 || Math.abs(diffY) > 0.15) {
          const lerp = 1 - Math.exp(-8 * dt);
          cam.x += diffX * lerp;
          cam.y += diffY * lerp;
        } else if (cam.x !== targetCamX || cam.y !== targetCamY) {
          cam.x = targetCamX;
          cam.y = targetCamY;
        }
      }

      // 3. On the live Plaza (when modalOpen === false), draw smooth 60 FPS rig idle/walk/emotes
      renderScene(now, isMoving);

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [dpadVectorRef, modalOpen, renderScene]);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const cam = cameraRef.current;
    const wx = sx / cam.zoom + cam.x;
    const wy = sy / cam.zoom + cam.y;

    const {
      blockedNpcIds: blockedIds,
      currentRoom: room,
      npcs: npcList,
      mapBundle: mb,
      roomPortals: portals,
      onSelectNpc: selectNpc,
      onInteractProp: interactProp,
      onTriggerPortal: triggerPortal,
      onSetTargetPosition: setTarget,
    } = latestPropsRef.current;

    // 1. Check click on NPC
    const blockedSet = new Set(blockedIds);
    for (const npc of npcList) {
      if (blockedSet.has(npc.id)) continue;
      const npcPos = getNpcRoomPosition(npc, room.templateId);
      if (
        Math.abs(wx - npcPos.x) <= 38 &&
        wy >= npcPos.y - 135 &&
        wy <= npcPos.y + 22
      ) {
        selectNpc(npc);
        return;
      }
    }

    // 1b. Check click on Map Portal ring or floating sign
    for (const portal of portals) {
      const hitSign = Math.abs(wx - portal.x) <= 95 && wy >= portal.y - 68 && wy <= portal.y + 34;
      if (hitSign) {
        const dist = Math.hypot(posRef.current.x - portal.x, posRef.current.y - portal.y);
        if (dist <= portal.radius) {
          triggerPortal(portal);
          return;
        }
        const stand = resolveWorldCollisions({ x: portal.x, y: portal.y }, mb.config);
        pendingPropActionRef.current = null;
        pendingPortalActionRef.current = portal;
        targetRef.current = stand;
        rippleRef.current = { x: stand.x, y: stand.y, bornAt: performance.now() };
        sceneDirtyRef.current = true;
        setTarget(stand);
        return;
      }
    }

    // 2. Check click on interactive prop
    for (const prop of mb.config.props) {
      if (!prop.interaction) continue;
      const left = prop.x - prop.width * prop.anchor.x;
      const top = prop.y - prop.height * prop.anchor.y;
      if (wx >= left && wx <= left + prop.width && wy >= top && wy <= top + prop.height) {
        const dist = Math.hypot(posRef.current.x - prop.x, posRef.current.y - prop.y);
        if (dist <= prop.interaction.radius) {
          interactProp(prop.interaction.type);
          return;
        }
        const stand = findPropInteractionStandPoint(prop, mb.config);
        pendingPortalActionRef.current = null;
        pendingPropActionRef.current = prop;
        targetRef.current = stand;
        rippleRef.current = { x: stand.x, y: stand.y, bornAt: performance.now() };
        sceneDirtyRef.current = true;
        setTarget(stand);
        return;
      }
    }

    // 3. Walk to clicked ground location (cancel any active emote immediately)
    latestPropsRef.current.onCancelEmote?.();
    const resolvedTarget = resolveWorldCollisions({ x: wx, y: wy }, mb.config);
    pendingPropActionRef.current = null;
    pendingPortalActionRef.current = null;
    targetRef.current = resolvedTarget;
    rippleRef.current = { x: resolvedTarget.x, y: resolvedTarget.y, bornAt: performance.now() };
    sceneDirtyRef.current = true;
    setTarget(resolvedTarget);
  };

  return (
    <div ref={containerRef} className="relative h-full w-full select-none overflow-hidden bg-sky-100">
      <canvas
        ref={canvasRef}
        onPointerDown={handleCanvasPointerDown}
        className="block h-full w-full cursor-pointer touch-none"
        aria-label="ฉาก 2.5D ลานน้ำพุ ม.นเรศวร NU Plaza"
      />
    </div>
  );
});
