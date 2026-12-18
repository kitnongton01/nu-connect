import { expect, it } from 'vitest';
import { DEFAULT_PLAYER_PROFILE as me } from '../src/data/mockCampusData';
import { searchPeople, type Candidate } from '../src/utils/compatibility';

const person: Candidate = {
  id: 'a', goal: me.todayGoal, hobbies: me.hobbies, faculty: me.faculty, online: true,
  preferences: { ...me.discovery, discoverable: true }, blockedIds: [],
};
const find = (people: Candidate[], blocked: string[] = []) => searchPeople(me, people, 'me', blocked);
it('filters self, offline, hidden, blocked in either direction, unmatched goals and unrelated hobbies', () => {
  expect(find([{ ...person, id: 'me' }, { ...person, online: false },
    { ...person, preferences: me.discovery }, { ...person, id: 'blocked' },
    { ...person, blockedIds: ['me'] }, { ...person, goal: 'uno' }, { ...person, hobbies: [] }], ['blocked'])).toEqual([]);
});
it('orders ties deterministically and permits browsing without tags', () => {
  expect(find([{...person, id: 'z'}, person]).map(x => x.npc.id)).toEqual(['a','z']);
  expect(searchPeople({...me,hobbies:[]},[person],'me',[])).toHaveLength(1);
});
it('ranks shared habits and compatible groups after shared interests', () => {
  const discovery = { habits: ['late' as const], socialStyle: 'small' as const, discoverable: true };
  const result = searchPeople({...me,discovery},[person,{...person,id:'z',preferences:discovery}],'me',[]);
  expect(result[0]?.npc.id).toBe('z');
});
