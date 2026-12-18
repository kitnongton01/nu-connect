import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Coffee,
  DoorOpen,
  Gamepad2,
  MapPin,
  Menu,
  MessageCircle,
  Radar,
  RotateCcw,
  Send,
  ShieldAlert,
  Shirt,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  CampusRoom,
  ChatMessage,
  MapPortalSpec,
  MapPropInteractionType,
  MapPropSpec,
  MapZonesConfig,
  ModalName,
  NpcStudent,
  PlayerProfile,
  Point2D,
  RigClipName,
} from '../types';
import { QUICK_EMOJIS } from '../data/mockCampusData';
import { MiniMapWidget } from './MiniMapWidget';
import { ThumbJoystick } from './ThumbJoystick';

const REACTION_STICKERS = ['❤️', '✨', '🔥', '☕', '🎵'];

interface PlazaHudProps {
  playerProfile: PlayerProfile;
  playerMoodTag: string;
  onSetPlayerMoodTag: (tag:string)=>void;
  currentRoom: CampusRoom;
  mapConfig: MapZonesConfig;
  roomPortals: MapPortalSpec[];
  npcs: NpcStudent[];
  blockedNpcIds: string[];
  playerPosition: Point2D;
  chatMessages: ChatMessage[];
  nearbyProp: MapPropSpec | null;
  nearbyPortal: MapPortalSpec | null;
  dpadVectorRef: React.MutableRefObject<Point2D>;
  claimedCouponsCount: number;
  audioMuted: boolean;
  onToggleMute: () => void;
  onOpenModal: (modal: Exclude<ModalName, null>) => void;
  onInteractProp: (type: MapPropInteractionType) => void;
  onTriggerPortal: (portal: MapPortalSpec) => void;
  onSendChat: (text: string) => void;
  onPlayEmote: (clip: Extract<RigClipName, 'wave' | 'jump'>) => void;
  onTriggerReaction: (emoji: string) => void;
  onResetOnboarding: () => void;
}

