import React from 'react';
import {
  getDrawAnimationStyle,
  type VisualizationPlaybackState,
} from '../animations/motionPrimitives';
import {
  resolveVisColor,
  resolveVisStrokeWidth,
  type VisualizationColorKey,
  type VisualizationStrokeKey,
} from '../tokens/designTokens';
import { getArrowMarkerId, getGlowFilterId } from './SvgDefs';

interface VisLineProps {
  scopeId: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  d?: string;
  color?: VisualizationColorKey;
  stroke?: VisualizationStrokeKey;
  dashed?: boolean;
  arrowEnd?: boolean;
  arrowStart?: boolean;
  draw?: boolean;
  drawDelayMs?: number;
  glow?: boolean;
  label?: string;
  playback: VisualizationPlaybackState;
  onSelect?: () => void;
}

export const VisLine: React.FC<VisLineProps> = ({
  scopeId,
  x1,
  y1,
  x2,
  y2,
  d,
  color = 'white',
  stroke = 'structure',
  dashed = false,
  arrowEnd = false,
  arrowStart = false,
  draw = false,
  drawDelayMs = 0,
  glow = false,
  label,
  playback,
  onSelect,
}) => {
  const pathD = d ?? `M ${x1} ${y1} L ${x2} ${y2}`;
  const strokeHex = resolveVisColor(color);
  const strokeWidth = resolveVisStrokeWidth(stroke);
  const drawStyle = getDrawAnimationStyle(draw && !dashed, playback, drawDelayMs);
  const midX = (x1 + x2) / 2;
  const midY = (y1 + y2) / 2;

  return (
    <g
      className={onSelect ? 'cursor-pointer' : undefined}
      onClick={onSelect}
    >
      {glow && (
        <path
          d={pathD}
          fill="none"
          stroke={strokeHex}
          strokeWidth={strokeWidth + 2.5}
          strokeOpacity={0.28}
          filter={`url(#${getGlowFilterId(scopeId)})`}
          strokeLinecap="round"
        />
      )}
      <path
        key={draw ? `draw-${playback.generation}` : 'static'}
        d={pathD}
        fill="none"
        stroke={strokeHex}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={dashed ? '4 5' : draw ? '100' : undefined}
        pathLength={draw && !dashed ? 100 : undefined}
        markerEnd={arrowEnd ? `url(#${getArrowMarkerId(scopeId, color)})` : undefined}
        markerStart={arrowStart ? `url(#${getArrowMarkerId(scopeId, color)})` : undefined}
        filter={glow ? `url(#${getGlowFilterId(scopeId)})` : undefined}
        style={drawStyle}
      />
      {onSelect && (
        <path
          d={pathD}
          fill="none"
          stroke="transparent"
          strokeWidth={16}
        />
      )}
      {label && (
        <text
          x={midX}
          y={midY - 10}
          textAnchor="middle"
          fill={strokeHex}
          fontSize="11"
          className="select-none pointer-events-none font-mono-tabular"
        >
          {label}
        </text>
      )}
    </g>
  );
};
