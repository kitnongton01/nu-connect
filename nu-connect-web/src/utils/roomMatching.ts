import type { CampusRoom, MatchGoalType } from '../types';

export interface RoomMatchResult {
  room: CampusRoom;
  matchPercent: number;
  matchedTags: string[];
  matchesFilter: boolean;
  isTopMatch: boolean;
}

export function rankRoomsByInterests(
  rooms: CampusRoom[],
  selectedTags: string[],
  todayGoal?: MatchGoalType,
  searchQuery = ''
): RoomMatchResult[] {
  const cleanTags = selectedTags.filter(Boolean);
  const query = searchQuery.trim().toLowerCase();
  const hasFilter = cleanTags.length > 0 || query.length > 0;

  const scored = rooms.map((room, idx) => {
    const matchedTags = room.interestTags.filter((tag) => cleanTags.includes(tag));
    const goalMatched = Boolean(todayGoal && room.recommendedGoals.includes(todayGoal));

    const textMatched =
      !query ||
      room.name.toLowerCase().includes(query) ||
      room.shortName.toLowerCase().includes(query) ||
      room.subtitle.toLowerCase().includes(query) ||
      room.activityBadge.toLowerCase().includes(query) ||
      room.interestTags.some((t) => t.toLowerCase().includes(query));

    let matchPercent = 0;
    if (cleanTags.length > 0) {
      const tagScore = (matchedTags.length / cleanTags.length) * 80;
      const goalScore = goalMatched ? 15 : 0;
      const fitBonus = matchedTags.length > 0 ? 5 : 0;
      matchPercent = Math.round(tagScore + goalScore + fitBonus);
      if (query && !textMatched) {
        matchPercent = Math.max(0, matchPercent - 45);
      }
    } else {
      matchPercent = goalMatched ? 92 : 68;
      if (query) {
        matchPercent = textMatched ? (goalMatched ? 96 : 86) : 20;
      }
    }

    matchPercent = Math.max(0, Math.min(100, matchPercent));

    const matchesFilter =
      !hasFilter ||
      (textMatched && (cleanTags.length === 0 || matchedTags.length > 0));

    return {
      room,
      matchPercent,
      matchedTags,
      matchesFilter,
      goalMatched,
      originalIndex: idx,
    };
  });

  scored.sort((a, b) => {
    if (a.matchesFilter !== b.matchesFilter) return a.matchesFilter ? -1 : 1;
    if (b.matchPercent !== a.matchPercent) return b.matchPercent - a.matchPercent;
    if (a.goalMatched !== b.goalMatched) return a.goalMatched ? -1 : 1;
    return a.originalIndex - b.originalIndex;
  });

  return scored.map((item, idx) => ({
    room: item.room,
    matchPercent: item.matchPercent,
    matchedTags: item.matchedTags,
    matchesFilter: item.matchesFilter,
    isTopMatch: idx === 0 && item.matchesFilter && item.matchPercent > 0,
  }));
}
