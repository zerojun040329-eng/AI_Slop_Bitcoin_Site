import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useBinanceLiquidations } from '../hooks/useBinanceLiquidations';
import {
  LIQUIDATION_TIME_RANGE_LABELS,
  LIQUIDATION_TIME_RANGE_MS,
  type ForcedLiquidationEvent,
  type LiquidationTimeRange,
  type LiquidationWsStatus,
} from '../types/liquidations';
import { formatUsd } from '../utils/analytics';

interface BinanceLiquidationsPanelProps {
  currentPrice: number;
}

const DEFAULT_MIN_NOTIONAL_USD = 100_000;

const MIN_NOTIONAL_PRESETS: Array<{ label: string; value: number }> = [
  { label: '전체', value: 0 },
  { label: '$10K', value: 10_000 },
  { label: '$50K', value: 50_000 },
  { label: '$100K', value: 100_000 },
  { label: '$250K', value: 250_000 },
  { label: '$500K', value: 500_000 },
  { label: '$1M', value: 1_000_000 },
];

const TIME_RANGES: LiquidationTimeRange[] = ['1m', '5m', '15m', '1h'];

function formatTimeAxisLabel(ms: number): string {
  return new Date(ms).toLocaleTimeString('ko-KR', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatEventTimestamp(ms: number): string {
  const d = new Date(ms);
  const timePart = d.toLocaleTimeString('ko-KR', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const millis = String(d.getMilliseconds()).padStart(3, '0');
  return `${timePart}.${millis}`;
}

function formatNotionalCompact(usd: number): string {
  if (usd >= 1_000_000) {
    return `$${(usd / 1_000_000).toFixed(2)}M`;
  }
  if (usd >= 1_000) {
    return `$${(usd / 1_000).toFixed(1)}K`;
  }
  return formatUsd(usd, 0);
}

/**
 * Radius scales proportionally with sqrt(notionalUsd) so circle area reflects USD size.
 * Small orders stay clearly visible (>= 6.5px) while large liquidations stand out up to 40px.
 */
function computeCircleRadii(notionalUsd: number): { outerR: number; innerR: number } {
  const safeVal = Math.max(0, notionalUsd);
  const outerR = Math.max(6.5, Math.min(40, 6.5 + Math.sqrt(safeVal / 100_000) * 6.5));
  const innerR = Math.max(2.5, outerR * 0.44);
  return { outerR, innerR };
}

function nicePriceStep(range: number, targetTicks: number): number {
  const raw = Math.max(1, range) / Math.max(1, targetTicks);
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  let step = 1;
  if (norm >= 5) step = 5;
  else if (norm >= 2.5) step = 2.5;
  else if (norm >= 2) step = 2;
  return step * mag;
}

function getStatusMeta(
  status: LiquidationWsStatus,
  reconnectAttempt: number,
  nextRetryInSec: number | null,
): { dotClass: string; textClass: string; label: string } {
  switch (status) {
    case 'connected':
      return {
        dotClass: 'bg-orange-600',
        textClass: 'text-orange-600 dark:text-orange-500',
        label: '실시간 연결됨',
      };
    case 'connecting':
      return {
        dotClass: 'bg-neutral-900 dark:bg-neutral-100 animate-pulse',
        textClass: 'text-neutral-700 dark:text-neutral-300',
        label: '연결 중...',
      };
    case 'reconnecting':
      return {
        dotClass: 'bg-orange-500 animate-pulse',
        textClass: 'text-orange-600 dark:text-orange-500',
        label:
          nextRetryInSec !== null
            ? `재연결 대기 (${nextRetryInSec}초 · ${reconnectAttempt}차)`
            : `재연결 중 (${reconnectAttempt}차)`,
      };
    case 'disconnected':
      return {
        dotClass: 'bg-neutral-400 dark:bg-neutral-500',
        textClass: 'text-neutral-500 dark:text-neutral-400',
        label: '연결 종료',
      };
  }
}

export const BinanceLiquidationsPanel: React.FC<BinanceLiquidationsPanelProps> = ({
  currentPrice,
}) => {
  const {
    rawEvents,
    status,
    reconnectAttempt,
    nextRetryInSec,
    lastError,
    connectedSinceMs,
    nowMs,
  } = useBinanceLiquidations();

  const [timeRange, setTimeRange] = useState<LiquidationTimeRange>('15m');
  const [minNotionalUsd, setMinNotionalUsd] = useState<number>(DEFAULT_MIN_NOTIONAL_USD);
  const [customMinInput, setCustomMinInput] = useState<string>(String(DEFAULT_MIN_NOTIONAL_USD));

  const chartContainerRef = useRef<HTMLDivElement | null>(null);
  const [chartSize, setChartSize] = useState({ width: 1080, height: 370 });
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [pointerPos, setPointerPos] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const el = chartContainerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(420, Math.floor(entry.contentRect.width));
        const h = Math.max(340, Math.floor(entry.contentRect.height));
        setChartSize({ width: w, height: h });
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const windowMs = LIQUIDATION_TIME_RANGE_MS[timeRange];
  const windowStartMs = nowMs - windowMs;
  const windowEndMs = nowMs;

  // Derived filtered events without mutating rawEvents
  const visibleEvents = useMemo(() => {
    return rawEvents.filter(
      (ev) =>
        ev.eventTimeMs >= windowStartMs &&
        ev.eventTimeMs <= windowEndMs + 2_000 &&
        ev.notionalUsd >= minNotionalUsd,
    );
  }, [rawEvents, windowStartMs, windowEndMs, minNotionalUsd]);

  const eventsInWindowCount = useMemo(() => {
    return rawEvents.filter(
      (ev) => ev.eventTimeMs >= windowStartMs && ev.eventTimeMs <= windowEndMs + 2_000,
    ).length;
  }, [rawEvents, windowStartMs, windowEndMs]);

  const summary = useMemo(() => {
    let totalNotionalUsd = 0;
    let longCount = 0;
    let shortCount = 0;
    let longNotionalUsd = 0;
    let shortNotionalUsd = 0;
    let maxEvent: ForcedLiquidationEvent | null = null;

    for (const ev of visibleEvents) {
      totalNotionalUsd += ev.notionalUsd;
      if (ev.liquidationSide === 'long_liquidation') {
        longCount += 1;
        longNotionalUsd += ev.notionalUsd;
      } else {
        shortCount += 1;
        shortNotionalUsd += ev.notionalUsd;
      }
      if (!maxEvent || ev.notionalUsd > maxEvent.notionalUsd) {
        maxEvent = ev;
      }
    }

    return {
      totalNotionalUsd,
      longCount,
      shortCount,
      longNotionalUsd,
      shortNotionalUsd,
      maxEvent,
    };
  }, [visibleEvents]);

  // SVG chart layout
  const margin = { top: 24, right: 86, bottom: 34, left: 20 };
  const plotLeft = margin.left;
  const plotRight = Math.max(plotLeft + 240, chartSize.width - margin.right);
  const plotTop = margin.top;
  const plotBottom = Math.max(plotTop + 180, chartSize.height - margin.bottom);
  const plotW = plotRight - plotLeft;
  const plotH = plotBottom - plotTop;

  // Compute Y-axis price bounds
  const { yMin, yMax } = useMemo(() => {
    const fallbackAnchor = currentPrice > 0 ? currentPrice : 65_000;
    if (visibleEvents.length === 0) {
      const half = Math.max(250, fallbackAnchor * 0.004);
      return { yMin: fallbackAnchor - half, yMax: fallbackAnchor + half };
    }

    let minP = Infinity;
    let maxP = -Infinity;
    for (const ev of visibleEvents) {
      if (ev.priceUsd < minP) minP = ev.priceUsd;
      if (ev.priceUsd > maxP) maxP = ev.priceUsd;
    }

    // Include spot price gently if within 2% of observed liquidation cluster
    if (
      currentPrice > 0 &&
      currentPrice >= minP * 0.98 &&
      currentPrice <= maxP * 1.02
    ) {
      minP = Math.min(minP, currentPrice);
      maxP = Math.max(maxP, currentPrice);
    }

    const rawSpan = maxP - minP;
    const minSpan = Math.max(120, ((minP + maxP) / 2) * 0.003);
    const effectiveSpan = Math.max(rawSpan, minSpan);
    const mid = (minP + maxP) / 2;
    const paddedHalf = (effectiveSpan / 2) * 1.24;
    return {
      yMin: Math.max(1, mid - paddedHalf),
      yMax: mid + paddedHalf,
    };
  }, [visibleEvents, currentPrice]);

  const timeToX = (ms: number) => {
    const ratio = (ms - windowStartMs) / Math.max(1, windowEndMs - windowStartMs);
    const clamped = Math.max(0, Math.min(1, ratio));
    return plotLeft + clamped * plotW;
  };

  const priceToY = (price: number) => {
    const ratio = (price - yMin) / Math.max(1, yMax - yMin);
    return plotBottom - ratio * plotH;
  };

  const yTicks = useMemo(() => {
    const range = Math.max(10, yMax - yMin);
    const step = nicePriceStep(range, 6);
    const start = Math.ceil(yMin / step) * step;
    const ticks: number[] = [];
    for (let p = start; p <= yMax; p += step) {
      ticks.push(p);
    }
    return ticks;
  }, [yMin, yMax]);

  const xTicks = useMemo(() => {
    const count = 5;
    const ticks: number[] = [];
    for (let i = 0; i <= count; i++) {
      ticks.push(windowStartMs + (windowMs * i) / count);
    }
    return ticks;
  }, [windowStartMs, windowMs]);

  // Precompute plotted circles, largest first so smaller circles render on top
  const plottedCircles = useMemo(() => {
    return [...visibleEvents]
      .sort((a, b) => b.notionalUsd - a.notionalUsd)
      .map((ev) => {
        const cx = timeToX(ev.eventTimeMs);
        const cy = priceToY(ev.priceUsd);
        const { outerR, innerR } = computeCircleRadii(ev.notionalUsd);
        return {
          event: ev,
          cx,
          cy,
          outerR,
          innerR,
        };
      });
  }, [visibleEvents, windowStartMs, windowEndMs, yMin, yMax, plotLeft, plotW, plotBottom, plotH]);

  const hoveredItem = useMemo(() => {
    if (hoveredId) {
      const exact = plottedCircles.find((c) => c.event.id === hoveredId);
      if (exact) return exact;
    }
    if (!pointerPos || plottedCircles.length === 0) return null;

    let best: (typeof plottedCircles)[number] | null = null;
    let bestDist = Infinity;
    for (const item of plottedCircles) {
      const dx = pointerPos.x - item.cx;
      const dy = pointerPos.y - item.cy;
      const dist = Math.hypot(dx, dy);
      if (dist <= Math.max(item.outerR + 4, 14) && dist < bestDist) {
        bestDist = dist;
        best = item;
      }
    }
    return best;
  }, [hoveredId, pointerPos, plottedCircles]);

  const recentList = useMemo(
    () => [...visibleEvents].sort((a, b) => b.eventTimeMs - a.eventTimeMs).slice(0, 60),
    [visibleEvents],
  );

  const handleMinInputChange = (raw: string) => {
    setCustomMinInput(raw);
    const cleaned = raw.replace(/[^0-9.]/g, '');
    if (cleaned === '') {
      setMinNotionalUsd(0);
      return;
    }
    const parsed = Number(cleaned);
    if (Number.isFinite(parsed) && parsed >= 0) {
      setMinNotionalUsd(parsed);
    }
  };

  const handlePresetClick = (value: number) => {
    setMinNotionalUsd(value);
    setCustomMinInput(String(value));
  };

  const statusMeta = getStatusMeta(status, reconnectAttempt, nextRetryInSec);
  const spotY =
    currentPrice >= yMin && currentPrice <= yMax ? priceToY(currentPrice) : null;

  return (
    <section id="liquidations" className="space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-lg font-semibold text-neutral-950 dark:text-neutral-50">
              BTCUSDT 실시간 강제청산 이벤트
            </h2>
            <span className="inline-flex items-center gap-1.5 rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-2 py-0.5 text-[11px] font-medium">
              <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
              <span className={statusMeta.textClass}>{statusMeta.label}</span>
            </span>
          </div>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            Binance Futures WebSocket (<span className="font-mono-tabular text-neutral-700 dark:text-neutral-300">!forceOrder@arr</span>) ·{' '}
            {connectedSinceMs
              ? `연결 시각 ${formatTimeAxisLabel(connectedSinceMs)} 이후 누적`
              : '연결 이후 수신 이벤트만 표시'}
            {lastError && (
              <span className="ml-2 text-orange-600 dark:text-orange-500 font-mono-tabular">· {lastError}</span>
            )}
          </p>
        </div>

        {/* Time Range + Minimum Notional Filter */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Time Range Buttons */}
          <div
            role="group"
            aria-label="강제청산 시간 범위"
            className="flex items-center gap-0.5 rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 p-0.5"
          >
            {TIME_RANGES.map((range) => (
              <button
                key={range}
                type="button"
                onClick={() => setTimeRange(range)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  timeRange === range
                    ? 'bg-neutral-950 dark:bg-neutral-100 text-white dark:text-neutral-950'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-50'
                }`}
              >
                {LIQUIDATION_TIME_RANGE_LABELS[range]}
              </button>
            ))}
          </div>

          {/* Minimum Order Notional Filter */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center gap-0.5 rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 p-0.5">
              {MIN_NOTIONAL_PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => handlePresetClick(preset.value)}
                  className={`px-2 py-1 text-[11px] font-mono-tabular rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    minNotionalUsd === preset.value
                      ? 'bg-orange-600 text-white font-semibold'
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-50'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <label className="inline-flex items-center gap-1.5 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-2.5 py-1 text-xs text-neutral-500 dark:text-neutral-400">
              <span className="whitespace-nowrap">최소 규모</span>
              <input
                type="number"
                min={0}
                step={10000}
                value={customMinInput}
                onChange={(e) => handleMinInputChange(e.target.value)}
                aria-label="최소 강제청산 명목가치 (USD)"
                className="w-24 bg-transparent text-right font-mono-tabular text-xs text-neutral-950 dark:text-neutral-50 focus:outline-none"
              />
              <span className="font-mono-tabular text-[11px] text-neutral-400 dark:text-neutral-500">USD</span>
            </label>
          </div>
        </div>
      </div>

      {/* 4-column Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 divide-y lg:divide-y-0 lg:divide-x divide-neutral-200 dark:divide-neutral-800">
        <div className="p-3.5">
          <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
            표시 청산 이벤트 ({LIQUIDATION_TIME_RANGE_LABELS[timeRange]} · ≥{' '}
            {formatNotionalCompact(minNotionalUsd)})
          </div>
          <div className="mt-1 font-mono-tabular text-base font-semibold text-neutral-950 dark:text-neutral-50">
            {visibleEvents.length > 0 ? `${visibleEvents.length}건` : '0건'}
            <span className="ml-2 text-xs font-normal text-neutral-400 dark:text-neutral-500">
              (구간 전체 {eventsInWindowCount}건 · 원본 {rawEvents.length}건)
            </span>
          </div>
        </div>

        <div className="p-3.5">
          <div className="text-[11px] text-neutral-500 dark:text-neutral-400">누적 청산 명목가치 (필터 적용)</div>
          <div className="mt-1 font-mono-tabular text-base font-semibold text-orange-600 dark:text-orange-500">
            {visibleEvents.length > 0 ? formatUsd(summary.totalNotionalUsd, 0) : '—'}
          </div>
        </div>

        <div className="p-3.5">
          <div className="text-[11px] text-neutral-500 dark:text-neutral-400">최대 단일 강제청산</div>
          <div className="mt-1 font-mono-tabular text-base font-semibold text-neutral-950 dark:text-neutral-50">
            {summary.maxEvent ? (
              <>
                {formatUsd(summary.maxEvent.notionalUsd, 0)}
                <span className="ml-1.5 text-xs font-normal text-neutral-500 dark:text-neutral-400">
                  ({summary.maxEvent.liquidationSide === 'long_liquidation' ? '롱 청산' : '숏 청산'})
                </span>
              </>
            ) : (
              '—'
            )}
          </div>
        </div>

        <div className="p-3.5">
          <div className="text-[11px] text-neutral-500 dark:text-neutral-400">롱 / 숏 청산 분포 (필터 적용)</div>
          <div className="mt-1 font-mono-tabular text-sm font-medium text-neutral-800 dark:text-neutral-200">
            {visibleEvents.length > 0 ? (
              <span className="flex flex-wrap items-center gap-x-2">
                <span className="text-orange-600 dark:text-orange-500">
                  롱 {summary.longCount}건 ({formatNotionalCompact(summary.longNotionalUsd)})
                </span>
                <span className="text-neutral-300 dark:text-neutral-700">/</span>
                <span className="text-neutral-700 dark:text-neutral-300">
                  숏 {summary.shortCount}건 ({formatNotionalCompact(summary.shortNotionalUsd)})
                </span>
              </span>
            ) : (
              '—'
            )}
          </div>
        </div>
      </div>

      {/* Main Time x Price Concentric Double-Circle Scatter Visualization */}
      <div
        ref={chartContainerRef}
        className="relative w-full h-[380px] border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 select-none overflow-hidden"
      >
        <svg
          width={chartSize.width}
          height={chartSize.height}
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            setPointerPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
          }}
          onMouseLeave={() => {
            setPointerPos(null);
            setHoveredId(null);
          }}
          className="block w-full h-full"
        >
          <defs>
            <clipPath id="binance-liq-plot-clip">
              <rect x={plotLeft} y={plotTop} width={plotW} height={plotH} />
            </clipPath>
          </defs>

          {/* Horizontal Price Gridlines */}
          {yTicks.map((price) => {
            const y = priceToY(price);
            return (
              <g key={`y-${price}`}>
                <line
                  x1={plotLeft}
                  y1={y}
                  x2={plotRight}
                  y2={y}
                  stroke="var(--chart-grid)"
                  strokeWidth={1}
                  strokeDasharray="2 4"
                />
                <text
                  x={plotRight + 8}
                  y={y + 3.5}
                  textAnchor="start"
                  fill="var(--chart-axis)"
                  fontSize={10.5}
                  fontFamily="var(--font-mono)"
                >
                  {formatUsd(price, 0)}
                </text>
              </g>
            );
          })}

          {/* Vertical Time Gridlines */}
          {xTicks.map((ts, idx) => {
            const x = timeToX(ts);
            return (
              <g key={`x-${idx}`}>
                <line
                  x1={x}
                  y1={plotTop}
                  x2={x}
                  y2={plotBottom}
                  stroke="var(--chart-grid)"
                  strokeWidth={1}
                  strokeDasharray="2 4"
                />
                <text
                  x={x}
                  y={plotBottom + 18}
                  textAnchor={idx === 0 ? 'start' : idx === xTicks.length - 1 ? 'end' : 'middle'}
                  fill="var(--chart-axis)"
                  fontSize={10.5}
                  fontFamily="var(--font-mono)"
                >
                  {formatTimeAxisLabel(ts)}
                </text>
              </g>
            );
          })}

          {/* Plot Border Frame */}
          <rect
            x={plotLeft}
            y={plotTop}
            width={plotW}
            height={plotH}
            fill="none"
            stroke="var(--chart-grid)"
            strokeWidth={1}
          />

          {/* Current BTC Spot Reference Line */}
          {spotY !== null && (
            <g className="pointer-events-none">
              <line
                x1={plotLeft}
                y1={spotY}
                x2={plotRight}
                y2={spotY}
                stroke="var(--chart-ink)"
                strokeWidth={1}
                strokeDasharray="4 4"
                opacity={0.4}
              />
              <text
                x={plotLeft + 8}
                y={Math.max(plotTop + 12, spotY - 5)}
                fill="var(--chart-ink)"
                fontSize={10}
                fontFamily="var(--font-mono)"
                opacity={0.8}
              >
                현물 기준 {formatUsd(currentPrice, 0)}
              </text>
            </g>
          )}

          {/* Concentric Double Circles (◎) */}
          <g clipPath="url(#binance-liq-plot-clip)">
            {plottedCircles.map(({ event, cx, cy, outerR, innerR }) => {
              const isHovered = hoveredItem?.event.id === event.id;
              const isLong = event.liquidationSide === 'long_liquidation';
              const strokeColor = isLong ? '#EA580C' : 'var(--chart-ink)';
              const innerFill = isLong ? '#F97316' : 'var(--chart-ink-soft)';
              return (
                <g
                  key={event.id}
                  onMouseEnter={() => setHoveredId(event.id)}
                  onMouseLeave={() =>
                    setHoveredId((prev) => (prev === event.id ? null : prev))
                  }
                  className="cursor-pointer"
                >
                  {/* Outer circle */}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={outerR}
                    fill={strokeColor}
                    fillOpacity={isHovered ? 0.24 : 0.12}
                    stroke={strokeColor}
                    strokeWidth={isHovered ? 2.2 : 1.5}
                    strokeOpacity={isHovered ? 1 : 0.85}
                  />
                  {/* Inner concentric circle */}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={innerR}
                    fill={innerFill}
                    fillOpacity={isHovered ? 0.55 : 0.36}
                    stroke={isHovered ? 'var(--chart-ink)' : strokeColor}
                    strokeWidth={isHovered ? 1.5 : 1.15}
                    strokeOpacity={isHovered ? 1 : 0.9}
                  />
                </g>
              );
            })}
          </g>
        </svg>

        {/* Empty / Waiting State Overlay (never creates fake circles) */}
        {visibleEvents.length === 0 && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
            <div className="rounded border border-neutral-200 dark:border-neutral-800 bg-white/95 dark:bg-neutral-900/95 px-5 py-3.5 max-w-md space-y-1 shadow-sm">
              <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                {rawEvents.length === 0
                  ? '실시간 BTCUSDT 강제청산 수신 대기 중'
                  : '현재 필터 조건에 해당하는 강제청산 이벤트가 없습니다'}
              </div>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-relaxed">
                {rawEvents.length === 0
                  ? 'WebSocket 연결 이후 실제 발생하는 강제청산 주문만 ◎ 원으로 표시됩니다.'
                  : `수신된 원본 ${rawEvents.length}건을 보관 중입니다. 시간 범위(${LIQUIDATION_TIME_RANGE_LABELS[timeRange]}) 또는 최소 규모(${formatUsd(minNotionalUsd, 0)})를 조정하면 즉시 반영됩니다.`}
              </p>
            </div>
          </div>
        )}

        {/* Hover Tooltip */}
        {hoveredItem && (
          <div
            className="pointer-events-none absolute z-20 w-64 rounded border border-neutral-200 dark:border-neutral-800 bg-white/95 dark:bg-neutral-900/95 p-3 text-xs text-neutral-800 dark:text-neutral-200 shadow-lg backdrop-blur-sm"
            style={{
              left:
                hoveredItem.cx + 276 > chartSize.width - margin.right
                  ? Math.max(12, hoveredItem.cx - 270)
                  : hoveredItem.cx + 16,
              top:
                hoveredItem.cy + 150 > chartSize.height
                  ? Math.max(12, hoveredItem.cy - 142)
                  : Math.max(12, hoveredItem.cy - 18),
            }}
          >
            <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-1.5 mb-2">
              <span className="font-semibold text-neutral-950 dark:text-neutral-50">BTCUSDT 강제청산</span>
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                  hoveredItem.event.liquidationSide === 'long_liquidation'
                    ? 'bg-orange-50 dark:bg-orange-950/50 text-orange-700 dark:text-orange-400 border border-orange-200 dark:border-orange-800'
                    : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700'
                }`}
              >
                {hoveredItem.event.liquidationSide === 'long_liquidation'
                  ? '롱 청산 (SELL)'
                  : '숏 청산 (BUY)'}
              </span>
            </div>

            <div className="space-y-1 text-[11px]">
              <div className="flex items-center justify-between">
                <span className="text-neutral-500 dark:text-neutral-400">청산 발생 시각</span>
                <span className="font-mono-tabular text-neutral-800 dark:text-neutral-200">
                  {formatEventTimestamp(hoveredItem.event.eventTimeMs)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-neutral-500 dark:text-neutral-400">청산 가격 (USD)</span>
                <span className="font-mono-tabular text-neutral-950 dark:text-neutral-50 font-medium">
                  {formatUsd(hoveredItem.event.priceUsd, 2)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-neutral-500 dark:text-neutral-400">주문 수량 (BTC)</span>
                <span className="font-mono-tabular text-neutral-800 dark:text-neutral-200">
                  {hoveredItem.event.quantityBtc.toLocaleString('en-US', {
                    minimumFractionDigits: 3,
                    maximumFractionDigits: 4,
                  })}{' '}
                  BTC
                </span>
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-neutral-100 dark:border-neutral-800">
                <span className="text-neutral-700 dark:text-neutral-300 font-medium">명목가치 (USD)</span>
                <span className="font-mono-tabular font-semibold text-orange-600 dark:text-orange-500">
                  {formatUsd(hoveredItem.event.notionalUsd, 0)}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Quiet Legend Strip */}
        <div className="pointer-events-none absolute top-2.5 left-6 flex flex-wrap items-center gap-3 text-[11px] text-neutral-500 dark:text-neutral-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-flex h-3 w-3 items-center justify-center rounded-full border border-orange-600 bg-orange-500/20">
              <span className="h-1.5 w-1.5 rounded-full border border-orange-500 bg-orange-500/50" />
            </span>
            롱 청산
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-flex h-3 w-3 items-center justify-center rounded-full border border-neutral-900 dark:border-neutral-200 bg-neutral-900/15 dark:bg-neutral-100/15">
              <span className="h-1.5 w-1.5 rounded-full border border-neutral-700 dark:border-neutral-300 bg-neutral-700/40 dark:bg-neutral-300/40" />
            </span>
            숏 청산 (면적 ∝ 명목가치 USD)
          </span>
        </div>
      </div>

      {/* Filtered Event Log Table (Newest first, shown only when real events exist) */}
      {recentList.length > 0 && (
        <div className="overflow-x-auto border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 max-h-[220px] overflow-y-auto">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 bg-neutral-50 dark:bg-neutral-900 z-10">
              <tr className="border-b border-neutral-200 dark:border-neutral-800 text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                <th className="py-2 px-3">발생 시각</th>
                <th className="py-2 px-3">포지션 방향</th>
                <th className="py-2 px-3 text-right">청산 가격 (USD)</th>
                <th className="py-2 px-3 text-right">주문 수량 (BTC)</th>
                <th className="py-2 px-3 text-right">명목가치 (USD)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800 text-xs">
              {recentList.map((ev) => (
                <tr
                  key={ev.id}
                  onMouseEnter={() => setHoveredId(ev.id)}
                  onMouseLeave={() => setHoveredId((prev) => (prev === ev.id ? null : prev))}
                  className={`transition-colors ${
                    hoveredItem?.event.id === ev.id
                      ? 'bg-orange-50 dark:bg-orange-950/35 text-neutral-950 dark:text-neutral-50'
                      : 'hover:bg-neutral-50 dark:hover:bg-neutral-900/60 text-neutral-700 dark:text-neutral-300'
                  }`}
                >
                  <td className="py-1.5 px-3 font-mono-tabular text-neutral-500 dark:text-neutral-400">
                    {formatEventTimestamp(ev.eventTimeMs)}
                  </td>
                  <td className="py-1.5 px-3">
                    <span
                      className={`text-[11px] font-medium ${
                        ev.liquidationSide === 'long_liquidation'
                          ? 'text-orange-600 dark:text-orange-500'
                          : 'text-neutral-700 dark:text-neutral-300'
                      }`}
                    >
                      {ev.liquidationSide === 'long_liquidation'
                        ? '롱 청산 (SELL)'
                        : '숏 청산 (BUY)'}
                    </span>
                  </td>
                  <td className="py-1.5 px-3 text-right font-mono-tabular text-neutral-900 dark:text-neutral-100">
                    {formatUsd(ev.priceUsd, 2)}
                  </td>
                  <td className="py-1.5 px-3 text-right font-mono-tabular text-neutral-600 dark:text-neutral-400">
                    {ev.quantityBtc.toLocaleString('en-US', {
                      minimumFractionDigits: 3,
                      maximumFractionDigits: 4,
                    })}
                  </td>
                  <td className="py-1.5 px-3 text-right font-mono-tabular font-semibold text-neutral-950 dark:text-neutral-50">
                    {formatUsd(ev.notionalUsd, 0)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
