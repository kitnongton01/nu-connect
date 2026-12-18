import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  DoorOpen,
  Gamepad2,
  MapPin,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type {
  AvatarCatalog,
  CampusRoom,
  MatchGoalType,
  NpcStudent,
  PlayerProfile,
  Point2D,
  RoomId,
} from '../../types';
import {
  FACULTY_OPTIONS,
  HOBBY_TAGS,
  MATCH_GOALS,
  MOCK_NPCS,
  SAFETY_PUBLIC_SPOTS,
} from '../../data/mockCampusData';
import { resolveAvailableLayers } from '../../services/avatarLoader';
import { calculateCompatibility, searchPeople } from '../../utils/compatibility';
import { rankRoomsByInterests } from '../../utils/roomMatching';
import { soundEffects } from '../../services/soundEffects';
import { AvatarCanvas } from '../AvatarCanvas';
import { ModalShell } from './ModalShell';

interface QuickMatchModalProps {
  blockedIds: string[];
  playerProfile: PlayerProfile;
  catalog: AvatarCatalog | null;
  rooms: CampusRoom[];
  onTeleportAndClose: (point: Point2D, announceText: string) => void;
  onTravelToRoom: (roomId: RoomId) => void;
  onOpenUno: () => void;
  onClose: () => void;
}

