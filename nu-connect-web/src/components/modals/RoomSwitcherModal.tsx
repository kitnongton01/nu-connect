import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Clock,
  Coffee,
  Gamepad2,
  Lock,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import type {
  CampusRoom,
  NuCampusZoneId,
  PlayerProfile,
  RoomId,
  RoomTemplateId,
} from '../../types';
import {
  HOBBY_TAGS,
  NU_CAMPUS_ZONES,
  ROOM_TEMPLATES,
} from '../../data/mockCampusData';
import { rankRoomsByInterests, type RoomMatchResult } from '../../utils/roomMatching';
import { ModalShell } from './ModalShell';

interface RoomSwitcherModalProps {
  rooms: CampusRoom[];
  currentRoom: CampusRoom;
  unlockedRoomIds: RoomId[];
  playerProfile: PlayerProfile;
  gpsVerifiedCampus?: boolean;
  onSwitchRoom: (id: RoomId, password?: string) => { ok: boolean; error?: string };
  onOpenUno: () => void;
  onClose: () => void;
  onCreateRoom: (room: CampusRoom) => void;
}

type ModalTab = 'map' | 'all' | 'create';

const ROOM_VIBES = [
  '📚 อ่านเงียบจริงจัง',
  '🃏 มือใหม่หัด UNO ทักได้',
  '☕ หาตี้คาเฟ่/ชาบูประตู 4',
  '👋 ทักคุยได้เลย',
];

const QUICK_ROOM_NAMES = [
  'ติวแคลคูลัสตึก QS',
  'ขาดขา UNO ประตู 4',
  'นั่งทำงานกลุ่มจิบชาไทย',
];

function renderTemplateIcon(templateId: RoomTemplateId) {
  if (templateId === 'library_study') return <BookOpen className="h-3.5 w-3.5 text-teal-600" />;
  if (templateId === 'boardgame_club') return <Gamepad2 className="h-3.5 w-3.5 text-indigo-600" />;
  if (templateId === 'thapho_cafe') return <Coffee className="h-3.5 w-3.5 text-orange-600" />;
  return <Sparkles className="h-3.5 w-3.5 text-amber-600" />;
}

