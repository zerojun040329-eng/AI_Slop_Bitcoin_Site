import React, { useState } from 'react';
import {
  getPulseAnimationStyle,
  type VisualizationPlaybackState,
} from '../animations/motionPrimitives';
import type { VisTimelineMarker, VisTimelineRange } from '../schema/contentSchema';
import {
  resolveVisColor,
  VIS_COLORS,
  VIS_SURFACES,
} from '../tokens/designTokens';
import { getGlowFilterId } from './SvgDefs';

interface VisTimelineTrackProps {
  scopeId: string;
  startLabel: string;
  endLabel: string;
  currentPosition?: number;
  ranges?: readonly VisTimelineRange[];
  markers: readonly VisTimelineMarker[];
  playback: VisualizationPlaybackState;
  onSelectMarker?: (markerId: string) => void;
}

export const VisTimelineTrack: React.FC<VisTimelineTrackProps> = ({
  scopeId,
  startLabel,
  endLabel,
  currentPosition,
  ranges = [],
  markers,
  playback,
  onSelectMarker,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(
    () => markers.find((m) => m.active)?.id ?? null,
  );

  const left = 64;
  const right = 656;
  const trackY = 172;
  const span = right - left;
  const mapX = (pos: number) => left + (Math.max(0, Math.min(100, pos)) / 100) * span;

  return (
    <g>
      {/* Span segments above baseline */}
      {ranges.map((range) => {
        const x1 = mapX(range.start);
        const x2 = mapX(range.end);
        const colorHex = resolveVisColor(range.color ?? 'gray');
        return (
          <g key={range.id}>
            <rect
              x={x1}
              y={trackY - 34}
              width={Math.max(2, x2 - x1)}
              height={16}
              rx={3}
              fill={colorHex}
              fillOpacity={0.14}
              stroke={colorHex}
              strokeWidth={1}
              strokeOpacity={0.55}
            />
            {range.label && (
              <text
                x={(x1 + x2) / 2}
                y={trackY - 44}
                textAnchor="middle"
                fill={colorHex}
                fontSize="11"
                className="select-none font-mono-tabular"
              >
                {range.label}
              </text>
            )}
          </g>
        );
      })}

      {/* Main horizontal axis */}
      <line
        x1={left}
        y1={trackY}
        x2={right}
        y2={trackY}
        stroke={VIS_COLORS.white.hex}
        strokeWidth={1.5}
        strokeOpacity={0.7}
      />

      {/* End labels */}
      <text
        x={left}
        y={trackY + 62}
        textAnchor="start"
        fill={VIS_COLORS.gray.hex}
        fontSize="11"
        className="select-none font-mono-tabular"
      >
        {startLabel}
      </text>
      <text
        x={right}
        y={trackY + 62}
        textAnchor="end"
        fill={VIS_COLORS.gray.hex}
        fontSize="11"
        className="select-none font-mono-tabular"
      >
        {endLabel}
      </text>

      {/* Current indicator line */}
      {currentPosition !== undefined && (
        <g>
          <line
            x1={mapX(currentPosition)}
            y1={trackY - 64}
            x2={mapX(currentPosition)}
            y2={trackY + 42}
            stroke={VIS_COLORS.gold.hex}
            strokeWidth={1.5}
            strokeDasharray="3 4"
            filter={`url(#${getGlowFilterId(scopeId)})`}
          />
        </g>
      )}

      {/* Milestone markers */}
      {markers.map((marker) => {
        const cx = mapX(marker.position);
        const isSelected = selectedId === marker.id || Boolean(marker.active && !selectedId);
        const colorHex = resolveVisColor(isSelected ? 'gold' : marker.color ?? 'white');
        const pulseStyle = getPulseAnimationStyle(isSelected, playback);

        return (
          <g
            key={marker.id}
            role="button"
            tabIndex={0}
            aria-label={marker.label}
            className="cursor-pointer focus:outline-none"
            onClick={() => {
              setSelectedId(marker.id);
              onSelectMarker?.(marker.id);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setSelectedId(marker.id);
                onSelectMarker?.(marker.id);
              }
            }}
          >
            <circle cx={cx} cy={trackY} r={18} fill="transparent" />
            {isSelected && (
              <circle
                cx={cx}
                cy={trackY}
                r={13}
                fill="none"
                stroke={VIS_COLORS.gold.hex}
                strokeWidth={1}
                strokeOpacity={0.5}
                style={{
                  ...pulseStyle,
                  transformBox: 'fill-box',
                  transformOrigin: 'center',
                }}
              />
            )}
            <circle
              cx={cx}
              cy={trackY}
              r={isSelected ? 7 : 5}
              fill={VIS_SURFACES.stage}
              stroke={colorHex}
              strokeWidth={isSelected ? 2 : 1.5}
              filter={isSelected ? `url(#${getGlowFilterId(scopeId)})` : undefined}
            />
            <text
              x={cx}
              y={trackY + 28}
              textAnchor="middle"
              fill={isSelected ? VIS_COLORS.gold.hex : VIS_COLORS.white.hex}
              fontSize="11.5"
              fontWeight={isSelected ? 600 : 500}
              className="select-none"
            >
              {marker.label}
            </text>
            {marker.sublabel && (
              <text
                x={cx}
                y={trackY + 43}
                textAnchor="middle"
                fill={VIS_COLORS.gray.hex}
                fontSize="10"
                className="select-none font-mono-tabular"
              >
                {marker.sublabel}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
};
