import { LiveHub } from './live/LiveHub';
import { ActivityHub } from './activities/ActivityHub';
import { GameRooms, InviteToGame } from './live/GameRooms';
import type { PlayerProfile } from './types';

interface Props {
  profile: PlayerProfile;
  blockedIds: string[];
  onClose: () => void;
}

export default function Online({ profile, blockedIds, onClose }: Props) {
  return <LiveHub profile={profile} onClose={onClose}
    renderFriendAction={peer => <InviteToGame key={peer} peer={peer} />}
    renderExtras={userId => <div key={userId}>
      <GameRooms />
      <ActivityHub embedded profile={profile} userId={userId} blockedIds={blockedIds} onClose={onClose} />
    </div>} />;
}