export const RoomSwitcherModal: React.FC<RoomSwitcherModalProps> = ({
  rooms,
  currentRoom,
  unlockedRoomIds,
  playerProfile,
  gpsVerifiedCampus = false,
  onSwitchRoom,
  onClose,
  onCreateRoom,
}) => {
  const [tab, setTab] = useState<ModalTab>('map');
  const [selectedZoneId, setSelectedZoneId] = useState<NuCampusZoneId>(
    currentRoom.zoneId || 'qs_library'
  );
  const [filterTags, setFilterTags] = useState<string[]>(() => [...playerProfile.hobbies]);
  const [searchQuery, setSearchQuery] = useState('');
  const [mapExpanded, setMapExpanded] = useState(false);

  // Create Room Form State
  const [roomName, setRoomName] = useState('');
  const [templateId, setTemplateId] = useState<RoomTemplateId>('library_study');
  const [pinZoneId, setPinZoneId] = useState<NuCampusZoneId>(
    currentRoom.zoneId || 'qs_library'
  );
  const [vibeTag, setVibeTag] = useState<string>(ROOM_VIBES[0]);
  const [createTags, setCreateTags] = useState<string[]>(() =>
    playerProfile.hobbies.slice(0, 2)
  );
  const [durationHours, setDurationHours] = useState<string>('2');
  const [maxCapacity, setMaxCapacity] = useState<number>(8);
  const [roomPassword, setRoomPassword] = useState('');

  // Password Unlock State
  const [passwordRoomId, setPasswordRoomId] = useState<RoomId | null>(null);
  const [passwordInput, setPasswordInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const nowMs = Date.now();
  const activeRooms = useMemo(
    () => rooms.filter((r) => !r.expiresAt || r.expiresAt > nowMs),
    [nowMs, rooms]
  );

  const rankedRooms = useMemo(
    () => rankRoomsByInterests(activeRooms, filterTags, playerProfile.todayGoal, searchQuery),
    [activeRooms, filterTags, playerProfile.todayGoal, searchQuery]
  );

  const rankedById = useMemo(
    () => new Map<RoomId, RoomMatchResult>(rankedRooms.map((item) => [item.room.id, item])),
    [rankedRooms]
  );

  const selectedZone = useMemo(
    () => NU_CAMPUS_ZONES.find((z) => z.id === selectedZoneId) ?? NU_CAMPUS_ZONES[0],
    [selectedZoneId]
  );

  const selectedZoneRooms = useMemo(
    () =>
      rankedRooms.filter((item) => item.room.zoneId === selectedZone.id),
    [rankedRooms, selectedZone.id]
  );

  const toggleTag = (
    current: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    tag: string
  ) => {
    setter(current.includes(tag) ? current.filter((t) => t !== tag) : [...current, tag]);
  };

  const handleEnterRoom = (room: CampusRoom) => {
    setErrorMsg('');
    if (room.id === currentRoom.id) {
      onClose();
      return;
    }
    if (room.isPrivate && !unlockedRoomIds.includes(room.id)) {
      setPasswordRoomId(room.id);
      setPasswordInput('');
      return;
    }
    const result = onSwitchRoom(room.id);
    if (!result.ok) {
      setErrorMsg(result.error || 'ไม่สามารถเข้าห้องนี้ได้');
    } else {
      onClose();
    }
  };

  const handleConfirmPassword = (room: CampusRoom) => {
    const result = onSwitchRoom(room.id, passwordInput);
    if (!result.ok) {
      setErrorMsg(result.error || 'รหัสผ่านไม่ถูกต้อง');
    } else {
      setPasswordRoomId(null);
      setPasswordInput('');
      setErrorMsg('');
      onClose();
    }
  };

  const handleOpenCreateAtZone = (targetZoneId: NuCampusZoneId) => {
    const zone = NU_CAMPUS_ZONES.find((z) => z.id === targetZoneId) ?? NU_CAMPUS_ZONES[0];
    setPinZoneId(zone.id);
    setTemplateId(zone.defaultTemplateId);
    if (createTags.length === 0) {
      setCreateTags(zone.suggestedTags.slice(0, 2));
    }
    setErrorMsg('');
    setTab('create');
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = roomName.trim();
    if (!cleanName) {
      setErrorMsg('กรุณาตั้งชื่อห้องก่อนกดสร้าง');
      return;
    }
    const zone = NU_CAMPUS_ZONES.find((z) => z.id === pinZoneId) ?? NU_CAMPUS_ZONES[0];
    const cleanPass = roomPassword.trim();
    const createdTs = Date.now();
    const chosenTags = createTags.length > 0 ? createTags : zone.suggestedTags;
    const goalForTemplate =
      templateId === 'boardgame_club'
        ? (['uno'] as const)
        : templateId === 'thapho_cafe'
          ? (['cafe'] as const)
          : templateId === 'library_study'
            ? (['study'] as const)
            : (['study', 'uno', 'cafe'] as const);

    const newRoom: CampusRoom = {
      id: `custom_room_${createdTs}`,
      templateId,
      zoneId: zone.id,
      name: cleanPass ? `${cleanName} 🔒` : cleanName,
      shortName: cleanName.slice(0, 22),
      subtitle: `${zone.shortName} · สร้างโดย ${playerProfile.nickname}`,
      isPrivate: Boolean(cleanPass),
      ...(cleanPass
        ? {
            password: cleanPass,
            passwordHint: 'ห้องล็อกรหัสผ่านที่ผู้สร้างกำหนดไว้',
          }
        : {}),
      occupancy: 1,
      maxCapacity,
      bannerText: `${cleanName} · ${zone.shortName} (1/${maxCapacity} คน)`,
      ambientOverlay: 'rgba(255, 255, 255, 0)',
      mapJsonFile:
        templateId === 'library_study'
          ? 'map-zones-library.json'
          : templateId === 'boardgame_club'
            ? 'map-zones-boardgame.json'
            : templateId === 'thapho_cafe'
              ? 'map-zones-cafe.json'
              : 'map-zones.json',
      activityBadge: vibeTag,
      interestTags: chosenTags,
      recommendedGoals: [...goalForTemplate],
      worldMapPos: zone.pinPos,
      vibeTag,
      isCustom: true,
      createdBy: playerProfile.nickname,
      expiresAt:
        durationHours === 'forever'
          ? null
          : createdTs + Number(durationHours) * 60 * 60 * 1000,
      gpsVerifiedCampus,
    };

    setErrorMsg('');
    onCreateRoom(newRoom);
  };

  const renderRoomCard = (item: RoomMatchResult, showZoneBadge: boolean) => {
    const { room, matchPercent, matchedTags, isTopMatch } = item;
    const isCurrent = room.id === currentRoom.id;
    const isLocked = room.isPrivate && !unlockedRoomIds.includes(room.id);
    const zone = NU_CAMPUS_ZONES.find((z) => z.id === room.zoneId);
    const templateMeta = ROOM_TEMPLATES.find((t) => t.id === room.templateId);
    const remainingMinutes = room.expiresAt
      ? Math.max(1, Math.ceil((room.expiresAt - nowMs) / 60000))
      : null;

    return (
      <article
        key={room.id}
        className={`flex flex-col justify-between rounded-2xl border p-3.5 transition ${
          isCurrent
            ? 'border-teal-500 bg-[#e4f2e7]/60'
            : isTopMatch
              ? 'border-orange-300 bg-orange-50/40'
              : 'border-white bg-white'
        }`}
      >
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h4 className="truncate text-sm font-extrabold text-[#50484b] sm:text-base">
                  {room.name}
                </h4>
                {isCurrent && (
                  <span className="rounded-full bg-[#d26488] px-2 py-0.5 text-[10px] font-bold text-white">
                    อยู่ห้องนี้
                  </span>
                )}
                {room.isCustom && (
                  <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-800">
                    สร้างโดย {room.createdBy || 'นิสิต'}
                  </span>
                )}
              </div>

              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1 font-semibold text-[#655a5a]">
                  {renderTemplateIcon(room.templateId)}
                  {templateMeta?.label ?? 'ฉากแคมปัส'}
                </span>
                {showZoneBadge && zone && (
                  <span className="inline-flex items-center gap-1 font-semibold text-teal-800">
                    <MapPin className="h-3.5 w-3.5 text-teal-600" />
                    {zone.shortName}
                  </span>
                )}
                <span>· {room.vibeTag || room.activityBadge}</span>
              </div>
            </div>

            <div className="flex shrink-0 flex-col items-end gap-1">
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                  matchPercent >= 80
                    ? 'bg-[#d26488] text-white'
                    : 'bg-slate-100 text-[#655a5a]'
                }`}
              >
                ✨ {matchPercent}%
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600">
                <Users className="h-3.5 w-3.5" />
                {room.occupancy}/{room.maxCapacity}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {room.interestTags.map((tag) => {
              const isMatched = matchedTags.includes(tag);
              return (
                <span
                  key={tag}
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    isMatched
                      ? 'border border-orange-300 bg-orange-100 text-orange-900'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {isMatched ? `✓ ${tag}` : tag}
                </span>
              );
            })}
            {remainingMinutes !== null && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                <Clock className="h-3 w-3" />
                เหลือ {remainingMinutes} นาที
              </span>
            )}
            {room.gpsVerifiedCampus && (
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-900">
                📍 อยู่หน้างาน มน. จริง
              </span>
            )}
          </div>
        </div>

        {isLocked && passwordRoomId === room.id && (
          <div className="mt-3 rounded-[20px] border border-indigo-200 bg-indigo-50/70 p-2.5">
            <p className="mb-1.5 text-xs font-semibold text-indigo-900">
              {room.passwordHint || 'กรอกรหัสผ่านเพื่อเข้าห้องส่วนตัว'}
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="ใส่รหัสห้อง (เช่น NU2026)"
                aria-label={`รหัสผ่านสำหรับ ${room.name}`}
                className="min-h-[44px] min-w-0 flex-1 rounded-[20px] border border-indigo-300 bg-white px-3 text-[16px] text-[#50484b] focus:border-indigo-600 focus:outline-none sm:text-sm"
              />
              <button
                type="button"
                onClick={() => handleConfirmPassword(room)}
                className="min-h-[44px] shrink-0 rounded-[20px] bg-indigo-700 px-3.5 text-sm font-bold text-white transition hover:bg-indigo-800"
              >
                ปลดล็อก
              </button>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => handleEnterRoom(room)}
          className={`mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-[20px] px-3 text-sm font-bold transition active:scale-[0.99] ${
            isCurrent
              ? 'border border-teal-300 bg-white text-teal-800 hover:bg-[#e4f2e7]'
              : isLocked
                ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                : 'bg-[#d26488] text-white hover:bg-teal-800'
          }`}
        >
          {isLocked && <Lock className="h-3.5 w-3.5" />}
          <span>
            {isCurrent
              ? 'อยู่ในห้องนี้แล้ว (กลับไปเดินเล่น)'
              : isLocked
                ? 'ใส่รหัสเพื่อเข้าห้องนี้'
                : 'เข้าห้องนี้เลย'}
          </span>
        </button>
      </article>
    );
  };

  return (
    <ModalShell
      title="แผนที่ 2.5D ม.นเรศวร & ห้องกิจกรรม"
      subtitle="แตะเลือกตึกใน มน. เพื่อเข้าห้องที่เปิดอยู่ หรือสร้างห้องใหม่จาก 4 ฉากสำเร็จรูป"
      maxWidthClass="max-w-5xl"
      onClose={onClose}
    >
      <div className="space-y-4 overflow-x-hidden">
        {/* Top 3-Tab Switcher */}
        <nav
          aria-label="โหมดแผนที่และสร้างห้อง"
          className="grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-100 p-1 sm:gap-2"
        >
          {(
            [
              ['map', '🗺️ แผนที่ มน.'],
              ['all', `📋 ห้อง (${activeRooms.length})`],
              ['create', '➕ สร้างห้อง'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setErrorMsg('');
                setTab(id);
              }}
              aria-current={tab === id ? 'page' : undefined}
              className={`min-h-[44px] rounded-[20px] px-2 text-xs font-extrabold transition sm:text-sm ${
                tab === id
                  ? 'bg-[#d26488] text-white shadow-sm'
                  : 'bg-transparent text-[#655a5a] hover:bg-white/80'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-[20px] border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-bold text-rose-800"
          >
            {errorMsg}
          </div>
        )}

        {/* TAB 1: 2.5D NU CAMPUS OVERWORLD MAP */}
        {tab === 'map' && (
          <div className="space-y-3">
            {/* Compact 1-Row Quick Interest Filter Toolbar */}
            <div className="flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-white bg-[#f7f2e9]/90 p-2">
              <button
                type="button"
                onClick={() => setFilterTags([...playerProfile.hobbies])}
                className="min-h-[44px] shrink-0 rounded-[20px] bg-[#d26488] px-3 text-xs font-bold text-white transition hover:bg-teal-800"
              >
                ✨ ความสนใจฉัน
              </button>
              <button
                type="button"
                onClick={() => setFilterTags([])}
                className={`min-h-[44px] shrink-0 rounded-[20px] border px-3 text-xs font-bold transition ${
                  filterTags.length === 0
                    ? 'border-slate-800 bg-slate-800 text-white'
                    : 'border-[#eadcc9] bg-white text-[#655a5a] hover:bg-slate-100'
                }`}
              >
                ทั้งหมด
              </button>
              <span className="mx-0.5 h-5 w-px shrink-0 bg-slate-300" aria-hidden="true" />
              {HOBBY_TAGS.map((tag) => {
                const active = filterTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(filterTags, setFilterTags, tag)}
                    aria-pressed={active}
                    className={`min-h-[44px] shrink-0 rounded-full border px-3 text-xs font-bold transition ${
                      active
                        ? 'border-orange-500 bg-orange-100 text-orange-950'
                        : 'border-white bg-white text-[#655a5a] hover:bg-slate-100'
                    }`}
                  >
                    {active ? `✓ ${tag}` : tag}
                  </button>
                );
              })}
            </div>

            {/* Master-Detail Layout: 2.5D Map + Selected Zone Rooms Side-by-Side on Desktop */}
            <div
              className={`grid gap-3.5 ${
                mapExpanded ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12 lg:items-start'
              }`}
            >
              {/* 2.5D NU Campus Overworld Viewport */}
              <div className={mapExpanded ? '' : 'lg:col-span-7'}>
                <div className="overflow-x-auto rounded-2xl border-2 border-amber-200/90 bg-[#fffaf2]/50 p-1.5 shadow-inner">
                  <div
                    className={`relative mx-auto aspect-[14/9] ${
                      mapExpanded ? 'min-w-[860px]' : 'min-w-[620px] sm:min-w-0'
                    } w-full overflow-hidden rounded-[20px] bg-emerald-100`}
                    style={{
                      backgroundImage: 'url(./assets/map/nu_campus_overworld_25d.png)',
                      backgroundSize: 'cover',
                      backgroundPosition: 'center',
                    }}
                  >
                    {NU_CAMPUS_ZONES.map((zone) => {
                      const zoneRanked = activeRooms
                        .filter((r) => r.zoneId === zone.id)
                        .map((r) => rankedById.get(r.id))
                        .filter((x): x is RoomMatchResult => Boolean(x));
                      const roomCount = zoneRanked.length;
                      const peopleCount = zoneRanked.reduce(
                        (sum, item) => sum + item.room.occupancy,
                        0
                      );
                      const bestMatch =
                        zoneRanked.length > 0
                          ? Math.max(...zoneRanked.map((item) => item.matchPercent))
                          : 0;
                      const hasMatchingRoom =
                        filterTags.length === 0 ||
                        zoneRanked.some((item) => item.matchedTags.length > 0);
                      const isSelected = selectedZone.id === zone.id;
                      const isPlayerHere = currentRoom.zoneId === zone.id;

                      return (
                        <button
                          key={zone.id}
                          type="button"
                          onClick={() => setSelectedZoneId(zone.id)}
                          style={{
                            left: `${zone.pinPos.x}%`,
                            top: `${zone.pinPos.y}%`,
                            borderColor: isSelected ? '#0F766E' : zone.accentColor,
                          }}
                          className={`absolute min-h-[44px] -translate-x-1/2 -translate-y-1/2 rounded-2xl border-2 px-2 py-1 text-left shadow-lg transition active:scale-95 ${
                            isSelected
                              ? 'z-20 scale-105 bg-teal-900 text-white ring-3 ring-white'
                              : 'z-10 bg-white/95 text-[#50484b] hover:scale-[1.03]'
                          } ${!hasMatchingRoom && !isSelected ? 'opacity-70' : ''}`}
                        >
                          <span className="flex items-center gap-1">
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: zone.accentColor }}
                            />
                            <strong className="max-w-[116px] truncate text-[10.5px] font-extrabold sm:text-[11px]">
                              {zone.shortName}
                            </strong>
                          </span>
                          <span
                            className={`block whitespace-nowrap text-[9.5px] font-semibold ${
                              isSelected ? 'text-teal-100' : 'text-slate-600'
                            }`}
                          >
                            {roomCount} ห้อง · {peopleCount} คน
                          </span>
                          <span
                            className={`block whitespace-nowrap text-[9.5px] font-extrabold ${
                              isSelected
                                ? 'text-amber-300'
                                : isPlayerHere
                                  ? 'text-teal-700'
                                  : hasMatchingRoom && bestMatch >= 50
                                    ? 'text-orange-600'
                                    : 'text-slate-500'
                            }`}
                          >
                            {isPlayerHere
                              ? '📍 อยู่โซนนี้'
                              : hasMatchingRoom && bestMatch >= 50
                                ? `✨ ตรงใจ ${bestMatch}%`
                                : 'แตะดูห้อง →'}
                          </span>
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => setMapExpanded((prev) => !prev)}
                      className="absolute bottom-2 right-2 z-20 min-h-[44px] rounded-[20px] border border-[#eadcc9] bg-white/95 px-2.5 py-1 text-[11px] font-extrabold text-[#50484b] shadow hover:bg-white"
                    >
                      {mapExpanded ? 'ย่อแผนที่' : 'ขยายเต็มกรอบ'}
                    </button>

                    <div className="pointer-events-none absolute bottom-2 left-2 rounded-[20px] border border-amber-200 bg-white/95 px-2.5 py-1 text-[10.5px] font-extrabold text-[#50484b] shadow">
                      🏫 ม.นเรศวร · 6 โซนตึก
                    </div>
                  </div>
                </div>
              </div>

              {/* Selected Zone Room List Panel */}
              <section
                aria-label={`ห้องกิจกรรมในโซน ${selectedZone.name}`}
                className={`space-y-2.5 rounded-2xl border border-white bg-[#f7f2e9]/80 p-3 ${
                  mapExpanded ? '' : 'lg:col-span-5'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className="inline-block h-3 w-3 shrink-0 rounded-full"
                        style={{ backgroundColor: selectedZone.accentColor }}
                      />
                      <h3 className="truncate text-sm font-extrabold text-[#50484b] sm:text-base">
                        {selectedZone.name}
                      </h3>
                    </div>
                    <p className="mt-0.5 text-[11.5px] leading-snug text-slate-600">
                      {selectedZone.facultiesLabel}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenCreateAtZone(selectedZone.id)}
                    className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-[20px] bg-orange-600 px-3 text-xs font-extrabold text-white shadow-sm transition hover:bg-orange-700"
                  >
                    <Plus className="h-4 w-4" />
                    <span>สร้างห้องตึกนี้</span>
                  </button>
                </div>

                {selectedZoneRooms.length === 0 ? (
                  <div className="rounded-[20px] border border-dashed border-[#eadcc9] bg-white p-4 text-center">
                    <p className="text-sm font-bold text-[#655a5a]">
                      ยังไม่มีห้องเปิดอยู่ในตึกโซนนี้
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      กดปุ่ม &ldquo;สร้างห้องตึกนี้&rdquo; เพื่อเปิดห้องชวนเพื่อนคนแรกได้เลย
                    </p>
                  </div>
                ) : (
                  <div
                    className={`grid gap-2.5 ${
                      mapExpanded ? 'sm:grid-cols-2' : 'grid-cols-1'
                    } max-h-[380px] overflow-y-auto pr-0.5`}
                  >
                    {selectedZoneRooms.map((item) => renderRoomCard(item, false))}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {/* TAB 2: ALL ROOMS RANKED BY INTEREST */}
        {tab === 'all' && (
          <div className="space-y-3.5">
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ค้นหาชื่อห้อง ตึก หรือกิจกรรม (เช่น UNO, QS, คาเฟ่)..."
                  aria-label="ค้นหาห้องตามความสนใจหรือชื่อตึก"
                  className="min-h-[44px] w-full rounded-[20px] border border-[#eadcc9] bg-white pl-9 pr-3 text-[16px] text-[#50484b] focus:border-teal-600 focus:outline-none sm:text-sm"
                />
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setFilterTags([...playerProfile.hobbies])}
                  className="min-h-[44px] rounded-[20px] bg-[#d26488] px-3 text-xs font-bold text-white hover:bg-teal-800 sm:text-sm"
                >
                  ใช้ความสนใจของฉัน
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFilterTags([]);
                    setSearchQuery('');
                  }}
                  className="min-h-[44px] rounded-[20px] border border-[#eadcc9] bg-white px-3 text-xs font-bold text-[#655a5a] hover:bg-slate-100 sm:text-sm"
                >
                  ดูทั้งหมด
                </button>
              </div>
            </div>

            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {HOBBY_TAGS.map((tag) => {
                const active = filterTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(filterTags, setFilterTags, tag)}
                    aria-pressed={active}
                    className={`min-h-[44px] shrink-0 rounded-full border px-3.5 text-xs font-bold transition ${
                      active
                        ? 'border-orange-500 bg-orange-100 text-orange-950'
                        : 'border-white bg-white text-[#655a5a] hover:bg-slate-100'
                    }`}
                  >
                    {active ? `✓ ${tag}` : tag}
                  </button>
                );
              })}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {rankedRooms.map((item) => renderRoomCard(item, true))}
            </div>
          </div>
        )}

        {/* TAB 3: CREATE NEW ROOM FROM 4 SCENE TEMPLATES */}
        {tab === 'create' && (
          <form onSubmit={handleCreateSubmit} className="space-y-4">
            <div
              className={`rounded-2xl border px-3.5 py-2.5 text-xs font-bold ${
                gpsVerifiedCampus
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                  : 'border-white bg-[#f7f2e9] text-slate-600'
              }`}
            >
              {gpsVerifiedCampus
                ? '📍 เช็กอินอยู่หน้างาน มน. จริง — ห้องที่สร้างจะได้รับป้ายยืนยันพิกัดแคมปัสอัตโนมัติ'
                : '💡 หากเปิดสแกน GPS จริงในเขต ม.นเรศวร (≤ 3 กม.) ห้องที่สร้างจะได้ป้าย "📍 อยู่หน้างาน มน. จริง" เพิ่มอัตโนมัติ'}
            </div>

            <div>
              <label className="block text-sm font-extrabold text-[#50484b]">
                ชื่อห้องกิจกรรม
                <input
                  type="text"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  maxLength={48}
                  placeholder="เช่น ติวแคลคูลัสก่อนสอบ ตึก QS"
                  className="mt-1.5 min-h-[44px] w-full rounded-[20px] border border-[#eadcc9] bg-white px-3 text-[16px] font-medium text-[#50484b] focus:border-teal-600 focus:outline-none sm:text-sm"
                />
              </label>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {QUICK_ROOM_NAMES.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => setRoomName(sample)}
                    className="min-h-[44px] rounded-full border border-white bg-[#f7f2e9] px-3 text-xs font-semibold text-[#655a5a] hover:bg-orange-50 hover:text-orange-900"
                  >
                    + {sample}
                  </button>
                ))}
              </div>
            </div>

            <fieldset>
              <legend className="mb-2 text-sm font-extrabold text-[#50484b]">
                เลือกฉากภายในห้องสำเร็จรูป (4 รูปแบบ)
              </legend>
              <div className="grid grid-cols-2 gap-2">
                {ROOM_TEMPLATES.map((tpl) => {
                  const selected = templateId === tpl.id;
                  return (
                    <button
                      type="button"
                      key={tpl.id}
                      onClick={() => setTemplateId(tpl.id)}
                      aria-pressed={selected}
                      className={`flex min-h-[52px] items-center gap-2 rounded-[20px] border-2 px-3 py-2 text-left text-xs font-extrabold transition sm:text-sm ${
                        selected
                          ? 'border-teal-600 bg-[#e4f2e7] text-teal-950'
                          : 'border-white bg-white text-[#655a5a] hover:bg-[#f7f2e9]'
                      }`}
                    >
                      <span className="text-lg">{tpl.icon}</span>
                      <span>{tpl.label}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm font-extrabold text-[#50484b]">
                ปักหมุดลงตึกบนแผนที่ 2.5D มน.
                <select
                  value={pinZoneId}
                  onChange={(e) => setPinZoneId(e.target.value as NuCampusZoneId)}
                  className="mt-1.5 min-h-[44px] w-full rounded-[20px] border border-[#eadcc9] bg-white px-3 text-[16px] font-semibold text-[#50484b] focus:border-teal-600 focus:outline-none sm:text-sm"
                >
                  {NU_CAMPUS_ZONES.map((zone) => (
                    <option key={zone.id} value={zone.id}>
                      {zone.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-sm font-extrabold text-[#50484b]">
                ป้ายบรรยากาศห้อง
                <select
                  value={vibeTag}
                  onChange={(e) => setVibeTag(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-[20px] border border-[#eadcc9] bg-white px-3 text-[16px] font-semibold text-[#50484b] focus:border-teal-600 focus:outline-none sm:text-sm"
                >
                  {ROOM_VIBES.map((vibe) => (
                    <option key={vibe} value={vibe}>
                      {vibe}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <fieldset>
              <legend className="mb-2 text-sm font-extrabold text-[#50484b]">
                แท็กความสนใจของห้อง (ช่วยให้เพื่อนค้นเจอไวขึ้น)
              </legend>
              <div className="flex flex-wrap gap-1.5">
                {HOBBY_TAGS.map((tag) => {
                  const selected = createTags.includes(tag);
                  return (
                    <button
                      type="button"
                      key={tag}
                      onClick={() => toggleTag(createTags, setCreateTags, tag)}
                      aria-pressed={selected}
                      className={`min-h-[44px] rounded-full border px-3.5 text-xs font-bold transition ${
                        selected
                          ? 'border-orange-500 bg-orange-100 text-orange-950'
                          : 'border-white bg-white text-[#655a5a] hover:bg-[#f7f2e9]'
                      }`}
                    >
                      {selected ? `✓ ${tag}` : tag}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block text-sm font-extrabold text-[#50484b]">
                อายุห้องชั่วคราว
                <select
                  value={durationHours}
                  onChange={(e) => setDurationHours(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-[20px] border border-[#eadcc9] bg-white px-2.5 text-[16px] font-semibold text-[#50484b] focus:border-teal-600 focus:outline-none sm:text-sm"
                >
                  <option value="1">1 ชั่วโมง</option>
                  <option value="2">2 ชั่วโมง</option>
                  <option value="forever">เปิดถาวร</option>
                </select>
              </label>

              <label className="block text-sm font-extrabold text-[#50484b]">
                จำนวนคนสูงสุด
                <select
                  value={maxCapacity}
                  onChange={(e) => setMaxCapacity(Number(e.target.value))}
                  className="mt-1.5 min-h-[44px] w-full rounded-[20px] border border-[#eadcc9] bg-white px-2.5 text-[16px] font-semibold text-[#50484b] focus:border-teal-600 focus:outline-none sm:text-sm"
                >
                  {[4, 8, 16, 30].map((count) => (
                    <option key={count} value={count}>
                      {count} คน
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-sm font-extrabold text-[#50484b]">
                รหัสล็อกห้อง (เว้นว่าง = สาธารณะ)
                <input
                  type="text"
                  value={roomPassword}
                  onChange={(e) => setRoomPassword(e.target.value)}
                  maxLength={20}
                  placeholder="ตั้งรหัสผ่าน (ถ้ามี)"
                  className="mt-1.5 min-h-[44px] w-full rounded-[20px] border border-[#eadcc9] bg-white px-3 text-[16px] font-medium text-[#50484b] focus:border-teal-600 focus:outline-none sm:text-sm"
                />
              </label>
            </div>

            <button
              type="submit"
              className="min-h-[48px] w-full rounded-[20px] bg-[#d26488] px-4 text-sm font-extrabold text-white shadow-md transition hover:bg-teal-800 active:scale-[0.99] sm:text-base"
            >
              🚀 สร้างห้องปักหมุดและวาร์ปเข้าทันที
            </button>
          </form>
        )}
      </div>
    </ModalShell>
  );
};
