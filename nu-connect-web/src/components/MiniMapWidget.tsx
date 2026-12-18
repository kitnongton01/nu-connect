import React from 'react';
import { Expand, Map as MapIcon } from 'lucide-react';
import type {
  CampusRoom,
  MapPortalSpec,
  MapZonesConfig,
  NpcStudent,
  Point2D,
} from '../types';

interface MiniMapWidgetProps {
  currentRoom: CampusRoom;
  mapConfig: MapZonesConfig;
  portals: MapPortalSpec[];
  npcs: NpcStudent[];
  blockedNpcIds: string[];
  playerPosition: Point2D;
  onOpenWorldMap: () => void;
}

const ROOM_TINTS: Record<CampusRoom['id'], { bg: string; floor: string; stroke: string }> = {
  nu_plaza: { bg: '#E6F5DA', floor: '#F6E8D5', stroke: '#D4B692' },
  library_study: { bg: '#D6EFEA', floor: '#F5E4CA', stroke: '#0D9488' },
  boardgame_club: { bg: '#E0E7FF', floor: '#F3EBDD', stroke: '#4F46E5' },
  thapho_cafe: { bg: '#FEF3C7', floor: '#FCEBD5', stroke: '#EA580C' },
};

export const MiniMapWidget: React.FC<MiniMapWidgetProps> = React.memo(({
  currentRoom,
  mapConfig,
  portals,
  npcs,
  blockedNpcIds,
  playerPosition,
  onOpenWorldMap,
}) => {
  const { width: w, height: h } = mapConfig.world;
  const b = mapConfig.walkBounds;
  const tint = ROOM_TINTS[currentRoom.templateId] ?? ROOM_TINTS.nu_plaza;
  const blockedSet = new Set(blockedNpcIds);

  return (
    <button
      type="button"
      onClick={onOpenWorldMap}
      aria-label={`มินิแมพ ${currentRoom.shortName} กดเพื่อเปิดแผนที่แคมปัส มน.`}
      className="pointer-events-auto group flex w-[124px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white/95 p-1.5 text-left shadow-lg transition hover:border-orange-300 hover:bg-white active:scale-95 sm:w-[174px] sm:p-2"
    >
      {/* Mini-Map Header */}
      <div className="mb-1 flex items-center justify-between gap-1 px-0.5">
        <span className="inline-flex min-w-0 items-center gap-1 text-[10px] font-extrabold text-slate-800 sm:text-[11px]">
          <MapIcon className="h-3 w-3 shrink-0 text-teal-600" />
          <span className="truncate">{currentRoom.shortName}</span>
        </span>
        <Expand className="h-3 w-3 shrink-0 text-orange-500 transition group-hover:scale-110" />
      </div>

      {/* SVG Top-Down Room Schematic */}
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="h-[68px] w-full rounded-xl border border-slate-200/80 sm:h-[94px]"
        aria-hidden="true"
      >
        <rect x={0} y={0} width={w} height={h} fill={tint.bg} />
        <rect
          x={b.minX}
          y={b.minY}
          width={b.maxX - b.minX}
          height={b.maxY - b.minY}
          rx={65}
          fill={tint.floor}
          stroke={tint.stroke}
          strokeWidth={18}
        />

        {/* Map Props */}
        {mapConfig.props.map((prop) => {
          const isInteractive = Boolean(prop.interaction);
          return (
            <circle
              key={prop.id}
              cx={prop.x}
              cy={prop.y}
              r={isInteractive ? 46 : 36}
              fill={
                prop.interaction?.type === 'uno'
                  ? '#F59E0B'
                  : prop.interaction?.type === 'quick_match'
                    ? '#0D9488'
                    : prop.interaction?.type === 'cafe_coupon'
                      ? '#F43F5E'
                      : '#94A3B8'
              }
              opacity={isInteractive ? 0.9 : 0.55}
            />
          );
        })}

        {/* Exit / Map Portals */}
        {portals.map((portal) => (
          <g key={portal.id} transform={`translate(${portal.x}, ${portal.y})`}>
            <polygon
              points="0,-52 52,0 0,52 -52,0"
              fill={portal.targetRoomId === 'boardgame_club' ? '#4F46E5' : '#0EA5E9'}
              stroke="#FFFFFF"
              strokeWidth={14}
            />
          </g>
        ))}

        {/* Visible NPCs */}
        {npcs
          .filter((npc) => !blockedSet.has(npc.id))
          .map((npc) => {
            const pos = npc.roomPositions?.[currentRoom.templateId] ?? npc.position;
            return (
              <circle
                key={npc.id}
                cx={pos.x}
                cy={pos.y}
                r={26}
                fill="#0D9488"
                stroke="#FFFFFF"
                strokeWidth={10}
              />
            );
          })}

        {/* Player Marker */}
        <g transform={`translate(${playerPosition.x}, ${playerPosition.y})`}>
          <circle r={56} fill="rgba(249, 115, 22, 0.28)" />
          <circle r={34} fill="#F97316" stroke="#FFFFFF" strokeWidth={14} />
        </g>
      </svg>

      <span className="mt-1 block truncate px-0.5 text-center text-[9.5px] font-bold text-orange-600 sm:text-[10.5px]">
        กดเปิดแผนที่ มน. →
      </span>
    </button>
  );
});
