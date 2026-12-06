import React, { useMemo, useState } from 'react';
import { AlertTriangle, Info, RefreshCw } from 'lucide-react';
import type { LongTermHistoryResponse } from '../../api/marketApi';
import type { HalvingEpochId, RealTestInputs, RealTestSuiteResult } from '../../types/realTest';
import {
  IntegratedCycleComparisonChart,
  PutPayoffCurveChart,
  PutStrikeBarsChart,
  SpotDcaEquityChart,
  SpotDcaPriceWindowChart,
} from './RealTestCharts';
import { ThemeToggleButton } from '../layout/ThemeToggleButton';

interface RealTestPageProps {
  inputs: RealTestInputs;
  onChangeBudget: (val: number) => void;
  onChangeFee: (val: number) => void;
  result: RealTestSuiteResult | null;
  provenance: LongTermHistoryResponse['provenance'] | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  onRefresh: () => void;
}

function fmtUsd(v: number | null | undefined, digits = 0): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(v);
}

function fmtSignedUsd(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  const sign = v > 0 ? '+' : '';
  return `${sign}${fmtUsd(v, 0)}`;
}

function fmtPct(v: number | null | undefined, signed = false, digits = 2): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  const sign = signed && v > 0 ? '+' : '';
  return `${sign}${v.toFixed(digits)}%`;
}

function fmtBtc(v: number | null | undefined, digits = 4): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  return `${v.toFixed(digits)} BTC`;
}

function KpiCell({
  label,
  value,
  sub,
  tone = 'neutral',
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: 'neutral' | 'positive' | 'negative' | 'accent';
}) {
  const valueClass =
    tone === 'positive'
      ? 'text-orange-600 dark:text-orange-500'
      : tone === 'negative'
        ? 'text-neutral-950 dark:text-neutral-100'
        : tone === 'accent'
          ? 'text-orange-600 dark:text-orange-500'
          : 'text-neutral-950 dark:text-neutral-50';

  return (
    <div className="border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/50 px-4 py-3 rounded">
      <div className="text-[11px] text-neutral-500 dark:text-neutral-400">{label}</div>
      <div className={`mt-1 text-base font-semibold font-mono-tabular ${valueClass}`}>{value}</div>
      {sub && <div className="mt-0.5 text-[11px] text-neutral-500 dark:text-neutral-400 font-mono-tabular">{sub}</div>}
    </div>
  );
}

