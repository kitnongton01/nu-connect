import type { MapPropSpec, MapZonesConfig, RoomId, RoomTemplateId } from '../types';

const MAP_BASE = './assets/map/';

export const ROOM_MAP_JSON_FILES: Record<RoomTemplateId, string> = {
  nu_plaza: 'map-zones.json',
  library_study: 'map-zones-library.json',
  boardgame_club: 'map-zones-boardgame.json',
  thapho_cafe: 'map-zones-cafe.json',
};

export const FALLBACK_MAP_ZONES: MapZonesConfig = {
  world: { width: 1600, height: 1000 },
  background: 'map_bg.png',
  spawn: { x: 800, y: 640 },
  walkBounds: { minX: 140, maxX: 1460, minY: 310, maxY: 910 },
  props: [
    {
      id: 'nu_fountain',
      file: 'prop_fountain.png',
      width: 320,
      height: 260,
      x: 800,
      y: 520,
      anchor: { x: 0.5, y: 0.78 },
      collision: { rx: 95, ry: 48 },
      interaction: null,
    },
    {
      id: 'uno_table',
      file: 'prop_uno_table.png',
      width: 260,
      height: 210,
      x: 420,
      y: 650,
      anchor: { x: 0.5, y: 0.78 },
      collision: { rx: 78, ry: 40 },
      interaction: { type: 'uno', label: 'เล่น UNO Party', radius: 145 },
    },
    {
      id: 'study_gazebo',
      file: 'prop_study_gazebo.png',
      width: 300,
      height: 260,
      x: 1180,
      y: 540,
      anchor: { x: 0.5, y: 0.8 },
      collision: { rx: 90, ry: 46 },
      interaction: { type: 'quick_match', label: 'หาเพื่อนติว / Quick Match', radius: 160 },
    },
    {
      id: 'cafe_booth',
      file: 'prop_cafe_booth.png',
      width: 280,
      height: 250,
      x: 1190,
      y: 780,
      anchor: { x: 0.5, y: 0.82 },
      collision: { rx: 82, ry: 42 },
      interaction: { type: 'cafe_coupon', label: 'รับคูปองคาเฟ่ท่าโพธิ์', radius: 155 },
    },
    {
      id: 'tree_left',
      file: 'prop_tree.png',
      width: 200,
      height: 240,
      x: 240,
      y: 440,
      anchor: { x: 0.5, y: 0.85 },
      collision: { rx: 40, ry: 22 },
      interaction: null,
    },
    {
      id: 'tree_right',
      file: 'prop_tree.png',
      width: 200,
      height: 240,
      x: 1380,
      y: 440,
      anchor: { x: 0.5, y: 0.85 },
      collision: { rx: 40, ry: 22 },
      interaction: null,
    },
  ],
};

