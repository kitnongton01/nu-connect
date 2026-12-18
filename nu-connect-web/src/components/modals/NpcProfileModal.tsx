import React, { useMemo, useState } from 'react';
import {
  Gamepad2,
  MapPin,
  MessageSquare,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type {
  AvatarCatalog,
  AvatarConfig,
  NpcStudent,
  PlayerProfile,
  Point2D,
} from '../../types';
import { resolveAvailableLayers } from '../../services/avatarLoader';
import { calculateCompatibility } from '../../utils/compatibility';
import { soundEffects } from '../../services/soundEffects';
import { AvatarCanvas } from '../AvatarCanvas';
import { ModalShell } from './ModalShell';

interface NpcProfileModalProps {
  npc: NpcStudent;
  catalog: AvatarCatalog | null;
  playerProfile: PlayerProfile;
  onQuickInteract: (npc: NpcStudent, promptText: string, replyText: string) => void;
  onWalkToSpot: (pos: Point2D, announceText: string) => void;
  onOpenUno: () => void;
  onOpenSafety: (npc: NpcStudent) => void;
  onClose: () => void;
}

const QUICK_REPLIES: Array<{
  id: string;
  label: string;
  replyByGoal: (npc: NpcStudent) => string;
}> = [
  {
    id: 'wave',
    label: 'ทักทาย 👋',
    replyByGoal: (npc) => `สวัสดีจ้า! เรา${npc.nickname} (${npc.faculty.replace('คณะ', '')}) ยินดีที่ได้รู้จักนะ 👋`,
  },
  {
    id: 'study',
    label: 'ชวนติวหนังสือ 📚',
    replyByGoal: (npc) => `ได้เลย! นัดเจอกันที่ ${npc.meetingSpot} นะ เดี๋ยวเอาชีทไปด้วย 📚`,
  },
  {
    id: 'uno',
    label: 'ชวนเล่น UNO 🃏',
    replyByGoal: () => `จัดไป! โต๊ะ UNO ฝั่งซ้ายกำลังรอคนครบ 4 คนอยู่เลย 🃏`,
  },
  {
    id: 'cafe',
    label: 'ชวนไปคาเฟ่ท่าโพธิ์ ☕',
    replyByGoal: () => `ไปด้วยสิ! แวะรับคูปองส่วนลดที่บูธท่าโพธิ์ก่อนนะ ☕`,
  },
];

export const NpcProfileModal: React.FC<NpcProfileModalProps> = ({
  npc,
  catalog,
  playerProfile,
  onQuickInteract,
  onWalkToSpot,
  onOpenUno,
  onOpenSafety,
  onClose,
}) => {
  const [npcReply, setNpcReply] = useState<string>(npc.speechLines[0] || 'สวัสดีชาว มน.!');

  const resolvedConfig: AvatarConfig = useMemo(
    () => ({
      ...npc.avatar,
      enabledLayerIds: resolveAvailableLayers(
        npc.preferredLayers,
        npc.avatar.enabledLayerIds,
        catalog
      ),
    }),
    [catalog, npc]
  );

  const compat = useMemo(
    () => calculateCompatibility(playerProfile, npc),
    [npc, playerProfile]
  );

  const handleQuickAction = (action: (typeof QUICK_REPLIES)[number]) => {
    const reply = action.replyByGoal(npc);
    soundEffects.playWave();
    setNpcReply(reply);
    onQuickInteract(npc, action.label, reply);
  };

  return (
    <ModalShell
      title={`โปรไฟล์นิสิต: ${npc.name}`}
      subtitle={`${npc.faculty} · ${npc.year}`}
      maxWidthClass="max-w-2xl"
      headerActions={
        <button
          type="button"
          onClick={() => onOpenSafety(npc)}
          className="inline-flex min-h-[44px] items-center gap-1 rounded-[20px] border border-rose-200 bg-rose-50 px-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
        >
          <ShieldAlert className="h-4 w-4" />
          <span className="hidden sm:inline">รายงาน / บล็อก / ปิดเสียง</span>
          <span className="sm:hidden">รายงาน</span>
        </button>
      }
      onClose={onClose}
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-[175px_minmax(0,1fr)]">
          {/* Portrait */}
          <div className="flex flex-col items-center justify-center rounded-2xl border border-white bg-gradient-to-b from-sky-50 to-amber-50 p-3">
            <AvatarCanvas config={resolvedConfig} size={150} />
            <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#d26488] px-3 py-0.5 text-xs font-extrabold text-white">
              <Sparkles className="h-3.5 w-3.5" />
              เข้ากันได้ {compat.percent}%
            </span>
          </div>

          {/* Info & Hobbies */}
          <div className="flex flex-col justify-between space-y-3">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-lg bg-orange-100 px-2 py-0.5 text-xs font-bold text-orange-800">
                  {npc.faculty} · {npc.year}
                </span>
                {compat.sameFaculty && (
                  <span className="rounded-lg bg-[#e4f2e7] px-2 py-0.5 text-xs font-bold text-teal-800">
                    คณะเดียวกัน!
                  </span>
                )}
              </div>

              <p className="flex items-center gap-1.5 text-xs text-slate-600">
                <MapPin className="h-4 w-4 shrink-0 text-orange-500" />
                <span>จุดนัดพบแนะนำ: {npc.meetingSpot}</span>
              </p>

              <div>
                <p className="mb-1 text-xs font-bold text-[#655a5a]">ความสนใจ:</p>
                <div className="flex flex-wrap gap-1.5">
                  {npc.hobbies.map((hobby) => {
                    const isMatch = compat.matchedHobbies.includes(hobby);
                    return (
                      <span
                        key={hobby}
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                          isMatch
                            ? 'bg-[#d26488] text-white'
                            : 'bg-slate-100 text-[#655a5a]'
                        }`}
                      >
                        {isMatch ? `✓ ${hobby}` : hobby}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Live NPC Reply Box */}
            <div className="rounded-2xl border border-amber-200 bg-[#fffaf2]/80 p-3">
              <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-orange-700">
                <MessageSquare className="h-3.5 w-3.5" />
                <span>{npc.nickname} ตอบกลับ:</span>
              </div>
              <p className="text-xs font-semibold text-[#50484b] sm:text-sm">“{npcReply}”</p>
            </div>
          </div>
        </div>

        {/* Quick Interaction Buttons */}
        <div>
          <p className="mb-2 text-xs font-bold text-[#50484b]">
            ส่งข้อความทักทายด่วน (เด้งบอลลูนบนหัว + บันทึกในแชตลาน):
          </p>
          <div className="flex flex-wrap gap-2">
            {QUICK_REPLIES.map((action) => (
              <button
                key={action.id}
                type="button"
                onClick={() => handleQuickAction(action)}
                className="min-h-[44px] rounded-[20px] border border-white bg-white px-3 text-xs font-bold text-[#50484b] shadow-xs transition hover:border-orange-300 hover:bg-orange-50 active:scale-95"
              >
                {action.label}
              </button>
            ))}
          </div>
        </div>

        {/* Shortcut Actions */}
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={onOpenUno}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-[20px] bg-[#fffaf2]0 px-3 text-xs font-bold text-white shadow hover:bg-amber-600"
          >
            <Gamepad2 className="h-4 w-4" />
            <span>ชวนเล่น UNO Party</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onWalkToSpot(npc.position, `เดินมาหา ${npc.nickname} ที่ ${npc.meetingSpot}`)
            }
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[20px] border border-[#eadcc9] bg-white px-4 text-xs font-bold text-[#50484b] hover:bg-[#f7f2e9]"
          >
            <MapPin className="h-4 w-4 text-orange-500" />
            <span>เดินไปจุดนัดพบ</span>
          </button>
        </div>
      </div>
    </ModalShell>
  );
};
