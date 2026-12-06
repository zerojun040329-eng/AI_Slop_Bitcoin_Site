import React from 'react';
import { VIS_COLOR_LIST, VIS_SURFACES, type VisualizationColorKey } from '../tokens/designTokens';

interface SvgDefsProps {
  scopeId: string;
}

export function getArrowMarkerId(scopeId: string, color: VisualizationColorKey = 'white'): string {
  return `${scopeId}-arrow-${color}`;
}

export function getGlowFilterId(scopeId: string): string {
  return `${scopeId}-glow-gold`;
}

export function getGridPatternId(scopeId: string): string {
  return `${scopeId}-grid`;
}

export const SvgDefs: React.FC<SvgDefsProps> = ({ scopeId }) => (
  <defs>
    {/* Subtle technical coordinate grid */}
    <pattern
      id={getGridPatternId(scopeId)}
      width="32"
      height="32"
      patternUnits="userSpaceOnUse"
    >
      <path
        d="M 32 0 L 0 0 0 32"
        fill="none"
        stroke={VIS_SURFACES.gridLine}
        strokeWidth="0.75"
      />
    </pattern>

    {/* Gold glow filter for emphasized lines, shapes, and nodes */}
    <filter
      id={getGlowFilterId(scopeId)}
      x="-35%"
      y="-35%"
      width="170%"
      height="170%"
    >
      <feGaussianBlur stdDeviation="3.2" result="blur" />
      <feMerge>
        <feMergeNode in="blur" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>

    {/* Standard token arrow markers */}
    {VIS_COLOR_LIST.map((token) => (
      <marker
        key={token.key}
        id={getArrowMarkerId(scopeId, token.key)}
        viewBox="0 0 10 10"
        refX="8"
        refY="5"
        markerWidth="6"
        markerHeight="6"
        orient="auto-start-reverse"
      >
        <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill={token.hex} />
      </marker>
    ))}
  </defs>
);