export const FALLBACK_ROOM_MAP_ZONES: Record<RoomTemplateId, MapZonesConfig> = {
  nu_plaza: FALLBACK_MAP_ZONES,
  library_study: {
    world: { width: 1600, height: 1000 },
    background: 'map_bg_library.png',
    spawn: { x: 800, y: 740 },
    walkBounds: { minX: 150, maxX: 1450, minY: 320, maxY: 910 },
    props: [
      {
        id: 'library_desk_center',
        file: 'prop_study_gazebo.png',
        width: 310,
        height: 250,
        x: 800,
        y: 520,
        anchor: { x: 0.5, y: 0.8 },
        collision: { rx: 95, ry: 48 },
        interaction: { type: 'quick_match', label: 'จับคู่เพื่อนติวหนังสือ', radius: 165 },
      },
      {
        id: 'library_bookshelf_left',
        file: '',
        width: 240,
        height: 250,
        x: 340,
        y: 445,
        anchor: { x: 0.5, y: 0.84 },
        collision: { rx: 68, ry: 30 },
        interaction: null,
      },
      {
        id: 'library_bookshelf_right',
        file: '',
        width: 240,
        height: 250,
        x: 1255,
        y: 445,
        anchor: { x: 0.5, y: 0.84 },
        collision: { rx: 68, ry: 30 },
        interaction: null,
      },
      {
        id: 'library_coffee_bar',
        file: 'prop_cafe_booth.png',
        width: 250,
        height: 230,
        x: 345,
        y: 735,
        anchor: { x: 0.5, y: 0.82 },
        collision: { rx: 75, ry: 38 },
        interaction: { type: 'cafe_coupon', label: 'รับคูปองกาแฟอ่านหนังสือ', radius: 150 },
      },
    ],
  },
  boardgame_club: {
    world: { width: 1600, height: 1000 },
    background: 'map_bg_boardgame.png',
    spawn: { x: 800, y: 740 },
    walkBounds: { minX: 160, maxX: 1440, minY: 320, maxY: 910 },
    props: [
      {
        id: 'club_uno_arena',
        file: 'prop_uno_table.png',
        width: 300,
        height: 240,
        x: 800,
        y: 540,
        anchor: { x: 0.5, y: 0.78 },
        collision: { rx: 92, ry: 46 },
        interaction: { type: 'uno', label: 'เปิดวง UNO Party (ชมรม)', radius: 165 },
      },
      {
        id: 'club_uno_side',
        file: 'prop_uno_table.png',
        width: 250,
        height: 205,
        x: 410,
        y: 670,
        anchor: { x: 0.5, y: 0.78 },
        collision: { rx: 74, ry: 38 },
        interaction: { type: 'uno', label: 'เล่น UNO Party', radius: 145 },
      },
      {
        id: 'club_snack_corner',
        file: 'prop_cafe_booth.png',
        width: 250,
        height: 225,
        x: 1210,
        y: 660,
        anchor: { x: 0.5, y: 0.82 },
        collision: { rx: 74, ry: 38 },
        interaction: { type: 'quick_match', label: 'ชวนเพื่อนเข้าชมรม', radius: 150 },
      },
    ],
  },
  thapho_cafe: {
    world: { width: 1600, height: 1000 },
    background: 'map_bg_cafe.png',
    spawn: { x: 420, y: 650 },
    walkBounds: { minX: 140, maxX: 1460, minY: 310, maxY: 910 },
    props: [
      {
        id: 'cafe_main_booth',
        file: 'prop_cafe_booth.png',
        width: 320,
        height: 270,
        x: 840,
        y: 540,
        anchor: { x: 0.5, y: 0.82 },
        collision: { rx: 92, ry: 46 },
        interaction: { type: 'cafe_coupon', label: 'รับคูปองคาเฟ่ท่าโพธิ์', radius: 170 },
      },
      {
        id: 'cafe_patio_uno',
        file: 'prop_uno_table.png',
        width: 255,
        height: 210,
        x: 1180,
        y: 745,
        anchor: { x: 0.5, y: 0.78 },
        collision: { rx: 76, ry: 39 },
        interaction: { type: 'uno', label: 'เล่น UNO บนโต๊ะคาเฟ่', radius: 145 },
      },
      {
        id: 'cafe_study_nook',
        file: 'prop_study_gazebo.png',
        width: 275,
        height: 240,
        x: 440,
        y: 485,
        anchor: { x: 0.5, y: 0.8 },
        collision: { rx: 82, ry: 42 },
        interaction: { type: 'quick_match', label: 'นัดเพื่อนไปคาเฟ่', radius: 150 },
      },
      {
        id: 'cafe_tree_left',
        file: 'prop_tree.png',
        width: 190,
        height: 230,
        x: 245,
        y: 430,
        anchor: { x: 0.5, y: 0.85 },
        collision: { rx: 38, ry: 22 },
        interaction: null,
      },
    ],
  },
};

export interface LoadedMapBundle {
  roomId: RoomId;
  config: MapZonesConfig;
  backgroundImage: HTMLImageElement | null;
  propImages: Map<string, HTMLImageElement>;
  stats: {
    configLoaded: boolean;
    backgroundLoaded: boolean;
    propsLoaded: number;
    propsTotal: number;
    usingFallback: boolean;
  };
}

const imageElementCache = new Map<string, HTMLImageElement>();
const failedUrlCache = new Set<string>();
const mapBundleCache = new Map<RoomId, LoadedMapBundle>();
const inFlightMapLoads = new Map<RoomId, Promise<LoadedMapBundle>>();

