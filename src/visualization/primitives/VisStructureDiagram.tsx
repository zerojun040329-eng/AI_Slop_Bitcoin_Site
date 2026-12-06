import React, { useState } from 'react';
import type { VisualizationPlaybackState } from '../animations/motionPrimitives';
import type { VisStructureNode } from '../schema/contentSchema';
import {
  resolveVisColor,
  VIS_COLORS,
  VIS_SURFACES,
} from '../tokens/designTokens';
import { getGlowFilterId } from './SvgDefs';
import { VisLine } from './VisLine';

interface VisStructureDiagramProps {
  scopeId: string;
  orientation?: 'vertical' | 'horizontal';
  nodes: readonly VisStructureNode[];
  playback: VisualizationPlaybackState;
  onSelectNode?: (nodeId: string) => void;
}

export const VisStructureDiagram: React.FC<VisStructureDiagramProps> = ({
  scopeId,
  orientation = 'vertical',
  nodes,
  playback,
  onSelectNode,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(
    () => nodes.find((n) => n.active)?.id ?? null,
  );

  const maxLevel = Math.max(1, ...nodes.map((n) => n.level));
  const maxCol = Math.max(1, ...nodes.map((n) => n.column));

  const boxWidth = 112;
  const boxHeight = 46;

  const getCoord = (node: VisStructureNode) => {
    if (orientation === 'horizontal') {
      const x = 90 + (node.level / maxLevel) * 440;
      const y = 60 + (node.column / maxCol) * 180;
      return { x, y };
    }
    const x = 110 + (node.column / maxCol) * 388;
    const y = 44 + (node.level / maxLevel) * 204;
    return { x, y };
  };

  const coordMap = new Map(nodes.map((node) => [node.id, getCoord(node)]));

  return (
    <g>
      {/* Connectors */}
      {nodes.map((node, idx) => {
        if (!node.parentId) return null;
        const parentPos = coordMap.get(node.parentId);
        const childPos = coordMap.get(node.id);
        if (!parentPos || !childPos) return null;

        const isHighlighted =
          selectedId === node.id || selectedId === node.parentId || Boolean(node.active);

        const x1 =
          orientation === 'horizontal' ? parentPos.x + boxWidth : parentPos.x + boxWidth / 2;
        const y1 =
          orientation === 'horizontal' ? parentPos.y + boxHeight / 2 : parentPos.y + boxHeight;
        const x2 =
          orientation === 'horizontal' ? childPos.x : childPos.x + boxWidth / 2;
        const y2 = orientation === 'horizontal' ? childPos.y + boxHeight / 2 : childPos.y;

        const midY = (y1 + y2) / 2;
        const midX = (x1 + x2) / 2;
        const d =
          orientation === 'horizontal'
            ? `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`
            : `M ${x1} ${y1} L ${x1} ${midY} L ${x2} ${midY} L ${x2} ${y2}`;

        return (
          <VisLine
            key={`link-${node.id}`}
            scopeId={scopeId}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            d={d}
            color={isHighlighted ? 'gold' : 'gray'}
            stroke={isHighlighted ? 'active' : 'structure'}
            draw
            drawDelayMs={idx * 70}
            glow={isHighlighted}
            playback={playback}
          />
        );
      })}

      {/* Structural boxes */}
      {nodes.map((node) => {
        const pos = coordMap.get(node.id);
        if (!pos) return null;
        const isSelected = selectedId === node.id;
        const colorKey = isSelected ? 'gold' : node.color ?? 'white';
        const colorHex = resolveVisColor(colorKey);
        const showGlow = isSelected || Boolean(node.glow);

        return (
          <g
            key={node.id}
            role="button"
            tabIndex={0}
            aria-label={node.sublabel ? `${node.label} · ${node.sublabel}` : node.label}
            className="cursor-pointer focus:outline-none"
            onClick={() => {
              setSelectedId(node.id);
              onSelectNode?.(node.id);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setSelectedId(node.id);
                onSelectNode?.(node.id);
              }
            }}
          >
            <rect
              x={pos.x}
              y={pos.y}
              width={boxWidth}
              height={boxHeight}
              rx={6}
              fill={VIS_SURFACES.stage}
              stroke={colorHex}
              strokeWidth={isSelected || node.active ? 2 : 1.5}
              filter={showGlow ? `url(#${getGlowFilterId(scopeId)})` : undefined}
            />
            <text
              x={pos.x + boxWidth / 2}
              y={pos.y + (node.sublabel ? 20 : 27)}
              textAnchor="middle"
              fill={isSelected ? VIS_COLORS.gold.hex : VIS_COLORS.white.hex}
              fontSize="11.5"
              fontWeight={600}
              className="select-none pointer-events-none"
            >
              {node.label}
            </text>
            {node.sublabel && (
              <text
                x={pos.x + boxWidth / 2}
                y={pos.y + 35}
                textAnchor="middle"
                fill={VIS_COLORS.gray.hex}
                fontSize="10"
                className="select-none pointer-events-none font-mono-tabular"
              >
                {node.sublabel}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
};
