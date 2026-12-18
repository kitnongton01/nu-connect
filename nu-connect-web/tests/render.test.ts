import { loadImage } from '../src/services/imageLoader';
import { LruCache } from '../src/services/lruCache';
import { computeCameraTarget } from '../src/utils/camera';
import { afterEach, expect, it, vi } from 'vitest';
import { FALLBACK_MAP_ZONES, loadMapBundle } from '../src/services/mapLoader';
import { computeAvatarBounce, extractHairStylePairs } from '../src/services/avatarLoader';
import catalog from '../public/assets/avatar/avatar-catalog.json';
import zones from '../public/assets/map/map-zones.json';
import type { AvatarCatalog } from '../src/types';

afterEach(() => { vi.unstubAllGlobals(); });

it('keeps the offline layout identical to the distributed map', () => {
  expect(FALLBACK_MAP_ZONES).toEqual(zones);
});

it('retries anonymous images once, shares trees and tolerates missing props', async () => {
  const attempts: Array<[string, string | undefined]> = [];
  vi.stubGlobal('fetch', async () => ({ ok: false }));
  vi.stubGlobal('Image', class {
    crossOrigin?: string;
    onerror?: () => void;
    onload?: () => void;
    set src(url: string) {
      attempts.push([url, this.crossOrigin]);
      if (this.crossOrigin || url.endsWith('prop_uno_table.png')) this.onerror?.();
      else this.onload?.();
    }
  });
  const bundle = await loadMapBundle();
  expect(bundle.stats).toMatchObject({ propsLoaded: 5, propsTotal: 6, usingFallback: true, backgroundLoaded: true });
  expect(bundle.propImages.get('tree_left')).toBe(bundle.propImages.get('tree_right'));
  expect(attempts.filter(([url]) => url.endsWith('prop_tree.png')).map(([, mode]) => mode))
    .toEqual(['anonymous', undefined]);
});

it('pairs catalog hair layers and preserves the idle transform', () => {
  const pairs = extractHairStylePairs(catalog as AvatarCatalog);
  expect(pairs.map(pair => pair.layerIds.length)).toEqual([2, 2, 2, 2]);
  expect(computeAvatarBounce(false, 1)).toMatchObject({ liftY: 0, bodyScaleX: 1, bodyScaleY: 1 });
});

it('shares pending requests and permits retry after success or failure', async () => {
  const images: Array<{ onload?: () => void; onerror?: () => void }> = [];
  vi.stubGlobal('Image', class {
    onload?: () => void;
    onerror?: () => void;
    constructor() { images.push(this); }
  });
  const first = loadImage('a');
  expect(loadImage('a')).toBe(first);
  images[0]?.onerror?.();
  images[1]?.onerror?.();
  await expect(first).rejects.toThrow('a');
  const retry = loadImage('a');
  images[2]?.onload?.();
  await expect(retry).resolves.toBe(images[2]);
  const fresh = loadImage('a');
  images[3]?.onload?.();
  await expect(fresh).resolves.toBe(images[3]);
});

it('limits rendering memory while retaining recently used entries', () => {
  const cache = new LruCache<string, number | null>(2);
  cache.set('a', null);
  cache.set('b', 2);
  expect(cache.get('a')).toBeNull();
  cache.set('c', 3);
  expect(cache.get('b')).toBeUndefined();
  cache.set('c', 4);
  expect(cache.get('c')).toBe(4);
  expect(cache.get('a')).toBeNull();
  expect(() => new LruCache(0)).toThrow(RangeError);
});

it('uses the same camera framing for immediate and smooth movement targets', () => {
  const origin = { x: 0, y: 0 };
  expect(computeCameraTarget(zones.world, { width: 639, height: 600 }, origin))
    .toEqual({ x: 0, y: 0, zoom: 0.74 });
  expect(computeCameraTarget(zones.world, { width: 640, height: 600 }, origin))
    .toEqual({ x: 0, y: 0, zoom: 0.84 });
  expect(computeCameraTarget(zones.world, { width: 900, height: 1000 }, { x: 1500, y: 980 }))
    .toEqual({ x: 700, y: 0, zoom: 1 });
  expect(computeCameraTarget({ width: 300, height: 1000 }, { width: 500, height: 1000 }, origin))
    .toEqual({ x: -100, y: 0, zoom: 1 });
});

it('loads base parts despite missing blink art', async () => {
  vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => ({
    bones: {}, baseParts: { head: 'head.png' }, blinkFaces: { smile: 'blink.png' },
    outfitParts: { hat: { torso: 'torso.png' } },
  }) }));
  vi.stubGlobal('Image', class {
    onerror?: () => void;
    onload?: () => void;
    set src(url: string) {
      if (url.endsWith('blink.png')) this.onerror?.();
      else this.onload?.();
    }
  });
  const { loadAvatarRigBundle } = await import('../src/services/avatarRig');
  const bundle = await loadAvatarRigBundle();
  expect(bundle.loaded).toBe(true);
  expect(bundle.blinkImages.size).toBe(0);
  expect([...bundle.images.keys()]).toEqual(['base:head', 'outfit:hat:torso']);
});
