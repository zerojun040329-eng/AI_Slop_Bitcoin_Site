import React, { useMemo } from 'react';
import type {
  ExpectedMovePoint,
  MarketSnapshot,
  MaxPainAnalysis,
} from '../types/derivatives';
import {
  formatPercent,
  formatSignedUsd,
  formatUsd,
  formatUsdMillions,
} from '../utils/analytics';
import { BinanceLiquidationsPanel } from './BinanceLiquidationsPanel';

interface AnalyticsDetailsPanelProps {
  snapshot: MarketSnapshot;
  expectedMoves: ExpectedMovePoint[];
  maxPain: MaxPainAnalysis;
  selectedTenor: string | null;
  onSelectTenor: (tenor: string | null) => void;
}

export const AnalyticsDetailsPanel: React.FC<AnalyticsDetailsPanelProps> = ({
  snapshot,
  expectedMoves,
  maxPain,
  selectedTenor,
  onSelectTenor,
}) => {

  // Precompute max settlement value for inline Max Pain curve SVG
  const maxSettlement = useMemo(() => {
    let m = 1;
    for (const pt of maxPain.curve) {
      if (pt.totalSettlementUsdM > m) m = pt.totalSettlementUsdM;
    }
    return m;
  }, [maxPain.curve]);

  const maxStrikeOi = useMemo(() => {
    let m = 1;
    for (const pt of maxPain.curve) {
      m = Math.max(m, pt.callOiBtc, pt.putOiBtc);
    }
    return m;
  }, [maxPain.curve]);

  return (
    <div className="mx-auto w-full max-w-[1440px] px-5 py-8 space-y-12 bg-white dark:bg-neutral-950 text-neutral-950 dark:text-neutral-50">
      {/* Section 1: Option IV & Expected Volatility Table */}
      <section id="iv-analysis" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-neutral-950 dark:text-neutral-50">
              만기별 옵션 IV 및 기대 변동성 범위 (최대 365일)
            </h2>
            <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
              기대 변동폭 = 현재 BTC 가격 × ATM IV × √(만기까지 남은 일수 / 365) · 행 클릭 시 상단 통합 차트 강조
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-neutral-500 dark:text-neutral-400 font-mono-tabular">
            <span>기준가 {formatUsd(snapshot.currentPrice, 0)}</span>
            <span aria-hidden="true">·</span>
            <span>분석 만기 {expectedMoves.length}개</span>
          </div>
        </div>

        <div className="overflow-x-auto border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/80 text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                <th className="py-2.5 px-3">만기</th>
                <th className="py-2.5 px-3">만기일</th>
                <th className="py-2.5 px-3 text-right">잔여 일수</th>
                <th className="py-2.5 px-3 text-right">대표 ATM IV</th>
                <th className="py-2.5 px-3 text-right">Call / Put IV</th>
                <th className="py-2.5 px-3">IV 기준</th>
                <th className="py-2.5 px-3 text-right">1σ 기대 변동폭</th>
                <th className="py-2.5 px-3 text-right">기대 상단 (+1σ)</th>
                <th className="py-2.5 px-3 text-right">기대 하단 (-1σ)</th>
                <th className="py-2.5 px-3 text-right">만기 OI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800 text-xs">
              {expectedMoves.map((row) => {
                const isSelected = selectedTenor === row.tenor;
                return (
                  <tr
                    key={row.tenor}
                    onClick={() => onSelectTenor(isSelected ? null : row.tenor)}
                    className={`transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-orange-50 dark:bg-orange-950/35 text-neutral-950 dark:text-neutral-50'
                        : 'hover:bg-neutral-50 dark:hover:bg-neutral-900/60 text-neutral-700 dark:text-neutral-300'
                    }`}
                  >
                    <td className="py-2.5 px-3 font-mono-tabular font-semibold text-orange-600 dark:text-orange-500">
                      {row.tenor}
                    </td>
                    <td className="py-2.5 px-3 font-mono-tabular text-neutral-500 dark:text-neutral-400">
                      {row.expiryDate}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular">
                      {row.daysToExpiry < 2
                        ? `${row.daysToExpiry.toFixed(1)}일`
                        : `${Math.round(row.daysToExpiry)}일`}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular font-semibold text-neutral-950 dark:text-neutral-50">
                      {(row.atmIv * 100).toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular text-neutral-500 dark:text-neutral-400">
                      {(row.callIv * 100).toFixed(1)}% / {(row.putIv * 100).toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-3 text-neutral-500 dark:text-neutral-400">
                      {row.ivSource === 'atm_direct' ? 'ATM 직접 관측' : '만기 보간'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular text-neutral-950 dark:text-neutral-50">
                      ±{formatUsd(row.expectedMoveUsd, 0)} (±{formatPercent(row.expectedMovePct, 1)})
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular text-orange-600 dark:text-orange-500 font-medium">
                      {formatUsd(row.upper1Sigma, 0)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular text-neutral-600 dark:text-neutral-400">
                      {formatUsd(row.lower1Sigma, 0)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular text-neutral-500 dark:text-neutral-400">
                      {row.tenorOiBtc.toLocaleString(undefined, { maximumFractionDigits: 1 })} BTC
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 2: OI-Based Max Pain Analysis */}
      <section id="max-pain" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-neutral-950 dark:text-neutral-50">
              옵션 미결제약정(OI) 기반 Max Pain 분포
            </h2>
            <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
              행사가별 콜·풋 미결제약정 기준 만기 정산 손실 합계 최소 지점
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono-tabular">
            <span className="text-orange-600 dark:text-orange-500 font-semibold">
              Max Pain {formatUsd(maxPain.maxPainPrice, 0)}
            </span>
            <span className="text-neutral-300 dark:text-neutral-700" aria-hidden="true">·</span>
            <span className="text-neutral-700 dark:text-neutral-300">
              현재가 괴리 {formatSignedUsd(maxPain.diffFromSpotUsd, 0)} ({formatPercent(maxPain.diffFromSpotPct, 2, true)})
            </span>
            <span className="text-neutral-300 dark:text-neutral-700" aria-hidden="true">·</span>
            <span className="text-neutral-500 dark:text-neutral-400">
              P/C Ratio {maxPain.putCallRatio.toFixed(2)}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Compact Inline Settlement Loss & OI Visualization */}
          <div className="lg:col-span-5 border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-neutral-800 dark:text-neutral-200">
                행사가별 콜/풋 OI 및 만기 손실 합계 곡선
              </span>
              <span className="text-[11px] font-mono-tabular font-semibold text-orange-600 dark:text-orange-500">
                최소점: {formatUsd(maxPain.maxPainPrice, 0)}
              </span>
            </div>

            <div className="w-full overflow-hidden">
              <svg viewBox="0 0 460 220" className="w-full h-56">
                {maxPain.curve.map((pt, idx) => {
                  const n = maxPain.curve.length;
                  const xBand = 380 / Math.max(1, n);
                  const cx = 42 + idx * xBand + xBand / 2;
                  const barW = Math.max(1.5, xBand * 0.36);
                  const labelStep = Math.max(1, Math.ceil(n / 10));

                  const callH = (pt.callOiBtc / maxStrikeOi) * 145;
                  const putH = (pt.putOiBtc / maxStrikeOi) * 145;
                  const isMaxPain = pt.strike === maxPain.maxPainPrice;

                  return (
                    <g key={pt.strike}>
                      {isMaxPain && (
                        <rect
                          x={cx - xBand / 2}
                          y={14}
                          width={Math.max(2, xBand)}
                          height={172}
                          fill="#EA580C"
                          opacity={0.12}
                        />
                      )}
                      {/* Call OI Bar */}
                      <rect
                        x={cx - barW - 0.5}
                        y={186 - callH}
                        width={barW}
                        height={callH}
                        fill="var(--chart-ink)"
                        opacity={0.75}
                      />
                      {/* Put OI Bar */}
                      <rect
                        x={cx + 0.5}
                        y={186 - putH}
                        width={barW}
                        height={putH}
                        fill="var(--chart-zero)"
                        opacity={0.75}
                      />
                      {idx % labelStep === 0 && (
                        <text
                          x={cx}
                          y={204}
                          textAnchor="middle"
                          fill="var(--chart-axis)"
                          fontSize={9}
                          fontFamily="var(--font-mono)"
                        >
                          {pt.strike >= 1000 ? `${Math.round(pt.strike / 1000)}k` : pt.strike}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Settlement Value Curve (U-shape whose minimum = Max Pain) */}
                <polyline
                  points={maxPain.curve
                    .map((pt, idx) => {
                      const n = maxPain.curve.length;
                      const xBand = 380 / Math.max(1, n);
                      const cx = 42 + idx * xBand + xBand / 2;
                      const cy = 180 - (pt.totalSettlementUsdM / maxSettlement) * 155;
                      return `${cx.toFixed(1)},${cy.toFixed(1)}`;
                    })
                    .join(' ')}
                  fill="none"
                  stroke="#EA580C"
                  strokeWidth={2}
                />

                {/* Highlight Max Pain Minimum Point */}
                {(() => {
                  const idx = maxPain.curve.findIndex((c) => c.strike === maxPain.maxPainPrice);
                  if (idx < 0) return null;
                  const pt = maxPain.curve[idx];
                  const n = maxPain.curve.length;
                  const xBand = 380 / Math.max(1, n);
                  const cx = 42 + idx * xBand + xBand / 2;
                  const cy = 180 - (pt.totalSettlementUsdM / maxSettlement) * 155;
                  return (
                    <g>
                      <circle cx={cx} cy={cy} r={4.5} fill="#EA580C" stroke="var(--chart-dot-stroke)" strokeWidth={1.5} />
                      <text
                        x={cx}
                        y={cy - 10}
                        textAnchor="middle"
                        fill="#EA580C"
                        fontSize={10}
                        fontWeight={600}
                        fontFamily="var(--font-mono)"
                      >
                        최소 {formatUsd(pt.strike, 0)}
                      </text>
                    </g>
                  );
                })()}
              </svg>
            </div>

            <div className="mt-2 flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400 border-t border-neutral-100 dark:border-neutral-800 pt-2">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 bg-neutral-950 dark:bg-neutral-100 inline-block" /> Call OI
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 bg-neutral-400 dark:bg-neutral-500 inline-block" /> Put OI
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-0.5 w-3 bg-orange-600 inline-block" /> 만기 정산 합계
                </span>
              </div>
              <span className="font-mono-tabular">
                총 OI{' '}
                {(maxPain.totalCallOiBtc + maxPain.totalPutOiBtc).toLocaleString(undefined, {
                  maximumFractionDigits: 1,
                })}{' '}
                BTC
              </span>
            </div>
          </div>

          {/* Strike OI & Settlement Table */}
          <div className="lg:col-span-7 overflow-x-auto border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 max-h-[320px] overflow-y-auto">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-neutral-50 dark:bg-neutral-900 z-10">
                <tr className="border-b border-neutral-200 dark:border-neutral-800 text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                  <th className="py-2.5 px-3">행사가 (Strike)</th>
                  <th className="py-2.5 px-3 text-right">Call OI</th>
                  <th className="py-2.5 px-3 text-right">Put OI</th>
                  <th className="py-2.5 px-3 text-right">Call 정산액</th>
                  <th className="py-2.5 px-3 text-right">Put 정산액</th>
                  <th className="py-2.5 px-3 text-right">총 정산 손실 합계</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800 text-xs">
                {maxPain.curve.map((row) => {
                  const isMp = row.strike === maxPain.maxPainPrice;
                  return (
                    <tr
                      key={row.strike}
                      className={
                        isMp
                          ? 'bg-orange-50 dark:bg-orange-950/35 text-neutral-950 dark:text-neutral-50 font-semibold'
                          : 'hover:bg-neutral-50 dark:hover:bg-neutral-900/60 text-neutral-700 dark:text-neutral-300'
                      }
                    >
                      <td className="py-2 px-3 font-mono-tabular">
                        {formatUsd(row.strike, 0)}
                        {isMp && (
                          <span className="ml-2 text-[10px] text-orange-600 dark:text-orange-500 font-sans">
                            Max Pain
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-right font-mono-tabular text-neutral-900 dark:text-neutral-100">
                        {row.callOiBtc.toLocaleString()}
                      </td>
                      <td className="py-2 px-3 text-right font-mono-tabular text-neutral-500 dark:text-neutral-400">
                        {row.putOiBtc.toLocaleString()}
                      </td>
                      <td className="py-2 px-3 text-right font-mono-tabular text-neutral-500 dark:text-neutral-400">
                        {formatUsdMillions(row.callSettlementUsdM)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono-tabular text-neutral-500 dark:text-neutral-400">
                        {formatUsdMillions(row.putSettlementUsdM)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono-tabular text-neutral-950 dark:text-neutral-50">
                        {formatUsdMillions(row.totalSettlementUsdM)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Section 3: Binance Futures Real-Time Forced Liquidations */}
      <BinanceLiquidationsPanel currentPrice={snapshot.currentPrice} />
    </div>
  );
};
