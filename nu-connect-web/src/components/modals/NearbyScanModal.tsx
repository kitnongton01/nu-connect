import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Compass,
  DoorOpen,
  Hand,
  MapPin,
  Navigation,
  Radar,
  RefreshCw,
  ShieldCheck,
  ShieldOff,
  UserRound,
} from 'lucide-react';
import type {
  AvatarCatalog,
  AvatarConfig,
  GeoConsentRecord,
  GeoCoordinates,
  GeoPermissionState,
  GeoScanSource,
  NearbyScannedPerson,
  NpcStudent,
  PlayerProfile,
  RoomId,
} from '../../types';
import { resolveAvailableLayers } from '../../services/avatarLoader';
import { mapGeoErrorToThai } from '../../services/geolocationService';
import { soundEffects } from '../../services/soundEffects';
import { AvatarCanvas } from '../AvatarCanvas';
import { ModalShell } from './ModalShell';

interface NearbyScanModalProps {
  consent: GeoConsentRecord;
  permissionState: GeoPermissionState;
  scanSource: GeoScanSource;
  coords: GeoCoordinates | null;
  lastErrorCode: number | null;
  isScanning: boolean;
  watching: boolean;
  radiusMeters: number;
  onlyMatchingInterests: boolean;
  distanceFromCampusKm: number | null;
  scannedPeople: NearbyScannedPerson[];
  catalog: AvatarCatalog | null;
  playerProfile: PlayerProfile;
  onAcceptGpsConsent: () => void;
  onUseDemoCampus: () => void;
  onRevokeConsent: () => void;
  onRescan: (lowPower?: boolean) => void;
  onToggleWatch: () => void;
  onChangeRadius: (radius: number) => void;
  onToggleOnlyMatching: () => void;
  onOpenNpcProfile: (npc: NpcStudent) => void;
  onTravelToRoom: (roomId: RoomId) => void;
  onWaveAndClose: (npc: NpcStudent) => void;
  onClose: () => void;
}

const RADIUS_OPTIONS = [200, 500, 1000];