function loadImage(url: string): Promise<HTMLImageElement> {
  const cached = imageElementCache.get(url);
  if (cached) return Promise.resolve(cached);
  if (failedUrlCache.has(url)) {
    return Promise.reject(new Error(`Cached failed asset: ${url}`));
  }

  return new Promise((resolve, reject) => {
    const load = (useCors: boolean) => {
      const img = new Image();
      img.decoding = 'async';
      if (useCors) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = () => {
        imageElementCache.set(url, img);
        resolve(img);
      };
      img.onerror = () => {
        if (useCors) {
          load(false);
        } else {
          failedUrlCache.add(url);
          reject(new Error(`Failed to load map asset: ${url}`));
        }
      };
      img.src = url;
    };
    load(true);
  });
}

export function getCachedMapBundle(roomId: RoomId): LoadedMapBundle | null {
  return mapBundleCache.get(roomId) ?? null;
}

export async function loadMapBundle(roomId: RoomId = 'nu_plaza'): Promise<LoadedMapBundle> {
  const templateId = ['nu_plaza','library_study','boardgame_club','thapho_cafe'].includes(roomId) ? roomId as RoomTemplateId : 'nu_plaza';
  const existing = mapBundleCache.get(templateId);
  if (existing) return existing;

  const inflight = inFlightMapLoads.get(templateId);
  if (inflight) return inflight;

  const task = (async (): Promise<LoadedMapBundle> => {
    const targetJson = ROOM_MAP_JSON_FILES[templateId];
    let config: MapZonesConfig = FALLBACK_ROOM_MAP_ZONES[templateId] ?? FALLBACK_MAP_ZONES;
    let configLoaded = false;

    try {
      const res = await fetch(`${MAP_BASE}${targetJson}`, { cache: 'no-cache' });
      if (res.ok) {
        const parsed = (await res.json()) as MapZonesConfig;
        if (parsed && parsed.world && Array.isArray(parsed.props)) {
          config = parsed;
          configLoaded = true;
        }
      }
    } catch {
      configLoaded = false;
    }

    let backgroundImage: HTMLImageElement | null = null;
    if (configLoaded || templateId === 'nu_plaza') {
      try {
        backgroundImage = await loadImage(`${MAP_BASE}${config.background}`);
      } catch {
        backgroundImage = null;
      }
    }

    const uniqueFiles = Array.from(new Set(config.props.map((p) => p.file).filter(Boolean)));
    const fileImageMap = new Map<string, HTMLImageElement>();

    await Promise.all(
      uniqueFiles.map(async (file) => {
        try {
          const img = await loadImage(`${MAP_BASE}${file}`);
          fileImageMap.set(file, img);
        } catch {
          // Stylized 2.5D fallback will render for missing files
        }
      })
    );

    const propImages = new Map<string, HTMLImageElement>();
    for (const prop of config.props) {
      const img = fileImageMap.get(prop.file);
      if (img) propImages.set(prop.id, img);
    }

    const propsLoaded = propImages.size;
    const propsTotal = config.props.length;
    const backgroundLoaded = backgroundImage !== null;

    const bundle: LoadedMapBundle = {
      roomId: templateId,
      config,
      backgroundImage,
      propImages,
      stats: {
        configLoaded,
        backgroundLoaded,
        propsLoaded,
        propsTotal,
        usingFallback: !configLoaded || !backgroundLoaded || propsLoaded < propsTotal,
      },
    };
    mapBundleCache.set(templateId, bundle);
    return bundle;
  })();

  inFlightMapLoads.set(templateId, task);
  try {
    return await task;
  } finally {
    inFlightMapLoads.delete(templateId);
  }
}

/**
 * Stylized 2.5D Canvas fallback when a room's map background PNG is not yet available
 */