export const QuickMatchModal: React.FC<QuickMatchModalProps> = ({
  blockedIds,
  playerProfile,
  catalog,
  rooms,
  onTeleportAndClose,
  onTravelToRoom,
  onOpenUno,
  onClose,
}) => {
  const [selectedGoal, setSelectedGoal] = useState<MatchGoalType>(playerProfile.todayGoal);
  const [faculty, setFaculty] = useState<string>(FACULTY_OPTIONS[0]);
  const [selectedHobbies, setSelectedHobbies] = useState<string[]>(playerProfile.hobbies);
  const [consentChecked, setConsentChecked] = useState(false);
  const [consentError, setConsentError] = useState<string | null>(null);
  const [hasMatched, setHasMatched] = useState(false);

  const toggleHobby = (tag: string) => {
    setSelectedHobbies((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  };

  const activeGoal = MATCH_GOALS.find((g) => g.id === selectedGoal) ?? MATCH_GOALS[0];

  const matchedEntries = useMemo(() => {
    const queryProfile: PlayerProfile = {
      ...playerProfile,
      hobbies: selectedHobbies,
      todayGoal: selectedGoal,
    };

    const styles: Record<string, Pick<PlayerProfile['discovery'], 'habits' | 'socialStyle'>> = {
      npc_ton: { habits: ['late'], socialStyle: 'group' },
      npc_fern: { habits: ['early'], socialStyle: 'pair' },
      npc_pim: { habits: ['cafe'], socialStyle: 'small' },
      npc_khao: { habits: ['exercise', 'early'], socialStyle: 'group' },
      npc_mek: { habits: ['late', 'exercise'], socialStyle: 'pair' },
    };
    const candidates = MOCK_NPCS.map(npc => ({ ...npc, online: true, blockedIds: [], preferences: {
      discoverable: true, ...(styles[npc.id] ?? { habits: [], socialStyle: 'any' as const }),
    } }));
    return searchPeople(queryProfile, candidates, 'player', blockedIds,
      faculty === FACULTY_OPTIONS[0] ? undefined : faculty)
      .map(entry => ({ ...entry, rankScore: entry.compat.percent + entry.shared.length * 3 + (entry.style ? 2 : 0) }))
      .sort((a, b) => b.rankScore - a.rankScore || a.npc.id.localeCompare(b.npc.id))
      .slice(0, 3);
  }, [blockedIds, faculty, playerProfile, selectedGoal, selectedHobbies]);

  const topRecommendedRoom = useMemo(
    () => rankRoomsByInterests(rooms, selectedHobbies, selectedGoal)[0] ?? null,
    [rooms, selectedGoal, selectedHobbies]
  );

  const handleStartMatch = () => {
    if (!consentChecked) {
      soundEffects.playClick();
      setConsentError(
        'กรุณาติ๊กยืนยันความยินยอม (Consent Gate) และรับทราบแนวทางนัดพบในพื้นที่สาธารณะของ มน. ก่อนจับคู่เพื่อน'
      );
      return;
    }
    soundEffects.playSuccess();
    setConsentError(null);
    setHasMatched(true);
  };

  return (
    <ModalShell
      title="Quick Match — จับคู่เพื่อน มน."
      subtitle={`ดึงความสนใจของคุณ (${playerProfile.nickname}) มาจับคู่พร้อมคำนวณ % ความเข้ากันได้`}
      maxWidthClass="max-w-3xl"
      onClose={onClose}
    >
      {!hasMatched ? (
        <div className="space-y-5">
          {/* 1. Goal */}
          <div>
            <h3 className="mb-2 text-sm font-bold text-[#50484b]">1. วันนี้อยากทำอะไรดี?</h3>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {MATCH_GOALS.map((goal) => {
                const active = goal.id === selectedGoal;
                return (
                  <button
                    key={goal.id}
                    type="button"
                    onClick={() => setSelectedGoal(goal.id)}
                    aria-pressed={active}
                    className={`flex min-h-[72px] flex-col justify-between rounded-2xl border p-3 text-left transition ${
                      active
                        ? 'border-teal-600 bg-[#e4f2e7] ring-1 ring-teal-500'
                        : 'border-white bg-white hover:bg-[#f7f2e9]'
                    }`}
                  >
                    <div className="text-xs font-bold text-[#50484b] sm:text-sm">
                      {goal.title}
                    </div>
                    <div className="mt-1 text-[11px] leading-snug text-slate-600">
                      {goal.subtitle}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Faculty & Hobbies */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="qm-faculty"
                className="mb-1.5 block text-sm font-bold text-[#50484b]"
              >
                2. คณะที่อยากเจอ
              </label>
              <select
                id="qm-faculty"
                value={faculty}
                onChange={(e) => setFaculty(e.target.value)}
                className="min-h-[44px] w-full rounded-[20px] border border-[#eadcc9] bg-white px-3 text-[16px] font-medium text-[#50484b] focus:border-teal-600 focus:outline-none sm:text-sm"
              >
                {FACULTY_OPTIONS.map((fac) => (
                  <option key={fac} value={fac}>
                    {fac}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="mb-1.5 block text-sm font-bold text-[#50484b]">
                3. ความสนใจ / งานอดิเรก
              </span>
              <div className="flex flex-wrap gap-1.5">
                {HOBBY_TAGS.map((tag) => {
                  const selected = selectedHobbies.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleHobby(tag)}
                      aria-pressed={selected}
                      className={`min-h-[44px] rounded-full border px-3 text-xs font-semibold transition ${
                        selected
                          ? 'border-orange-500 bg-[#d26488] text-white'
                          : 'border-white bg-[#f7f2e9] text-[#655a5a] hover:bg-slate-100'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 3. Mandatory Consent Gate */}
          <div className="rounded-2xl border border-teal-200 bg-[#e4f2e7] p-4">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
              <div className="space-y-2 text-xs text-[#655a5a]">
                <p className="font-bold text-teal-950">
                  ด่านยินยอมเพื่อความปลอดภัย (Consent Gate — บังคับยืนยัน)
                </p>
                <p>
                  แนะนำให้นัดเจอเฉพาะใน<strong>พื้นที่สาธารณะของ ม.นเรศวร</strong> ที่มีคนพลุกพล่าน:
                </p>
                <ul className="list-disc space-y-0.5 pl-4 text-[11.5px] text-slate-600">
                  {SAFETY_PUBLIC_SPOTS.slice(0, 3).map((spot) => (
                    <li key={spot}>{spot}</li>
                  ))}
                </ul>

                <label className="mt-2 flex min-h-[44px] cursor-pointer items-start gap-2.5 rounded-[20px] border border-teal-200 bg-white p-2.5">
                  <input
                    id="consent-checkbox"
                    type="checkbox"
                    checked={consentChecked}
                    onChange={(e) => {
                      setConsentChecked(e.target.checked);
                      if (e.target.checked) setConsentError(null);
                    }}
                    className="mt-0.5 h-5 w-5 shrink-0 accent-teal-600"
                  />
                  <span className="text-xs font-semibold text-[#50484b]">
                    ฉันยินยอมแสดงสถานะการจับคู่จำลอง และจะนัดพบในพื้นที่สาธารณะของ มน. เท่านั้น
                    (ไม่เปิดเผยเบอร์โทรหรือที่อยู่ส่วนตัว)
                  </span>
                </label>
              </div>
            </div>
          </div>

          {consentError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[20px] border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{consentError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleStartMatch}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[20px] bg-[#d26488] px-5 py-2.5 text-sm font-bold text-white shadow hover:bg-[#d26488] active:scale-95 sm:w-auto"
            >
              <Sparkles className="h-4 w-4" />
              <span>เริ่มจับคู่เพื่อน (Quick Match)</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-teal-200 bg-[#e4f2e7] px-4 py-3">
            <div className="flex items-center gap-2 text-xs font-bold text-teal-900 sm:text-sm">
              <CheckCircle2 className="h-5 w-5 text-teal-600" />
              <span>พบเพื่อนนิสิต มน. ที่เป้าหมายตรงกัน ({activeGoal.title})</span>
            </div>
            <button
              type="button"
              onClick={() => setHasMatched(false)}
              className="min-h-[44px] rounded-lg px-2.5 text-xs font-bold text-teal-700 hover:bg-[#e4f2e7]"
            >
              ปรับตัวกรองใหม่
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {matchedEntries.map(({ npc, compat }: { npc: NpcStudent; compat: ReturnType<typeof calculateCompatibility> }) => (
              <article
                key={npc.id}
                className="flex flex-col justify-between rounded-2xl border border-white bg-white p-3 shadow-xs"
              >
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="rounded-full bg-[#d26488] px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                      เข้ากันได้ {compat.percent}%
                    </span>
                    {compat.sameFaculty && (
                      <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-bold text-orange-800">
                        คณะเดียวกัน
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <AvatarCanvas
                      config={{
                        ...npc.avatar,
                        enabledLayerIds: resolveAvailableLayers(
                          npc.preferredLayers,
                          npc.avatar.enabledLayerIds,
                          catalog
                        ),
                      }}
                      size={74}
                      className="shrink-0 rounded-[20px] bg-[#fffaf2]"
                    />
                    <div className="min-w-0">
                      <h4 className="truncate text-sm font-bold text-[#50484b]">{npc.name}</h4>
                      <p className="text-[11px] font-medium text-orange-600">
                        {npc.faculty} · {npc.year}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 text-[10.5px] text-slate-500">
                        <MapPin className="h-3 w-3 shrink-0" />
                        <span className="truncate">{npc.meetingSpot}</span>
                      </p>
                    </div>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-1">
                    {npc.hobbies.map((hobby) => {
                      const matched = compat.matchedHobbies.includes(hobby);
                      return (
                        <span
                          key={hobby}
                          className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                            matched
                              ? 'bg-[#d26488] text-white'
                              : 'bg-slate-100 text-[#655a5a]'
                          }`}
                        >
                          {matched ? `✓ ${hobby}` : hobby}
                        </span>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onTeleportAndClose(
                      npc.position,
                      `วาร์ปมาทักทาย ${npc.nickname} ที่ ${npc.meetingSpot}`
                    )
                  }
                  className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-[20px] bg-[#d26488] px-3 text-xs font-bold text-white hover:bg-[#b95076]"
                >
                  <Compass className="h-3.5 w-3.5" />
                  <span>ไปหา {npc.nickname} ในฉาก</span>
                </button>
              </article>
            ))}
          </div>

          {/* Top Interest-Matched Room Card */}
          {topRecommendedRoom && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-orange-200 bg-orange-50/80 p-3.5">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#d26488] px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                    ห้องแนะนำที่ตรงความสนใจของคุณ · {topRecommendedRoom.matchPercent}%
                  </span>
                  <span className="text-xs font-extrabold text-[#50484b] sm:text-sm">
                    {topRecommendedRoom.room.name}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  {topRecommendedRoom.room.subtitle}
                </p>
                {topRecommendedRoom.matchedTags.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {topRecommendedRoom.matchedTags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-[#d26488] px-2 py-0.5 text-[10px] font-bold text-white"
                      >
                        ✓ {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => onTravelToRoom(topRecommendedRoom.room.id)}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-[20px] bg-[#d26488] px-4 text-xs font-extrabold text-white shadow hover:bg-[#b95076] active:scale-95"
              >
                <DoorOpen className="h-4 w-4" />
                <span>ไปห้องนี้เลย</span>
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() =>
                onTeleportAndClose(
                  activeGoal.targetPoint,
                  `เดินมาที่โซน ${activeGoal.title} แล้ว!`
                )
              }
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[20px] border border-[#eadcc9] bg-white px-4 text-xs font-bold text-[#50484b] hover:bg-[#f7f2e9]"
            >
              <MapPin className="h-4 w-4 text-orange-500" />
              <span>{activeGoal.actionLabel}</span>
            </button>

            {selectedGoal === 'uno' && (
              <button
                type="button"
                onClick={onOpenUno}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[20px] bg-[#fffaf2]0 px-4 text-xs font-bold text-white hover:bg-amber-600"
              >
                <Gamepad2 className="h-4 w-4" />
                <span>เปิดโต๊ะ UNO Party ทันที</span>
              </button>
            )}
          </div>
        </div>
      )}
    </ModalShell>
  );
};
