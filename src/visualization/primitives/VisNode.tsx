import React from 'react';
import {
  getPulseAnimationStyle,
  type VisualizationPlaybackState,
} from '../animations/motionPrimitives';
import {
  resolveVisColor,
  VIS_COLORS,
  VIS_SURFACES,
  type VisualizationColorKey,
} from '../tokens/designTokens';
import { getGlowFilterId } from './SvgDefs';

interface VisNodeProps {
  scopeId: string;
  id: string;
  x: number;
  y: number;
  label: string;
  sublabel?: string;
  radius?: number;
  color?: VisualizationColorKey;
  active?: boolean;
  pulse?: boolean;
  glow?: boolean;
  playback: VisualizationPlaybackState;
  onSelect?: (id: string) => void;
}

export const VisNode: React.FC<VisNodeProps> = ({
  scopeId,
  id,
  x,
  y,
  label,
  sublabel,
  radius = 22,
  color = 'white',
  active = false,
  pulse = false,
  glow = false,
  playback,
  onSelect,
}) => {
  const effectiveColor = active ? 'gold' : color;
  const strokeHex = resolveVisColor(effectiveColor);
  const showGlow = active || glow;
  const pulseStyle = getPulseAnimationStyle(pulse || active, playback);
  const hitRadius = Math.max(radius + 8, 22);

  return (
    <g
      role={onSelect ? 'button' : undefined}
      tabIndex={onSelect ? 0 : undefined}
      aria-label={sublabel ? `${label} (${sublabel})` : label}
      onClick={onSelect ? () => onSelect(id) : undefined}
      onKeyDown={
        onSelect
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelect(id);
              }
            }
          : undefined
      }
      className={onSelect ? 'cursor-pointer focus:outline-none' : undefined}
    >
      {/* Touch / click hit target */}
      <circle cx={x} cy={y} r={hitRadius} fill="transparent" />

      {/* Outer pulse halo */}
      {(pulse || active) && (
        <circle
          cx={x}
          cy={y}
          r={radius + 8}
          fill="none"
          stroke={strokeHex}
          strokeWidth={1}
          strokeOpacity={0.45}
          style={{
            ...pulseStyle,
            transformBox: 'fill-box',
            transformOrigin: 'center',
          }}
        />
      )}

      {/* Node body */}
      <circle
        cx={x}
        cy={y}
        r={radius}
        fill={VIS_SURFACES.stage}
        stroke={strokeHex}
        strokeWidth={active ? 2 : 1.5}
        filter={showGlow ? `url(#${getGlowFilterId(scopeId)})` : undefined}
      />

      {/* Inner core dot */}
      <circle
        cx={x}
        cy={y}
        r={active ? 4.5 : 3}
        fill={strokeHex}
      />

      {/* Primary label */}
      <text
        x={x}
        y={y + radius + 16}
        textAnchor="middle"
        fill={active ? VIS_COLORS.gold.hex : VIS_COLORS.white.hex}
        fontSize="12"
        fontWeight={active ? 600 : 500}
        className="select-none pointer-events-none"
      >
        {label}
      </text>

      {sublabel && (
        <text
          x={x}
          y={y + radius + 30}
          textAnchor="middle"
          fill={VIS_COLORS.gray.hex}
          fontSize="10.5"
          className="select-none pointer-events-none font-mono-tabular"
        >
          {sublabel}
        </text>
      )}
    </g>
  );
};
