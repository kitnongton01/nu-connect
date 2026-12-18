import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  FloatingReaction,
  GeoConsentRecord,
  GeoCoordinates,
  GeoPermissionState,
  GeoScanSource,
  MapPortalSpec,
  MapPropInteractionType,
  MapPropSpec,
  ModalName,
  NpcStudent,
  PlayerProfile,
  Point2D,
  RigClipName,
  RoomId,
  SafetyRecord,
  UnoGameState,
} from './types';
import {
  CAMPUS_ROOMS,
  NU_CAMPUS_ZONES,
  INITIAL_CHAT_MESSAGES,
  MOCK_NPCS,
  QUICK_EMOJIS,
  ROOM_PORTALS,
} from './data/mockCampusData';
import { usePlayer } from './hooks/usePlayer';
import {
  DEFAULT_RIG_BONES,
  loadAvatarRigBundle,
  type LoadedRigBundle,
} from './services/avatarRig';
import {
  FALLBACK_MAP_ZONES,
  FALLBACK_ROOM_MAP_ZONES,
  getCachedMapBundle,
  loadMapBundle,
  type LoadedMapBundle,
} from './services/mapLoader';
import type { RealtimeAdapter } from './services/realtimeAdapter';
import { useRoomChat } from './hooks/useRoomChat';
import { soundEffects } from './services/soundEffects';
import {
  DEFAULT_GEO_CONSENT,
  NU_CAMPUS_CENTER,
  buildNearbyMockStudents,
  clearGeoConsent,
  queryGeoPermissionState,
  readGeoConsent,
  requestCurrentPosition,
  startWatchingPosition,
  stopWatchingPosition,
  writeGeoConsent,
} from './services/geolocationService';
import {
  findNearestInteractableProp,
  findNearestPortal,
  resolveWorldCollisions,
} from './utils/collision';
import { rankRoomsByInterests } from './utils/roomMatching';
import { createInitialUnoState } from './utils/unoEngine';
import {
  CampusPlazaCanvas,
  type ActiveRigEmote,
  type ActiveSpeechBubble,
} from './components/CampusPlazaCanvas';
import { PlazaHud } from './components/PlazaHud';
import { OnboardingModal } from './components/modals/OnboardingModal';
import { NpcProfileModal } from './components/modals/NpcProfileModal';
import { RoomSwitcherModal } from './components/modals/RoomSwitcherModal';
import { WardrobeModal } from './components/modals/WardrobeModal';
import { QuickMatchModal } from './components/modals/QuickMatchModal';
import { UnoPartyModal } from './components/modals/UnoPartyModal';
import { CafeCouponModal } from './components/modals/CafeCouponModal';
import { SafetyModal } from './components/modals/SafetyModal';
import { NearbyScanModal } from './components/modals/NearbyScanModal';
import { DiscoveryProfileModal } from './components/modals/DiscoveryProfileModal';

const GameHub = lazy(() => import('./games/GameHub').then(m => ({ default: m.GameHub })));
const ActivityHub = lazy(() => import('./activities/ActivityHub').then(m => ({ default: m.ActivityHub })));
const Online = lazy(() => import('./Online'));

const INITIAL_MAP_BUNDLE: LoadedMapBundle = {
  roomId: 'nu_plaza',
  config: FALLBACK_MAP_ZONES,
  backgroundImage: null,
  propImages: new Map(),
  stats: {
    configLoaded: false,
    backgroundLoaded: false,
    propsLoaded: 0,
    propsTotal: FALLBACK_MAP_ZONES.props.length,
    usingFallback: true,
  },
};

