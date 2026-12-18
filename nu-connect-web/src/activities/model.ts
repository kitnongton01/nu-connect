import type { MatchGoalType } from '../types';
import { MOCK_NPCS } from '../data/mockCampusData';

export const zones = {
  library: 'โถงสำนักหอสมุด',
  plaza: 'ลานน้ำพุ',
  canteen: 'ศูนย์อาหารกลาง',
} as const;
export type Zone = keyof typeof zones;
export const duration = 30 * 60_000;
export type CheckIn = { zone: Zone; expiresAt: number };

const fixtureZones: Record<string, Zone> = {
  npc_fern: 'library', npc_ton: 'plaza', npc_pim: 'canteen',
};

export function localCheckIn(zone: Zone, now: number): CheckIn {
  return { zone, expiresAt: now + duration };
}

export function nearby(check: CheckIn | null, blocked: string[], now: number) {
  if (!check || now >= check.expiresAt) return [];
  return MOCK_NPCS.filter(p => fixtureZones[p.id] === check.zone && !blocked.includes(p.id));
}

type Reading = { latitude: number; longitude: number; accuracy: number };
type Boundary = Omit<Reading, 'accuracy'> & { id: Zone; radius: number };

// P08 must approve both the purpose and boundaries before this can be populated.
export const approvedBoundaries: readonly Boundary[] = [];

function readOnce(): Promise<Reading> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(position => resolve(position.coords), reject,
      { enableHighAccuracy: false, timeout: 8_000, maximumAge: 0 });
  });
}

export async function suggestZone(
  boundaries: readonly Boundary[],
  secure: boolean,
  read: () => Promise<Reading> = readOnce,
): Promise<Zone | null> {
  if (!secure || !boundaries.length) return null;
  try {
    const { latitude, longitude, accuracy } = await read();
    if (!(accuracy > 0 && accuracy <= 50) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
    // Reject ambiguous readings, including an accuracy circle crossing a zone edge.
    const matches = boundaries.filter(b => {
      const north = (b.latitude - latitude) * 111_320;
      const east = (b.longitude - longitude) * 111_320 * Math.cos(latitude * Math.PI / 180);
      return Math.hypot(north, east) + accuracy <= b.radius;
    });
    return matches.length === 1 ? matches[0]?.id ?? null : null;
  } catch {
    return null;
  }
}

export interface Activity {
  id: string;
  host: string;
  nickname: string;
  kind: MatchGoalType;
  starts: number;
  ends: number;
  zone: Zone | null;
  seats: number;
  occupied: number;
  status: 'host' | 'invited' | 'joined' | 'available';
}

export function localReply(event: Activity, action: 'join' | 'leave', blocked: string[], now: number): Activity {
  if (event.ends <= now || blocked.includes(event.host)) return event;
  if (action === 'join' && event.status === 'invited' && event.occupied < event.seats) {
    return { ...event, occupied: event.occupied + 1, status: 'joined' };
  }
  if (action === 'leave' && event.status === 'joined') {
    return { ...event, occupied: event.occupied - 1, status: 'available' };
  }
  return event;
}

export function demoActivities(): Activity[] {
  const now = Date.now();
  return MOCK_NPCS.slice(0, 2).map(person => ({
    id: person.id, host: person.id, nickname: person.nickname, kind: person.goal,
    starts: now, ends: now + duration, zone: fixtureZones[person.id] ?? null,
    seats: 3, occupied: 1, status: 'invited',
  }));
}
