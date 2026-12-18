import { expect, it, vi } from 'vitest';
import { suggestZone, localCheckIn, nearby, duration, localReply, type Activity } from '../src/activities/model';

it('expires a checked-in zone at 30 minutes and excludes blocked or other-zone fixtures', () => {
  const check = localCheckIn('library', 50);
  expect(check.expiresAt).toBe(50 + 30 * 60000);
  expect(nearby(check, [], 50)).toHaveLength(1);
  expect(nearby(check, ['npc_fern'], 50)).toEqual([]);
  expect(nearby(check, [], check.expiresAt)).toEqual([]);
  expect(nearby(null, [], 50)).toEqual([]);
});

it('requires explicit approval and secure transport, falls back on failed, imprecise or outside readings', async () => {
  const zone = { id: 'library', latitude: 0, longitude: 0, radius: 100 } as const;
  const read = vi.fn(async () => ({ latitude: 0, longitude: 0, accuracy: 10 }));
  expect(await suggestZone([], true, read)).toBeNull();
  expect(await suggestZone([zone], false, read)).toBeNull();
  expect(read).not.toHaveBeenCalled();
  expect(await suggestZone([zone], true, read)).toBe('library');
  expect(read).toHaveBeenCalledTimes(1);
  for (const error of ['denied', 'timeout']) {
    expect(await suggestZone([zone], true, async () => { throw Error(error); })).toBeNull();
  }
  for (const [latitude, accuracy] of [[0,200], [1,5], [0.0008,20], [0,NaN]] as const) {
    expect(await suggestZone([zone], true, async () => ({ latitude, longitude: 0, accuracy }))).toBeNull();
  }
});

it('handles a demo invitation once, blocks full, expired and blocked joins, and supports leaving', () => {
  const event: Activity = { id:'a', host:'npc_pim', nickname:'พิม', kind:'cafe', starts:0,
    ends:duration, zone:null, seats:2, occupied:1, status:'invited' };
  const joined = localReply(event, 'join', [], 1);
  expect(joined.occupied).toBe(2);
  expect(localReply(joined,'join',[],2)).toEqual(joined);
  expect(localReply(joined,'leave',[],2).occupied).toBe(1);
  expect(localReply(event,'join',['npc_pim'],1)).toEqual(event);
  expect(localReply(event,'join',[],duration)).toEqual(event);
  expect(localReply({...event,occupied:2},'join',[],1).status).toBe('invited');
});
