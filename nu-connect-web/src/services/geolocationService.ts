import type {
  CampusRoom,
  GeoConsentRecord,
  GeoCoordinates,
  GeoPermissionState,
  GeoScanSource,
  NearbyScannedPerson,
  NpcStudent,
  PlayerProfile,
  RoomId,
} from '../types';
import { calculateCompatibility } from '../utils/compatibility';

export const NU_CAMPUS_CENTER: Readonly<{ latitude: number; longitude: number }> = {
  latitude: 16.7479,
  longitude: 100.1924,
};

export const STORAGE_GEO_CONSENT_KEY = 'nu_connect_geo_consent_v1';

export const DEFAULT_GEO_CONSENT: GeoConsentRecord = {
  accepted: false,
  consentLocationTemp: false,
  consentPublicSafety: false,
  mode: 'gps',
  updatedAt: 0,
};

export function readGeoConsent(): GeoConsentRecord {
  try {
    const raw = window.localStorage.getItem(STORAGE_GEO_CONSENT_KEY);
    if (!raw) return { ...DEFAULT_GEO_CONSENT };
    const parsed = JSON.parse(raw) as Partial<GeoConsentRecord>;
    if (
      parsed &&
      parsed.accepted === true &&
      parsed.consentLocationTemp === true &&
      parsed.consentPublicSafety === true
    ) {
      return {
        accepted: true,
        consentLocationTemp: true,
        consentPublicSafety: true,
        mode: parsed.mode === 'demo_campus' ? 'demo_campus' : 'gps',
        updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
      };
    }
    return { ...DEFAULT_GEO_CONSENT };
  } catch {
    return { ...DEFAULT_GEO_CONSENT };
  }
}

export function writeGeoConsent(record: GeoConsentRecord): void {
  try {
    window.localStorage.setItem(STORAGE_GEO_CONSENT_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage quota/privacy mode restrictions
  }
}

export function clearGeoConsent(): void {
  try {
    window.localStorage.removeItem(STORAGE_GEO_CONSENT_KEY);
  } catch {
    // Ignore storage restrictions
  }
}

export function isGeolocationSupported(): boolean {
  return typeof navigator !== 'undefined' && 'geolocation' in navigator;
}

export async function queryGeoPermissionState(): Promise<GeoPermissionState> {
  if (!isGeolocationSupported()) return 'unsupported';
  try {
    if (navigator.permissions && typeof navigator.permissions.query === 'function') {
      const status = await navigator.permissions.query({ name: 'geolocation' });
      if (status.state === 'granted' || status.state === 'denied' || status.state === 'prompt') {
        return status.state;
      }
    }
  } catch {
    // Safari / restricted contexts may reject permissions.query
  }
  return 'prompt';
}

export function requestCurrentPosition(
  options: PositionOptions = { enableHighAccuracy: true, timeout: 8000, maximumAge: 15000 }
): Promise<GeoCoordinates> {
  return new Promise((resolve, reject) => {
    if (!isGeolocationSupported()) {
      reject({ code: -1, message: 'Browser does not support Web Geolocation API' });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy || 25),
          timestamp: pos.timestamp || Date.now(),
        });
      },
      (err) => reject(err),
      options
    );
  });
}

export function startWatchingPosition(
  onUpdate: (coords: GeoCoordinates) => void,
  onError: (code: number) => void,
  options: PositionOptions = { enableHighAccuracy: true, timeout: 10000, maximumAge: 10000 }
): number | null {
  if (!isGeolocationSupported()) {
    onError(-1);
    return null;
  }
  try {
    return navigator.geolocation.watchPosition(
      (pos) => {
        onUpdate({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy || 25),
          timestamp: pos.timestamp || Date.now(),
        });
      },
      (err) => {
        onError(typeof err?.code === 'number' ? err.code : 2);
      },
      options
    );
  } catch {
    onError(2);
    return null;
  }
}

export function stopWatchingPosition(watchId: number | null): void {
  if (watchId === null || !isGeolocationSupported()) return;
  try {
    navigator.geolocation.clearWatch(watchId);
  } catch {
    // Ignore cleanup errors
  }
}

export function calculateDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function calculateBearingDeg(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;
  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const dLon = toRad(lon2 - lon1);
  const y = Math.sin(dLon) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLon);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export function formatApproxDistance(meters: number): string {
  if (meters < 30) return '~30 ม.';
  if (meters < 200) {
    const rounded = Math.max(30, Math.round(meters / 10) * 10);
    return `~${rounded} ม.`;
  }
  if (meters < 1000) {
    const rounded = Math.round(meters / 25) * 25;
    return `~${rounded} ม.`;
  }
  return `~${(meters / 1000).toFixed(1)} กม.`;
}

export interface GeoErrorInfo {
  title: string;
  detail: string;
  isTimeout: boolean;
  isDenied: boolean;
  isUnsupported: boolean;
}

