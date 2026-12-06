import React, { useId, useState } from 'react';
import type { VisualizationPlaybackState } from '../animations/motionPrimitives';
import type {
  VisualizationInteractionEvent,
  VisualizationSceneSpec,
} from '../schema/contentSchema';
import { VIS_COLORS, VIS_SURFACES } from '../tokens/designTokens';
import { getGlowFilterId, getGridPatternId, SvgDefs } from './SvgDefs';
import { VisFlowParticle } from './VisFlowParticle';
import { VisGraphAxes } from './VisGraphAxes';
import { VisLine } from './VisLine';
import { VisNode } from './VisNode';
import { VisShape } from './VisShape';
import { VisStructureDiagram } from './VisStructureDiagram';
import { VisTimelineTrack } from './VisTimelineTrack';

export interface CustomSimulationRendererProps {
  scopeId: string;
  params: Record<string, number | boolean | string>;
  playback: VisualizationPlaybackState;
  onInteraction?: (event: VisualizationInteractionEvent) => void;
}

export type CustomSimulationRenderer = React.FC<CustomSimulationRendererProps>;

const customSimulationRegistry = new Map<string, CustomSimulationRenderer>();

/**
 * Allows future modules to register bespoke interactive SVG simulations
 * without modifying core rendering engine files.
 */
export function registerCustomSimulationRenderer(
  simulationKey: string,
  renderer: CustomSimulationRenderer,
): void {
  customSimulationRegistry.set(simulationKey, renderer);
}

/**
 * Neutral geometric wave & node simulation used to validate interactive controls
 * (sliders / toggles) without any domain-specific content.
 */
const NeutralVectorFieldSimulation: CustomSimulationRenderer = ({
  scopeId,
  params,
  playback,
  onInteraction,
}) => {
  const amplitude = Number(params.amplitude ?? 56);
  const frequency = Number(params.frequency ?? 2);
  const highlightGold = Boolean(params.highlightGold ?? true);

  const startX = 72;
  const endX = 648;
  const centerY = 170;
  const samples = 48;

  const wavePoints: string[] = [];
  const sampleNodes: { x: number; y: number; index: number }[] = [];

  for (let i = 0; i <= samples; i += 1) {
    const t = i / samples;
    const x = startX + t * (endX - startX);
    const y = centerY - Math.sin(t * Math.PI * 2 * frequency) * amplitude;
    wavePoints.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
    if (i % 12 === 0) {
      sampleNodes.push({ x, y, index: i / 12 });
    }
  }

  const waveD = wavePoints.join(' ');
  const accentColor = highlightGold ? 'gold' : 'blue';

  return (
    <g>
      <line
        x1={startX}
        y1={centerY}
        x2={endX}
        y2={centerY}
        stroke={VIS_COLORS.gray.hex}
        strokeWidth={1}
        strokeDasharray="4 4"
        strokeOpacity={0.55}
      />

      <VisFlowParticle
        scopeId={scopeId}
        d={waveD}
        color={accentColor}
        particleColor={highlightGold ? 'gold' : 'white'}
        stroke={highlightGold ? 'active' : 'structure'}
        particleCount={3}
        durationMs={2400}
        glow={highlightGold}
        playback={playback}
      />

      {sampleNodes.map((pt) => (
        <g
          key={pt.index}
          className="cursor-pointer"
          onClick={() =>
            onInteraction?.({
              type: 'select',
              targetId: `sample-${pt.index}`,
              value: Math.round(centerY - pt.y),
            })
          }
        >
          <line
            x1={pt.x}
            y1={centerY}
            x2={pt.x}
            y2={pt.y}
            stroke={VIS_COLORS.gray.hex}
            strokeWidth={1}
            strokeOpacity={0.5}
          />
          <circle
            cx={pt.x}
            cy={pt.y}
            r={5}
            fill={VIS_SURFACES.stage}
            stroke={highlightGold ? VIS_COLORS.gold.hex : VIS_COLORS.blue.hex}
            strokeWidth={1.75}
            filter={highlightGold ? `url(#${getGlowFilterId(scopeId)})` : undefined}
          />
        </g>
      ))}
    </g>
  );
};

interface VisSceneRendererProps {
  scene: VisualizationSceneSpec;
  playback: VisualizationPlaybackState;
  simulationParams?: Record<string, number | boolean | string>;
  onInteraction?: (event: VisualizationInteractionEvent) => void;
  className?: string;
}

