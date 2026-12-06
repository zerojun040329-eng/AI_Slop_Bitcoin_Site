import React, { useEffect, useId, useMemo, useState } from 'react';
import type { CustomStageProps } from '../../registry/customStageRegistry';
import { getGlowFilterId, getGridPatternId, SvgDefs } from '../../primitives/SvgDefs';
import { VIS_COLORS, VIS_SURFACES } from '../../tokens/designTokens';
import { fmtUsdCompact } from './guideAnalytics';
import { GuideStageShell } from './GuideStageShell';

export const Step02HalvingCycleStage: React.FC<CustomStageProps> = (stageProps) => {
  const reactId = useId();
  const scopeId = `s2-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [cursorRatio, setCursorRatio] = useState<number>(0.72);
  const [manualScrub, setManualScrub] = useState<boolean>(false);

  useEffect(() => {
    setManualScrub(false);
    setCursorRatio(0.05);
  }, [stageProps.playback.generation]);

  useEffect(() => {
    if (!stageProps.playback.playing || manualScrub || stageProps.playback.reducedMotion) {
      return;
    }
    let rafId = 0;
    let lastNow = performance.now();
    const durationMs = 11_000;

    const tick = (now: number) => {
      const dt = now - lastNow;
      lastNow = now;
      setCursorRatio((prev) => {
        const next = prev + dt / durationMs;
        if (next >= 1) {
          return stageProps.playback.loop ? 0 : 1;
        }
        return next;
      });
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    stageProps.playback.playing,
    stageProps.playback.loop,
    stageProps.playback.reducedMotion,
    manualScrub,
  ]);

  return (
    <GuideStageShell stageProps={stageProps}>
      {(bundle) => (
        <Step02Content
          bundle={bundle}
          scopeId={scopeId}
          cursorRatio={cursorRatio}
          onScrub={(ratio) => {
            setManualScrub(true);
            setCursorRatio(ratio);
          }}
        />
      )}
    </GuideStageShell>
  );
};

interface Step02ContentProps {
  bundle: import('./useBtcGuideData').BtcGuideDataBundle;
  scopeId: string;
  cursorRatio: number;
  onScrub: (ratio: number) => void;
}

const Step02Content: React.FC<Step02ContentProps> = ({
  bundle,
  scopeId,
  cursorRatio,
  onScrub,
}) => {
  const { priceHistory, halvings } = bundle.dataset;
  const validHistory = useMemo(
    () => priceHistory.filter((pt) => pt.close > 0),
    [priceHistory],
  );

  const plotLeft = 64;
  const plotRight = 708;
  const plotTop = 36;
  const plotBottom = 298;
  const plotW = plotRight - plotLeft;
  const plotH = plotBottom - plotTop;

  const minDays = validHistory[0]?.daysSinceGenesis ?? 561;
  const lastHistDays = validHistory[validHistory.length - 1]?.daysSinceGenesis ?? 6500;
  const projected5 = halvings.find((h) => h.epoch === 5);
  const maxDays = Math.max(lastHistDays + 180, projected5?.daysSinceGenesis ?? lastHistDays + 180);

  const logMinY = Math.log10(0.05);
  const logMaxY = Math.log10(250_000);

  const daysToX = (d: number) =>
    plotLeft + ((d - minDays) / Math.max(1, maxDays - minDays)) * plotW;
  const priceToY = (p: number) =>
    plotBottom -
    ((Math.log10(Math.max(0.05, p)) - logMinY) / (logMaxY - logMinY)) * plotH;

  const pricePolyline = useMemo(() => {
    const stride = validHistory.length > 1800 ? 4 : 1;
    const pts: string[] = [];
    for (let i = 0; i < validHistory.length; i += stride) {
      const pt = validHistory[i];
      pts.push(`${daysToX(pt.daysSinceGenesis).toFixed(1)},${priceToY(pt.close).toFixed(1)}`);
    }
    const last = validHistory[validHistory.length - 1];
    if (last) {
      pts.push(`${daysToX(last.daysSinceGenesis).toFixed(1)},${priceToY(last.close).toFixed(1)}`);
    }
    return pts.join(' ');
  }, [validHistory, minDays, maxDays]);

  const halvingRows = useMemo(() => {
    return halvings.map((h) => {
      const match = h.isProjected
        ? null
        : validHistory.find((pt) => pt.date >= h.date) ?? null;
      return {
        ...h,
        x: daysToX(h.daysSinceGenesis),
        priceOnDate: match?.close ?? null,
      };
    });
  }, [halvings, validHistory, minDays, maxDays]);

  const cursorDays = minDays + cursorRatio * (lastHistDays - minDays);
  const cursorX = daysToX(cursorDays);

  const nearestPoint = useMemo(() => {
    let best = validHistory[0];
    let bestDiff = Infinity;
    for (const pt of validHistory) {
      const diff = Math.abs(pt.daysSinceGenesis - cursorDays);
      if (diff < bestDiff) {
        bestDiff = diff;
        best = pt;
      }
    }
    return best;
  }, [validHistory, cursorDays]);

  const activeHalving = useMemo(() => {
    let closest: (typeof halvingRows)[number] | null = null;
    let minDayDist = 110;
    for (const h of halvingRows) {
      if (h.isProjected) continue;
      const dist = Math.abs(h.daysSinceGenesis - cursorDays);
      if (dist < minDayDist) {
        minDayDist = dist;
        closest = h;
      }
    }
    return closest;
  }, [halvingRows, cursorDays]);

  const actualHalvings = halvingRows.filter((h) => !h.isProjected);

  const handlePointer = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const svgX = ((e.clientX - rect.left) / rect.width) * 760;
    const maxRealX = daysToX(lastHistDays);
    const clampedX = Math.max(plotLeft, Math.min(maxRealX, svgX));
    const ratio = (clampedX - plotLeft) / Math.max(1, maxRealX - plotLeft);
    onScrub(ratio);
  };

  return (
    <div className="rounded-lg border border-slate-800/90 bg-[#0B111E] overflow-hidden">
      <div className="aspect-[760/355] w-full max-h-[430px]">
        <svg
          viewBox="0 0 760 355"
          className="w-full h-full block select-none cursor-crosshair"
          onPointerDown={handlePointer}
          onPointerMove={(e) => {
            if (e.buttons === 1) handlePointer(e);
          }}
          role="img"
          aria-label="비트코인 반감기 및 약 4년 사이클 차트"
        >
          <SvgDefs scopeId={scopeId} />
          <rect x={0} y={0} width={760} height={355} fill={VIS_SURFACES.stage} />
          <rect
            x={plotLeft}
            y={plotTop}
            width={plotW}
            height={plotH}
            fill={`url(#${getGridPatternId(scopeId)})`}
          />

          {/* Alternating Cycle Shaded Spans */}
          {actualHalvings.map((h, idx) => {
            const nextH = halvingRows.find((n) => n.epoch === h.epoch + 1);
            const x1 = h.x;
            const x2 = nextH ? nextH.x : plotRight;
            return (
              <g key={`span-${h.epoch}`}>
                <rect
                  x={x1}
                  y={plotTop}
                  width={Math.max(0, x2 - x1)}
                  height={plotH}
                  fill={idx % 2 === 0 ? VIS_COLORS.blue.hex : VIS_COLORS.purple.hex}
                  fillOpacity={0.045}
                />
                <text
                  x={(x1 + x2) / 2}
                  y={plotBottom - 10}
                  textAnchor="middle"
                  fill={VIS_COLORS.gray.hex}
                  fontSize="10"
                  className="font-mono-tabular"
                >
                  사이클 {h.epoch} ({h.rewardAfterBtc} BTC)
                </text>
              </g>
            );
          })}

          {/* Y Axis */}
          {[0.1, 1, 10, 100, 1000, 10_000, 100_000].map((val) => {
            const y = priceToY(val);
            return (
              <g key={val}>
                <line
                  x1={plotLeft}
                  y1={y}
                  x2={plotRight}
                  y2={y}
                  stroke={VIS_COLORS.gray.hex}
                  strokeOpacity={0.16}
                  strokeDasharray="2 4"
                />
                <text
                  x={plotLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fill={VIS_COLORS.gray.hex}
                  fontSize="10"
                  className="font-mono-tabular"
                >
                  {fmtUsdCompact(val, val < 1 ? 1 : 0)}
                </text>
              </g>
            );
          })}

          {/* Real BTC Price Line (Log Scale) */}
          <polyline
            points={pricePolyline}
            fill="none"
            stroke={VIS_COLORS.white.hex}
            strokeWidth={1.6}
          />

          {/* Halving Vertical Lines */}
          {halvingRows.map((h) => {
            const isHighlighted = activeHalving?.epoch === h.epoch;
            const colorHex = isHighlighted
              ? VIS_COLORS.gold.hex
              : h.isProjected
                ? VIS_COLORS.gray.hex
                : VIS_COLORS.blue.hex;
            return (
              <g key={h.epoch}>
                <line
                  x1={h.x}
                  y1={plotTop}
                  x2={h.x}
                  y2={plotBottom}
                  stroke={colorHex}
                  strokeWidth={isHighlighted ? 2.2 : 1.2}
                  strokeDasharray={h.isProjected ? '4 4' : '5 3'}
                  filter={isHighlighted ? `url(#${getGlowFilterId(scopeId)})` : undefined}
                />
                {h.priceOnDate !== null && (
                  <circle
                    cx={h.x}
                    cy={priceToY(h.priceOnDate)}
                    r={isHighlighted ? 6 : 3.5}
                    fill={VIS_SURFACES.stage}
                    stroke={colorHex}
                    strokeWidth={isHighlighted ? 2.2 : 1.5}
                    filter={isHighlighted ? `url(#${getGlowFilterId(scopeId)})` : undefined}
                  />
                )}
                <text
                  x={h.x + 4}
                  y={plotTop + 16}
                  fill={colorHex}
                  fontSize="10"
                  fontWeight={isHighlighted ? 600 : 500}
                  className="font-mono-tabular"
                >
                  {h.epoch}차 {h.date.slice(0, 4)}
                </text>
              </g>
            );
          })}

          {/* Active Moving Time Cursor */}
          {nearestPoint && (
            <g>
              <line
                x1={cursorX}
                y1={plotTop}
                x2={cursorX}
                y2={plotBottom}
                stroke={VIS_COLORS.gold.hex}
                strokeWidth={1.5}
                filter={`url(#${getGlowFilterId(scopeId)})`}
              />
              <circle
                cx={cursorX}
                cy={priceToY(nearestPoint.close)}
                r={4.5}
                fill={VIS_COLORS.gold.hex}
                filter={`url(#${getGlowFilterId(scopeId)})`}
              />
            </g>
          )}

          <rect
            x={plotLeft}
            y={plotTop}
            width={plotW}
            height={plotH}
            fill="none"
            stroke={VIS_COLORS.gray.hex}
            strokeOpacity={0.35}
          />
        </svg>
      </div>

      {/* Interactive Cursor Scrubber + Halving Event Readout */}
      <div className="border-t border-slate-800/80 bg-[#0A0F1A] px-4 py-3 space-y-2.5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs text-slate-400 shrink-0">시간축 커서</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.005}
            value={cursorRatio}
            onChange={(e) => onScrub(Number(e.target.value))}
            aria-label="반감기 시간축 커서 이동"
            className="flex-1 min-w-[160px] accent-[#D6AD55] cursor-pointer"
          />
          <div className="flex flex-wrap items-center gap-1.5">
            {actualHalvings.map((h) => (
              <button
                key={h.epoch}
                type="button"
                onClick={() => {
                  const ratio =
                    (h.daysSinceGenesis - minDays) / Math.max(1, lastHistDays - minDays);
                  onScrub(Math.max(0, Math.min(1, ratio)));
                }}
                className={`rounded border px-2 py-1 text-[11px] font-mono-tabular cursor-pointer transition-colors ${
                  activeHalving?.epoch === h.epoch
                    ? 'border-[#D6AD55]/70 bg-[#D6AD55]/12 text-[#D6AD55]'
                    : 'border-slate-700/80 bg-[#090D16] text-slate-400 hover:text-slate-200'
                }`}
              >
                {h.epoch}차 ({h.date})
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular">
          <div className="flex flex-wrap items-center gap-2 text-slate-300">
            <span>커서 시점: {nearestPoint?.date ?? '—'}</span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-100">
              BTC {nearestPoint ? fmtUsdCompact(nearestPoint.close, nearestPoint.close < 10 ? 2 : 0) : '—'}
            </span>
          </div>

          {activeHalving ? (
            <div className="text-[#D6AD55]">
              {activeHalving.epoch}차 반감기 ({activeHalving.date} · 블록 #{activeHalving.blockHeight.toLocaleString()}) · 당시 BTC{' '}
              {activeHalving.priceOnDate !== null
                ? fmtUsdCompact(activeHalving.priceOnDate, activeHalving.priceOnDate < 10 ? 2 : 0)
                : '—'}
            </div>
          ) : (
            <div className="text-slate-400">
              커서를 반감기 수직선으로 이동하면 날짜와 당시 가격을 확인할 수 있습니다
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