export const NearbyScanModal: React.FC<NearbyScanModalProps> = ({
  consent,
  permissionState,
  scanSource,
  coords,
  lastErrorCode,
  isScanning,
  watching,
  radiusMeters,
  onlyMatchingInterests,
  distanceFromCampusKm,
  scannedPeople,
  catalog,
  playerProfile,
  onAcceptGpsConsent,
  onUseDemoCampus,
  onRevokeConsent,
  onRescan,
  onToggleWatch,
  onChangeRadius,
  onToggleOnlyMatching,
  onOpenNpcProfile,
  onTravelToRoom,
  onWaveAndClose,
  onClose,
}) => {
  const [checkTempLocation, setCheckTempLocation] = useState(consent.consentLocationTemp);
  const [checkPublicSafety, setCheckPublicSafety] = useState(consent.consentPublicSafety);
  const [consentAlert, setConsentAlert] = useState<string | null>(null);
  const [highlightedNpcId, setHighlightedNpcId] = useState<string | null>(null);

  useEffect(() => {
    if (!consent.accepted) {
      setCheckTempLocation(false);
      setCheckPublicSafety(false);
      setConsentAlert(null);
      setHighlightedNpcId(null);
    }
  }, [consent.accepted]);

  const errorInfo = useMemo(
    () => (lastErrorCode !== null ? mapGeoErrorToThai(lastErrorCode) : null),
    [lastErrorCode]
  );

  const handleSubmitConsent = () => {
    if (!checkTempLocation || !checkPublicSafety) {
      soundEffects.playClick();
      setConsentAlert(
        'กรุณาติ๊กยืนยันความยินยอมครบทั้ง 2 ข้อก่อนเปิดใช้งาน Web Geolocation API เพื่อสแกนหาคนใกล้เคียง'
      );
      return;
    }
    soundEffects.playSuccess();
    setConsentAlert(null);
    onAcceptGpsConsent();
  };

  // Screen 1: PDPA Location Consent Screen
  if (!consent.accepted) {
    return (
      <ModalShell
        title="ยินยอมการใช้ตำแหน่งที่ตั้ง (Location Consent)"
        subtitle="มาตรฐานความเป็นส่วนตัว (PDPA) · ใช้ Web Geolocation API เฉพาะเมื่อคุณกดยินยอม"
        maxWidthClass="max-w-2xl"
        onClose={onClose}
      >
        <div className="space-y-4">
          <div className="rounded-2xl border border-teal-200 bg-[#e4f2e7] p-4">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
              <div className="space-y-2 text-xs text-[#50484b] sm:text-sm">
                <h3 className="font-extrabold text-teal-950">
                  NU CONNECT ใช้ตำแหน่งของคุณอย่างไร?
                </h3>
                <ul className="list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-[#655a5a]">
                  <li>
                    <strong>คำนวณระยะห่างชั่วคราวผ่าน Web Geolocation API:</strong>{' '}
                    เพื่อสแกนหาเพื่อนนิสิต มน. ในรัศมีที่คุณเลือก (200 ม. / 500 ม. / 1,000 ม.)
                  </li>
                  <li>
                    <strong>ไม่เปิดเผยพิกัดเป๊ะๆ & ไม่บันทึกพิกัดลงเครื่อง:</strong>{' '}
                    ระบบแสดงผลเป็น <strong>ระยะทางโดยประมาณ</strong> (เช่น ~60 ม.) และโซนสาธารณะเท่านั้น ไม่เก็บประวัติพิกัด GPS ลงในเครื่อง
                  </li>
                  <li>
                    <strong>ควบคุมสิทธิ์ได้ตลอดเวลา:</strong> สามารถปิดโหมดติดตามสดหรือกด{' '}
                    <strong>“เพิกถอนความยินยอม”</strong> เพื่อล้างพิกัดชั่วคราวได้ทันที
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* 2 Mandatory PDPA Checkboxes */}
          <div className="space-y-2.5">
            <label className="flex min-h-[48px] cursor-pointer items-start gap-3 rounded-2xl border border-white bg-white p-3 hover:border-teal-300">
              <input
                id="geo-consent-temp"
                type="checkbox"
                checked={checkTempLocation}
                onChange={(e) => {
                  setCheckTempLocation(e.target.checked);
                  if (e.target.checked && checkPublicSafety) setConsentAlert(null);
                }}
                className="mt-0.5 h-5 w-5 shrink-0 accent-teal-600"
              />
              <span className="text-xs font-semibold leading-snug text-[#50484b] sm:text-sm">
                1. ยินยอมให้เข้าถึงตำแหน่งที่ตั้งจากเบราว์เซอร์ชั่วคราวเพื่อสแกนหาคนใกล้เคียง
                (ไม่เก็บประวัติพิกัดลงเครื่อง)
              </span>
            </label>

            <label className="flex min-h-[48px] cursor-pointer items-start gap-3 rounded-2xl border border-white bg-white p-3 hover:border-teal-300">
              <input
                id="geo-consent-safety"
                type="checkbox"
                checked={checkPublicSafety}
                onChange={(e) => {
                  setCheckPublicSafety(e.target.checked);
                  if (checkTempLocation && e.target.checked) setConsentAlert(null);
                }}
                className="mt-0.5 h-5 w-5 shrink-0 accent-teal-600"
              />
              <span className="text-xs font-semibold leading-snug text-[#50484b] sm:text-sm">
                2. รับทราบแนวทางความปลอดภัย นัดพบเฉพาะในพื้นที่สาธารณะของ ม.นเรศวร
                และไม่แชร์ข้อมูลส่วนตัว
              </span>
            </label>
          </div>

          {consentAlert && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[20px] border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-800"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{consentAlert}</span>
            </div>
          )}

          {/* Action Choices */}
          <div className="flex flex-col gap-2.5 border-t border-slate-100 pt-3 sm:flex-row">
            <button
              type="button"
              onClick={handleSubmitConsent}
              className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-[20px] bg-[#d26488] px-4 text-xs font-extrabold text-white shadow hover:bg-[#d26488] active:scale-95 sm:text-sm"
            >
              <Radar className="h-4 w-4" />
              <span>ยินยอมและเริ่มสแกน (เปิด GPS)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEffects.playClick();
                onUseDemoCampus();
              }}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-[20px] border border-[#eadcc9] bg-white px-4 text-xs font-bold text-[#50484b] hover:bg-[#f7f2e9] active:scale-95"
            >
              <Compass className="h-4 w-4 text-orange-500" />
              <span>ไม่ยินยอม — ใช้โหมดจำลองแคมปัส มน.</span>
            </button>
          </div>

          <p className="text-center text-[11px] text-slate-500">
            สถานะสิทธิ์เบราว์เซอร์ปัจจุบัน: <strong>{permissionState}</strong> ·
            ระบบจะยังไม่ขอพิกัดจากเบราว์เซอร์จนกว่าคุณจะกดปุ่มยินยอม
          </p>
        </div>
      </ModalShell>
    );
  }

  // Screen 2: Nearby Radar Scanner
  return (
    <ModalShell
      title="สแกนหาเพื่อนใกล้เคียง (Nearby Radar)"
      subtitle="MDN Web Geolocation API · แสดงเฉพาะระยะทางโดยประมาณและเพื่อนนิสิตจำลอง"
      maxWidthClass="max-w-3xl"
      onClose={onClose}
    >
      <div className="space-y-4">
        {/* Source Status + Watch + Revoke Consent */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white bg-[#f7f2e9] p-3">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold ${
                scanSource === 'gps' && coords
                  ? 'bg-[#d26488] text-white'
                  : 'bg-[#fffaf2]0 text-white'
              }`}
            >
              <Navigation className="h-3.5 w-3.5" />
              {scanSource === 'gps' && coords
                ? `GPS จริง · ±${coords.accuracy} ม.`
                : 'โหมดจำลองแคมปัส มน. (ไม่ใช้ GPS)'}
            </span>

            {isScanning && (
              <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-1 text-[11px] font-bold text-sky-800">
                กำลังระบุตำแหน่ง...
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {scanSource === 'gps' && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    soundEffects.playClick();
                    onRescan(false);
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-[20px] border border-[#eadcc9] bg-white px-3 text-xs font-bold text-[#50484b] hover:bg-slate-100"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isScanning ? 'animate-spin' : ''}`} />
                  <span>สแกนใหม่</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEffects.playClick();
                    onToggleWatch();
                  }}
                  aria-pressed={watching}
                  className={`inline-flex min-h-[44px] items-center gap-1 rounded-[20px] border px-3 text-xs font-bold transition ${
                    watching
                      ? 'border-teal-600 bg-[#d26488] text-white'
                      : 'border-[#eadcc9] bg-white text-[#655a5a] hover:bg-slate-100'
                  }`}
                >
                  <Radar className="h-3.5 w-3.5" />
                  <span>ติดตามสด: {watching ? 'เปิด' : 'ปิด'}</span>
                </button>
              </>
            )}

            {scanSource === 'demo_campus' && (
              <button
                type="button"
                onClick={() => {
                  soundEffects.playClick();
                  onRevokeConsent();
                }}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-[20px] border border-teal-300 bg-[#e4f2e7] px-3 text-xs font-bold text-teal-800 hover:bg-[#e4f2e7]"
              >
                <Compass className="h-3.5 w-3.5" />
                <span>เปิดใช้ GPS จริง</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                soundEffects.playClick();
                onRevokeConsent();
              }}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-[20px] border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-rose-700 hover:bg-rose-100"
            >
              <ShieldOff className="h-3.5 w-3.5" />
              <span>เพิกถอนความยินยอม</span>
            </button>
          </div>
        </div>

        {/* Geolocation Error Recovery Banner */}
        {errorInfo && scanSource === 'gps' && (
          <div
            role="alert"
            className="space-y-2 rounded-2xl border border-rose-300 bg-rose-50 p-3.5 text-xs text-rose-900"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <div>
                <p className="font-extrabold">{errorInfo.title}</p>
                <p className="mt-0.5 text-rose-800">{errorInfo.detail}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => onRescan(false)}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-[20px] bg-rose-600 px-3.5 text-xs font-bold text-white hover:bg-rose-700"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>ลองสแกน GPS ใหม่</span>
              </button>
              {errorInfo.isTimeout && (
                <button
                  type="button"
                  onClick={() => onRescan(true)}
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-[20px] border border-rose-300 bg-white px-3.5 text-xs font-bold text-rose-800 hover:bg-rose-100"
                >
                  <span>ลองแบบประหยัดแบต</span>
                </button>
              )}
              <button
                type="button"
                onClick={onUseDemoCampus}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-[20px] border border-amber-300 bg-[#fffaf2]0 px-3.5 text-xs font-bold text-white hover:bg-amber-600"
              >
                <Compass className="h-3.5 w-3.5" />
                <span>สลับใช้โหมดจำลองแคมปัส มน.</span>
              </button>
            </div>
          </div>
        )}

        {/* Outside Campus Notice when testing GPS > 3km away */}
        {distanceFromCampusKm !== null && scanSource === 'gps' && !errorInfo && (
          <div className="rounded-2xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs font-semibold text-sky-900">
            📍 คุณอยู่ห่างจาก ม.นเรศวร ประมาณ {distanceFromCampusKm} กม. —
            วางเพื่อนจำลองรอบพิกัดจริงของคุณเพื่อทดสอบเรดาร์ระยะ Haversine จริง
          </div>
        )}

        {/* Radius & Interest Filter Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-bold text-[#655a5a]">รัศมีสแกน:</span>
            {RADIUS_OPTIONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => {
                  soundEffects.playClick();
                  onChangeRadius(r);
                }}
                aria-pressed={radiusMeters === r}
                className={`min-h-[44px] rounded-full border px-3 text-xs font-extrabold transition ${
                  radiusMeters === r
                    ? 'border-orange-500 bg-[#d26488] text-white'
                    : 'border-white bg-white text-[#655a5a] hover:bg-slate-100'
                }`}
              >
                {r >= 1000 ? '1,000 ม.' : `${r} ม.`}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              soundEffects.playClick();
              onToggleOnlyMatching();
            }}
            aria-pressed={onlyMatchingInterests}
            className={`min-h-[44px] rounded-full border px-3 text-xs font-bold transition ${
              onlyMatchingInterests
                ? 'border-teal-600 bg-[#d26488] text-white'
                : 'border-white bg-white text-[#655a5a] hover:bg-slate-100'
            }`}
          >
            {onlyMatchingInterests ? '✓ เฉพาะคนที่สนใจตรงกัน' : 'เฉพาะคนที่สนใจตรงกัน'}
          </button>
        </div>

        {/* Radar SVG + Scanned People List */}
        <div className="grid items-start gap-4 md:grid-cols-[240px_minmax(0,1fr)]">
          {/* Interactive SVG Radar */}
          <div className="flex flex-col items-center justify-center self-start rounded-2xl border border-emerald-200 bg-emerald-950 p-3 text-white md:sticky md:top-0">
            <svg
              viewBox="0 0 220 220"
              className="h-[210px] w-[210px] max-w-full"
              role="img"
              aria-label="เรดาร์สแกนหาคนใกล้เคียง"
            >
              <circle cx="110" cy="110" r="98" fill="#064E3B" stroke="#10B981" strokeWidth="1.5" />
              <circle
                cx="110"
                cy="110"
                r="66"
                fill="none"
                stroke="#10B981"
                strokeWidth="1"
                strokeDasharray="4 4"
                opacity="0.65"
              />
              <circle
                cx="110"
                cy="110"
                r="34"
                fill="none"
                stroke="#10B981"
                strokeWidth="1"
                strokeDasharray="4 4"
                opacity="0.65"
              />
              <line x1="12" y1="110" x2="208" y2="110" stroke="#10B981" strokeWidth="0.8" opacity="0.45" />
              <line x1="110" y1="12" x2="110" y2="208" stroke="#10B981" strokeWidth="0.8" opacity="0.45" />

              {/* Scanning sweep wedge only while actively scanning */}
              {isScanning && (
                <g className="origin-[110px_110px] animate-spin">
                  <path
                    d="M110,110 L110,12 A98,98 0 0,1 178,42 Z"
                    fill="rgba(52, 211, 153, 0.28)"
                  />
                </g>
              )}

              {/* Center You Marker */}
              <circle cx="110" cy="110" r="8" fill="#F97316" stroke="#FFFFFF" strokeWidth="2.5" />

              {/* Scanned Blips */}
              {scannedPeople.map((person) => {
                const ratio = Math.min(0.92, Math.max(0.16, person.distanceMeters / radiusMeters));
                const rad = ((person.bearingDeg - 90) * Math.PI) / 180;
                const bx = 110 + Math.cos(rad) * (ratio * 94);
                const by = 110 + Math.sin(rad) * (ratio * 94);
                const selected = highlightedNpcId === person.npc.id;

                return (
                  <g
                    key={person.npc.id}
                    onClick={() => {
                      soundEffects.playClick();
                      setHighlightedNpcId(person.npc.id);
                    }}
                    className="cursor-pointer"
                  >
                    {selected && (
                      <circle cx={bx} cy={by} r="13" fill="rgba(251, 191, 36, 0.35)" />
                    )}
                    <circle
                      cx={bx}
                      cy={by}
                      r={selected ? 7 : 5.5}
                      fill={selected ? '#FBBF24' : '#34D399'}
                      stroke="#FFFFFF"
                      strokeWidth="1.8"
                    />
                    <text
                      x={bx}
                      y={by - 10}
                      textAnchor="middle"
                      fill="#ECFDF5"
                      fontSize="10"
                      fontWeight="700"
                    >
                      {person.npc.nickname}
                    </text>
                  </g>
                );
              })}
            </svg>
            <p className="mt-1.5 text-center text-[11px] font-semibold text-emerald-200">
              พบ {scannedPeople.length} คนในรัศมี {radiusMeters >= 1000 ? '1,000 ม.' : `${radiusMeters} ม.`} ·
              แตะจุดเพื่อไฮไลต์
            </p>
          </div>

          {/* Scanned People List */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <h3 className="text-xs font-extrabold text-[#50484b] sm:text-sm">
                นิสิตใกล้เคียง ({scannedPeople.length} คน)
              </h3>
              <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[10px] font-bold text-white">
                Prototype / ข้อมูลเพื่อนจำลอง
              </span>
            </div>

            {scannedPeople.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#eadcc9] bg-[#f7f2e9] p-5 text-center text-xs font-semibold text-slate-600">
                ไม่พบเพื่อนในรัศมีหรือตัวกรองนี้ — ลองขยายรัศมีเป็น 500 ม. / 1,000 ม.
                หรือปิดตัวกรอง “เฉพาะคนที่สนใจตรงกัน”
              </div>
            ) : (
              <div className="space-y-2">
                {scannedPeople.map((person) => {
                  const cfg: AvatarConfig = {
                    ...person.npc.avatar,
                    enabledLayerIds: resolveAvailableLayers(
                      person.npc.preferredLayers,
                      person.npc.avatar.enabledLayerIds,
                      catalog
                    ),
                  };
                  const isHighlighted = highlightedNpcId === person.npc.id;

                  return (
                    <article
                      key={person.npc.id}
                      className={`rounded-2xl border p-3 transition ${
                        isHighlighted
                          ? 'border-orange-500 bg-orange-50/70 ring-1 ring-orange-400'
                          : 'border-white bg-white'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <AvatarCanvas
                          config={cfg}
                          size={60}
                          animate={false}
                          className="shrink-0 rounded-[20px] bg-[#fffaf2]"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <h4 className="truncate text-xs font-extrabold text-[#50484b] sm:text-sm">
                              {person.npc.name}
                            </h4>
                            <div className="flex items-center gap-1">
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-2 py-0.5 text-[10.5px] font-extrabold text-emerald-800">
                                <MapPin className="h-3 w-3" />
                                {person.approxDistanceText}
                              </span>
                              <span className="rounded-full bg-[#d26488] px-2 py-0.5 text-[10.5px] font-extrabold text-white">
                                เข้ากันได้ {person.compatPercent}%
                              </span>
                            </div>
                          </div>

                          <p className="text-[11px] font-semibold text-orange-700">
                            {person.npc.faculty} · {person.npc.year} · อยู่โซน {person.roomName}
                          </p>

                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {person.npc.hobbies.map((hobby) => {
                              const matched = playerProfile.hobbies.includes(hobby);
                              return (
                                <span
                                  key={hobby}
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                    matched
                                      ? 'bg-[#d26488] text-white'
                                      : 'bg-slate-100 text-slate-600'
                                  }`}
                                >
                                  {matched ? `✓ ${hobby}` : hobby}
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-slate-100 pt-2">
                        <button
                          type="button"
                          onClick={() => onOpenNpcProfile(person.npc)}
                          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-[20px] border border-[#eadcc9] bg-white px-2.5 text-xs font-bold text-[#50484b] hover:bg-[#f7f2e9]"
                        >
                          <UserRound className="h-3.5 w-3.5 text-slate-600" />
                          <span>ดูโปรไฟล์</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onTravelToRoom(person.roomId)}
                          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-[20px] bg-[#d26488] px-2.5 text-xs font-bold text-white hover:bg-[#d26488]"
                        >
                          <DoorOpen className="h-3.5 w-3.5" />
                          <span>ไปห้องนี้</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onWaveAndClose(person.npc)}
                          className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-[20px] bg-[#d26488] px-3 text-xs font-bold text-white hover:bg-[#b95076]"
                        >
                          <Hand className="h-3.5 w-3.5" />
                          <span>โบกมือทัก</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </ModalShell>
  );
};
