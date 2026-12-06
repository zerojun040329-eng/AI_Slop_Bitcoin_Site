import React from 'react';
import {
  getExpandAnimationStyle,
  type VisualizationPlaybackState,
} from '../animations/motionPrimitives';
import type { VisPoint } from '../schema/contentSchema';
import {
  resolveVisColor,
  resolveVisStrokeWidth,
  VIS_SURFACES,
  type VisualizationColorKey,
  type VisualizationStrokeKey,
} from '../tokens/designTokens';
import { getGlowFilterId } from './SvgDefs';

interface VisShapeProps {
  scopeId: string;
  kind: 'circle' | 'rect' | 'polygon' | 'ring';
  x: number;
  y: number;
  width?: number;
  height?: number;
  radius?: number;
  points?: readonly VisPoint[];
  color?: VisualizationColorKey;
  stroke?: VisualizationStrokeKey;
  fillOpacity?: number;
  dashed?: boolean;
  glow?: boolean;
  expand?: boolean;
  expandDelayMs?: number;
  label?: string;
  playback: VisualizationPlaybackState;
  onSelect?: () => void;
}

export const VisShape: React.FC<VisShapeProps> = ({
  scopeId,
  kind,
  x,
  y,
  width = 80,
  height = 56,
  radius = 24,
  points,
  color = 'white',
  stroke = 'structure',
  fillOpacity = 0.08,
  dashed = false,
  glow = false,
  expand = false,
  expandDelayMs = 0,
  label,
  playback,
  onSelect,
}) => {
  const strokeHex = resolveVisColor(color);
  const strokeWidth = resolveVisStrokeWidth(stroke);
  const expandStyle = getExpandAnimationStyle(expand, playback, expandDelayMs);
  const filterAttr = glow ? `url(#${getGlowFilterId(scopeId)})` : undefined;
  const dashAttr = dashed ? '4 4' : undefined;

  const labelPos =
    kind === 'rect'
      ? { x: x + width / 2, y: y + height / 2 + 4 }
      : { x, y: y + 4 };

  return (
    <g
      key={expand ? `exp-${playback.generation}` : 'static'}
      style={{
        ...expandStyle,
        transformBox: 'fill-box',
        transformOrigin: 'center',
      }}
      className={onSelect ? 'cursor-pointer' : undefined}
      onClick={onSelect}
    >
      {kind === 'circle' && (
        <circle
          cx={x}
          cy={y}
          r={radius}
          fill={strokeHex}
          fillOpacity={fillOpacity}
          stroke={strokeHex}
          strokeWidth={strokeWidth}
          strokeDasharray={dashAttr}
          filter={filterAttr}
        />
      )}

      {kind === 'ring' && (
        <>
          <circle
            cx={x}
            cy={y}
            r={radius}
            fill={VIS_SURFACES.stage}
            stroke={strokeHex}
            strokeWidth={strokeWidth}
            strokeDasharray={dashAttr}
            filter={filterAttr}
          />
          <circle
            cx={x}
            cy={y}
            r={Math.max(4, radius - 8)}
            fill="none"
            stroke={strokeHex}
            strokeWidth={1}
            strokeOpacity={0.55}
          />
        </>
      )}

      {kind === 'rect' && (
        <rect
          x={x}
          y={y}
          width={width}
          height={height}
          rx={6}
          fill={strokeHex}
          fillOpacity={fillOpacity}
          stroke={strokeHex}
          strokeWidth={strokeWidth}
          strokeDasharray={dashAttr}
          filter={filterAttr}
        />
      )}

      {kind === 'polygon' && points && points.length >= 3 && (
        <polygon
          points={points.map((pt) => `${pt.x},${pt.y}`).join(' ')}
          fill={strokeHex}
          fillOpacity={fillOpacity}
          stroke={strokeHex}
          strokeWidth={strokeWidth}
          strokeDasharray={dashAttr}
          filter={filterAttr}
        />
      )}

      {label && (
        <text
          x={labelPos.x}
          y={labelPos.y}
          textAnchor="middle"
          fill={strokeHex}
          fontSize="11"
          fontWeight={500}
          className="select-none pointer-events-none font-mono-tabular"
        >
          {label}
        </text>
      )}
    </g>
  );
};