export const RealTestPage: React.FC<RealTestPageProps> = ({
  inputs,
  onChangeBudget,
  onChangeFee,
  result,
  provenance,
  loading,
  refreshing,
  error,
  onRefresh,
}) => {
  const [selectedEpoch, setSelectedEpoch] = useState<HalvingEpochId>(3);
  const [showAllLedgerRows, setShowAllLedgerRows] = useState(false);
  const [showProvenance, setShowProvenance] = useState(false);

  const selectedCycle = useMemo(() => {
    if (!result) return null;
    return result.cycles.find((c) => c.schedule.epoch === selectedEpoch) ?? result.cycles[0] ?? null;
  }, [result, selectedEpoch]);

  if (loading && !result) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-white dark:bg-neutral-950 px-5 py-24 text-center space-y-3">
        <RefreshCw className="h-6 w-6 text-orange-600 dark:text-orange-500 animate-spin" />
        <div className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
          실전테스트용 2015년~현재 BTC 일봉 시계열을 불러오는 중입니다
        </div>
        <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-md">
          장기투자지표와 동일한 Coin Metrics 일봉 종가 캐시(/api/long-term/history)를 공유하여 반감기 사이클 전략을 검증합니다.
        </p>
      </div>
    );
  }

  if (!result || !selectedCycle) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-white dark:bg-neutral-950 px-5 py-24 text-center space-y-4">
        <AlertTriangle className="h-7 w-7 text-rose-600 dark:text-rose-400" />
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-neutral-950 dark:text-neutral-50">실전테스트 일봉 데이터 로드 실패</h2>
          <p className="text-xs text-rose-600 dark:text-rose-400 max-w-lg font-mono-tabular">
            {error ?? 'Coin Metrics 일봉 데이터를 불러오지 못했습니다.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex items-center gap-1.5 rounded border border-neutral-900 dark:border-neutral-100 bg-neutral-950 dark:bg-neutral-100 px-3.5 py-2 text-xs font-medium text-white dark:text-neutral-950 hover:bg-neutral-800 dark:hover:bg-neutral-200 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>데이터 다시 불러오기</span>
        </button>
      </div>
    );
  }

  const { schedule, spotDca, putOption, integrated } = selectedCycle;
  const ledgerRows = showAllLedgerRows
    ? spotDca.executions
    : spotDca.executions.slice(-14).reverse();

  return (
    <div className="flex-1 bg-white dark:bg-neutral-950 text-neutral-950 dark:text-neutral-50 pb-14">
      {/* Compact Header Bar */}
      <div className="border-b border-neutral-200 dark:border-neutral-800 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="font-display text-lg font-bold tracking-tight text-neutral-950 dark:text-neutral-50">
            장기투자 전략
          </h1>
          <span className="text-xs font-mono-tabular text-neutral-500 dark:text-neutral-400">
            {result.datasetStartDate} ~ {result.datasetEndDate} ({result.totalDailyRows.toLocaleString()}일)
          </span>
          {result.liveSpotUsd !== null && (
            <span className="text-xs font-mono-tabular text-neutral-900 dark:text-neutral-100 font-medium">
              현물 {fmtUsd(result.liveSpotUsd)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 relative">
          <button
            type="button"
            onClick={() => setShowProvenance((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-2.5 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
          >
            <Info className="h-3.5 w-3.5 text-neutral-500 dark:text-neutral-400" />
            <span>데이터 출처</span>
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded border border-neutral-900 dark:border-neutral-100 bg-neutral-950 dark:bg-neutral-100 px-3 py-1.5 text-xs font-medium text-white dark:text-neutral-950 hover:bg-neutral-800 dark:hover:bg-neutral-200 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>데이터 새로고침</span>
          </button>

          <ThemeToggleButton />

          {showProvenance && (
            <div className="absolute right-0 top-full mt-2 z-30 w-80 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-3.5 shadow-lg text-xs space-y-2">
              <div className="font-semibold text-neutral-950 dark:text-neutral-50 border-b border-neutral-100 dark:border-neutral-800 pb-1.5">
                Coin Metrics Community PriceUSD (UTC 00:00 종가)
              </div>
              <div className="space-y-1 text-[11px] text-neutral-600 dark:text-neutral-400 font-mono-tabular">
                <div>
                  <strong className="font-sans text-neutral-900 dark:text-neutral-100">검증 범위:</strong>{' '}
                  {result.datasetStartDate} ~ {result.datasetEndDate}
                </div>
                {provenance?.history.fetchedAt && (
                  <div>
                    <strong className="font-sans text-neutral-900 dark:text-neutral-100">갱신 시각:</strong>{' '}
                    {provenance.history.fetchedAt.replace('T', ' ').slice(0, 19)} UTC
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Section 1: Controls & Halving Selector */}
      <section
        id="realtest-controls"
        className="mx-auto w-full max-w-[1440px] px-5 pt-5 pb-6 border-b border-neutral-200 dark:border-neutral-800 space-y-5"
      >
        <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-3xl">
          반감기 사이클 기준 <strong className="text-neutral-950 dark:text-neutral-50">전략 1(현물 +24~36개월 일별 적립식 매수)</strong>과{' '}
          <strong className="text-neutral-950 dark:text-neutral-50">전략 2(반감기 +18개월 1년 만기 5개 행사가 풋옵션 매수)</strong>를 2015년 이후 실제 BTC 일봉 종가로 검증합니다.
        </p>

        {/* Halving Cycle Switcher + Parameter Inputs */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-5 space-y-1.5">
            <div className="text-[11px] text-neutral-500 dark:text-neutral-400">검증 반감기 사이클 선택 (2015+ 일봉 기준)</div>
            <div className="flex flex-wrap gap-2">
              {result.cycles.map((c) => {
                const active = c.schedule.epoch === selectedEpoch;
                return (
                  <button
                    key={c.schedule.epoch}
                    type="button"
                    onClick={() => setSelectedEpoch(c.schedule.epoch)}
                    className={`rounded border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-neutral-900 dark:border-neutral-100 bg-neutral-950 dark:bg-neutral-100 text-white dark:text-neutral-950'
                        : 'border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-600 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-neutral-50 hover:border-neutral-400 dark:hover:border-neutral-500'
                    }`}
                  >
                    <span>{c.schedule.cycleLabel}</span>
                    <span className="ml-1.5 font-mono-tabular text-[11px] opacity-80">
                      {c.schedule.halvingDate}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-3 space-y-1.5">
            <label htmlFor="realtest-budget" className="block text-[11px] text-neutral-500 dark:text-neutral-400">
              사이클당 총 투자 예정 금액 (USDT)
            </label>
            <input
              id="realtest-budget"
              type="number"
              min={100}
              step={1000}
              value={inputs.totalBudgetUsd}
              onChange={(e) => onChangeBudget(Number(e.target.value))}
              className="w-full rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-3 py-2 text-xs font-mono-tabular text-neutral-950 dark:text-neutral-50 focus:border-orange-500 focus:outline-none dark:[color-scheme:dark]"
            />
          </div>

          <div className="lg:col-span-2 space-y-1.5">
            <label htmlFor="realtest-fee" className="block text-[11px] text-neutral-500 dark:text-neutral-400">
              현물 거래 수수료 (%)
            </label>
            <input
              id="realtest-fee"
              type="number"
              min={0}
              max={5}
              step={0.01}
              value={inputs.feeRatePct}
              onChange={(e) => onChangeFee(Number(e.target.value))}
              className="w-full rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-3 py-2 text-xs font-mono-tabular text-neutral-950 dark:text-neutral-50 focus:border-orange-500 focus:outline-none dark:[color-scheme:dark]"
            />
          </div>

          <div className="lg:col-span-2 space-y-1.5">
            <div className="text-[11px] text-neutral-500 dark:text-neutral-400">무위험 이자율 · IV 모델</div>
            <div className="rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-2 text-xs font-mono-tabular text-neutral-700 dark:text-neutral-300">
              r = 4.00% 고정 · IV = RV
            </div>
          </div>
        </div>

        {/* Cycle Exact Schedule Timeline Strip */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 pt-1 text-xs">
          <div className="border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 rounded px-3 py-2">
            <div className="text-[11px] text-neutral-500 dark:text-neutral-400">반감기 기준일</div>
            <div className="font-mono-tabular text-neutral-950 dark:text-neutral-50 mt-0.5">
              {schedule.halvingDate} <span className="text-neutral-400 dark:text-neutral-500">(#{schedule.blockHeight.toLocaleString()})</span>
            </div>
          </div>
          <div className="border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 rounded px-3 py-2">
            <div className="text-[11px] text-neutral-600 dark:text-neutral-400 font-medium">전략 2 풋옵션 진입 (+18M)</div>
            <div className="font-mono-tabular text-neutral-950 dark:text-neutral-50 mt-0.5">{schedule.optionEntryDate} UTC</div>
          </div>
          <div className="border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 rounded px-3 py-2">
            <div className="text-[11px] text-neutral-600 dark:text-neutral-400 font-medium">전략 2 풋옵션 만기 (+365d)</div>
            <div className="font-mono-tabular text-neutral-950 dark:text-neutral-50 mt-0.5">{schedule.optionExpiryDate} UTC</div>
          </div>
          <div className="border border-orange-200 dark:border-orange-800/70 bg-orange-50/50 dark:bg-orange-950/30 rounded px-3 py-2">
            <div className="text-[11px] text-orange-600 dark:text-orange-500 font-medium">전략 1 현물 매수 개시 (+24M)</div>
            <div className="font-mono-tabular text-neutral-950 dark:text-neutral-50 mt-0.5">{schedule.dcaStartDate} UTC</div>
          </div>
          <div className="border border-orange-200 dark:border-orange-800/70 bg-orange-50/50 dark:bg-orange-950/30 rounded px-3 py-2">
            <div className="text-[11px] text-orange-600 dark:text-orange-500 font-medium">전략 1 매수 종료 (+36M)</div>
            <div className="font-mono-tabular text-neutral-950 dark:text-neutral-50 mt-0.5">
              {schedule.dcaLastScheduledBuyDate} ({schedule.totalScheduledDays}일)
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Strategy 1 — Spot DCA (+24~36M) */}
      <section
        id="realtest-spot"
        className="mx-auto w-full max-w-[1440px] px-5 pt-7 pb-8 border-b border-neutral-200 dark:border-neutral-800 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-neutral-950 dark:text-neutral-50">
              전략 1 · {schedule.cycleLabel} 이후 24~36개월 일별 동일금액 현물 적립식 매수
            </h2>
            <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400 font-mono-tabular">
              {spotDca.executionRuleLabel} · 매수 구간 {schedule.dcaStartDate} ~ {schedule.dcaLastScheduledBuyDate}
            </p>
          </div>
          <div className="text-xs font-mono-tabular text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-1.5 rounded">
            상태: <strong className={spotDca.status === 'ongoing' ? 'text-orange-600 dark:text-orange-500' : 'text-neutral-950 dark:text-neutral-50'}>{spotDca.statusLabel}</strong>
            {' '}· 집행 {spotDca.executedDays}/{spotDca.scheduledDays}일 ({spotDca.progressPct.toFixed(1)}%)
          </div>
        </div>

        {/* Ongoing Progress Bar */}
        {spotDca.status === 'ongoing' && (
          <div className="border border-orange-200 dark:border-orange-800/70 bg-orange-50/60 dark:bg-orange-950/35 rounded px-4 py-3 space-y-1.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 text-orange-900 dark:text-orange-200">
              <span>
                현재 진행 중인 매집 사이클입니다. 미도래 일자의 예정 현금은 누적 투자금에 포함하지 않으며, 실제 경과일({spotDca.executedDays}일)만 반영했습니다.
              </span>
              <span className="font-mono-tabular font-medium">
                잔여 예정일 {spotDca.remainingDays}일
              </span>
            </div>
            <div className="h-1.5 w-full rounded bg-orange-100 dark:bg-orange-950 overflow-hidden">
              <div
                className="h-full bg-orange-600 transition-all"
                style={{ width: `${Math.min(100, spotDca.progressPct)}%` }}
              />
            </div>
          </div>
        )}

        {/* Strategy 1 Required 12 KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <KpiCell
            label="예정 총 투자 예산"
            value={fmtUsd(spotDca.plannedTotalBudgetUsd)}
            sub={`예정 매수일 ${spotDca.scheduledDays}일`}
          />
          <KpiCell
            label="일일 투자 금액 (총액/D)"
            value={fmtUsd(spotDca.dailyInvestmentGrossUsd, 2)}
            sub={`수수료 ${spotDca.feeRatePct.toFixed(2)}% 반영`}
          />
          <KpiCell
            label="실제 누적 투자 원금"
            value={fmtUsd(spotDca.totalInvestedUsd)}
            sub={`체결 ${spotDca.executedDays}일 · 수수료 ${fmtUsd(spotDca.totalFeeUsd)}`}
          />
          <KpiCell
            label="총 매수 BTC 수량"
            value={fmtBtc(spotDca.totalBtc, 6)}
            sub="전략 2 사후 정규화 기준 Q"
            tone="accent"
          />
          <KpiCell
            label="평균 매수 단가"
            value={fmtUsd(spotDca.averageEntryPriceUsd)}
            sub="UTC 00:00 종가 기준"
          />
          <KpiCell
            label="평가 기준가 (현물)"
            value={fmtUsd(spotDca.evaluationPriceUsd)}
            sub={
              spotDca.evaluationPriceSource === 'live_spot'
                ? '실시간 현물 지수'
                : `${spotDca.evaluationDate ?? ''} 일봉 종가`
            }
          />
          <KpiCell
            label="현재 포트폴리오 평가금"
            value={fmtUsd(spotDca.portfolioValueUsd)}
            sub={
              spotDca.valueAtWindowEndUsd !== null
                ? `구간종료일(${schedule.dcaLastScheduledBuyDate}) ${fmtUsd(spotDca.valueAtWindowEndUsd)}`
                : undefined
            }
          />
          <KpiCell
            label="미실현 순손익"
            value={fmtSignedUsd(spotDca.netProfitUsd)}
            tone={spotDca.netProfitUsd >= 0 ? 'positive' : 'negative'}
          />
          <KpiCell
            label="현물 누적 수익률 (ROI)"
            value={fmtPct(spotDca.roiPct, true)}
            tone={
              spotDca.roiPct === null
                ? 'neutral'
                : spotDca.roiPct >= 0
                  ? 'positive'
                  : 'negative'
            }
          />
          <KpiCell
            label="집행 완료일 / 잔여일"
            value={`${spotDca.executedDays}일 / ${spotDca.remainingDays}일`}
            sub={spotDca.missingDataDays > 0 ? `결측 ${spotDca.missingDataDays}일` : '결측 없음'}
          />
          <KpiCell
            label="진행률"
            value={`${spotDca.progressPct.toFixed(1)}%`}
            sub={spotDca.statusLabel}
          />
          <KpiCell
            label="매수 체결 규칙"
            value="UTC 00:00 종가"
            sub="매수만 집행 · 매도 없음"
          />
        </div>

        {/* Strategy 1 Charts */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <div className="border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/50 rounded p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-neutral-950 dark:text-neutral-50">사이클 BTC 일봉 가격 및 +24~36M 매수 구간</span>
              <span className="text-neutral-500 dark:text-neutral-400 font-mono-tabular">주황 음영: 적립식 매수 구간</span>
            </div>
            <SpotDcaPriceWindowChart cycle={selectedCycle} />
          </div>

          <div className="border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/50 rounded p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-neutral-950 dark:text-neutral-50">누적 투자원금 대비 평가금액 · 누적 BTC 수량 추이</span>
              <span className="text-neutral-500 dark:text-neutral-400 font-mono-tabular">단위: USD / BTC</span>
            </div>
            <SpotDcaEquityChart cycle={selectedCycle} />
          </div>
        </div>

        {/* Daily Executions Preview Table */}
        {spotDca.executions.length > 0 && (
          <div className="border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/50 rounded overflow-hidden">
            <div className="px-4 py-2.5 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between text-xs">
              <span className="font-semibold text-neutral-950 dark:text-neutral-50">
                일별 매수 체결 내역 ({showAllLedgerRows ? `전체 ${spotDca.executions.length}일` : '최근 14일'})
              </span>
              <button
                type="button"
                onClick={() => setShowAllLedgerRows((v) => !v)}
                className="text-orange-600 dark:text-orange-500 hover:text-orange-700 dark:hover:text-orange-400 font-medium cursor-pointer whitespace-nowrap shrink-0"
              >
                {showAllLedgerRows ? '최근 14일만 보기' : `전체 ${spotDca.executions.length}일 펼치기`}
              </button>
            </div>
            <div className="overflow-x-auto max-h-72 overflow-y-auto">
              <table className="w-full text-left text-xs font-mono-tabular">
                <thead className="bg-neutral-50 dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400 border-b border-neutral-200 dark:border-neutral-800 sticky top-0">
                  <tr>
                    <th className="px-3 py-2 font-medium">회차</th>
                    <th className="px-3 py-2 font-medium">체결일 (UTC)</th>
                    <th className="px-3 py-2 font-medium text-right">일봉 종가</th>
                    <th className="px-3 py-2 font-medium text-right">일일 투자금</th>
                    <th className="px-3 py-2 font-medium text-right">수수료</th>
                    <th className="px-3 py-2 font-medium text-right">매수 BTC</th>
                    <th className="px-3 py-2 font-medium text-right">누적 BTC</th>
                    <th className="px-3 py-2 font-medium text-right">누적 평단가</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800 text-neutral-800 dark:text-neutral-200">
                  {ledgerRows.map((row) => (
                    <tr key={row.date} className="hover:bg-neutral-50 dark:hover:bg-neutral-900/70">
                      <td className="px-3 py-1.5 text-neutral-400 dark:text-neutral-500">#{row.dayIndex}</td>
                      <td className="px-3 py-1.5">{row.date}</td>
                      <td className="px-3 py-1.5 text-right">{fmtUsd(row.priceUsd)}</td>
                      <td className="px-3 py-1.5 text-right">{fmtUsd(row.grossInvestedUsd, 2)}</td>
                      <td className="px-3 py-1.5 text-right text-neutral-500 dark:text-neutral-400">{fmtUsd(row.feeUsd, 2)}</td>
                      <td className="px-3 py-1.5 text-right text-neutral-950 dark:text-neutral-50">{row.btcBought.toFixed(6)}</td>
                      <td className="px-3 py-1.5 text-right text-orange-600 dark:text-orange-500 font-medium">{row.cumulativeBtc.toFixed(6)}</td>
                      <td className="px-3 py-1.5 text-right">{fmtUsd(row.averageEntryPriceUsd)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Section 3: Strategy 2 — 18M 1Y 5-Strike Put Option */}
      <section
        id="realtest-options"
        className="mx-auto w-full max-w-[1440px] px-5 pt-7 pb-8 border-b border-neutral-200 dark:border-neutral-800 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-neutral-950 dark:text-neutral-50">
              전략 2 · {schedule.cycleLabel} +18개월 시점 1년 만기 5개 행사가 풋옵션 매수
            </h2>
            <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400 font-mono-tabular">
              진입일 {putOption.entryDate} → 만기일 {putOption.expiryDate} (365일 만기 보유) · 무위험 이자율 r = 4.00% 고정 · IV = 직전 30일 일간 RV
            </p>
          </div>
          <div className="text-xs font-mono-tabular text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-1.5 rounded">
            상태:{' '}
            <strong
              className={
                putOption.status === 'completed'
                  ? 'text-neutral-950 dark:text-neutral-50'
                  : putOption.status === 'unmatured'
                    ? 'text-orange-600 dark:text-orange-500'
                    : 'text-rose-600 dark:text-rose-400'
              }
            >
              {putOption.statusLabel}
            </strong>
          </div>
        </div>

        {/* Explicit Ex-Post Normalized Quantity Notice */}
        <div className="border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 rounded px-4 py-3 text-xs text-neutral-700 dark:text-neutral-300 flex flex-wrap items-center justify-between gap-2">
          <div>
            <strong className="text-neutral-950 dark:text-neutral-50">사후 정규화 수량 안내:</strong> {putOption.exPostQuantityNote}
            {spotDca.status === 'ongoing' && (
              <span className="ml-1 text-orange-600 dark:text-orange-500 font-medium">
                (2024 사이클 전략 1이 진행 중이므로 현재 누적 {fmtBtc(spotDca.totalBtc, 4)} 기준)
              </span>
            )}
          </div>
          <span className="font-mono-tabular text-neutral-950 dark:text-neutral-50 font-medium">
            행사가당 수량 Q/5 = {fmtBtc(putOption.totalContractQtyBtc / 5, 6)}
          </span>
        </div>

        {/* Strategy 2 KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <KpiCell
            label="옵션 진입일 (+18M)"
            value={putOption.entryDate}
            sub={`만기일 ${putOption.expiryDate}`}
          />
          <KpiCell
            label="진입일 BTC 종가 (S)"
            value={fmtUsd(putOption.entrySpotUsd)}
            sub="UTC 00:00 종가"
          />
          <KpiCell
            label="만기일 BTC 종가 (ST)"
            value={putOption.status === 'completed' ? fmtUsd(putOption.expirySpotUsd) : putOption.statusLabel}
            sub={
              putOption.status === 'completed' && putOption.entrySpotUsd && putOption.expirySpotUsd
                ? `진입 대비 ${fmtPct(((putOption.expirySpotUsd - putOption.entrySpotUsd) / putOption.entrySpotUsd) * 100, true)}`
                : undefined
            }
          />
          <KpiCell
            label="직전 30일 일간 RV (연율)"
            value={putOption.rv30dAnnualized !== null ? fmtPct(putOption.rv30dAnnualized * 100) : '미계산'}
            sub="ddof=1 · √365 · 미래참조 없음"
          />
          <KpiCell
            label="적용 내재변동성 (IV)"
            value={putOption.ivAnnualized !== null ? fmtPct(putOption.ivAnnualized * 100) : '미계산'}
            sub="IV = RV · r = 4.00% · q = 0%"
          />
          <KpiCell
            label="총 계약 수량 Q (사후 정규화)"
            value={fmtBtc(putOption.totalContractQtyBtc, 6)}
            sub={`5개 행사가 동일 수량 (각 Q/5)`}
            tone="accent"
          />
          <KpiCell
            label="총 옵션 프리미엄 지불액"
            value={fmtUsd(putOption.totalPremiumUsd, 2)}
            sub="Black-Scholes 이론가 합계"
          />
          <KpiCell
            label="만기 총 페이오프"
            value={putOption.status === 'completed' ? fmtUsd(putOption.totalPayoffUsd, 2) : putOption.statusLabel}
          />
          <KpiCell
            label="풋옵션 만기 순손익"
            value={putOption.status === 'completed' ? fmtSignedUsd(putOption.netProfitUsd) : putOption.statusLabel}
            tone={
              putOption.netProfitUsd === null
                ? 'neutral'
                : putOption.netProfitUsd >= 0
                  ? 'positive'
                  : 'negative'
            }
          />
          <KpiCell
            label="풋옵션 수익률 (ROI)"
            value={putOption.status === 'completed' ? fmtPct(putOption.roiPct, true) : putOption.statusLabel}
            tone={
              putOption.roiPct === null
                ? 'neutral'
                : putOption.roiPct >= 0
                  ? 'positive'
                  : 'negative'
            }
          />
        </div>

        {/* 5-Strike Breakdown Table */}
        {putOption.strikes.length > 0 && (
          <div className="border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/50 rounded overflow-hidden">
            <div className="px-4 py-2.5 border-b border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-neutral-950 dark:text-neutral-50">
                5개 행사가별 계약 명세 (K = S · exp(-j · RV · √T / 4), 동일 BTC 수량 Q/5 배분)
              </span>
              <span className="text-neutral-500 dark:text-neutral-400 font-mono-tabular">유럽형 풋옵션 · 만기 T = 1.00년</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono-tabular">
                <thead className="bg-neutral-50 dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400 border-b border-neutral-200 dark:border-neutral-800">
                  <tr>
                    <th className="px-3 py-2 font-medium">행사가 구분</th>
                    <th className="px-3 py-2 font-medium text-right">행사가 K (USD)</th>
                    <th className="px-3 py-2 font-medium text-right">계약 수량 (BTC)</th>
                    <th className="px-3 py-2 font-medium text-right">1 BTC당 이론가</th>
                    <th className="px-3 py-2 font-medium text-right">지급 프리미엄</th>
                    <th className="px-3 py-2 font-medium text-right">만기 페이오프</th>
                    <th className="px-3 py-2 font-medium text-right">순손익</th>
                    <th className="px-3 py-2 font-medium text-right">ROI</th>
                    <th className="px-3 py-2 font-medium text-right">만기 상태</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800 text-neutral-800 dark:text-neutral-200">
                  {putOption.strikes.map((s) => (
                    <tr key={s.strikeIndex} className="hover:bg-neutral-50 dark:hover:bg-neutral-900/70">
                      <td className="px-3 py-2 font-sans font-medium text-neutral-950 dark:text-neutral-50">{s.label}</td>
                      <td className="px-3 py-2 text-right">{fmtUsd(s.strikePriceUsd)}</td>
                      <td className="px-3 py-2 text-right text-neutral-900 dark:text-neutral-100">{s.contractQtyBtc.toFixed(6)}</td>
                      <td className="px-3 py-2 text-right">{fmtUsd(s.unitPutPriceUsd, 2)}</td>
                      <td className="px-3 py-2 text-right text-neutral-600 dark:text-neutral-400">{fmtUsd(s.premiumUsd, 2)}</td>
                      <td className="px-3 py-2 text-right">
                        {s.expiryPayoffUsd !== null ? fmtUsd(s.expiryPayoffUsd, 2) : putOption.statusLabel}
                      </td>
                      <td
                        className={`px-3 py-2 text-right font-medium ${
                          s.netProfitUsd === null
                            ? 'text-neutral-400 dark:text-neutral-500'
                            : s.netProfitUsd >= 0
                              ? 'text-orange-600 dark:text-orange-500'
                              : 'text-neutral-950 dark:text-neutral-100'
                        }`}
                      >
                        {s.netProfitUsd !== null ? fmtSignedUsd(s.netProfitUsd) : '—'}
                      </td>
                      <td
                        className={`px-3 py-2 text-right ${
                          s.roiPct === null
                            ? 'text-neutral-400 dark:text-neutral-500'
                            : s.roiPct >= 0
                              ? 'text-orange-600 dark:text-orange-500'
                              : 'text-neutral-950 dark:text-neutral-100'
                        }`}
                      >
                        {s.roiPct !== null ? fmtPct(s.roiPct, true, 1) : '—'}
                      </td>
                      <td className="px-3 py-2 text-right">
                        {s.finishedItm === null ? (
                          <span className="text-neutral-400 dark:text-neutral-500">{putOption.statusLabel}</span>
                        ) : s.finishedItm ? (
                          <span className="text-orange-600 dark:text-orange-500 font-medium">ITM (행사)</span>
                        ) : (
                          <span className="text-neutral-500 dark:text-neutral-400">OTM (소멸)</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Strategy 2 Charts */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <div className="border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/50 rounded p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-neutral-950 dark:text-neutral-50">5개 풋옵션 합산 만기 Payoff 곡선</span>
              <span className="text-neutral-500 dark:text-neutral-400 font-mono-tabular">만기 BTC 가격별 순손익</span>
            </div>
            <PutPayoffCurveChart cycle={selectedCycle} />
          </div>

          <div className="border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/50 rounded p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-neutral-950 dark:text-neutral-50">행사가별 프리미엄 지불액 vs 만기 페이오프</span>
              <span className="text-neutral-500 dark:text-neutral-400 font-mono-tabular">단위: USD</span>
            </div>
            <PutStrikeBarsChart cycle={selectedCycle} />
          </div>
        </div>
      </section>

      {/* Section 4: Integrated Spot + Put Comparison across Cycles */}
      <section
        id="realtest-comparison"
        className="mx-auto w-full max-w-[1440px] px-5 pt-7 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-neutral-950 dark:text-neutral-50">
              통합 비교 · 현물 적립식(전략 1) + 풋옵션(전략 2) 사이클별 성과 요약
            </h2>
            <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
              모든 풋옵션 성과는 동일 사이클 전략 1 누적 BTC(Q)를 적용한 <strong className="text-neutral-900 dark:text-neutral-100">사후 정규화 수량</strong> 기준이며, 현물 평가금은 최신 현물가 기준 보유 가치입니다.
            </p>
          </div>
        </div>

        {/* Selected Cycle Side-by-Side KPI Strip */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <KpiCell
            label={`${schedule.cycleLabel} 통합 투입원금`}
            value={fmtUsd(integrated.combinedCostBasisUsd)}
            sub="현물 투자금 + 옵션 프리미엄"
          />
          <KpiCell
            label="전략 1 (현물) 기여 손익"
            value={fmtSignedUsd(integrated.spotContributionUsd)}
            tone={integrated.spotContributionUsd >= 0 ? 'positive' : 'negative'}
          />
          <KpiCell
            label="전략 2 (풋옵션) 기여 손익"
            value={
              integrated.optionContributionUsd !== null
                ? fmtSignedUsd(integrated.optionContributionUsd)
                : putOption.statusLabel
            }
            tone={
              integrated.optionContributionUsd === null
                ? 'neutral'
                : integrated.optionContributionUsd >= 0
                  ? 'positive'
                  : 'negative'
            }
          />
          <KpiCell
            label="현물 + 옵션 통합 순손익"
            value={
              integrated.combinedNetProfitUsd !== null
                ? fmtSignedUsd(integrated.combinedNetProfitUsd)
                : '옵션 미확정'
            }
            tone={
              integrated.combinedNetProfitUsd === null
                ? 'neutral'
                : integrated.combinedNetProfitUsd >= 0
                  ? 'positive'
                  : 'negative'
            }
          />
          <KpiCell
            label="통합 수익률 (ROI)"
            value={
              integrated.combinedRoiPct !== null ? fmtPct(integrated.combinedRoiPct, true) : '옵션 미확정'
            }
            tone={
              integrated.combinedRoiPct === null
                ? 'neutral'
                : integrated.combinedRoiPct >= 0
                  ? 'positive'
                  : 'negative'
            }
          />
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-5 border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/50 rounded p-4 space-y-2">
            <div className="text-xs font-semibold text-neutral-950 dark:text-neutral-50">
              전체 반감기 사이클 손익 비교 (2016 · 2020 · 2024)
            </div>
            <IntegratedCycleComparisonChart cycles={result.cycles} />
          </div>

          <div className="xl:col-span-7 border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/50 rounded overflow-hidden">
            <div className="px-4 py-2.5 border-b border-neutral-200 dark:border-neutral-800 text-xs font-semibold text-neutral-950 dark:text-neutral-50">
              반감기 사이클별 전략 1 · 전략 2 · 통합 성과 테이블
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono-tabular">
                <thead className="bg-neutral-50 dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400 border-b border-neutral-200 dark:border-neutral-800">
                  <tr>
                    <th className="px-3 py-2 font-medium">사이클</th>
                    <th className="px-3 py-2 font-medium text-right">현물 투자금</th>
                    <th className="px-3 py-2 font-medium text-right">누적 BTC (Q)</th>
                    <th className="px-3 py-2 font-medium text-right">현물 순손익 (ROI)</th>
                    <th className="px-3 py-2 font-medium text-right">옵션 프리미엄</th>
                    <th className="px-3 py-2 font-medium text-right">옵션 순손익 (ROI)</th>
                    <th className="px-3 py-2 font-medium text-right">통합 순손익 (ROI)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800 text-neutral-800 dark:text-neutral-200">
                  {result.cycles.map((c) => (
                    <tr
                      key={c.schedule.epoch}
                      onClick={() => setSelectedEpoch(c.schedule.epoch)}
                      className={`cursor-pointer transition-colors ${
                        c.schedule.epoch === selectedEpoch
                          ? 'bg-orange-50 dark:bg-orange-950/35'
                          : 'hover:bg-neutral-50 dark:hover:bg-neutral-900/70'
                      }`}
                    >
                      <td className="px-3 py-2.5 font-sans">
                        <div className="font-medium text-neutral-950 dark:text-neutral-50">{c.schedule.cycleLabel}</div>
                        <div className="text-[11px] text-neutral-500 dark:text-neutral-400 font-mono-tabular">
                          {c.spotDca.statusLabel} · {c.putOption.statusLabel}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right">{fmtUsd(c.spotDca.totalInvestedUsd)}</td>
                      <td className="px-3 py-2.5 text-right text-neutral-950 dark:text-neutral-50">{c.spotDca.totalBtc.toFixed(4)}</td>
                      <td
                        className={`px-3 py-2.5 text-right font-medium ${
                          c.spotDca.netProfitUsd >= 0 ? 'text-orange-600 dark:text-orange-500' : 'text-neutral-950 dark:text-neutral-100'
                        }`}
                      >
                        <div>{fmtSignedUsd(c.spotDca.netProfitUsd)}</div>
                        <div className="text-[11px] opacity-80">{fmtPct(c.spotDca.roiPct, true, 1)}</div>
                      </td>
                      <td className="px-3 py-2.5 text-right text-neutral-600 dark:text-neutral-400">
                        {fmtUsd(c.putOption.totalPremiumUsd)}
                      </td>
                      <td
                        className={`px-3 py-2.5 text-right ${
                          c.putOption.netProfitUsd === null
                            ? 'text-neutral-400 dark:text-neutral-500'
                            : c.putOption.netProfitUsd >= 0
                              ? 'text-orange-600 dark:text-orange-500 font-medium'
                              : 'text-neutral-950 dark:text-neutral-100'
                        }`}
                      >
                        {c.putOption.status === 'completed' ? (
                          <>
                            <div>{fmtSignedUsd(c.putOption.netProfitUsd)}</div>
                            <div className="text-[11px] opacity-80">{fmtPct(c.putOption.roiPct, true, 1)}</div>
                          </>
                        ) : (
                          <span>{c.putOption.statusLabel}</span>
                        )}
                      </td>
                      <td
                        className={`px-3 py-2.5 text-right ${
                          c.integrated.combinedNetProfitUsd === null
                            ? 'text-neutral-400 dark:text-neutral-500'
                            : c.integrated.combinedNetProfitUsd >= 0
                              ? 'text-orange-600 dark:text-orange-500 font-semibold'
                              : 'text-neutral-950 dark:text-neutral-100 font-semibold'
                        }`}
                      >
                        {c.integrated.combinedNetProfitUsd !== null ? (
                          <>
                            <div>{fmtSignedUsd(c.integrated.combinedNetProfitUsd)}</div>
                            <div className="text-[11px] opacity-80">
                              {fmtPct(c.integrated.combinedRoiPct, true, 1)}
                            </div>
                          </>
                        ) : (
                          <span>미확정</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
