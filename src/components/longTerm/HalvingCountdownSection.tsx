import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { HalvingEvent } from '../../types/longTerm';
import {
  evaluateAccumulationWindow,
  evaluateFourYearCycleProgress,
  resolveHalvingCycleBounds,
  type FourYearCycleStageId,
} from '../../utils/longTermAnalytics';

interface HalvingCountdownSectionProps {
  halvings?: HalvingEvent[];
  defaultHalvingDate: string;
  currentBlockHeight: number;
  nextHalvingBlock: number;
  avgBlockIntervalSec: number;
}

interface DurationParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

function splitDurationMs(ms: number): DurationParts {
  const safeSec = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(safeSec / 86400);
  const hours = Math.floor((safeSec % 86400) / 3600);
  const minutes = Math.floor((safeSec % 3600) / 60);
  const seconds = safeSec % 60;
  return { days, hours, minutes, seconds };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatUtcDate(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function formatCalendarMonthsElapsed(fromMs: number, toMs: number): string {
  if (toMs <= fromMs) return '0.0';
  const start = new Date(fromMs);
  const end = new Date(toMs);
  const monthDiff =
    (end.getUTCFullYear() - start.getUTCFullYear()) * 12 +
    (end.getUTCMonth() - start.getUTCMonth()) +
    (end.getUTCDate() - start.getUTCDate()) / 30.4375;
  return Math.max(0, monthDiff).toFixed(1);
}

const SEGMENT_TONES: Record<
  FourYearCycleStageId,
  {
    activeBg: string;
    inactiveBg: string;
    activeText: string;
    inactiveText: string;
    accentBar: string;
  }
> = {
  bull: {
    activeBg: 'bg-orange-50 dark:bg-orange-950/40',
    inactiveBg: 'bg-neutral-50 dark:bg-neutral-900',
    activeText: 'text-orange-700 dark:text-orange-400',
    inactiveText: 'text-neutral-500 dark:text-neutral-400',
    accentBar: 'bg-orange-600',
  },
  bear: {
    activeBg: 'bg-neutral-200/80 dark:bg-neutral-800',
    inactiveBg: 'bg-neutral-50 dark:bg-neutral-900',
    activeText: 'text-neutral-950 dark:text-neutral-50',
    inactiveText: 'text-neutral-500 dark:text-neutral-400',
    accentBar: 'bg-neutral-950 dark:bg-neutral-100',
  },
  post: {
    activeBg: 'bg-orange-100/70 dark:bg-orange-950/35',
    inactiveBg: 'bg-neutral-50 dark:bg-neutral-900',
    activeText: 'text-orange-700 dark:text-orange-400',
    inactiveText: 'text-neutral-500 dark:text-neutral-400',
    accentBar: 'bg-orange-500',
  },
};

export const HalvingCountdownSection: React.FC<HalvingCountdownSectionProps> = ({
  halvings = [],
  defaultHalvingDate,
  currentBlockHeight,
  nextHalvingBlock,
  avgBlockIntervalSec,
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [mountMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const effectiveHalvings = useMemo(() => {
    if (halvings.length > 0) return halvings;
    if (!defaultHalvingDate) return [];
    return [
      {
        epoch: 4,
        label: '4차 반감기 (기준)',
        date: defaultHalvingDate,
        daysSinceGenesis: 0,
        blockHeight: 840_000,
        rewardAfterBtc: 3.125,
        isCurrentEpoch: true,
      },
    ];
  }, [halvings, defaultHalvingDate]);

  const hasValidBlockInputs =
    Number.isFinite(currentBlockHeight) &&
    currentBlockHeight > 0 &&
    Number.isFinite(nextHalvingBlock) &&
    nextHalvingBlock > currentBlockHeight &&
    Number.isFinite(avgBlockIntervalSec) &&
    avgBlockIntervalSec > 0;

  const elapsedSecSinceMount = Math.max(0, Math.floor((nowMs - mountMs) / 1000));
  const baseRemainingBlocks = hasValidBlockInputs
    ? Math.max(0, nextHalvingBlock - currentBlockHeight)
    : 0;
  const totalHalvingRemainingMs = hasValidBlockInputs
    ? Math.max(0, (baseRemainingBlocks * avgBlockIntervalSec - elapsedSecSinceMount) * 1000)
    : 0;

  const liveNextHalvingMs = hasValidBlockInputs ? nowMs + totalHalvingRemainingMs : null;

  const cycleBounds = useMemo(
    () =>
      resolveHalvingCycleBounds({
        nowMs,
        halvings: effectiveHalvings,
        liveNextHalvingMs,
        nextHalvingBlock,
        avgBlockIntervalSec,
      }),
    [nowMs, effectiveHalvings, liveNextHalvingMs, nextHalvingBlock, avgBlockIntervalSec],
  );

  const cycleProgress = useMemo(
    () => (cycleBounds ? evaluateFourYearCycleProgress(nowMs, cycleBounds) : null),
    [nowMs, cycleBounds],
  );

  const accumEval = useMemo(
    () => (cycleBounds ? evaluateAccumulationWindow(nowMs, cycleBounds) : null),
    [nowMs, cycleBounds],
  );

  if (!hasValidBlockInputs || !cycleBounds || !cycleProgress || !accumEval) {
    return (
      <section
        id="halving-countdown"
        className="mx-auto w-full max-w-[1440px] px-5 pt-8 pb-4"
        aria-label="반감기 및 주기 데이터 오류"
      >
        <div className="border border-orange-300 dark:border-orange-800 bg-orange-50 dark:bg-orange-950/35 p-5 flex items-start gap-3 text-xs text-neutral-800 dark:text-neutral-200">
          <AlertTriangle className="h-4 w-4 text-orange-600 dark:text-orange-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-semibold text-neutral-950 dark:text-neutral-50">
              반감기 및 4년 주기 타이머 데이터 오류
            </div>
            <p className="text-neutral-600 dark:text-neutral-400">
              실제 반감기 날짜 이력 또는 실시간 블록 생성 속도 데이터가 유효하지 않아 임의의 추정 타이머를 표시하지 않습니다. 데이터를 새로고침해 주세요.
            </p>
          </div>
        </div>
      </section>
    );
  }

  const liveEstimatedBlock = Math.min(
    nextHalvingBlock,
    currentBlockHeight + Math.floor(elapsedSecSinceMount / avgBlockIntervalSec),
  );
  const liveRemainingBlocks = Math.max(0, cycleBounds.nextHalvingBlock - liveEstimatedBlock);
  const halvingRemainingMs = Math.max(0, cycleBounds.nextHalvingMs - nowMs);
  const halvingParts = splitDurationMs(halvingRemainingMs);
  const estimatedHalvingDateStr = formatUtcDate(cycleBounds.nextHalvingMs);

  const accumParts = splitDurationMs(accumEval.countdownMs);
  const isAccumActive = accumEval.status === 'active';
  const isAccumBefore = accumEval.status === 'before';

  const displayWindowStartMs =
    accumEval.status === 'ended_waiting_next'
      ? accumEval.nextWindowStartMs
      : accumEval.windowStartMs;
  const displayWindowAnchor30mMs =
    accumEval.status === 'ended_waiting_next'
      ? accumEval.nextWindowAnchor30mMs
      : accumEval.anchor30mMs;
  const displayWindowEndMs =
    accumEval.status === 'ended_waiting_next'
      ? accumEval.nextWindowEndMs
      : accumEval.windowEndMs;

  const elapsedDays = Math.floor(cycleProgress.elapsedMs / 86_400_000);
  const remainingDays = Math.max(0, Math.ceil(cycleProgress.remainingMs / 86_400_000));
  const totalCycleDays = Math.round(cycleProgress.totalCycleMs / 86_400_000);
  const elapsedMonthsText = formatCalendarMonthsElapsed(cycleBounds.currentHalvingMs, nowMs);

  return (
    <section
      id="halving-countdown"
      className="mx-auto w-full max-w-[1440px] px-5 pt-8 pb-4 space-y-4 bg-white dark:bg-neutral-950 text-neutral-950 dark:text-neutral-50 transition-colors"
      aria-label="반감기 및 4년 주기 · 적립매수 구간 타이머"
    >
      {/* Header */}
      <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-neutral-950 dark:text-neutral-50">
            반감기 카운트다운 · 4년 주기 및 적립매수 구간
          </h2>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            실제 반감기 날짜와 실시간 블록 생성 속도 기준으로 4년 주기 진행 위치와 적립매수 구간(+24~36개월)을 계산합니다.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-500 dark:text-neutral-400 font-mono-tabular">
          <span>
            기준 {cycleBounds.currentEpoch}차 반감기 {cycleBounds.currentHalvingDate}
          </span>
          <span aria-hidden="true">·</span>
          <span>실시간 블록 #{liveEstimatedBlock.toLocaleString()}</span>
        </div>
      </div>

      {/* Top Row: 1. Halving Timer + 2. Accumulation Zone Timer */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* A. Next Halving Countdown */}
        <div className="border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/50 p-5 flex flex-col justify-between space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                다음 {cycleBounds.nextEpoch}차 반감기까지
              </div>
              <div className="mt-0.5 text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                블록 #{cycleBounds.nextHalvingBlock.toLocaleString()} 도달 카운트다운
              </div>
            </div>
            <span className="font-mono-tabular text-xs font-semibold text-orange-600 dark:text-orange-500">
              실시간 추정
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2 text-center font-mono-tabular">
            <div className="border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 py-2.5">
              <div className="text-xl font-semibold text-neutral-950 dark:text-neutral-50">{halvingParts.days}</div>
              <div className="text-[10px] text-neutral-500 dark:text-neutral-400">일</div>
            </div>
            <div className="border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 py-2.5">
              <div className="text-xl font-semibold text-neutral-950 dark:text-neutral-50">{pad2(halvingParts.hours)}</div>
              <div className="text-[10px] text-neutral-500 dark:text-neutral-400">시간</div>
            </div>
            <div className="border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 py-2.5">
              <div className="text-xl font-semibold text-neutral-950 dark:text-neutral-50">
                {pad2(halvingParts.minutes)}
              </div>
              <div className="text-[10px] text-neutral-500 dark:text-neutral-400">분</div>
            </div>
            <div className="border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 py-2.5">
              <div className="text-xl font-semibold text-orange-600 dark:text-orange-500">
                {pad2(halvingParts.seconds)}
              </div>
              <div className="text-[10px] text-neutral-500 dark:text-neutral-400">초</div>
            </div>
          </div>

          <div className="space-y-1 text-xs text-neutral-500 dark:text-neutral-400 border-t border-neutral-100 dark:border-neutral-800 pt-3">
            <div className="flex items-center justify-between">
              <span>현재 블록 높이 / 잔여 블록</span>
              <span className="font-mono-tabular text-neutral-900 dark:text-neutral-100">
                #{liveEstimatedBlock.toLocaleString()} / -{liveRemainingBlocks.toLocaleString()}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>
                예상 날짜 (최근 평균 {(avgBlockIntervalSec / 60).toFixed(1)}분/블록 · 변동)
              </span>
              <span className="font-mono-tabular font-medium text-orange-600 dark:text-orange-500">{estimatedHalvingDateStr}</span>
            </div>
          </div>
        </div>

        {/* B. Accumulation Zone Timer (적립매수 구간: +24M ~ +36M, anchored at +30M) */}
        <div
          className={`relative p-5 flex flex-col justify-between space-y-4 border transition-colors duration-300 ${
            isAccumActive
              ? 'border-[#D6AD58] dark:border-[#D6AD58]/70 bg-[#FFFBEB] dark:bg-[#231A08] shadow-[0_0_20px_rgba(214,173,88,0.16)] dark:shadow-[0_0_24px_rgba(214,173,88,0.18)]'
              : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/50'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div
                className={`text-xs font-medium ${
                  isAccumActive ? 'text-[#B45309] dark:text-[#FBBF24]' : 'text-neutral-500 dark:text-neutral-400'
                }`}
              >
                적립매수 구간 (반감기 +30개월 기준 ±6개월)
              </div>
              <div className="mt-0.5 text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                {isAccumActive
                  ? '적립매수 종료까지 남은 시간'
                  : isAccumBefore
                    ? '적립매수 시작까지 남은 시간'
                    : `다음 ${cycleBounds.nextEpoch}차 반감기 적립매수 시작까지`}
              </div>
            </div>
            <span
              className={`font-mono-tabular text-xs font-semibold ${
                isAccumActive ? 'text-[#B45309] dark:text-[#FBBF24]' : 'text-neutral-500 dark:text-neutral-400'
              }`}
            >
              {isAccumActive
                ? '활성 중 · 적립매수 구간'
                : isAccumBefore
                  ? '시작 전 · 대기'
                  : '종료 후 · 다음 사이클 대기'}
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2 text-center font-mono-tabular">
            <div
              className={`border py-2.5 ${
                isAccumActive
                  ? 'border-[#D6AD58]/60 dark:border-[#D6AD58]/40 bg-white dark:bg-neutral-950/80'
                  : 'border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900'
              }`}
            >
              <div
                className={`text-xl font-semibold ${
                  isAccumActive ? 'text-[#B45309] dark:text-[#FBBF24]' : 'text-neutral-950 dark:text-neutral-50'
                }`}
              >
                {accumParts.days}
              </div>
              <div className="text-[10px] text-neutral-500 dark:text-neutral-400">일</div>
            </div>
            <div
              className={`border py-2.5 ${
                isAccumActive
                  ? 'border-[#D6AD58]/60 dark:border-[#D6AD58]/40 bg-white dark:bg-neutral-950/80'
                  : 'border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900'
              }`}
            >
              <div
                className={`text-xl font-semibold ${
                  isAccumActive ? 'text-[#B45309] dark:text-[#FBBF24]' : 'text-neutral-950 dark:text-neutral-50'
                }`}
              >
                {pad2(accumParts.hours)}
              </div>
              <div className="text-[10px] text-neutral-500 dark:text-neutral-400">시간</div>
            </div>
            <div
              className={`border py-2.5 ${
                isAccumActive
                  ? 'border-[#D6AD58]/60 dark:border-[#D6AD58]/40 bg-white dark:bg-neutral-950/80'
                  : 'border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900'
              }`}
            >
              <div
                className={`text-xl font-semibold ${
                  isAccumActive ? 'text-[#B45309] dark:text-[#FBBF24]' : 'text-neutral-950 dark:text-neutral-50'
                }`}
              >
                {pad2(accumParts.minutes)}
              </div>
              <div className="text-[10px] text-neutral-500 dark:text-neutral-400">분</div>
            </div>
            <div
              className={`border py-2.5 ${
                isAccumActive
                  ? 'border-[#D6AD58]/60 dark:border-[#D6AD58]/40 bg-white dark:bg-neutral-950/80'
                  : 'border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900'
              }`}
            >
              <div
                className={`text-xl font-semibold ${
                  isAccumActive ? 'text-[#D97706] dark:text-[#F59E0B]' : 'text-neutral-800 dark:text-neutral-200'
                }`}
              >
                {pad2(accumParts.seconds)}
              </div>
              <div className="text-[10px] text-neutral-500 dark:text-neutral-400">초</div>
            </div>
          </div>

          <div
            className={`space-y-1 text-xs border-t pt-3 ${
              isAccumActive
                ? 'border-[#D6AD58]/30 dark:border-[#D6AD58]/25 text-neutral-700 dark:text-neutral-300'
                : 'border-neutral-100 dark:border-neutral-800 text-neutral-500 dark:text-neutral-400'
            }`}
          >
            <div className="flex items-center justify-between">
              <span>
                {accumEval.status === 'ended_waiting_next'
                  ? `다음 사이클 중심 (+30M) · 현 사이클 ${formatUtcDate(accumEval.windowEndMs)} 종료`
                  : '중심 기준점 (반감기 +30개월)'}
              </span>
              <span
                className={`font-mono-tabular ${
                  isAccumActive ? 'text-[#B45309] dark:text-[#FBBF24] font-semibold' : 'text-neutral-900 dark:text-neutral-100'
                }`}
              >
                {formatUtcDate(displayWindowAnchor30mMs)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>
                {accumEval.status === 'ended_waiting_next'
                  ? `다음 적립매수 구간 (+24M ~ +36M · 12개월)`
                  : '적립매수 구간 (+24M ~ +36M · 12개월)'}
              </span>
              <span
                className={`font-mono-tabular ${
                  isAccumActive ? 'text-[#B45309] dark:text-[#FBBF24] font-semibold' : 'text-neutral-900 dark:text-neutral-100'
                }`}
              >
                {formatUtcDate(displayWindowStartMs)} ~ {formatUtcDate(displayWindowEndMs)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Row: Unified 4-Year Cycle Horizontal Progress Bar */}
      <div className="border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/50 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
              4년 주기 진행 바 ({cycleBounds.currentEpoch}차 반감기 → {cycleBounds.nextEpoch}차 반감기)
            </span>
            <span className="font-mono-tabular text-xs font-semibold text-orange-600 dark:text-orange-500">
              현재: {cycleProgress.activeStageLabel}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono-tabular text-neutral-600 dark:text-neutral-400">
            <span>
              경과 <strong className="text-neutral-950 dark:text-neutral-50">{elapsedDays.toLocaleString()}일</strong> ({elapsedMonthsText}개월 차)
            </span>
            <span className="text-neutral-300 dark:text-neutral-700" aria-hidden="true">
              ·
            </span>
            <span>
              다음 반감기까지 <strong className="text-orange-600 dark:text-orange-500">{remainingDays.toLocaleString()}일</strong> 남음
            </span>
            <span className="text-neutral-300 dark:text-neutral-700" aria-hidden="true">
              ·
            </span>
            <span>
              전체 <strong className="text-neutral-950 dark:text-neutral-50">{totalCycleDays.toLocaleString()}일</strong> 기준{' '}
              <strong className="text-neutral-950 dark:text-neutral-50">{cycleProgress.progressPct.toFixed(1)}%</strong>
            </span>
          </div>
        </div>

        {/* Horizontal Segmented Bar + Current Position Marker */}
        <div className="relative pt-6 pb-2">
          {/* Current Position Floating Marker */}
          <div
            className="pointer-events-none absolute top-0 z-20 -translate-x-1/2 flex flex-col items-center"
            style={{ left: `${cycleProgress.progressPct}%` }}
          >
            <span className="whitespace-nowrap bg-neutral-950 dark:bg-neutral-100 px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-white dark:text-neutral-950">
              현재 {cycleProgress.progressPct.toFixed(1)}%
            </span>
            <span className="h-2 w-px bg-neutral-950 dark:bg-neutral-100" />
          </div>

          {/* Segmented Bar Track */}
          <div
            className="relative flex h-11 w-full overflow-hidden border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Number(cycleProgress.progressPct.toFixed(1))}
            aria-label="비트코인 4년 반감기 주기 진행률"
          >
            {cycleProgress.segments.map((seg, idx) => {
              const tone = SEGMENT_TONES[seg.id];
              return (
                <div
                  key={seg.id}
                  style={{ width: `${seg.widthPct}%` }}
                  className={`relative flex flex-col items-center justify-center px-1.5 text-center transition-colors ${
                    idx > 0 ? 'border-l border-neutral-300 dark:border-neutral-700' : ''
                  } ${seg.isActive ? tone.activeBg : tone.inactiveBg}`}
                >
                  {seg.isActive && (
                    <span
                      aria-hidden="true"
                      className={`absolute inset-x-0 top-0 h-0.5 ${tone.accentBar}`}
                    />
                  )}
                  <span
                    className={`truncate text-[11px] font-semibold ${
                      seg.isActive ? tone.activeText : tone.inactiveText
                    }`}
                  >
                    {seg.label}
                  </span>
                  <span className="hidden sm:block truncate font-mono-tabular text-[10px] text-neutral-500 dark:text-neutral-400">
                    {seg.shortPeriod}
                  </span>
                </div>
              );
            })}

            {/* Current Vertical Position Line */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 z-10 w-0.5 -translate-x-1/2 bg-neutral-950 dark:bg-neutral-100"
              style={{ left: `${cycleProgress.progressPct}%` }}
            />
          </div>
        </div>

        {/* Segment Legend & Exact UTC Calendar Boundaries */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          {cycleProgress.segments.map((seg) => {
            const tone = SEGMENT_TONES[seg.id];
            return (
              <div
                key={seg.id}
                className={`border px-3 py-2 flex items-center justify-between gap-2 ${
                  seg.isActive
                    ? 'border-neutral-900 dark:border-neutral-200 bg-neutral-50 dark:bg-neutral-900'
                    : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950/60'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className={`h-2 w-2 shrink-0 ${tone.accentBar}`} aria-hidden="true" />
                    <span
                      className={`font-semibold ${
                        seg.isActive ? tone.activeText : 'text-neutral-700 dark:text-neutral-300'
                      }`}
                    >
                      {seg.label}
                    </span>
                    <span className="font-mono-tabular text-[11px] text-neutral-500 dark:text-neutral-400">
                      ({seg.shortPeriod})
                    </span>
                  </div>
                  <div className="mt-0.5 font-mono-tabular text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                    {formatUtcDate(seg.startMs)} ~ {formatUtcDate(seg.endMs)}
                  </div>
                </div>
                {seg.isActive && (
                  <span className={`shrink-0 font-mono-tabular text-[10px] font-semibold ${tone.activeText}`}>
                    진행 중
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
