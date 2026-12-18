// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import catalog from '../public/assets/avatar/avatar-catalog.json';
import { App } from '../src/App';
import { INITIAL_CHAT_MESSAGES } from '../src/data/mockCampusData';

vi.mock('../src/components/CampusPlazaCanvas', () => ({ CampusPlazaCanvas: () => null }));
vi.mock('../src/components/AvatarCanvas', () => ({ AvatarCanvas: () => null }));

let channel: { onmessage?: (event: MessageEvent) => void };
const container = document.createElement('div');
let root: ReturnType<typeof createRoot>;
beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const storage = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  });
  vi.stubGlobal('BroadcastChannel', class {
    constructor() { channel = this; }
    onmessage?: (event: MessageEvent) => void;
    addEventListener() {}
    removeEventListener() {}
    postMessage() {}
    close() {}
  });
  vi.stubGlobal('fetch', async (url: string) => ({
    ok: url.endsWith('avatar-catalog.json'), json: async () => catalog,
  }));
  vi.stubGlobal('Image', class {
    onload?: () => void;
    set src(_url: string) { this.onload?.(); }
  });
  root = createRoot(container);
  await act(async () => { root.render(<App />); });
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it('keeps room history separate and restores it on return', () => {
  const qa = window.__NU_CONNECT__!;
  act(() => qa.completeOnboarding());
  const welcome = INITIAL_CHAT_MESSAGES[0]!.text;
  expect(container.textContent).toContain(welcome);
  act(() => { qa.switchRoom('library_study'); });
  expect(container.textContent).not.toContain(welcome);
  expect(qa.getState().chatCount).toBe(1);
  act(() => { qa.switchRoom('nu_plaza'); });
  expect(container.textContent).toContain(welcome);
});

it('preserves unlock, onboarding, reset and QA controls', () => {
  const qa = window.__NU_CONNECT__!;
  expect(qa.switchRoom('boardgame_club', 'wrong').ok).toBe(false);
  expect(qa.getState().currentRoomId).toBe('nu_plaza');
  act(() => { qa.switchRoom('boardgame_club', 'NU2026'); });
  expect(qa.getRoomsState().unlockedRoomIds).toContain('boardgame_club');
  act(() => { qa.completeOnboarding({ nickname: 'QA' }); });
  expect(qa.getPlayerProfile().nickname).toBe('QA');
  expect(qa.getState().onboardingOpen).toBe(false);
  act(() => { qa.resetOnboarding(); });
  expect(qa.getState().onboardingOpen).toBe(true);
});


it('ignores unscoped messages and does not replay messages received before unlock', () => {
  const qa = window.__NU_CONNECT__!;
  act(() => qa.completeOnboarding());
  const receive = (roomId?: string) => channel.onmessage?.(new MessageEvent('message', {
    data: { type: 'chat', payload: { ...INITIAL_CHAT_MESSAGES[0], id: 'remote', text: 'remote text', roomId } },
  }));
  act(() => { receive(); receive('boardgame_club'); });
  expect(container.textContent).not.toContain('remote text');
  act(() => { qa.switchRoom('boardgame_club', 'NU2026'); });
  expect(container.textContent).not.toContain('remote text');
  act(() => { receive('boardgame_club'); });
  expect(container.textContent).toContain('remote text');
});

it('restores the selected preset and profile from storage on remount', async () => {
  const qa = window.__NU_CONNECT__!;
  const preset = catalog.presets.at(-1)!;
  expect(qa.setAvatarPreset('missing')).toBe(false);
  act(() => { expect(qa.setAvatarPreset(preset.id)).toBe(true); });
  act(() => { qa.completeOnboarding({ nickname: 'Test Student' }); });
  act(() => root.unmount());
  root = createRoot(container);
  await act(async () => { root.render(<App />); });
  const state = window.__NU_CONNECT__!.getState();
  expect(state.playerProfile.nickname).toBe('Test Student');
  expect(state.onboardingOpen).toBe(false);
  expect(state.avatarConfig.enabledLayerIds).toEqual(preset.layers);
});

it('opens the activity screens and handles reactions and teleportation', () => {
  const qa = window.__NU_CONNECT__!;
  act(() => { qa.completeOnboarding(); });
  for (const modal of ['rooms', 'wardrobe', 'quick_match', 'uno', 'nearby_scan', 'safety', 'cafe_coupon'] as const) {
    act(() => { qa.openModal(modal); });
    expect(qa.getState().activeModal).toBe(modal);
    expect(container.querySelector('[role="dialog"]')).toBeTruthy();
  }
  act(() => { qa.closeModal(); qa.teleportTo(495, 715); qa.triggerReaction('✨'); });
  expect(qa.getState().nearbyInteractionType).toBe('uno');
  expect(qa.getActiveReactions()).toContainEqual({ actorId: 'player', emoji: '✨' });
});

it('opens the lazy loaded game, activity and online hubs', async () => {
  const qa = window.__NU_CONNECT__!;
  act(() => qa.completeOnboarding());
  const waitForDialog = () => new Promise<void>((resolve, reject) => {
    let timer = 0;
    const done = () => { window.clearTimeout(timer); observer.disconnect(); resolve(); };
    const observer = new MutationObserver(() => { if (container.querySelector('[role="dialog"]')) done(); });
    observer.observe(container, { childList: true, subtree: true });
    if (container.querySelector('[role="dialog"]')) done();
    timer = window.setTimeout(() => { observer.disconnect(); reject(new Error('Modal did not finish loading')); }, 3000);
  });
  for (const modal of ['games', 'activities', 'live'] as const) {
    act(() => qa.openModal(modal));
    await waitForDialog();
    expect(container.querySelector('[role="dialog"]')).toBeTruthy();
    act(() => qa.closeModal());
  }
});

it('edits discovery preferences without resetting onboarding and discards cancelled changes', async () => {
  const qa = window.__NU_CONNECT__!;
  act(() => { qa.completeOnboarding(); });
  function click(selector: string) {
    const button = container.querySelector<HTMLElement>(selector);
    if (!button) throw Error(selector);
    act(() => button.click());
  }
  const open = 'button[aria-label="ตั้งค่าการค้นหาเพื่อน"]';
  expect(qa.getPlayerProfile().discovery.discoverable).toBe(false);
  click(open);
  const boxes = () => Array.from(container.querySelectorAll<HTMLInputElement>('input[type=checkbox]'));
  act(() => { boxes()[0]!.click(); boxes()[1]!.click(); });
  click('button[aria-label="ปิดหน้าต่าง"]');
  expect(qa.getPlayerProfile().discovery.habits).toEqual([]);
  expect(qa.getPlayerProfile().discovery.discoverable).toBe(false);
  click(open);
  act(() => { boxes()[0]!.click(); boxes()[1]!.click(); });
  const save = Array.from(container.querySelectorAll('button')).find(b => b.textContent === 'บันทึกการตั้งค่า');
  act(() => save!.click());
  expect(qa.getState().activeModal).toBeNull();
  act(() => root.unmount());
  root = createRoot(container);
  await act(async () => { root.render(<App />); });
  expect(window.__NU_CONNECT__!.getPlayerProfile().discovery).toEqual({
    habits: ['early'], socialStyle: 'any', discoverable: true,
  });
  expect(window.__NU_CONNECT__!.getState().onboardingOpen).toBe(false);
});