export function drawFallbackBackground(
  ctx: CanvasRenderingContext2D,
  config: MapZonesConfig,
  roomId: RoomId = 'nu_plaza'
): void {
  const { width, height } = config.world;
  const b = config.walkBounds;

  if (roomId === 'library_study') {
    // Warm sunlit NU Library hall
    const wallGrad = ctx.createLinearGradient(0, 0, 0, 295);
    wallGrad.addColorStop(0, '#D9EFEA');
    wallGrad.addColorStop(1, '#F5FBF9');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, width, 295);

    // Tall library windows
    for (const wx of [250, 560, 880, 1190]) {
      ctx.fillStyle = '#CFEFFF';
      ctx.strokeStyle = '#6B5344';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(wx, 58, 160, 185, [80, 80, 10, 10]);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(wx + 80, 58);
      ctx.lineTo(wx + 80, 243);
      ctx.stroke();
    }

    ctx.fillStyle = '#0F766E';
    ctx.font = 'bold 28px "Prompt", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NU LIBRARY · หอสมุด ม.นเรศวร', width / 2, 42);

    ctx.fillStyle = '#CBE4D8';
    ctx.fillRect(0, 285, width, height - 285);

    ctx.fillStyle = '#F3DEC0';
    ctx.beginPath();
    ctx.roundRect(b.minX - 24, b.minY - 24, b.maxX - b.minX + 48, b.maxY - b.minY + 48, 32);
    ctx.fill();
    ctx.strokeStyle = '#B8956A';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Cozy oak wood planks
    ctx.strokeStyle = 'rgba(160, 118, 72, 0.22)';
    ctx.lineWidth = 2;
    for (let gy = b.minY; gy <= b.maxY; gy += 48) {
      ctx.beginPath();
      ctx.moveTo(b.minX - 18, gy);
      ctx.lineTo(b.maxX + 18, gy);
      ctx.stroke();
    }
    return;
  }

  if (roomId === 'boardgame_club') {
    // Cozy indigo/amber Boardgame UNO Club lounge
    const wallGrad = ctx.createLinearGradient(0, 0, 0, 295);
    wallGrad.addColorStop(0, '#2B2959');
    wallGrad.addColorStop(1, '#4338CA');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, width, 295);

    // Club banner & UNO wall art
    ctx.fillStyle = '#F59E0B';
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(530, 56, 540, 140, 24);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#1E1B4B';
    ctx.font = 'bold 34px "Prompt", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NU UNO & BOARDGAME CLUB', width / 2, 122);
    ctx.font = 'bold 20px "Prompt", sans-serif';
    ctx.fillText('ห้องชมรมบอร์ดเกม ม.นเรศวร · รหัส NU2026', width / 2, 162);

    ctx.fillStyle = '#312E68';
    ctx.fillRect(0, 285, width, height - 285);

    ctx.fillStyle = '#EFE3CF';
    ctx.beginPath();
    ctx.roundRect(b.minX - 24, b.minY - 24, b.maxX - b.minX + 48, b.maxY - b.minY + 48, 34);
    ctx.fill();
    ctx.strokeStyle = '#6366F1';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Central cozy club rug
    ctx.fillStyle = '#DBEAFE';
    ctx.strokeStyle = '#3B82F6';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(800, 610, 420, 220, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    return;
  }

  if (roomId === 'thapho_cafe') {
    // Warm golden-hour Tha Pho Cafe Street
    const skyGrad = ctx.createLinearGradient(0, 0, 0, 290);
    skyGrad.addColorStop(0, '#FDE68A');
    skyGrad.addColorStop(1, '#FFF7ED');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, 290);

    // Brick shopfront silhouette & striped awning
    ctx.fillStyle = '#FFF1E6';
    ctx.strokeStyle = '#7C2D12';
    ctx.lineWidth = 3;
    ctx.fillRect(410, 75, 780, 195);
    ctx.strokeRect(410, 75, 780, 195);
    for (let sx = 410; sx < 1190; sx += 65) {
      ctx.fillStyle = sx % 130 === 0 ? '#EA580C' : '#FFFFFF';
      ctx.fillRect(sx, 145, 65, 42);
      ctx.strokeRect(sx, 145, 65, 42);
    }
    ctx.fillStyle = '#9A3412';
    ctx.font = 'bold 28px "Prompt", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('THA PHO CAFE STREET · โซนท่าโพธิ์ มน.', width / 2, 120);

    ctx.fillStyle = '#A7D489';
    ctx.fillRect(0, 280, width, height - 280);

    ctx.fillStyle = '#F6E3CA';
    ctx.beginPath();
    ctx.roundRect(b.minX - 24, b.minY - 24, b.maxX - b.minX + 48, b.maxY - b.minY + 48, 36);
    ctx.fill();
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(217, 119, 6, 0.2)';
    ctx.lineWidth = 1.5;
    for (let gx = b.minX; gx <= b.maxX; gx += 65) {
      ctx.beginPath();
      ctx.moveTo(gx, b.minY - 15);
      ctx.lineTo(gx, b.maxY + 15);
      ctx.stroke();
    }
    return;
  }

  // Default NU Plaza
  const skyGrad = ctx.createLinearGradient(0, 0, 0, 290);
  skyGrad.addColorStop(0, '#BCE3FF');
  skyGrad.addColorStop(1, '#EFF8FF');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, 290);

  ctx.fillStyle = '#F7EFE2';
  ctx.strokeStyle = '#6A4E3B';
  ctx.lineWidth = 3;
  ctx.fillRect(480, 95, 640, 185);
  ctx.strokeRect(480, 95, 640, 185);
  ctx.fillStyle = '#E86F1F';
  ctx.beginPath();
  ctx.moveTo(450, 100);
  ctx.lineTo(800, 22);
  ctx.lineTo(1150, 100);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#9ED47A';
  ctx.fillRect(0, 280, width, height - 280);

  ctx.fillStyle = '#F3E5D0';
  ctx.beginPath();
  ctx.roundRect(b.minX - 24, b.minY - 24, b.maxX - b.minX + 48, b.maxY - b.minY + 48, 36);
  ctx.fill();
  ctx.strokeStyle = '#C9B393';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(180, 150, 115, 0.22)';
  ctx.lineWidth = 1.5;
  for (let gx = b.minX; gx <= b.maxX; gx += 60) {
    ctx.beginPath();
    ctx.moveTo(gx, b.minY - 15);
    ctx.lineTo(gx, b.maxY + 15);
    ctx.stroke();
  }
  for (let gy = b.minY; gy <= b.maxY; gy += 60) {
    ctx.beginPath();
    ctx.moveTo(b.minX - 15, gy);
    ctx.lineTo(b.maxX + 15, gy);
    ctx.stroke();
  }
}