export const VisSceneRenderer: React.FC<VisSceneRendererProps> = ({
  scene,
  playback,
  simulationParams,
  onInteraction,
  className = '',
}) => {
  const reactId = useId();
  const scopeId = `vis-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const viewBox = scene.viewBox ?? '0 0 720 340';
  const [vbX, vbY, vbW, vbH] = viewBox.split(' ').map(Number);

  const renderContent = () => {
    switch (scene.type) {
      case 'line-shape':
        return (
          <g>
            {scene.lines.map((line, idx) => (
              <VisLine
                key={line.id}
                scopeId={scopeId}
                x1={line.x1}
                y1={line.y1}
                x2={line.x2}
                y2={line.y2}
                color={line.color}
                stroke={line.stroke}
                dashed={line.dashed}
                arrowEnd={line.arrowEnd}
                arrowStart={line.arrowStart}
                draw={line.draw}
                drawDelayMs={idx * 90}
                glow={line.glow}
                label={line.label}
                playback={playback}
                onSelect={() =>
                  onInteraction?.({ type: 'select', targetId: line.id })
                }
              />
            ))}
            {scene.shapes.map((shape, idx) => (
              <VisShape
                key={shape.id}
                scopeId={scopeId}
                kind={shape.kind}
                x={shape.x}
                y={shape.y}
                width={shape.width}
                height={shape.height}
                radius={shape.radius}
                points={shape.points}
                color={shape.color}
                stroke={shape.stroke}
                fillOpacity={shape.fillOpacity}
                dashed={shape.dashed}
                glow={shape.glow}
                expand={shape.expand}
                expandDelayMs={idx * 80}
                label={shape.label}
                playback={playback}
                onSelect={() =>
                  onInteraction?.({ type: 'select', targetId: shape.id })
                }
              />
            ))}
          </g>
        );

      case 'node-network': {
        const nodeMap = new Map(scene.nodes.map((n) => [n.id, n]));
        const activeId =
          selectedNodeId ?? scene.nodes.find((n) => n.active)?.id ?? null;

        return (
          <g>
            {scene.edges.map((edge) => {
              const fromNode = nodeMap.get(edge.from);
              const toNode = nodeMap.get(edge.to);
              if (!fromNode || !toNode) return null;

              const dx = toNode.x - fromNode.x;
              const dy = toNode.y - fromNode.y;
              const dist = Math.max(1, Math.hypot(dx, dy));
              const ux = dx / dist;
              const uy = dy / dist;

              const startPad = (fromNode.radius ?? 22) + 4;
              const endPad = (toNode.radius ?? 22) + 6;
              const x1 = fromNode.x + ux * startPad;
              const y1 = fromNode.y + uy * startPad;
              const x2 = toNode.x - ux * endPad;
              const y2 = toNode.y - uy * endPad;

              const curveOffset = edge.curveOffset ?? 0;
              const nx = -uy;
              const ny = ux;
              const cx = (x1 + x2) / 2 + nx * curveOffset;
              const cy = (y1 + y2) / 2 + ny * curveOffset;
              const d =
                curveOffset !== 0
                  ? `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`
                  : `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`;

              const isConnected =
                activeId !== null && (edge.from === activeId || edge.to === activeId);
              const effectiveColor = isConnected ? 'gold' : edge.color ?? 'white';
              const effectiveGlow = isConnected || Boolean(edge.glow);

              if (edge.flow) {
                return (
                  <VisFlowParticle
                    key={edge.id}
                    scopeId={scopeId}
                    d={d}
                    color={effectiveColor}
                    particleColor={isConnected ? 'gold' : 'white'}
                    stroke={isConnected ? 'active' : edge.stroke ?? 'structure'}
                    particleCount={2}
                    durationMs={2000}
                    glow={effectiveGlow}
                    arrowEnd={edge.arrowEnd}
                    label={edge.label}
                    playback={playback}
                  />
                );
              }

              return (
                <VisLine
                  key={edge.id}
                  scopeId={scopeId}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  d={d}
                  color={effectiveColor}
                  stroke={isConnected ? 'active' : edge.stroke}
                  dashed={edge.dashed}
                  arrowEnd={edge.arrowEnd}
                  glow={effectiveGlow}
                  label={edge.label}
                  playback={playback}
                />
              );
            })}

            {scene.nodes.map((node) => {
              const isSelected = activeId === node.id;
              return (
                <VisNode
                  key={node.id}
                  scopeId={scopeId}
                  id={node.id}
                  x={node.x}
                  y={node.y}
                  label={node.label}
                  sublabel={node.sublabel}
                  radius={node.radius}
                  color={node.color}
                  active={isSelected}
                  pulse={node.pulse}
                  glow={node.glow}
                  playback={playback}
                  onSelect={(id) => {
                    setSelectedNodeId((prev) => (prev === id ? null : id));
                    onInteraction?.({ type: 'select', targetId: id });
                  }}
                />
              );
            })}
          </g>
        );
      }

      case 'flow-particle':
        return (
          <g>
            {scene.paths.map((flowPath) => (
              <VisFlowParticle
                key={flowPath.id}
                scopeId={scopeId}
                d={flowPath.d}
                color={flowPath.color}
                particleColor={flowPath.particleColor}
                stroke={flowPath.stroke}
                particleCount={flowPath.particleCount}
                durationMs={flowPath.durationMs}
                glow={flowPath.glow}
                arrowEnd={flowPath.arrowEnd}
                label={flowPath.label}
                playback={playback}
              />
            ))}
            {scene.nodes?.map((node) => (
              <VisNode
                key={node.id}
                scopeId={scopeId}
                id={node.id}
                x={node.x}
                y={node.y}
                label={node.label}
                sublabel={node.sublabel}
                radius={node.radius}
                color={node.color}
                active={node.active}
                pulse={node.pulse}
                glow={node.glow}
                playback={playback}
                onSelect={(id) =>
                  onInteraction?.({ type: 'select', targetId: id })
                }
              />
            ))}
          </g>
        );

      case 'graph':
        return (
          <VisGraphAxes
            scopeId={scopeId}
            xLabel={scene.xLabel}
            yLabel={scene.yLabel}
            xDomain={scene.xDomain}
            yDomain={scene.yDomain}
            series={scene.series}
            referenceValueY={scene.referenceValueY}
            playback={playback}
            onSelectPoint={(seriesId, idx, x, y) =>
              onInteraction?.({
                type: 'select',
                targetId: `${seriesId}:${idx}`,
                value: `${x},${y}`,
              })
            }
          />
        );

      case 'timeline':
        return (
          <VisTimelineTrack
            scopeId={scopeId}
            startLabel={scene.startLabel}
            endLabel={scene.endLabel}
            currentPosition={scene.currentPosition}
            ranges={scene.ranges}
            markers={scene.markers}
            playback={playback}
            onSelectMarker={(markerId) =>
              onInteraction?.({ type: 'select', targetId: markerId })
            }
          />
        );

      case 'interactive-simulation': {
        const CustomSim = customSimulationRegistry.get(scene.simulationKey);
        const mergedParams = {
          ...scene.initialParams,
          ...(simulationParams ?? {}),
        };
        if (CustomSim) {
          return (
            <CustomSim
              scopeId={scopeId}
              params={mergedParams}
              playback={playback}
              onInteraction={onInteraction}
            />
          );
        }
        return (
          <NeutralVectorFieldSimulation
            scopeId={scopeId}
            params={mergedParams}
            playback={playback}
            onInteraction={onInteraction}
          />
        );
      }

      case 'structure-diagram':
        return (
          <VisStructureDiagram
            scopeId={scopeId}
            orientation={scene.orientation}
            nodes={scene.nodes}
            playback={playback}
            onSelectNode={(nodeId) =>
              onInteraction?.({ type: 'select', targetId: nodeId })
            }
          />
        );
    }
  };

  return (
    <svg
      viewBox={viewBox}
      className={`w-full h-full block select-none ${className}`}
      role="img"
      aria-label="시각화 캔버스"
    >
      <SvgDefs scopeId={scopeId} />
      <rect
        x={vbX || 0}
        y={vbY || 0}
        width={vbW || 720}
        height={vbH || 340}
        fill={VIS_SURFACES.stage}
      />
      <rect
        x={vbX || 0}
        y={vbY || 0}
        width={vbW || 720}
        height={vbH || 340}
        fill={`url(#${getGridPatternId(scopeId)})`}
      />
      {renderContent()}
    </svg>
  );
};
