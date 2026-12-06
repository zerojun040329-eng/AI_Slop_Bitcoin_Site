import React, { useState } from 'react';
import {
  getDrawAnimationStyle,
  type VisualizationPlaybackState,
} from '../animations/motionPrimitives';
import type { VisGraphSeries } from '../schema/contentSchema';
import {
  resolveVisColor,
  resolveVisStrokeWidth,
  VIS_COLORS,
  VIS_SURFACES,
} from '../tokens/designTokens';
import { getGlowFilterId } from './SvgDefs';

interface VisGraphAxesProps {
  scopeId: string;
  xLabel: string;
  yLabel: string;
  xDomain: readonly [number, number];
  yDomain: readonly [number, number];
  series: readonly VisGraphSeries[];
  referenceValueY?: number;
  playback: VisualizationPlaybackState;
  onSelectPoint?: (seriesId: string, pointIndex: number, x: number, y: number) => void;
}

export const VisGraphAxes: React.FC<VisGraphAxesProps> = ({
  scopeId,
  xLabel,
  yLabel,
  xDomain,
  yDomain,
  series,
  referenceValueY,
  playback,
  onSelectPoint,
}) => {
  const [activePoint, setActivePoint] = useState<{
    seriesId: string;
    index: number;
  } | null>(null);

  const left = 72;
  const right = 664;
  const top = 38;
  const bottom = 286;
  const width = right - left;
  const height = bottom - top;

  const [xMin, xMax] = xDomain;
  const [yMin, yMax] = yDomain;
  const xSpan = Math.max(1e-6, xMax - xMin);
  const ySpan = Math.max(1e-6, yMax - yMin);

  const mapX = (x: number) => left + ((x - xMin) / xSpan) * width;
  const mapY = (y: number) => bottom - ((y - yMin) / ySpan) * height;

  const yTicks = [0, 0.25, 0.5, 0.75, 1];
  const xTicks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <g>
      {/* Subtle coordinate gridlines */}
      {yTicks.map((ratio) => {
        const yVal = yMin + ratio * ySpan;
        const py = mapY(yVal);
        return (
          <g key={`y-${ratio}`}>
            <line
              x1={left}
              y1={py}
              x2={right}
              y2={py}
              stroke={VIS_COLORS.gray.hex}
              strokeOpacity={ratio === 0 ? 0.45 : 0.16}
              strokeWidth={ratio === 0 ? 1.5 : 1}
              strokeDasharray={ratio === 0 ? undefined : '3 5'}
            />
            <text
              x={left - 10}
              y={py + 4}
              textAnchor="end"
              fill={VIS_COLORS.gray.hex}
              fontSize="10.5"
              className="select-none font-mono-tabular"
            >
              {Math.round(yVal)}
            </text>
          </g>
        );
      })}

      {xTicks.map((ratio) => {
        const xVal = xMin + ratio * xSpan;
        const px = mapX(xVal);
        return (
          <g key={`x-${ratio}`}>
            <line
              x1={px}
              y1={top}
              x2={px}
              y2={bottom}
              stroke={VIS_COLORS.gray.hex}
              strokeOpacity={ratio === 0 ? 0.45 : 0.14}
              strokeWidth={ratio === 0 ? 1.5 : 1}
              strokeDasharray={ratio === 0 ? undefined : '3 5'}
            />
            <text
              x={px}
              y={bottom + 18}
              textAnchor="middle"
              fill={VIS_COLORS.gray.hex}
              fontSize="10.5"
              className="select-none font-mono-tabular"
            >
              {Math.round(xVal)}
            </text>
          </g>
        );
      })}

      {/* Axis labels */}
      <text
        x={left - 10}
        y={top - 12}
        textAnchor="end"
        fill={VIS_COLORS.white.hex}
        fontSize="11"
        className="select-none font-mono-tabular"
      >
        {yLabel}
      </text>
      <text
        x={right + 14}
        y={bottom + 4}
        textAnchor="start"
        fill={VIS_COLORS.white.hex}
        fontSize="11"
        className="select-none font-mono-tabular"
      >
        {xLabel}
      </text>

      {/* Optional reference line */}
      {referenceValueY !== undefined && (
        <line
          x1={left}
          y1={mapY(referenceValueY)}
          x2={right}
          y2={mapY(referenceValueY)}
          stroke={VIS_COLORS.gray.hex}
          strokeOpacity={0.55}
          strokeWidth={1}
          strokeDasharray="6 4"
        />
      )}

      {/* Series lines & interactive points */}
      {series.map((s, sIdx) => {
        const colorHex = resolveVisColor(s.color ?? 'white');
        const strokeWidth = resolveVisStrokeWidth(s.stroke ?? 'structure');
        const pathD = s.points
          .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${mapX(pt.x).toFixed(1)} ${mapY(pt.y).toFixed(1)}`)
          .join(' ');
        const drawStyle = getDrawAnimationStyle(true, playback, sIdx * 120);

        return (
          <g key={s.id}>
            {s.glow && (
              <path
                d={pathD}
                fill="none"
                stroke={colorHex}
                strokeWidth={strokeWidth + 2}
                strokeOpacity={0.25}
                filter={`url(#${getGlowFilterId(scopeId)})`}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            <path
              key={`series-${s.id}-${playback.generation}`}
              d={pathD}
              fill="none"
              stroke={colorHex}
              strokeWidth={strokeWidth}
              strokeDasharray="100"
              pathLength={100}
              strokeLinecap="round"
              strokeLinejoin="round"
              filter={s.glow ? `url(#${getGlowFilterId(scopeId)})` : undefined}
              style={drawStyle}
            />

            {s.showPoints &&
              s.points.map((pt, pIdx) => {
                const cx = mapX(pt.x);
                const cy = mapY(pt.y);
                const isSelected =
                  activePoint?.seriesId === s.id && activePoint?.index === pIdx;
                return (
                  <g
                    key={`${s.id}-pt-${pIdx}`}
                    className="cursor-pointer"
                    onClick={() => {
                      setActivePoint({ seriesId: s.id, index: pIdx });
                      onSelectPoint?.(s.id, pIdx, pt.x, pt.y);
                    }}
                  >
                    <circle cx={cx} cy={cy} r={12} fill="transparent" />
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isSelected ? 5.5 : 3.5}
                      fill={VIS_SURFACES.stage}
                      stroke={colorHex}
                      strokeWidth={isSelected ? 2 : 1.5}
                      filter={isSelected || s.glow ? `url(#${getGlowFilterId(scopeId)})` : undefined}
                    />
                    {isSelected && (
                      <text
                        x={cx}
                        y={cy - 12}
                        textAnchor="middle"
                        fill={colorHex}
                        fontSize="10.5"
                        className="select-none font-mono-tabular"
                      >
                        ({pt.x}, {pt.y})
                      </text>
                    )}
                  </g>
                );
              })}
          </g>
        );
      })}
    </g>
  );
};