export function mapGeoErrorToThai(code: number | null): GeoErrorInfo {
  if (code === 1) {
    return {
      title: 'เบราว์เซอร์ไม่ได้รับสิทธิ์เข้าถึงตำแหน่ง (Permission Denied)',
      detail:
        'คุณสามารถเปิดสิทธิ์ Location ที่ไอคอนรูปกุญแจ/ตำแหน่งข้างแถบ URL ของเบราว์เซอร์ แล้วกด "ลองสแกน GPS ใหม่" หรือสลับไปใช้โหมดจำลองแคมปัส มน. ได้ทันที',
      isTimeout: false,
      isDenied: true,
      isUnsupported: false,
    };
  }
  if (code === 2) {
    return {
      title: 'ไม่พบสัญญาณพิกัดจากอุปกรณ์ (Position Unavailable)',
      detail:
        'อุปกรณ์หรือเครือข่ายยังไม่สามารถระบุตำแหน่งได้ในขณะนี้ สามารถกดลองใหม่ หรือสลับใช้โหมดจำลองแคมปัส มน.',
      isTimeout: false,
      isDenied: false,
      isUnsupported: false,
    };
  }
  if (code === 3) {
    return {
      title: 'หมดเวลาค้นหาตำแหน่ง GPS (Timeout)',
      detail:
        'การระบุตำแหน่งแบบความแม่นยำสูงใช้เวลานานเกินกำหนด ลองสแกนแบบประหยัดแบตหรือใช้โหมดจำลองแคมปัส มน.',
      isTimeout: true,
      isDenied: false,
      isUnsupported: false,
    };
  }
  return {
    title: 'เบราว์เซอร์หรือสภาพแวดล้อมนี้ไม่รองรับ Web Geolocation API',
    detail: 'สามารถใช้งานเรดาร์ด้วยโหมดจำลองแคมปัส ม.นเรศวร แทนได้ทันทีโดยไม่ต้องใช้ GPS',
    isTimeout: false,
    isDenied: false,
    isUnsupported: true,
  };
}

interface LandmarkOffset {
  northMeters: number;
  eastMeters: number;
  roomId: RoomId;
}

const NPC_LANDMARKS: Record<string, LandmarkOffset> = {
  npc_pim: { northMeters: 52, eastMeters: -38, roomId: 'nu_plaza' },
  npc_ton: { northMeters: -95, eastMeters: -115, roomId: 'boardgame_club' },
  npc_fern: { northMeters: 195, eastMeters: 165, roomId: 'library_study' },
  npc_khao: { northMeters: -290, eastMeters: 270, roomId: 'thapho_cafe' },
  npc_mek: { northMeters: 520, eastMeters: -440, roomId: 'nu_plaza' },
};

function offsetLatLon(
  base: { latitude: number; longitude: number },
  northMeters: number,
  eastMeters: number
): { latitude: number; longitude: number } {
  const latDelta = northMeters / 111320;
  const lonScale = Math.max(0.2, Math.cos((base.latitude * Math.PI) / 180));
  const lonDelta = eastMeters / (111320 * lonScale);
  return {
    latitude: base.latitude + latDelta,
    longitude: base.longitude + lonDelta,
  };
}

export interface NearbyScanOutput {
  people: NearbyScannedPerson[];
  distanceFromCampusKm: number | null;
}

export function buildNearbyMockStudents(
  anchorCoords: GeoCoordinates,
  source: GeoScanSource,
  playerProfile: PlayerProfile,
  npcs: NpcStudent[],
  rooms: CampusRoom[],
  blockedNpcIds: string[],
  radiusMeters: number,
  onlyMatchingInterests: boolean
): NearbyScanOutput {
  const blockedSet = new Set(blockedNpcIds);
  const distToNuMeters = calculateDistanceMeters(
    anchorCoords.latitude,
    anchorCoords.longitude,
    NU_CAMPUS_CENTER.latitude,
    NU_CAMPUS_CENTER.longitude
  );
  const isFarFromNu = source === 'gps' && distToNuMeters > 3000;
  const placementBase = isFarFromNu ? anchorCoords : NU_CAMPUS_CENTER;

  const people: NearbyScannedPerson[] = [];

  for (const npc of npcs) {
    if (blockedSet.has(npc.id)) continue;
    const landmark = NPC_LANDMARKS[npc.id] ?? {
      northMeters: 120,
      eastMeters: 90,
      roomId: 'nu_plaza' as RoomId,
    };
    const pos = offsetLatLon(placementBase, landmark.northMeters, landmark.eastMeters);
    const distanceMeters = Math.round(
      calculateDistanceMeters(
        anchorCoords.latitude,
        anchorCoords.longitude,
        pos.latitude,
        pos.longitude
      )
    );
    if (distanceMeters > radiusMeters) continue;

    const compat = calculateCompatibility(playerProfile, npc);
    if (onlyMatchingInterests && compat.matchedHobbies.length === 0) continue;

    const bearingDeg = calculateBearingDeg(
      anchorCoords.latitude,
      anchorCoords.longitude,
      pos.latitude,
      pos.longitude
    );
    const room = rooms.find((r) => r.id === landmark.roomId) ?? rooms[0];

    people.push({
      npc,
      distanceMeters,
      approxDistanceText: formatApproxDistance(distanceMeters),
      bearingDeg,
      compatPercent: compat.percent,
      matchedHobbies: compat.matchedHobbies,
      roomId: landmark.roomId,
      roomName: room.shortName,
      latitude: pos.latitude,
      longitude: pos.longitude,
    });
  }

  people.sort((a, b) => a.distanceMeters - b.distanceMeters);

  return {
    people,
    distanceFromCampusKm: isFarFromNu ? Number((distToNuMeters / 1000).toFixed(1)) : null,
  };
}
