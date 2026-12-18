// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import Online from '../src/Online';
import { DEFAULT_PLAYER_PROFILE as profile } from '../src/data/mockCampusData';

const mock = vi.hoisted(() => ({
  zones: [] as string[], rpc: vi.fn(), signedIn: true, unsubscribe: vi.fn(), request: vi.fn(), verify: vi.fn(),
}));
vi.mock('../src/live/client', () => ({
  liveClient: {
    rpc: mock.rpc,
    auth: {
      signInWithOtp: mock.request, verifyOtp: mock.verify,
      onAuthStateChange(callback: (name: string, session: unknown) => void) {
        callback('INITIAL_SESSION', mock.signedIn ? { user: { id: 'me', email: 'tester@nu.ac.th' } } : null);
        return { data: { subscription: { unsubscribe: mock.unsubscribe } } };
      },
    },
  },
}));

const container = document.createElement('div');
let root: ReturnType<typeof createRoot>;
const click = async (label: string) => {
  const button = Array.from(container.querySelectorAll('button')).find(b => b.textContent === label);
  if (!button) throw Error(label);
  await act(async () => button.click());
};
const render = async (enabled: boolean) => {
  await act(async () => root.render(<Online profile={{ ...profile, discovery: {
    ...profile.discovery, discoverable: enabled,
  } }} blockedIds={[]} onClose={() => {}} />));
};
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  mock.signedIn = true;
  mock.zones = [];
  document.body.append(container);
  root = createRoot(container);
  mock.rpc.mockImplementation((name: string) => {
    const fixtures: Record<string,unknown> = {
      nu_zone_state: {approved: mock.zones, zone: null, expires: null},
      nu_inbox: [{ id: 'thread', peer: 'friend', nickname: 'Ton', status: 'accepted' }],
      nu_messages: [{ id: 1, mine: false, body: 'hello there' }],
      nu_discover: [{ id: 'peer', nickname: 'Fern', goal: 'study', shared: ['code'] }],
      nu_rooms: [{ id: 'game', hosting: true, joined: true, nickname: 'Ton', revision: 0,
        cells: Array(9).fill(0), winner: null }],
    };
    const result = { data: fixtures[name] ?? [], error: null };
    return Object.assign(Promise.resolve(result), { throwOnError: () => Promise.resolve(result) });
  });
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
it('keeps a hidden local draft private', async () => {
  await render(false);
  expect(container.textContent).not.toContain('เช็กอิน 30 นาที');
  await click('ยินยอมบันทึกและเปิดค้นหา');
  expect(mock.rpc).not.toHaveBeenCalledWith('nu_publish',expect.anything());
});
it('requests consent before sharing and binds accepted chat and game actions', async () => {
  await render(true);
  expect(mock.rpc).not.toHaveBeenCalledWith('nu_publish',expect.anything());
  await click('ยินยอมบันทึกและเปิดค้นหา');
  expect(mock.rpc).toHaveBeenCalledWith('nu_publish', {
    p_goal: 'study', p_tags: ['uno','code'], p_style: 'any', p_name: profile.nickname,
  });
  expect(container.textContent).toContain('Fern');
  await click('ชวนคุย');
  expect(mock.rpc).toHaveBeenCalledWith('nu_invite',{p_peer:'peer'});
  await click('แชตส่วนตัว');
  expect(container.textContent).toContain('hello there');
  await click('ชวนเล่นเรียงสาม');
  expect(mock.rpc).toHaveBeenCalledWith('nu_host',{p_peer:'friend'});
  await act(async () => container.querySelector<HTMLButtonElement>('button[aria-label^="ช่อง 1 "]')!.click());
  expect(mock.rpc).toHaveBeenCalledWith('nu_move',{p_room:'game',p_revision:0,p_cell:0});
  await click('หยุดแสดงตัว');
  expect(mock.rpc).toHaveBeenCalledWith('nu_presence',{p_visible:false});
});
it('offers email sign-in without loading personal data before authentication', async () => {
  mock.signedIn = false;
  await render(true);
  expect(container.querySelector('input[type=email]')).toBeTruthy();
  expect(mock.rpc).not.toHaveBeenCalled();
});

it('only offers permitted zones and sends a zone ID after confirmation', async () => {
  mock.zones = ['canteen'];
  await render(true);
  const choices = container.querySelectorAll('select[aria-label="โซนเช็กอิน"] option');
  expect(choices).toHaveLength(1);
  expect(mock.rpc).not.toHaveBeenCalledWith('nu_checkin',expect.anything());
  await click('เช็กอิน 30 นาที');
  expect(mock.rpc).toHaveBeenCalledWith('nu_checkin',{p_zone:'canteen'});
});
