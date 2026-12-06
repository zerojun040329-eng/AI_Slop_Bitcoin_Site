import React, { useEffect, useRef, useState } from 'react';
import type { VisualizationPlaybackState } from '../animations/motionPrimitives';
import {
  resolveVisColor,
  resolveVisStrokeWidth,
  type VisualizationColorKey,
  type VisualizationStrokeKey,
} from '../tokens/designTokens';
import { getArrowMarkerId, getGlowFilterId } from './SvgDefs';

interface VisFlowParticleProps {
  scopeId: string;
  d: string;
  color?: VisualizationColorKey;
  particleColor?: VisualizationColorKey;
  stroke?: VisualizationStrokeKey;
  particleCount?: number;
  durationMs?: number;
  glow?: boolean;
  arrowEnd?: boolean;
  label?: string;
  playback: VisualizationPlaybackState;
}

interface ParticleCoord {
  x: number;
  y: number;
  opacity: number;
}

export const VisFlowParticle: React.FC<VisFlowParticleProps> = ({
  scopeId,
  d,
  color = 'white',
  particleColor = 'gold',
  stroke = 'structure',
  particleCount = 2,
  durationMs = 2200,
  glow = false,
  arrowEnd = false,
  label,
  playback,
}) => {
  const pathRef = useRef<SVGPathElement | null>(null);
  const progressRef = useRef<number>(0);
  const lastFrameRef = useRef<number | null>(null);
  const [particles, setParticles] = useState<ParticleCoord[]>([]);
  const [midLabelPoint, setMidLabelPoint] = useState<{ x: number; y: number } | null>(null);

  const lineHex = resolveVisColor(color);
  const dotHex = resolveVisColor(particleColor);
  const strokeWidth = resolveVisStrokeWidth(stroke);

  // Reset progress when restart is triggered
  useEffect(() => {
    progressRef.current = 0;
    lastFrameRef.current = null;
  }, [playback.generation, d]);

  useEffect(() => {
    const pathEl = pathRef.current;
    if (!pathEl) return;

    const totalLength = pathEl.getTotalLength();
    if (!Number.isFinite(totalLength) || totalLength <= 0) return;

    const mid = pathEl.getPointAtLength(totalLength * 0.5);
    setMidLabelPoint({ x: mid.x, y: mid.y - 12 });

    const computeCoords = (basePhase: number): ParticleCoord[] => {
      const count = Math.max(1, Math.min(8, particleCount));
      const coords: ParticleCoord[] = [];
      for (let i = 0; i < count; i += 1) {
        const offset = i / count;
        const rawT = playback.loop
          ? (basePhase + offset) % 1
          : Math.min(1, basePhase + offset * 0.25);
        const pt = pathEl.getPointAtLength(totalLength * rawT);
        const edgeFade = Math.min(1, rawT * 8, (1 - rawT) * 8 + 0.15);
        coords.push({
          x: pt.x,
          y: pt.y,
          opacity: Math.max(0.25, Math.min(1, edgeFade)),
        });
      }
      return coords;
    };

    if (playback.reducedMotion) {
      setParticles(computeCoords(0.35));
      return;
    }

    setParticles(computeCoords(progressRef.current));

    if (!playback.playing) {
      lastFrameRef.current = null;
      return;
    }

    let rafId = 0;
    const step = (now: number) => {
      if (lastFrameRef.current === null) {
        lastFrameRef.current = now;
      }
      const dt = now - lastFrameRef.current;
      lastFrameRef.current = now;

      const deltaProgress = dt / Math.max(400, durationMs);
      if (playback.loop) {
        progressRef.current = (progressRef.current + deltaProgress) % 1;
      } else {
        progressRef.current = Math.min(1, progressRef.current + deltaProgress);
      }

      setParticles(computeCoords(progressRef.current));

      if (playback.loop || progressRef.current < 1) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
      lastFrameRef.current = null;
    };
  }, [
    d,
    durationMs,
    particleCount,
    playback.generation,
    playback.loop,
    playback.playing,
    playback.reducedMotion,
  ]);

  return (
    <g>
      {glow && (
        <path
          d={d}
          fill="none"
          stroke={lineHex}
          strokeWidth={strokeWidth + 2}
          strokeOpacity={0.22}
          filter={`url(#${getGlowFilterId(scopeId)})`}
          strokeLinecap="round"
        />
      )}

      <path
        ref={pathRef}
        d={d}
        fill="none"
        stroke={lineHex}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        markerEnd={arrowEnd ? `url(#${getArrowMarkerId(scopeId, color)})` : undefined}
        filter={glow ? `url(#${getGlowFilterId(scopeId)})` : undefined}
      />

      {particles.map((pt, index) => (
        <g key={index} opacity={pt.opacity}>
          <circle
            cx={pt.x}
            cy={pt.y}
            r={6}
            fill={dotHex}
            fillOpacity={0.22}
            filter={`url(#${getGlowFilterId(scopeId)})`}
          />
          <circle cx={pt.x} cy={pt.y} r={3} fill={dotHex} />
        </g>
      ))}

      {label && midLabelPoint && (
        <text
          x={midLabelPoint.x}
          y={midLabelPoint.y}
          textAnchor="middle"
          fill={lineHex}
          fontSize="11"
          className="select-none pointer-events-none font-mono-tabular"
        >
          {label}
        </text>
      )}
    </g>
  );
};