/**
 * Stylized 2.5D Canvas fallback if any individual prop PNG fails to load
 */
export function drawFallbackProp(
  ctx: CanvasRenderingContext2D,
  prop: MapPropSpec
): void {
  const left = prop.x - prop.width * prop.anchor.x;
  const top = prop.y - prop.height * prop.anchor.y;
  const cx = prop.x;
  const cy = prop.y - 24;

  ctx.save();
  ctx.fillStyle = 'rgba(40, 28, 18, 0.16)';
  ctx.beginPath();
  ctx.ellipse(prop.x, prop.y, prop.collision.rx * 1.05, prop.collision.ry * 1.05, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#4A3129';
  ctx.lineWidth = 3;

  if (prop.id === 'nu_fountain') {
    ctx.fillStyle = '#E8DFD1';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 16, 110, 56, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#6CC7F2';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 12, 92, 44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F7F1E5';
    ctx.fillRect(cx - 20, cy - 75, 40, 85);
    ctx.strokeRect(cx - 20, cy - 75, 40, 85);
  } else if (prop.id.includes('bookshelf')) {
    ctx.fillStyle = '#8B5A3C';
    ctx.beginPath();
    ctx.roundRect(cx - 80, cy - 140, 160, 155, 12);
    ctx.fill();
    ctx.stroke();
    const colors = ['#F97316', '#0D9488', '#3B82F6', '#E11D48', '#FBBF24'];
    for (let row = 0; row < 3; row += 1) {
      const sy = cy - 122 + row * 45;
      ctx.fillStyle = '#5C3A21';
      ctx.fillRect(cx - 68, sy + 28, 136, 7);
      for (let b = 0; b < 7; b += 1) {
        ctx.fillStyle = colors[(row + b) % colors.length];
        ctx.fillRect(cx - 62 + b * 18, sy, 14, 28);
      }
    }
  } else if (prop.id.includes('tree')) {
    ctx.fillStyle = '#8B5A3C';
    ctx.fillRect(cx - 14, cy - 42, 28, 60);
    ctx.strokeRect(cx - 14, cy - 42, 28, 60);
    ctx.fillStyle = '#62B85B';
    ctx.beginPath();
    ctx.arc(cx, cy - 72, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = prop.id.includes('uno')
      ? '#D99B66'
      : prop.id.includes('cafe')
        ? '#FFF4E6'
        : '#F3C998';
    ctx.beginPath();
    ctx.roundRect(left + 28, top + 40, prop.width - 56, prop.height - 80, 20);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E86F1F';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(prop.interaction?.label || prop.id, cx, cy - 10);
  }
  ctx.restore();
}