export const PlazaHud: React.FC<PlazaHudProps> = React.memo(({
  playerProfile,
  playerMoodTag,
  onSetPlayerMoodTag,
  currentRoom,
  mapConfig,
  roomPortals,
  npcs,
  blockedNpcIds,
  playerPosition,
  chatMessages,
  nearbyProp,
  nearbyPortal,
  dpadVectorRef,
  claimedCouponsCount,
  audioMuted,
  onToggleMute,
  onOpenModal,
  onInteractProp,
  onTriggerPortal,
  onSendChat,
  onPlayEmote,
  onTriggerReaction,
  onResetOnboarding,
}) => {
  const [chatInput, setChatInput] = useState('');
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const [desktopChatExpanded, setDesktopChatExpanded] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [reactionsOpen, setReactionsOpen] = useState(false);

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    onSendChat(chatInput);
    setChatInput('');
  };

  const latestMessage = chatMessages[chatMessages.length - 1];
  const recentMessages = chatMessages.slice(desktopChatExpanded || mobileChatOpen ? -6 : -3);

  const openAndCloseMobileDock = (modal: Exclude<ModalName, null>) => {
    setMobileMenuOpen(false);
    onOpenModal(modal);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] sm:p-4">
      {/* Top Bar */}
      <header className="flex flex-col gap-2">
        {/* Compact 1-Row Top Bar on Mobile, Full Toolbar on Desktop */}
        <div className="flex items-center justify-between gap-1 sm:items-start sm:gap-2">
          {/* Left: Brand + Profile + Room Switcher */}
          <div className="pointer-events-auto flex min-w-0 items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={onResetOnboarding}
              title="ตั้งค่าโปรไฟล์ / เริ่มเดโมใหม่"
              className="flex min-h-[44px] min-w-0 max-w-[116px] items-center gap-1.5 rounded-2xl border border-white/90 bg-white/95 px-2 py-1.5 text-left shadow-md transition hover:bg-orange-50 active:scale-95 sm:max-w-none sm:gap-2 sm:px-3"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[20px] bg-[#d26488] text-[11px] font-extrabold text-white">
                NU
              </span>
              <span className="min-w-0 leading-tight">
                <span className="flex items-center gap-1.5">
                  <span className="truncate text-xs font-bold text-[#50484b] sm:text-sm">
                    {playerProfile.nickname}
                  </span>
                </span>
                <span className="block truncate text-[10px] font-medium text-slate-500">
                  {playerProfile.faculty.replace('คณะ', '')}
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => onOpenModal('rooms')}
              aria-label="สลับห้อง NU CONNECT"
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-2xl border border-white/90 bg-white/95 px-2 py-1.5 text-xs font-bold text-[#50484b] shadow-md transition hover:bg-[#f7f2e9] active:scale-95 sm:gap-1.5 sm:px-3"
            >
              <DoorOpen className="h-4 w-4 shrink-0 text-teal-600" />
              <span className="max-w-[66px] truncate sm:max-w-[170px]">
                {currentRoom.shortName}
              </span>
              <span className="hidden rounded-full bg-[#e4f2e7] px-1.5 py-0.5 text-[10px] font-bold text-teal-700 sm:inline">
                {currentRoom.occupancy}/{currentRoom.maxCapacity}
              </span>
            </button>
          </div>

          {/* Mobile Controls (< 768px) */}
          <div className="pointer-events-auto flex shrink-0 items-center gap-1 md:hidden">
            <button
              type="button"
              onClick={onToggleMute}
              aria-pressed={audioMuted}
              aria-label={audioMuted ? 'เปิดเสียงเอฟเฟกต์' : 'ปิดเสียงเอฟเฟกต์'}
              className={`inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-[20px] border shadow-md active:scale-95 ${
                audioMuted
                  ? 'border-[#eadcc9] bg-slate-100 text-slate-500'
                  : 'border-orange-200 bg-white/95 text-orange-600'
              }`}
            >
              {audioMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => onOpenModal('quick_match')}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1 whitespace-nowrap rounded-[20px] bg-[#d26488] px-2 text-xs font-bold text-white shadow-md active:scale-95"
            >
              <Users className="h-4 w-4" />
              <span>จับคู่</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label="เปิดเมนูฟีเจอร์ทั้งหมด"
              className="inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-[20px] border border-white bg-white/95 text-[#50484b] shadow-md active:scale-95"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>

          {/* Desktop Action Bar (>= 768px) */}
          <nav
            aria-label="เมนูลัด NU CONNECT"
            className="pointer-events-auto hidden flex-wrap items-center justify-end gap-1.5 md:flex"
          >
            <button
              type="button"
              onClick={() => onOpenModal('wardrobe')}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[20px] border border-orange-200 bg-white/95 px-2.5 py-2 text-xs font-bold text-[#50484b] shadow-md transition hover:bg-orange-50 active:scale-95"
            >
              <Shirt className="h-4 w-4 text-orange-500" />
              <span>แต่งตัว</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenModal('quick_match')}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[20px] border border-teal-200 bg-[#d26488] px-2.5 py-2 text-xs font-bold text-white shadow-md transition hover:bg-[#d26488] active:scale-95"
            >
              <Users className="h-4 w-4" />
              <span>Quick Match</span>
            </button>

            <button type="button" onClick={() => onOpenModal('games')} className="min-h-[44px] rounded-[20px] border border-amber-200 bg-white/95 px-2.5 text-xs font-bold shadow-md">โต๊ะเกม</button>
            <button type="button" onClick={() => onOpenModal('activities')} className="min-h-[44px] rounded-[20px] border border-cyan-200 bg-white/95 px-2.5 text-xs font-bold shadow-md">กิจกรรม</button>
            <button type="button" onClick={() => onOpenModal('live')} className="min-h-[44px] rounded-[20px] border border-indigo-200 bg-white/95 px-2.5 text-xs font-bold shadow-md">เพื่อนออนไลน์</button>
            <button type="button" aria-label="ตั้งค่าการค้นหาเพื่อน" onClick={() => onOpenModal('discovery_profile')} className="min-h-[44px] rounded-[20px] border border-teal-200 bg-white/95 px-2.5 text-xs font-bold shadow-md">ค้นหาเพื่อน</button>

            <button
              type="button"
              onClick={() => onOpenModal('nearby_scan')}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[20px] border border-emerald-200 bg-emerald-600 px-2.5 py-2 text-xs font-bold text-white shadow-md transition hover:bg-emerald-700 active:scale-95"
            >
              <Radar className="h-4 w-4" />
              <span>สแกนใกล้ฉัน</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenModal('uno')}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[20px] border border-amber-200 bg-white/95 px-2.5 py-2 text-xs font-bold text-[#50484b] shadow-md transition hover:bg-[#fffaf2] active:scale-95"
            >
              <Gamepad2 className="h-4 w-4 text-amber-600" />
              <span>UNO</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenModal('cafe_coupon')}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[20px] border border-rose-200 bg-white/95 px-2.5 py-2 text-xs font-bold text-[#50484b] shadow-md transition hover:bg-rose-50 active:scale-95"
            >
              <Coffee className="h-4 w-4 text-rose-500" />
              <span>คูปอง{claimedCouponsCount > 0 ? ` (${claimedCouponsCount})` : ''}</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenModal('safety')}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[20px] border border-white bg-white/95 px-2.5 py-2 text-xs font-bold text-[#655a5a] shadow-md transition hover:bg-slate-100 active:scale-95"
              aria-label="ศูนย์ความปลอดภัยและรายงาน"
            >
              <ShieldAlert className="h-4 w-4 text-slate-600" />
              <span>ปลอดภัย</span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-pressed={audioMuted}
              aria-label={audioMuted ? 'เปิดเสียงเอฟเฟกต์' : 'ปิดเสียงเอฟเฟกต์'}
              title={audioMuted ? 'เปิดเสียงเอฟเฟกต์' : 'ปิดเสียงเอฟเฟกต์'}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-[20px] border px-2.5 py-2 text-xs font-bold shadow-md transition active:scale-95 ${
                audioMuted
                  ? 'border-[#eadcc9] bg-slate-100 text-slate-500'
                  : 'border-orange-200 bg-white/95 text-orange-600 hover:bg-orange-50'
              }`}
            >
              {audioMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              <span className="hidden lg:inline">{audioMuted ? 'ปิดเสียง' : 'เสียง'}</span>
            </button>

            <button
              type="button"
              onClick={onResetOnboarding}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-[20px] border border-white bg-white/95 px-2.5 py-2 text-xs font-bold text-slate-600 shadow-md transition hover:bg-slate-100 active:scale-95"
              title="ตั้งค่าโปรไฟล์ / เริ่มเดโมใหม่"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">เริ่มเดโมใหม่</span>
            </button>
          </nav>
        </div>

        {/* Collapsible Mobile Action Dock (< 768px) */}
        {mobileMenuOpen && (
          <nav
            aria-label="เมนูด่วนมือถือ"
            className="pointer-events-auto grid grid-cols-3 gap-1.5 rounded-2xl border border-white bg-white/95 p-2 shadow-xl md:hidden"
          >
            <button
              type="button"
              onClick={() => openAndCloseMobileDock('wardrobe')}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-[20px] bg-orange-50 px-2 text-xs font-bold text-orange-900"
            >
              <Shirt className="h-4 w-4 text-orange-500" />
              <span>แต่งตัว</span>
            </button>
            <button
              type="button"
              onClick={() => openAndCloseMobileDock('nearby_scan')}
              className="flex min-h-[44px] items-center justify-center gap-1 rounded-[20px] bg-emerald-50 px-1.5 text-xs font-bold text-emerald-900"
            >
              <Radar className="h-4 w-4 shrink-0 text-emerald-600" />
              <span className="truncate">สแกนใกล้ฉัน</span>
            </button>
            <button
              type="button"
              onClick={() => openAndCloseMobileDock('uno')}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-[20px] bg-[#fffaf2] px-2 text-xs font-bold text-amber-900"
            >
              <Gamepad2 className="h-4 w-4 text-amber-600" />
              <span>UNO</span>
            </button>
            <button type="button" onClick={() => openAndCloseMobileDock('games')} className="min-h-[44px] rounded-[20px] bg-[#fffaf2] px-2 text-xs font-bold text-amber-900">โต๊ะเกม</button>
            <button type="button" onClick={() => openAndCloseMobileDock('activities')} className="min-h-[44px] rounded-[20px] bg-cyan-50 px-2 text-xs font-bold text-cyan-900">กิจกรรม</button>
            <button type="button" onClick={() => openAndCloseMobileDock('live')} className="min-h-[44px] rounded-[20px] bg-indigo-50 px-2 text-xs font-bold text-indigo-900">เพื่อนออนไลน์</button>
            <button type="button" aria-label="ตั้งค่าการค้นหาเพื่อน" onClick={() => openAndCloseMobileDock('discovery_profile')} className="min-h-[44px] rounded-[20px] bg-[#e4f2e7] px-2 text-xs font-bold text-teal-900">ตั้งค่าค้นหาเพื่อน</button>
            <button
              type="button"
              onClick={() => openAndCloseMobileDock('rooms')}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-[20px] bg-[#e4f2e7] px-2 text-xs font-bold text-teal-900"
            >
              <MapPin className="h-4 w-4 text-teal-600" />
              <span>แผนที่</span>
            </button>
            <button
              type="button"
              onClick={() => openAndCloseMobileDock('cafe_coupon')}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-[20px] bg-rose-50 px-2 text-xs font-bold text-rose-900"
            >
              <Coffee className="h-4 w-4 text-rose-500" />
              <span>คูปอง{claimedCouponsCount > 0 ? ` (${claimedCouponsCount})` : ''}</span>
            </button>
            <button
              type="button"
              onClick={() => openAndCloseMobileDock('safety')}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-[20px] bg-slate-100 px-2 text-xs font-bold text-[#50484b]"
            >
              <ShieldAlert className="h-4 w-4 text-slate-600" />
              <span>ปลอดภัย</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onResetOnboarding();
              }}
              className="col-span-3 flex min-h-[44px] items-center justify-center gap-1.5 rounded-[20px] bg-slate-100 px-2 text-xs font-bold text-[#655a5a]"
            >
              <RotateCcw className="h-4 w-4" />
              <span>ตั้งค่าโปรไฟล์ / เริ่มเดโมใหม่</span>
            </button>
          </nav>
        )}

        {/* Top-Right Compact Mini-Map HUD + Overhead Mood Tag Selector */}
        <div className={`flex flex-col items-end gap-1.5 ${mobileMenuOpen ? 'hidden md:flex' : ''}`}>
          <MiniMapWidget
            currentRoom={currentRoom}
            mapConfig={mapConfig}
            portals={roomPortals}
            npcs={npcs}
            blockedNpcIds={blockedNpcIds}
            playerPosition={playerPosition}
            onOpenWorldMap={() => onOpenModal('rooms')}
          />
          <div className="pointer-events-auto">
            <select
              aria-label="ป้ายสถานะบนหัวตัวละคร"
              value={playerMoodTag}
              onChange={(e) => onSetPlayerMoodTag(e.target.value)}
              className={`min-h-[44px] w-[124px] truncate rounded-[20px] border px-2 text-[16px] font-bold shadow-md transition focus:outline-none sm:w-[174px] sm:text-xs ${
                playerMoodTag
                  ? 'border-teal-500 bg-[#e4f2e7]/95 text-teal-900'
                  : 'border-white bg-white/95 text-[#655a5a]'
              }`}
            >
              <option value="">💬 ป้ายบนหัว: ซ่อน</option>
              <option value="พร้อมเล่น UNO">🃏 พร้อมเล่น UNO</option>
              <option value="โหมดอ่านหนังสือ">📚 โหมดอ่านหนังสือ</option>
              <option value="หาตี้คาเฟ่">☕ หาตี้คาเฟ่</option>
              <option value="ทักมาคุยได้">👋 ทักมาคุยได้</option>
            </select>
          </div>
        </div>
      </header>

      {/* Bottom Area: Proximity CTA + Collapsible Chat + 360° Thumb Joystick */}
      <div className="flex flex-col gap-2">
        {/* Proximity Prompt (Map Portal and/or Interactive Prop) */}
        {(nearbyPortal || nearbyProp?.interaction) && (
          <div className="flex flex-wrap justify-center gap-2">
            {nearbyPortal && (
              <button
                type="button"
                onClick={() => onTriggerPortal(nearbyPortal)}
                className="pointer-events-auto inline-flex min-h-[46px] items-center gap-2 rounded-full border-2 border-white bg-indigo-600 px-5 py-2 text-sm font-bold text-white shadow-lg transition hover:bg-indigo-700 active:scale-95"
              >
                <DoorOpen className="h-4 w-4" />
                <span>เดินทางไป {nearbyPortal.label.replace(/^ไป/, '')}</span>
              </button>
            )}
            {nearbyProp?.interaction && (
              <button
                type="button"
                onClick={() => onInteractProp(nearbyProp.interaction!.type)}
                className="pointer-events-auto inline-flex min-h-[46px] items-center gap-2 rounded-full border-2 border-white bg-[#d26488] px-5 py-2 text-sm font-bold text-white shadow-lg transition hover:bg-[#b95076] active:scale-95"
              >
                <Sparkles className="h-4 w-4" />
                <span>{nearbyProp.interaction.label}</span>
              </button>
            )}
          </div>
        )}

        <div className="flex items-end justify-between gap-2">
          {/* Bottom-Left Column: Quick Reactions + Quick Emotes + Chat */}
          <div className="flex min-w-0 max-w-[calc(100vw-124px)] flex-col gap-1.5 sm:max-w-none">
            {reactionsOpen && (
              <div
                role="group"
                aria-label="เลือกรีแอ็กชันลอยบนหัว"
                className="pointer-events-auto inline-flex w-fit items-center gap-1 rounded-2xl border border-orange-200 bg-white/95 p-1 shadow-lg"
              >
                {REACTION_STICKERS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => {
                      onTriggerReaction(emoji);
                      setReactionsOpen(false);
                    }}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-[20px] text-lg transition hover:bg-orange-50 active:scale-90"
                    aria-label={`ปล่อยรีแอ็กชัน ${emoji}`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            )}

            <div className="pointer-events-auto flex flex-wrap items-center gap-1 sm:gap-1.5">
              <button
                type="button"
                onClick={() => onPlayEmote('wave')}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-orange-200 bg-white/95 px-2.5 text-xs font-bold text-[#50484b] shadow-md transition hover:bg-orange-50 active:scale-95 sm:px-3"
              >
                <span>👋 โบกมือ</span>
              </button>
              <button
                type="button"
                onClick={() => onPlayEmote('jump')}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-teal-200 bg-white/95 px-2.5 text-xs font-bold text-[#50484b] shadow-md transition hover:bg-[#e4f2e7] active:scale-95 sm:px-3"
              >
                <span>🎉 กระโดด</span>
              </button>
              <button
                type="button"
                onClick={() => setReactionsOpen((prev) => !prev)}
                aria-expanded={reactionsOpen}
                className={`inline-flex min-h-[44px] items-center gap-1 rounded-full border px-2.5 text-xs font-bold shadow-md transition active:scale-95 sm:px-3 ${
                  reactionsOpen
                    ? 'border-orange-500 bg-[#d26488] text-white'
                    : 'border-amber-200 bg-white/95 text-[#50484b] hover:bg-[#fffaf2]'
                }`}
              >
                <span>✨ รีแอ็ก</span>
              </button>
            </div>

            <section
              aria-label="แชตลาน NU Plaza"
              className="pointer-events-auto w-full"
            >
            {/* Mobile Collapsed Pill (< 640px when !mobileChatOpen) */}
            {!mobileChatOpen && (
              <button
                type="button"
                onClick={() => setMobileChatOpen(true)}
                className="flex min-h-[44px] w-full items-center gap-2 rounded-2xl border border-slate-700/70 bg-slate-900/84 px-3 py-2 text-left text-white shadow-lg sm:hidden"
              >
                <MessageCircle className="h-4 w-4 shrink-0 text-orange-300" />
                <span className="min-w-0 flex-1 truncate text-xs">
                  <strong className="text-orange-300">{latestMessage?.senderName}: </strong>
                  {latestMessage?.text}
                </span>
                <ChevronUp className="h-4 w-4 shrink-0 text-slate-300" />
              </button>
            )}

            {/* Expanded Chat Card (always on sm:+, toggleable on mobile) */}
            <div
              className={`${
                mobileChatOpen ? 'flex' : 'hidden sm:flex'
              } w-[245px] flex-col gap-1.5 rounded-2xl border border-slate-700/70 bg-slate-900/84 p-2 text-white shadow-lg sm:w-[340px] sm:p-2.5`}
            >
              <div className="flex items-center justify-between text-[11px] text-slate-200">
                <span className="font-semibold">แชต: {currentRoom.shortName}</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setDesktopChatExpanded((prev) => !prev)}
                    className="hidden min-h-[44px] rounded-full px-2 text-[11px] font-medium text-orange-300 hover:bg-white/10 sm:inline-flex sm:items-center"
                  >
                    {desktopChatExpanded ? 'ย่อลง' : 'ดูเพิ่ม'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileChatOpen(false)}
                    className="inline-flex min-h-[44px] items-center gap-0.5 rounded-full px-2 text-[11px] font-semibold text-orange-300 sm:hidden"
                    aria-label="พับกล่องแชต"
                  >
                    <span>พับ</span>
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="max-h-24 space-y-1 overflow-y-auto pr-1 text-[11.5px] leading-snug sm:max-h-28">
                {recentMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={msg.isSystem ? 'text-amber-200' : 'text-white'}
                  >
                    <span className="font-bold text-orange-300">{msg.senderName}: </span>
                    <span>{msg.text}</span>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                {QUICK_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => onSendChat(emoji)}
                    className="inline-flex h-8 min-w-[30px] shrink-0 items-center justify-center rounded-lg bg-white/12 text-sm hover:bg-white/25 active:scale-95"
                    aria-label={`ส่งอีโมจิ ${emoji}`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>

              <form onSubmit={handleChatSubmit} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="พิมพ์ทักทาย..."
                  maxLength={80}
                  className="min-h-[44px] min-w-0 flex-1 rounded-[20px] border border-white/25 bg-white/15 px-2.5 text-[16px] text-white placeholder:text-slate-300 focus:border-orange-400 focus:outline-none sm:text-xs"
                />
                <button
                  type="submit"
                  className="inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-[20px] bg-[#d26488] text-white shadow hover:bg-[#b95076] active:scale-95"
                  aria-label="ส่งข้อความแชต"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </div>
          </section>
          </div>

          {/* Bottom-Right 360° Floating Thumb Joystick */}
          <ThumbJoystick vectorRef={dpadVectorRef} />
        </div>
      </div>
    </div>
  );
});