export function App() {
  const [rigBundle, setRigBundle] = useState<LoadedRigBundle | null>(null);
  const [mapBundle, setMapBundle] = useState<LoadedMapBundle>(INITIAL_MAP_BUNDLE);
  const [showBones, setShowBones] = useState<boolean>(false);

  const [rooms, setRooms] = useState<typeof CAMPUS_ROOMS>(() => {
    try { const saved=JSON.parse(localStorage.getItem('nu_connect_custom_rooms_v1')||'[]'); return [...CAMPUS_ROOMS,...(Array.isArray(saved)?saved.filter((r:any)=>r?.isCustom&&(!r.expiresAt||r.expiresAt>Date.now())):[])]; } catch { return CAMPUS_ROOMS; }
  });
  const roomsRef=useRef(rooms); roomsRef.current=rooms;
  const [playerMoodTag,setPlayerMoodTag]=useState<string>('');
  const playerMoodTagRef=useRef(playerMoodTag); playerMoodTagRef.current=playerMoodTag;
  const [currentRoomId, setCurrentRoomId] = useState<RoomId>('nu_plaza');
  const [unlockedRoomIds, setUnlockedRoomIds] = useState<RoomId[]>([
    'nu_plaza',
    'library_study',
    'thapho_cafe',
  ]);
  const [roomTransitionAt, setRoomTransitionAt] = useState<number>(0);
  const [roomTransitionBanner, setRoomTransitionBanner] = useState<string | null>(null);

  const [playerPosition, setPlayerPosition] = useState<Point2D>(
    FALLBACK_MAP_ZONES.spawn
  );
  const [targetPosition, setTargetPosition] = useState<Point2D | null>(null);
  const [isMoving, setIsMoving] = useState(false);
  const [nearbyProp, setNearbyProp] = useState<MapPropSpec | null>(null);
  const [nearbyPortal, setNearbyPortal] = useState<MapPortalSpec | null>(null);

  const [activeModal, setActiveModal] = useState<ModalName>(null);
  const [selectedNpc, setSelectedNpc] = useState<NpcStudent>(MOCK_NPCS[0]);
  const [safetyTargetNpc, setSafetyTargetNpc] = useState<NpcStudent | null>(null);
  const [playerBubble, setPlayerBubble] = useState<ActiveSpeechBubble | null>(null);
  const [npcBubbleOverrides, setNpcBubbleOverrides] = useState<
    Record<string, ActiveSpeechBubble>
  >({});
  const [playerEmote, setPlayerEmote] = useState<ActiveRigEmote | null>(null);
  const [npcEmotes, setNpcEmotes] = useState<Record<string, ActiveRigEmote>>({});
  const [activeReactions, setActiveReactions] = useState<FloatingReaction[]>([]);
  const [audioMuted, setAudioMuted] = useState<boolean>(() => soundEffects.isMuted());
  const [claimedCouponIds, setClaimedCouponIds] = useState<string[]>([]);
  const [safetyRecord, setSafetyRecord] = useState<SafetyRecord>({
    blockedNpcIds: [],
    mutedNpcIds: [],
    reports: [],
  });
  const [unoState, setUnoState] = useState<UnoGameState>(() => createInitialUnoState());

  // Geolocation & Nearby Radar State (NEVER calls navigator.geolocation before user consent)
  const [geoConsent, setGeoConsent] = useState<GeoConsentRecord>(() => readGeoConsent());
  const [demoCampusActive, setDemoCampusActive] = useState<boolean>(false);
  const [geoPermissionState, setGeoPermissionState] = useState<GeoPermissionState>('prompt');
  const [geoScanSource, setGeoScanSource] = useState<GeoScanSource>('gps');
  const [geoCoords, setGeoCoords] = useState<GeoCoordinates | null>(null);
  const [geoLastErrorCode, setGeoLastErrorCode] = useState<number | null>(null);
  const [geoIsScanning, setGeoIsScanning] = useState<boolean>(false);
  const [geoWatching, setGeoWatching] = useState<boolean>(false);
  const [geoRadiusMeters, setGeoRadiusMeters] = useState<number>(500);
  const [geoOnlyMatching, setGeoOnlyMatching] = useState<boolean>(false);

  const dpadVectorRef = useRef<Point2D>({ x: 0, y: 0 });
  const geoWatchIdRef = useRef<number | null>(null);
  const currentRoomIdRef = useRef<RoomId>(currentRoomId);
  currentRoomIdRef.current = currentRoomId;
  const realtimeRef = useRef<RealtimeAdapter | null>(null);
  const realtimePlayerIdRef = useRef('');
  if (!realtimePlayerIdRef.current) {
    try {
      realtimePlayerIdRef.current = sessionStorage.getItem('nu_connect_realtime_player_id') || crypto.randomUUID();
      sessionStorage.setItem('nu_connect_realtime_player_id', realtimePlayerIdRef.current);
    } catch { realtimePlayerIdRef.current = `player_${Math.random().toString(36).slice(2, 12)}`; }
  }
  const bubbleTimerRef = useRef<number | null>(null);
  const emoteTimerRef = useRef<number | null>(null);
  const roomBannerTimerRef = useRef<number | null>(null);
  const reactionTimersRef = useRef<number[]>([]);
  const activeRigClipRef = useRef<RigClipName>('idle');

  const showPlayerSpeech = useCallback((text: string) => {
    setPlayerBubble({ text, expiresAt: Date.now() + 4500 });
    if (bubbleTimerRef.current !== null) window.clearTimeout(bubbleTimerRef.current);
    bubbleTimerRef.current = window.setTimeout(() => setPlayerBubble(null), 4500);
  }, []);

  const {
    playerConfig, setPlayerConfig, avatarBundle, playerProfile, onboardingOpen,
    handleSelectAvatarPreset, handleCompleteOnboarding, resetOnboarding, updatePlayerProfile,
  } = usePlayer(showPlayerSpeech);

  const spawnReaction = useCallback(
    (emoji: string, actorId = 'player', broadcast = true, playSfx = true) => {
      const cleanEmoji = emoji.trim();
      if (!cleanEmoji) return;
      const now = Date.now();
      const id = `rxn_${now}_${Math.random().toString(36).slice(2, 6)}`;
      const reaction: FloatingReaction = {
        id,
        actorId,
        emoji: cleanEmoji,
        startedAt: now,
        expiresAt: now + 2200,
      };
      setActiveReactions((prev) => [
        ...prev.filter((item) => item.expiresAt > now).slice(-14),
        reaction,
      ]);
      if (playSfx) {
        soundEffects.playReaction();
      }
      if (broadcast && actorId === 'player') {
        realtimeRef.current?.broadcastReaction(realtimePlayerIdRef.current, cleanEmoji);
      }
      const timerId = window.setTimeout(() => {
        setActiveReactions((prev) => prev.filter((item) => item.id !== id));
        reactionTimersRef.current = reactionTimersRef.current.filter((t) => t !== timerId);
      }, 2280);
      reactionTimersRef.current.push(timerId);
    },
    []
  );

  const { chatMessages, appendMessage, remotePlayers, remoteBubbles } = useRoomChat({
    currentRoomId, unlockedRoomIds, rooms, initialMessages: INITIAL_CHAT_MESSAGES,
    realtimeRef, spawnReaction, playerId: realtimePlayerIdRef.current,
    nickname: playerProfile.nickname, avatarConfig: playerConfig,
    position: playerPosition, moving: isMoving,
  });

  const currentRoom = useMemo(
    () => rooms.find((r) => r.id === currentRoomId) ?? rooms[0],
    [currentRoomId,rooms]
  );

  const currentRoomPortals = useMemo(
    () => ROOM_PORTALS[currentRoom.templateId] ?? [],
    [currentRoom]
  );

  // Load Plan C map and rig assets dynamically; usePlayer owns the avatar catalog.
  useEffect(() => {
    let active = true;
    loadMapBundle('nu_plaza').then((bundle) => {
      if (!active) return;
      setMapBundle(bundle);
      setPlayerPosition((prev) => resolveWorldCollisions(prev, bundle.config));
    });

    loadAvatarRigBundle().then((loadedRig) => {
      if (active) setRigBundle(loadedRig);
    });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const stopUnlock = soundEffects.initUnlockListeners();
    const unsubAudio = soundEffects.subscribe(() => {
      setAudioMuted(soundEffects.isMuted());
    });
    return () => {
      stopUnlock();
      unsubAudio();
      if (bubbleTimerRef.current !== null) {
        window.clearTimeout(bubbleTimerRef.current);
      }
      if (emoteTimerRef.current !== null) {
        window.clearTimeout(emoteTimerRef.current);
      }
      if (roomBannerTimerRef.current !== null) {
        window.clearTimeout(roomBannerTimerRef.current);
      }
      reactionTimersRef.current.forEach((timerId) => window.clearTimeout(timerId));
      reactionTimersRef.current = [];
      stopWatchingPosition(geoWatchIdRef.current);
      geoWatchIdRef.current = null;
    };
  }, []);

  // Safely inspect browser Geolocation permission status on mount (never triggers location prompt)
  useEffect(() => {
    let active = true;
    void queryGeoPermissionState().then((perm) => {
      if (active) setGeoPermissionState(perm);
    });
    return () => {
      active = false;
    };
  }, []);

  const stopGeoWatch = useCallback(() => {
    if (geoWatchIdRef.current !== null) {
      stopWatchingPosition(geoWatchIdRef.current);
      geoWatchIdRef.current = null;
    }
    setGeoWatching(false);
  }, []);

  const performGpsScan = useCallback(
    async (lowPower = false) => {
      setGeoIsScanning(true);
      setGeoLastErrorCode(null);
      try {
        const coords = await requestCurrentPosition({
          enableHighAccuracy: !lowPower,
          timeout: lowPower ? 10000 : 7500,
          maximumAge: 15000,
        });
        setGeoCoords(coords);
        setGeoPermissionState('granted');
        setGeoLastErrorCode(null);
      } catch (err) {
        stopGeoWatch();
        const errCode =
          typeof err === 'object' && err !== null && 'code' in err
            ? Number((err as { code: number }).code)
            : -1;
        setGeoLastErrorCode(errCode);
        if (errCode === 1) {
          setGeoPermissionState('denied');
        } else if (errCode === -1) {
          setGeoPermissionState('unsupported');
        }
      } finally {
        setGeoIsScanning(false);
      }
    },
    [stopGeoWatch]
  );

  // Ensure watchPosition is stopped immediately whenever leaving NearbyScanModal
  useEffect(() => {
    if (activeModal !== 'nearby_scan' && geoWatchIdRef.current !== null) {
      stopWatchingPosition(geoWatchIdRef.current);
      geoWatchIdRef.current = null;
      setGeoWatching(false);
    }
    if (
      activeModal === 'nearby_scan' &&
      geoConsent.accepted &&
      geoScanSource === 'gps' &&
      !geoCoords &&
      !geoIsScanning &&
      geoLastErrorCode === null
    ) {
      void performGpsScan(false);
    }
  }, [
    activeModal,
    geoConsent.accepted,
    geoCoords,
    geoIsScanning,
    geoLastErrorCode,
    geoScanSource,
    performGpsScan,
  ]);

  const handleAcceptGpsConsent = useCallback(() => {
    const nextConsent: GeoConsentRecord = {
      accepted: true,
      consentLocationTemp: true,
      consentPublicSafety: true,
      mode: 'gps',
      updatedAt: Date.now(),
    };
    writeGeoConsent(nextConsent);
    setGeoConsent(nextConsent);
    setDemoCampusActive(false);
    setGeoScanSource('gps');
    void performGpsScan(false);
  }, [performGpsScan]);

  const handleUseDemoCampus = useCallback(() => {
    stopGeoWatch();
    setGeoCoords(null);
    setGeoLastErrorCode(null);
    setGeoIsScanning(false);
    setGeoScanSource('demo_campus');
    setDemoCampusActive(true);
  }, [stopGeoWatch]);

  const handleRevokeGeoConsent = useCallback(() => {
    stopGeoWatch();
    clearGeoConsent();
    setGeoConsent({ ...DEFAULT_GEO_CONSENT });
    setDemoCampusActive(false);
    setGeoCoords(null);
    setGeoLastErrorCode(null);
    setGeoIsScanning(false);
    setGeoScanSource('gps');
  }, [stopGeoWatch]);

  const handleToggleGeoWatch = useCallback(() => {
    if (geoWatching) {
      stopGeoWatch();
      return;
    }
    if (!geoConsent.accepted || geoScanSource !== 'gps') return;
    setGeoLastErrorCode(null);
    const id = startWatchingPosition(
      (coords) => {
        setGeoCoords(coords);
        setGeoPermissionState('granted');
        setGeoLastErrorCode(null);
      },
      (code) => {
        setGeoLastErrorCode(code);
        if (code === 1) setGeoPermissionState('denied');
        stopGeoWatch();
      }
    );
    if (id !== null) {
      geoWatchIdRef.current = id;
      setGeoWatching(true);
    }
  }, [geoConsent.accepted, geoScanSource, geoWatching, stopGeoWatch]);

  const nearbyScanOutput = useMemo(() => {
    if (!geoConsent.accepted && !demoCampusActive) {
      return { people: [], distanceFromCampusKm: null };
    }
    if (geoScanSource === 'gps' && !geoCoords) {
      return { people: [], distanceFromCampusKm: null };
    }
    const anchor: GeoCoordinates =
      geoScanSource === 'gps' && geoCoords
        ? geoCoords
        : {
            latitude: NU_CAMPUS_CENTER.latitude,
            longitude: NU_CAMPUS_CENTER.longitude,
            accuracy: 25,
            timestamp: Date.now(),
          };
    return buildNearbyMockStudents(
      anchor,
      geoScanSource,
      playerProfile,
      MOCK_NPCS,
      rooms,
      safetyRecord.blockedNpcIds,
      geoRadiusMeters,
      geoOnlyMatching
    );
  }, [
    demoCampusActive,
    geoConsent.accepted,
    geoCoords,
    geoOnlyMatching,
    geoRadiusMeters,
    geoScanSource,
    playerProfile,
    safetyRecord.blockedNpcIds,
  ]);

  const handleSendChat = useCallback(
    (rawText: string) => {
      const text = rawText.trim();
      if (!text) return;
      realtimeRef.current?.sendChatMessage(
        realtimePlayerIdRef.current,
        `${playerProfile.nickname} (${playerProfile.faculty.replace('คณะ', '')})`,
        text,
        currentRoomId
      );
      showPlayerSpeech(text);
      if (QUICK_EMOJIS.includes(text)) {
        spawnReaction(text, 'player', true, true);
      } else {
        soundEffects.playChat();
      }
    },
    [currentRoomId, playerProfile.faculty, playerProfile.nickname, showPlayerSpeech, spawnReaction]
  );

  const handleToggleMute = useCallback(() => {
    const nextMuted = !soundEffects.isMuted();
    soundEffects.setMuted(nextMuted);
    if (!nextMuted) {
      soundEffects.playClick();
    }
  }, []);

  const handleSetMuted = useCallback((muted: boolean) => {
    soundEffects.setMuted(muted);
  }, []);

  const handleTriggerReaction = useCallback(
    (emoji: string) => {
      spawnReaction(emoji, 'player', true, true);
    },
    [spawnReaction]
  );

  const handleCancelEmote = useCallback(() => {
    if (emoteTimerRef.current !== null) {
      window.clearTimeout(emoteTimerRef.current);
      emoteTimerRef.current = null;
    }
    setPlayerEmote((prev) => (prev ? null : prev));
    if (activeRigClipRef.current === 'wave' || activeRigClipRef.current === 'jump') {
      activeRigClipRef.current = 'idle';
    }
  }, []);

  const handlePositionCommit = useCallback(
    (pos: Point2D, moving: boolean, target: Point2D | null) => {
      if (moving) {
        handleCancelEmote();
        activeRigClipRef.current = 'walk';
      }
      setPlayerPosition(pos);
      setIsMoving(moving);
      setTargetPosition(target);
      realtimeRef.current?.broadcastPosition(realtimePlayerIdRef.current, pos, currentRoomIdRef.current, moving);
    },
    [handleCancelEmote]
  );

  const handleInteractProp = useCallback((type: MapPropInteractionType) => {
    setActiveModal(type);
  }, []);

  const handleSelectNpc = useCallback((npc: NpcStudent) => {
    setSelectedNpc(npc);
    setActiveModal('npc_profile');
  }, []);

  const handleTeleport = useCallback(
    (x: number, y: number): Point2D => {
      const resolved = resolveWorldCollisions({ x, y }, mapBundle.config);
      setTargetPosition(null);
      setIsMoving(false);
      setPlayerPosition(resolved);
      setNearbyProp(findNearestInteractableProp(resolved, mapBundle.config.props));
      setNearbyPortal(findNearestPortal(resolved, currentRoomPortals));
      return resolved;
    },
    [currentRoomPortals, mapBundle.config]
  );

  const handleResetOnboarding = useCallback(() => {
    resetOnboarding();
    setActiveModal(null);
  }, [resetOnboarding]);

  const saveDiscoveryPreferences = useCallback((discovery: PlayerProfile['discovery']) => {
    updatePlayerProfile({ discovery });
  }, [updatePlayerProfile]);

  const handleSwitchRoom = useCallback(
    (
      roomId: RoomId,
      password?: string,
      spawnOverride?: Point2D
    ): { ok: boolean; error?: string } => {
      const room = roomsRef.current.find((r) => r.id === roomId);
      if (!room) return { ok: false, error: 'ไม่พบห้องที่เลือก' };

      if (room.isPrivate && !unlockedRoomIds.includes(room.id)) {
        const cleanPass = (password ?? '').trim();
        if (cleanPass.toUpperCase() !== (room.password ?? '').toUpperCase()) {
          soundEffects.playClick();
          return {
            ok: false,
            error: `รหัสห้องไม่ถูกต้อง (${room.passwordHint ?? 'ลองใหม่อีกครั้ง'})`,
          };
        }
        setUnlockedRoomIds((prev) => (prev.includes(room.id) ? prev : [...prev, room.id]));
      }

      setCurrentRoomId(room.id);
      currentRoomIdRef.current = room.id;
      setTargetPosition(null);
      setIsMoving(false);
      setRoomTransitionAt(Date.now());
      setRoomTransitionBanner(room.bannerText);
      if (roomBannerTimerRef.current !== null) {
        window.clearTimeout(roomBannerTimerRef.current);
      }
      roomBannerTimerRef.current = window.setTimeout(() => {
        setRoomTransitionBanner(null);
      }, 1700);

      const portals = ROOM_PORTALS[room.templateId] ?? [];
      const cached = getCachedMapBundle(room.templateId);
      if (cached) {
        setMapBundle(cached);
        const startPos = resolveWorldCollisions(
          spawnOverride ?? cached.config.spawn,
          cached.config
        );
        setPlayerPosition(startPos);
        setNearbyProp(findNearestInteractableProp(startPos, cached.config.props));
        setNearbyPortal(findNearestPortal(startPos, portals));
      } else {
        const fallbackCfg = FALLBACK_ROOM_MAP_ZONES[room.templateId] ?? FALLBACK_MAP_ZONES;
        const startPos = resolveWorldCollisions(spawnOverride ?? fallbackCfg.spawn, fallbackCfg);
        setMapBundle({
          roomId: room.id,
          config: fallbackCfg,
          backgroundImage: null,
          propImages: new Map(),
          stats: {
            configLoaded: false,
            backgroundLoaded: false,
            propsLoaded: 0,
            propsTotal: fallbackCfg.props.length,
            usingFallback: true,
          },
        });
        setPlayerPosition(startPos);
        setNearbyProp(findNearestInteractableProp(startPos, fallbackCfg.props));
        setNearbyPortal(findNearestPortal(startPos, portals));

        void loadMapBundle(room.templateId).then((loaded) => {
          if (currentRoomIdRef.current !== room.id) return;
          setMapBundle(loaded);
          const resolved = resolveWorldCollisions(
            spawnOverride ?? loaded.config.spawn,
            loaded.config
          );
          setPlayerPosition(resolved);
          setNearbyProp(findNearestInteractableProp(resolved, loaded.config.props));
          setNearbyPortal(findNearestPortal(resolved, ROOM_PORTALS[room.templateId] ?? []));
        });
      }

      appendMessage({
          id: `msg_room_${Date.now()}`,
          senderId: 'system',
          senderName: 'ระบบห้อง',
          text: `ย้ายเข้าสู่ "${room.name}" เรียบร้อย (${room.occupancy}/${room.maxCapacity} คน)`,
          timestamp: Date.now(),
          isSystem: true,
          isMock: true,
          roomId: room.id,
      });
      realtimeRef.current?.broadcastRoomSwitch(playerProfile.nickname, room.id);
      showPlayerSpeech(`มาที่ ${room.shortName} แล้ว!`);
      soundEffects.playSuccess();
      return { ok: true };
    },
    [playerProfile.nickname, showPlayerSpeech, unlockedRoomIds]
  );

  const isGpsVerifiedCampus = useMemo(() => {
    if (!geoConsent.accepted || geoScanSource !== 'gps' || !geoCoords) return false;
    const rad = (v: number) => (v * Math.PI) / 180;
    const dLat = rad(geoCoords.latitude - NU_CAMPUS_CENTER.latitude);
    const dLon = rad(geoCoords.longitude - NU_CAMPUS_CENTER.longitude);
    const h =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(rad(NU_CAMPUS_CENTER.latitude)) *
        Math.cos(rad(geoCoords.latitude)) *
        Math.sin(dLon / 2) ** 2;
    return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)) <= 3000;
  }, [geoConsent.accepted, geoCoords, geoScanSource]);

  const handleCreateCustomRoom = useCallback(
    (room: (typeof CAMPUS_ROOMS)[number]) => {
      const nextRoom = { ...room, gpsVerifiedCampus: isGpsVerifiedCampus };
      const updated = [...roomsRef.current.filter((r) => r.id !== nextRoom.id), nextRoom];
      roomsRef.current = updated;
      setRooms(updated);
      if (nextRoom.isPrivate) {
        setUnlockedRoomIds((prev) => (prev.includes(nextRoom.id) ? prev : [...prev, nextRoom.id]));
      }
      try {
        localStorage.setItem(
          'nu_connect_custom_rooms_v1',
          JSON.stringify(updated.filter((r) => r.isCustom))
        );
      } catch {
        /* storage unavailable */
      }
      setActiveModal(null);
      const result = handleSwitchRoom(nextRoom.id, nextRoom.password);
      if (!result.ok) setActiveModal('rooms');
    },
    [handleSwitchRoom, isGpsVerifiedCampus]
  );

  const handleTriggerPortal = useCallback(
    (portal: MapPortalSpec) => {
      const targetRoom = rooms.find((r) => r.id === portal.targetRoomId);
      if (!targetRoom) return;
      if (targetRoom.isPrivate && !unlockedRoomIds.includes(targetRoom.id)) {
        soundEffects.playClick();
        setActiveModal('rooms');
        return;
      }
      handleSwitchRoom(portal.targetRoomId, undefined, portal.spawnPoint);
    },
    [handleSwitchRoom, unlockedRoomIds]
  );

  const handlePlayEmote = useCallback((clip: RigClipName) => {
    if (emoteTimerRef.current !== null) {
      window.clearTimeout(emoteTimerRef.current);
      emoteTimerRef.current = null;
    }

    if (clip === 'idle') {
      setPlayerEmote(null);
      activeRigClipRef.current = 'idle';
      soundEffects.playClick();
      return;
    }

    if (clip === 'wave') {
      soundEffects.playWave();
    } else if (clip === 'jump') {
      soundEffects.playJump();
    } else {
      soundEffects.playClick();
    }

    const durationMs = clip === 'wave' ? 1800 : clip === 'jump' ? 950 : 1400;
    const now = Date.now();
    activeRigClipRef.current = clip;
    setPlayerEmote({ clip, startedAt: now, expiresAt: now + durationMs });

    emoteTimerRef.current = window.setTimeout(() => {
      setPlayerEmote(null);
      activeRigClipRef.current = 'idle';
    }, durationMs);
  }, []);

  const handlePlayerClipChange = useCallback((clip: RigClipName) => {
    activeRigClipRef.current = clip;
  }, []);

  const handleNpcQuickInteract = useCallback(
    (npc: NpcStudent, promptText: string, replyText: string) => {
      const now = Date.now();
      setNpcBubbleOverrides((prev) => ({
        ...prev,
        [npc.id]: { text: replyText, expiresAt: now + 6500 },
      }));
      setNpcEmotes((prev) => ({
        ...prev,
        [npc.id]: { clip: 'wave', startedAt: now, expiresAt: now + 1800 },
      }));
      spawnReaction('❤️', npc.id, false, false);
      realtimeRef.current?.sendChatMessage(
        'player',
        playerProfile.nickname,
        `@${npc.nickname} ${promptText}`,
        currentRoomId
      );
      appendMessage({
          id: `msg_npc_reply_${Date.now()}`,
          senderId: npc.id,
          senderName: `${npc.nickname} (${npc.faculty.replace('คณะ', '')})`,
          text: replyText,
          timestamp: Date.now(),
          isMock: true,
          roomId: currentRoomId,
      });
    },
    [currentRoomId, playerProfile.nickname, spawnReaction]
  );

  const handleClaimCoupon = useCallback((couponId: string) => {
    setClaimedCouponIds((prev) => (prev.includes(couponId) ? prev : [...prev, couponId]));
  }, []);

  const handleToggleBlockNpc = useCallback((npcId: string) => {
    setSafetyRecord((prev) => ({
      ...prev,
      blockedNpcIds: prev.blockedNpcIds.includes(npcId)
        ? prev.blockedNpcIds.filter((id) => id !== npcId)
        : [...prev.blockedNpcIds, npcId],
    }));
  }, []);

  const handleToggleMuteNpc = useCallback((npcId: string) => {
    setSafetyRecord((prev) => ({
      ...prev,
      mutedNpcIds: prev.mutedNpcIds.includes(npcId)
        ? prev.mutedNpcIds.filter((id) => id !== npcId)
        : [...prev.mutedNpcIds, npcId],
    }));
  }, []);

  const handleSubmitReport = useCallback(
    (targetId: string, targetName: string, reason: string, detail: string) => {
      setSafetyRecord((prev) => ({
        ...prev,
        reports: [
          ...prev.reports,
          {
            id: `rep_${Date.now()}`,
            targetId,
            targetName,
            reason,
            detail,
            createdAt: Date.now(),
          },
        ],
      }));
    },
    []
  );

  const handleOpenModal = useCallback((modal: Exclude<ModalName, null>) => {
    if (modal === 'safety') setSafetyTargetNpc(null);
    soundEffects.playClick();
    setActiveModal(modal);
  }, []);

  const handleCloseModal = useCallback(() => {
    setActiveModal(null);
  }, []);

  const mapAssetsLoaded = useMemo(() => {
    const s = mapBundle.stats;
    return s.configLoaded && s.backgroundLoaded && s.propsLoaded === s.propsTotal;
  }, [mapBundle.stats]);

  // Stable ref-backed QA Hook: window.__NU_CONNECT__ (never goes stale across renders)
  const qaStateRef = useRef({
    playerPosition,
    targetPosition,
    isMoving,
    playerConfig,
    playerProfile,
    activeModal,
    onboardingOpen,
    currentRoomId,
    unlockedRoomIds,
    nearbyProp,
    nearbyPortal,
    currentRoomPortals,
    avatarBundle,
    rigBundle,
    showBones,
    mapAssetsLoaded,
    mapBundle,
    claimedCouponIds,
    safetyRecord,
    chatMessages,
    activeReactions,
    unoState,
    geoConsent,
    geoPermissionState,
    geoCoords,
    geoLastErrorCode,
    geoIsScanning,
    geoWatching,
    geoRadiusMeters,
    nearbyScanOutput,
    handleTeleport,
    handleSelectAvatarPreset,
    handleCompleteOnboarding,
    handleResetOnboarding,
    handleSwitchRoom,
    handlePlayEmote,
    handleSetMuted,
    handleRevokeGeoConsent,
    spawnReaction,
  });

  qaStateRef.current = {
    playerPosition,
    targetPosition,
    isMoving,
    playerConfig,
    playerProfile,
    activeModal,
    onboardingOpen,
    currentRoomId,
    unlockedRoomIds,
    nearbyProp,
    nearbyPortal,
    currentRoomPortals,
    avatarBundle,
    rigBundle,
    showBones,
    mapAssetsLoaded,
    mapBundle,
    claimedCouponIds,
    safetyRecord,
    chatMessages,
    activeReactions,
    unoState,
    geoConsent,
    geoPermissionState,
    geoCoords,
    geoLastErrorCode,
    geoIsScanning,
    geoWatching,
    geoRadiusMeters,
    nearbyScanOutput,
    handleTeleport,
    handleSelectAvatarPreset,
    handleCompleteOnboarding,
    handleResetOnboarding,
    handleSwitchRoom,
    handlePlayEmote,
    handleSetMuted,
    handleRevokeGeoConsent,
    spawnReaction,
  };

  useEffect(() => {
    window.__NU_CONNECT__ = {
      getState: () => {
        const s = qaStateRef.current;
        return {
          playerPosition: { ...s.playerPosition },
          targetPosition: s.targetPosition ? { ...s.targetPosition } : null,
          isMoving: s.isMoving,
          avatarConfig: {
            ...s.playerConfig,
            enabledLayerIds: [...s.playerConfig.enabledLayerIds],
          },
          activeModal: s.activeModal,
          onboardingOpen: s.onboardingOpen,
          currentRoomId: s.currentRoomId,
          playerProfile: { ...s.playerProfile, hobbies: [...s.playerProfile.hobbies] },
          nearbyPropId: s.nearbyProp?.id ?? null,
          nearbyInteractionType: s.nearbyProp?.interaction?.type ?? null,
          nearbyPortalId: s.nearbyPortal?.id ?? null,
          avatarCatalogLoaded: s.avatarBundle !== null,
          mapAssetsLoaded: s.mapAssetsLoaded,
          mapAssetStats: { ...s.mapBundle.stats },
          claimedCouponIds: [...s.claimedCouponIds],
          blockedNpcIds: [...s.safetyRecord.blockedNpcIds],
          mutedNpcIds: [...s.safetyRecord.mutedNpcIds],
          chatCount: s.chatMessages.filter(message => message.roomId === s.currentRoomId).length,
        };
      },
      teleportTo: (x, y) => qaStateRef.current.handleTeleport(x, y),
      openModal: (name) => setActiveModal(name),
      closeModal: () => setActiveModal(null),
      setAvatarPreset: (id) => qaStateRef.current.handleSelectAvatarPreset(id),
      getUnoState: () => qaStateRef.current.unoState,
      isMapAssetsLoaded: () => qaStateRef.current.mapAssetsLoaded,
      getPlayerProfile: () => ({
        ...qaStateRef.current.playerProfile,
        hobbies: [...qaStateRef.current.playerProfile.hobbies],
      }),
      completeOnboarding: (profile) => qaStateRef.current.handleCompleteOnboarding(profile),
      resetOnboarding: () => qaStateRef.current.handleResetOnboarding(),
      getRoomsState: () => ({
        currentRoomId: qaStateRef.current.currentRoomId,
        unlockedRoomIds: [...qaStateRef.current.unlockedRoomIds],
        rooms: roomsRef.current,
      }),
      switchRoom: (roomId, password) => qaStateRef.current.handleSwitchRoom(roomId, password),
      openNpcProfile: (npcId) => {
        const npc = MOCK_NPCS.find((n) => n.id === npcId);
        if (!npc) return false;
        setSelectedNpc(npc);
        setActiveModal('npc_profile');
        return true;
      },
      getMapState: () => {
        const s = qaStateRef.current;
        return {
          currentRoomId: s.currentRoomId,
          mapBackground: s.mapBundle.config.background,
          propCount: s.mapBundle.config.props.length,
          portalCount: s.currentRoomPortals.length,
          nearbyPortalId: s.nearbyPortal?.id ?? null,
        };
      },
      openWorldMap: () => setActiveModal('rooms'),
      getCampusZones: () => NU_CAMPUS_ZONES,
      createCustomRoom: (payload) => { const zone=NU_CAMPUS_ZONES.find(z=>z.id===payload.zoneId); if(!zone)return false; handleCreateCustomRoom({...payload,id:payload.id||`custom_room_${Date.now()}`,isCustom:true,worldMapPos:zone.pinPos}); return true; },
      setPlayerMoodTag: (tag) => setPlayerMoodTag(tag),
      getPlayerMoodTag: () => playerMoodTagRef.current,
      travelToRoom: (roomId, password) => qaStateRef.current.handleSwitchRoom(roomId, password),
      openNearbyScan: () => setActiveModal('nearby_scan'),
      getGeoState: () => {
        const s = qaStateRef.current;
        return {
          consent: { ...s.geoConsent },
          permissionState: s.geoPermissionState,
          coords: s.geoCoords ? { ...s.geoCoords } : null,
          lastErrorCode: s.geoLastErrorCode,
          isScanning: s.geoIsScanning,
          watching: s.geoWatching,
          radiusMeters: s.geoRadiusMeters,
          scannedCount: s.nearbyScanOutput.people.length,
        };
      },
      revokeGeoConsent: () => qaStateRef.current.handleRevokeGeoConsent(),
      getRoomRecommendations: (tags) => {
        const s = qaStateRef.current;
        const targetTags = tags ?? s.playerProfile.hobbies;
        return rankRoomsByInterests(roomsRef.current, targetTags, s.playerProfile.todayGoal).map(
          (item) => ({
            roomId: item.room.id,
            shortName: item.room.shortName,
            matchPercent: item.matchPercent,
            matchedTags: item.matchedTags,
            matchesFilter: item.matchesFilter,
            isTopMatch: item.isTopMatch,
          })
        );
      },
      getRigStatus: () => {
        const s = qaStateRef.current;
        const manifest = s.rigBundle?.manifest;
        return {
          rigLoaded: Boolean(s.rigBundle?.loaded),
          activeClip: activeRigClipRef.current,
          boneCount: manifest
            ? Object.keys(manifest.bones).length
            : Object.keys(DEFAULT_RIG_BONES).length,
          showBones: s.showBones,
          outfitRigCount: manifest ? Object.keys(manifest.outfitParts ?? {}).length : 0,
          blinkFaceCount: manifest ? Object.keys(manifest.blinkFaces ?? {}).length : 0,
        };
      },
      playEmote: (clip) => qaStateRef.current.handlePlayEmote(clip),
      setShowBones: (enabled) => setShowBones(Boolean(enabled)),
      getAudioState: () => soundEffects.getState(),
      setMuted: (muted) => qaStateRef.current.handleSetMuted(Boolean(muted)),
      triggerReaction: (emoji, actorId = 'player') =>
        qaStateRef.current.spawnReaction(emoji, actorId, actorId === 'player', true),
      getActiveReactions: () => {
        const now = Date.now();
        return qaStateRef.current.activeReactions
          .filter((item) => item.expiresAt > now)
          .map((item) => ({ actorId: item.actorId, emoji: item.emoji }));
      },
    };
    return () => {
      delete window.__NU_CONNECT__;
    };
  }, []);

  const isAnyOverlayOpen = activeModal !== null || onboardingOpen;

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-sky-100">
      <CampusPlazaCanvas
        mapBundle={mapBundle}
        avatarBundle={avatarBundle}
        rigBundle={rigBundle}
        playerConfig={playerConfig}
        playerProfile={playerProfile}
        playerMoodTag={playerMoodTag}
        currentRoom={currentRoom}
        playerPosition={playerPosition}
        remotePlayers={remotePlayers}
        remoteBubbles={remoteBubbles}
        targetPosition={targetPosition}
        npcs={MOCK_NPCS}
        blockedNpcIds={safetyRecord.blockedNpcIds}
        mutedNpcIds={safetyRecord.mutedNpcIds}
        playerBubble={playerBubble}
        npcBubbleOverrides={npcBubbleOverrides}
        playerEmote={playerEmote}
        npcEmotes={npcEmotes}
        activeReactions={activeReactions}
        roomPortals={currentRoomPortals}
        roomTransitionAt={roomTransitionAt}
        showBones={showBones}
        dpadVectorRef={dpadVectorRef}
        modalOpen={isAnyOverlayOpen}
        onPositionCommit={handlePositionCommit}
        onNearbyPropChange={setNearbyProp}
        onNearbyPortalChange={setNearbyPortal}
        onSetTargetPosition={setTargetPosition}
        onInteractProp={handleInteractProp}
        onTriggerPortal={handleTriggerPortal}
        onSelectNpc={handleSelectNpc}
        onPlayerClipChange={handlePlayerClipChange}
        onCancelEmote={handleCancelEmote}
      />

      {roomTransitionBanner && !isAnyOverlayOpen && (
        <div className="pointer-events-none fixed top-20 left-1/2 z-30 -translate-x-1/2 rounded-full border border-orange-200 bg-white/95 px-4 py-1.5 text-xs font-extrabold text-slate-900 shadow-lg">
          🗺️ {roomTransitionBanner}
        </div>
      )}

      <PlazaHud
        playerProfile={playerProfile}
        playerMoodTag={playerMoodTag}
        onSetPlayerMoodTag={setPlayerMoodTag}
        currentRoom={currentRoom}
        mapConfig={mapBundle.config}
        roomPortals={currentRoomPortals}
        npcs={MOCK_NPCS}
        blockedNpcIds={safetyRecord.blockedNpcIds}
        playerPosition={playerPosition}
        chatMessages={chatMessages.filter(message => message.roomId === currentRoomId)}
        nearbyProp={nearbyProp}
        nearbyPortal={nearbyPortal}
        dpadVectorRef={dpadVectorRef}
        claimedCouponsCount={claimedCouponIds.length}
        audioMuted={audioMuted}
        onOpenModal={handleOpenModal}
        onInteractProp={handleInteractProp}
        onTriggerPortal={handleTriggerPortal}
        onSendChat={handleSendChat}
        onPlayEmote={handlePlayEmote}
        onTriggerReaction={handleTriggerReaction}
        onToggleMute={handleToggleMute}
        onResetOnboarding={handleResetOnboarding}
      />

      {onboardingOpen && (
        <OnboardingModal
          initialProfile={playerProfile}
          catalog={avatarBundle?.catalog ?? null}
          avatarConfig={playerConfig}
          onSelectPreset={handleSelectAvatarPreset}
          onComplete={handleCompleteOnboarding}
        />
      )}

      {activeModal === 'npc_profile' && (
        <NpcProfileModal
          npc={selectedNpc}
          catalog={avatarBundle?.catalog ?? null}
          playerProfile={playerProfile}
          onQuickInteract={handleNpcQuickInteract}
          onWalkToSpot={(pos, announce) => {
            const roomPos = selectedNpc.roomPositions?.[currentRoom.templateId] ?? pos;
            handleTeleport(roomPos.x, roomPos.y);
            setActiveModal(null);
            showPlayerSpeech(announce);
          }}
          onOpenUno={() => setActiveModal('uno')}
          onOpenSafety={(npc) => {
            setSafetyTargetNpc(npc);
            setActiveModal('safety');
          }}
          onClose={handleCloseModal}
        />
      )}

      {activeModal === 'rooms' && (
        <RoomSwitcherModal
          rooms={rooms}
          currentRoom={currentRoom}
          unlockedRoomIds={unlockedRoomIds}
          playerProfile={playerProfile}
          gpsVerifiedCampus={isGpsVerifiedCampus}
          onSwitchRoom={handleSwitchRoom}
          onOpenUno={() => setActiveModal('uno')}
          onClose={handleCloseModal}
          onCreateRoom={handleCreateCustomRoom}
        />
      )}

      {activeModal === 'wardrobe' && (
        <WardrobeModal
          catalog={avatarBundle?.catalog ?? null}
          config={playerConfig}
          rigLoaded={Boolean(rigBundle?.loaded)}
          showBones={showBones}
          onToggleShowBones={setShowBones}
          onChange={setPlayerConfig}
          onSelectPreset={handleSelectAvatarPreset}
          onClose={handleCloseModal}
        />
      )}

      {activeModal === 'quick_match' && (
        <QuickMatchModal
          blockedIds={safetyRecord.blockedNpcIds}
          playerProfile={playerProfile}
          catalog={avatarBundle?.catalog ?? null}
          rooms={rooms}
          onTeleportAndClose={(point, announce) => {
            handleTeleport(point.x, point.y);
            setActiveModal(null);
            showPlayerSpeech(announce);
          }}
          onTravelToRoom={(roomId) => {
            const room = rooms.find((r) => r.id === roomId);
            if (room?.isPrivate && !unlockedRoomIds.includes(room.id)) {
              setActiveModal('rooms');
              return;
            }
            handleSwitchRoom(roomId);
            setActiveModal(null);
          }}
          onOpenUno={() => setActiveModal('uno')}
          onClose={handleCloseModal}
        />
      )}

      {activeModal === 'nearby_scan' && (
        <NearbyScanModal
          consent={
            demoCampusActive
              ? {
                  accepted: true,
                  consentLocationTemp: false,
                  consentPublicSafety: true,
                  mode: 'demo_campus',
                  updatedAt: Date.now(),
                }
              : geoConsent
          }
          permissionState={geoPermissionState}
          scanSource={geoScanSource}
          coords={geoCoords}
          lastErrorCode={geoLastErrorCode}
          isScanning={geoIsScanning}
          watching={geoWatching}
          radiusMeters={geoRadiusMeters}
          onlyMatchingInterests={geoOnlyMatching}
          distanceFromCampusKm={nearbyScanOutput.distanceFromCampusKm}
          scannedPeople={nearbyScanOutput.people}
          catalog={avatarBundle?.catalog ?? null}
          playerProfile={playerProfile}
          onAcceptGpsConsent={handleAcceptGpsConsent}
          onUseDemoCampus={handleUseDemoCampus}
          onRevokeConsent={handleRevokeGeoConsent}
          onRescan={(lowPower) => {
            void performGpsScan(Boolean(lowPower));
          }}
          onToggleWatch={handleToggleGeoWatch}
          onChangeRadius={setGeoRadiusMeters}
          onToggleOnlyMatching={() => setGeoOnlyMatching((prev) => !prev)}
          onOpenNpcProfile={(npc) => {
            setSelectedNpc(npc);
            setActiveModal('npc_profile');
          }}
          onTravelToRoom={(roomId) => {
            const room = rooms.find((r) => r.id === roomId);
            if (room?.isPrivate && !unlockedRoomIds.includes(room.id)) {
              setActiveModal('rooms');
              return;
            }
            handleSwitchRoom(roomId);
            setActiveModal(null);
          }}
          onWaveAndClose={(npc) => {
            setActiveModal(null);
            handlePlayEmote('wave');
            spawnReaction('👋', 'player', true, true);
            showPlayerSpeech(`โบกมือทัก ${npc.nickname} ที่อยู่ใกล้ๆ 👋`);
          }}
          onClose={handleCloseModal}
        />
      )}

      <Suspense fallback={<p role="status" className="fixed inset-x-0 top-20 z-40 bg-white p-4 text-center">กำลังโหลด…</p>}>
        {activeModal === 'games' && <GameHub onClose={handleCloseModal} onHost={() => setActiveModal('live')} />}
        {activeModal === 'activities' && <ActivityHub profile={playerProfile} blockedIds={safetyRecord.blockedNpcIds} onClose={handleCloseModal} />}
        {activeModal === 'live' && <Online profile={playerProfile} blockedIds={safetyRecord.blockedNpcIds} onClose={handleCloseModal} />}
      </Suspense>
      {activeModal === 'discovery_profile' && <DiscoveryProfileModal value={playerProfile.discovery} onSave={saveDiscoveryPreferences} onClose={handleCloseModal} />}

      {activeModal === 'uno' && (
        <UnoPartyModal
          unoState={unoState}
          setUnoState={setUnoState}
          onClose={handleCloseModal}
        />
      )}

      {activeModal === 'cafe_coupon' && (
        <CafeCouponModal
          claimedCouponIds={claimedCouponIds}
          onClaimCoupon={handleClaimCoupon}
          onClose={handleCloseModal}
        />
      )}

      {activeModal === 'safety' && (
        <SafetyModal
          initialTargetNpc={safetyTargetNpc}
          safetyRecord={safetyRecord}
          onToggleBlockNpc={handleToggleBlockNpc}
          onToggleMuteNpc={handleToggleMuteNpc}
          onSubmitReport={handleSubmitReport}
          onClose={handleCloseModal}
        />
      )}
    </div>
  );
}

export default App;
