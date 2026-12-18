import { expect, it } from 'vitest';
import catalog from '../public/assets/avatar/avatar-catalog.json';
import {
  CAMPUS_ROOMS, DEFAULT_PLAYER_AVATAR, FACULTY_OPTIONS, MOCK_NPCS, STUDENT_FACULTIES,
} from '../src/data/mockCampusData';

it('keeps the order of the initial room and faculty choices', () => {
  expect(CAMPUS_ROOMS.slice(0, 4).map(room => room.id)).toEqual(['nu_plaza', 'library_study', 'boardgame_club', 'thapho_cafe']);
  expect(new Set(CAMPUS_ROOMS.map(room => room.id)).size).toBe(CAMPUS_ROOMS.length);
  expect(FACULTY_OPTIONS.slice(1)).toEqual(STUDENT_FACULTIES);
});

it('keeps starter presets and NPC-specific fallback choices aligned with the catalog', () => {
  const [uniform, workshop] = catalog.presets;
  if (!uniform || !workshop) throw new Error('Missing starter presets');
  expect(DEFAULT_PLAYER_AVATAR.enabledLayerIds).toEqual(uniform.layers);
  expect(DEFAULT_PLAYER_AVATAR.presetId).toBe(uniform.id);
  const expected = [
    [uniform, false, true], [workshop, true, false], [uniform, false, false],
    [uniform, true, true], [workshop, false, true],
  ] as const;
  expect(MOCK_NPCS.map(npc => npc.avatar)).toEqual(expected.map(([preset, flipped, cap]) => ({
    presetId: preset.id, flipped, walkBounce: false,
    enabledLayerIds: preset.layers.filter(layer => cap || layer !== 'acc_01_nu_cap_or_cat'),
  })));
  const configs = [DEFAULT_PLAYER_AVATAR, ...MOCK_NPCS.map(npc => npc.avatar)];
  expect(new Set(configs.map(c => c.enabledLayerIds)).size).toBe(configs.length);
});

it('preserves preferred layer order, matched hair and individual outfit overrides', () => {
  const known = new Set(catalog.layers.map(layer => layer.id));
  expect(MOCK_NPCS.map(npc => {
    const layers = npc.preferredLayers ?? [];
    expect(layers.every(id => known.has(id))).toBe(true);
    const [shadow, back, body, outfit, face, front, accessory] = layers;
    expect(layers).toHaveLength(7);
    expect([shadow, body, front]).toEqual(['shadow', 'body_base', back?.replace('back', 'front')]);
    return [npc.id, back, outfit, face, accessory];
  })).toEqual([
    ['npc_pim', 'hair_back_02_bob', 'outfit_05_cafe_casual', 'face_02_wink', 'acc_04_thai_tea_cup'],
    ['npc_ton', 'hair_back_03_short', 'outfit_02_eng_workshop', 'face_03_focused', 'acc_02_glasses'],
    ['npc_fern', 'hair_back_04_ponytail', 'outfit_03_med_coat', 'face_03_focused', 'acc_02_glasses'],
    ['npc_khao', 'hair_back_01', 'outfit_04_nu_hoodie', 'face_01_happy', 'acc_03_headphones'],
    ['npc_mek', 'hair_back_03_short', 'outfit_04_nu_hoodie', 'face_02_wink', 'acc_03_headphones'],
  ]);
});

it('defaults old and malformed discovery preferences to private', async () => {
  const { readPreferences } = await import('../src/data/discovery');
  expect(readPreferences(undefined)).toEqual({ habits: [], socialStyle: 'any', discoverable: false });
  expect(readPreferences({ habits: ['late', 'late', 'unknown'], discoverable: 'true', socialStyle: 'bad' }))
    .toEqual({ habits: ['late'], socialStyle: 'any', discoverable: false });
});
