import React, { useEffect, useState } from 'react';
import { AlertTriangle, Info, RefreshCw, SlidersHorizontal } from 'lucide-react';
import {
  ALL_INDICATOR_IDS,
  INDICATOR_DEFINITIONS,
  type DistanceMetricType,
  type HorizonKey,
  type IndicatorId,
  type MarketRegimeId,
  type MatchDetailResponse,
  type SignalAnalysisResponse,
  type SignalAnalysisRunRequest,
  type SimilarityMatch,
  type SyncStatus,
} from '../../types/signalAnalysis';
import { REGIME_ORDER, REGIME_LABELS } from '../../quant/regimeAnalyzer';
import { ThemeToggleButton } from '../layout/ThemeToggleButton';
import { SignalPriceMatchesChart } from './SignalPriceMatchesChart';
import { ForwardReturnChartsSection } from './ForwardReturnChartsSection';
import { SignalAuditTabs } from './SignalAuditTabs';

interface SignalAnalysisPageProps {
  status: SyncStatus | null;
  analysis: SignalAnalysisResponse | null;
  selectedMatchDetail: MatchDetailResponse | null;
  selectedMatchRank: number | null;
  loadingStatus: boolean;
  runningAnalysis: boolean;
  loadingMatchDetail: boolean;
  error: string | null;
  onTriggerSync: (forceFullBackfill?: boolean) => Promise<SyncStatus | null>;
  onRunAnalysis: (req: SignalAnalysisRunRequest) => Promise<SignalAnalysisResponse | null>;
  onSelectMatch: (match: SimilarityMatch | null) => Promise<void>;
}

function toUtcDatetimeLocal(ms: number): string {
  return new Date(ms).toISOString().slice(0, 16);
}

function parseUtcDatetimeLocal(val: string): number | null {
  if (!val) return null;
  const ms = Date.parse(`${val}:00.000Z`);
  return Number.isFinite(ms) ? ms : null;
}

export const SignalAnalysisPage: React.FC<SignalAnalysisPageProps> = ({
  status,
  analysis,
  selectedMatchDetail,
  selectedMatchRank,
  loadingStatus,
  runningAnalysis,
  loadingMatchDetail,
  error,
  onTriggerSync,
  onRunAnalysis,
  onSelectMatch,
}) => {
  const [targetInputStr, setTargetInputStr] = useState<string>('');
  const [useLatestTarget, setUseLatestTarget] = useState<boolean>(true);
  const [distanceMetric, setDistanceMetric] = useState<DistanceMetricType>('mahalanobis');
  const [thresholdInput, setThresholdInput] = useState<string>('');
  const [minGapHours, setMinGapHours] = useState<number>(24);
  const [regimeFilter, setRegimeFilter] = useState<MarketRegimeId | 'all'>('all');
  const [selectedIndicators, setSelectedIndicators] = useState<IndicatorId[]>([]);
  const [ablationHorizon, setAblationHorizon] = useState<HorizonKey>('24h');
  const [showIndicatorPicker, setShowIndicatorPicker] = useState<boolean>(false);
  const [showProvenance, setShowProvenance] = useState<boolean>(false);

  // Sync local controls when initial/latest analysis arrives
  useEffect(() => {
    if (!analysis) return;
    setTargetInputStr(toUtcDatetimeLocal(analysis.request.targetTimestampMs));
    setDistanceMetric(analysis.request.distanceMetric);
    setThresholdInput(analysis.request.threshold.toFixed(2));
    setMinGapHours(analysis.request.minGapHours);
    setRegimeFilter(analysis.request.regimeFilter);
    setSelectedIndicators(analysis.request.selectedIndicators);
    setAblationHorizon(analysis.request.ablationHorizon);
  }, [analysis]);

  const handleRun = (overrideThreshold?: number, overrideLatest?: boolean) => {
    const latestFlag = overrideLatest ?? useLatestTarget;
    const parsedTarget = latestFlag ? null : parseUtcDatetimeLocal(targetInputStr);
    const parsedThr =
      overrideThreshold !== undefined
        ? overrideThreshold
        : Number.parseFloat(thresholdInput);

    void onRunAnalysis({
      targetTimestampMs: parsedTarget,
      distanceMetric,
      threshold: Number.isFinite(parsedThr) && parsedThr > 0 ? parsedThr : undefined,
      minGapHours,
      regimeFilter,
      selectedIndicators: selectedIndicators.length > 0 ? selectedIndicators : undefined,
      ablationHorizon,
      includeAblation: true,
    });
  };

  const handleToggleIndicator = (id: IndicatorId) => {
    setSelectedIndicators((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 1) return prev;
        return prev.filter((item) => item !== id);
      }
      return [...prev, id];
    });
  };

  // Case 1: Initial loading
  if (loadingStatus && !status) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-white dark:bg-neutral-950 px-5 py-24 text-center space-y-3">
        <RefreshCw className="h-6 w-6 text-orange-600 animate-spin" />
        <div className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
          Binance USDⓈ-M Futures 4년 5분봉 데이터 상태를 확인하는 중입니다
        </div>
      </div>
    );
  }

  // Case 2: Syncing / Insufficient Data -> strictly refuse synthetic fallback
  if (!status || !status.hasSufficientData) {
    const isError = status?.phase === 'error';
    const pct = status?.progressPercent ?? 0;

    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-white dark:bg-neutral-950 px-5 py-20 text-center space-y-5">
        {isError ? (
          <AlertTriangle className="h-7 w-7 text-rose-600 dark:text-rose-400" />
        ) : (
          <RefreshCw className="h-7 w-7 text-orange-600 animate-spin" />
        )}
        <div className="space-y-1.5 max-w-lg">
          <h2 className="font-display text-base font-semibold text-neutral-950 dark:text-neutral-50">
            {isError
              ? 'Binance 4년 5분봉 데이터 수집 중단'
              : 'Binance USDⓈ-M Futures 4년 5분봉 과거 데이터를 수집하고 있습니다'}
          </h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
            {isError
              ? status?.lastError ?? error ?? 'API 호출 중 오류가 발생했습니다.'
              : '최근 4년간의 BTCUSDT 5분봉(~420,480봉)을 검증된 원시 OHLCV 바이너리로 구축 중입니다. 불완전한 데이터로는 유사도 통계 분석을 실행하지 않습니다.'}
          </p>
        </div>

        {status && (
          <div className="w-full max-w-md rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between font-mono-tabular">
              <span className="text-neutral-500 dark:text-neutral-400">진행률 ({status.phase})</span>
              <span className="text-orange-600 dark:text-orange-500 font-semibold">{pct.toFixed(1)}%</span>
            </div>
            <div className="h-2 w-full rounded bg-neutral-200 dark:bg-neutral-800 overflow-hidden">
              <div
                className="h-full bg-orange-600 transition-all duration-300"
                style={{ width: `${Math.min(100, Math.max(2, pct))}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono-tabular text-neutral-500 dark:text-neutral-400">
              <span>
                저장 봉수: {status.storedBars.toLocaleString()} / {status.targetMinBars.toLocaleString()}
              </span>
              <span>
                페이지: {status.completedPages} / {status.totalPages || '—'}
              </span>
            </div>
          </div>
        )}

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => void onTriggerSync(false)}
            className="inline-flex items-center gap-1.5 rounded border border-neutral-900 dark:border-neutral-100 bg-neutral-950 dark:bg-neutral-100 px-3.5 py-2 text-xs font-medium text-white dark:text-neutral-950 hover:bg-neutral-800 dark:hover:bg-neutral-200 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>동기화 재개</span>
          </button>
        </div>
      </div>
    );
  }

  const integrity = status.integrity;
  const isSyncing =
    status.phase === 'backfilling' ||
    status.phase === 'repairing_gaps' ||
    status.phase === 'updating_incremental';

  return (
    <div className="flex-1 flex flex-col bg-white dark:bg-neutral-950 text-neutral-950 dark:text-neutral-50 transition-colors">
      {/* Compact Header Bar */}
      <div className="border-b border-neutral-200 dark:border-neutral-800 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="font-display text-lg font-bold tracking-tight text-neutral-950 dark:text-neutral-50">
            시그널 유사도
          </h1>
          <span className="text-xs font-mono-tabular text-neutral-500 dark:text-neutral-400">
            {status.exchange} {status.symbol} ({status.interval})
          </span>
          <span className="text-xs font-mono-tabular text-neutral-400 dark:text-neutral-500">
            마감 5분봉 {integrity.totalStoredBars.toLocaleString()}개
          </span>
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
            disabled={isSyncing}
            onClick={() => void onTriggerSync(false)}
            className="inline-flex items-center gap-1.5 rounded border border-neutral-900 dark:border-neutral-100 bg-neutral-950 dark:bg-neutral-100 px-3 py-1.5 text-xs font-medium text-white dark:text-neutral-950 hover:bg-neutral-800 dark:hover:bg-neutral-200 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? '증분 동기화 중...' : '최신 봉 증분 업데이트'}</span>
          </button>

          <ThemeToggleButton />

          {showProvenance && (
            <div className="absolute right-0 top-full mt-2 z-30 w-80 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-3.5 shadow-lg text-xs space-y-2">
              <div className="font-semibold text-neutral-950 dark:text-neutral-50 border-b border-neutral-100 dark:border-neutral-800 pb-1.5">
                {status.exchange} {status.symbol} ({status.interval})
              </div>
              <div className="space-y-1 text-[11px] text-neutral-600 dark:text-neutral-400 font-mono-tabular">
                <div>
                  <strong className="font-sans text-neutral-900 dark:text-neutral-100">저장 봉수:</strong>{' '}
                  {integrity.totalStoredBars.toLocaleString()}봉 (결측 {integrity.missingBarsTotal} · 중복제거{' '}
                  {integrity.duplicateRowsRemoved})
                </div>
                {integrity.startTimestampMs && integrity.endTimestampMs && (
                  <div>
                    <strong className="font-sans text-neutral-900 dark:text-neutral-100">기간 (UTC):</strong>{' '}
                    {new Date(integrity.startTimestampMs).toISOString().slice(0, 10)} ~{' '}
                    {new Date(integrity.endTimestampMs).toISOString().slice(0, 16).replace('T', ' ')}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Analysis Control Bar */}
      <section
        id="signal-controls"
        className="border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/70 px-5 py-4"
      >
        <div className="mx-auto max-w-[1440px] space-y-3">
          <div className="flex flex-wrap items-end gap-3">
            {/* Target Timestamp */}
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                기준 시점 (UTC 5분봉)
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="datetime-local"
                  value={targetInputStr}
                  min={analysis ? toUtcDatetimeLocal(analysis.dataSpan.availableTargetsMinMs) : undefined}
                  max={analysis ? toUtcDatetimeLocal(analysis.dataSpan.availableTargetsMaxMs) : undefined}
                  onChange={(e) => {
                    setUseLatestTarget(false);
                    setTargetInputStr(e.target.value);
                  }}
                  className="rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-1.5 text-xs font-mono-tabular text-neutral-950 dark:text-neutral-50 dark:[color-scheme:dark] focus:border-orange-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    setUseLatestTarget(true);
                    if (analysis) {
                      setTargetInputStr(toUtcDatetimeLocal(analysis.dataSpan.availableTargetsMaxMs));
                    }
                    handleRun(undefined, true);
                  }}
                  className={`px-2.5 py-1.5 rounded border text-xs whitespace-nowrap cursor-pointer transition-colors ${
                    useLatestTarget
                      ? 'border-neutral-900 dark:border-neutral-100 bg-neutral-950 dark:bg-neutral-100 text-white dark:text-neutral-950 font-medium'
                      : 'border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-900'
                  }`}
                >
                  최신 마감봉
                </button>
              </div>
            </div>

            {/* Distance Metric */}
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">거리 척도</label>
              <select
                value={distanceMetric}
                onChange={(e) => setDistanceMetric(e.target.value as DistanceMetricType)}
                className="rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-1.5 text-xs text-neutral-950 dark:text-neutral-50 dark:[color-scheme:dark] focus:border-orange-500 focus:outline-none"
              >
                <option value="mahalanobis">마할라노비스 거리 (공분산 보정)</option>
                <option value="euclidean">표준화 유클리드 거리</option>
              </select>
            </div>

            {/* Threshold */}
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                유사도 거리 임계값 (Threshold)
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  step="0.05"
                  min="0.1"
                  max="10"
                  value={thresholdInput}
                  onChange={(e) => setThresholdInput(e.target.value)}
                  className="w-20 rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-1.5 text-xs font-mono-tabular text-neutral-950 dark:text-neutral-50 dark:[color-scheme:dark] focus:border-orange-500 focus:outline-none"
                />
                {analysis && (
                  <div className="flex items-center gap-1 text-[11px] font-mono-tabular">
                    <button
                      type="button"
                      onClick={() => {
                        const v = analysis.thresholdGuidance.recommendedLow;
                        setThresholdInput(v.toFixed(2));
                        handleRun(v);
                      }}
                      className="px-2 py-1 rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-neutral-700 dark:text-neutral-300 hover:border-neutral-400 dark:hover:border-neutral-500 cursor-pointer"
                      title="상위 ~0.15% 근접 매치"
                    >
                      엄격 ({analysis.thresholdGuidance.recommendedLow.toFixed(2)})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const v = analysis.thresholdGuidance.recommendedMid;
                        setThresholdInput(v.toFixed(2));
                        handleRun(v);
                      }}
                      className="px-2 py-1 rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-neutral-700 dark:text-neutral-300 hover:border-neutral-400 dark:hover:border-neutral-500 cursor-pointer"
                      title="상위 ~0.5% 근접 매치"
                    >
                      권장 ({analysis.thresholdGuidance.recommendedMid.toFixed(2)})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const v = analysis.thresholdGuidance.recommendedHigh;
                        setThresholdInput(v.toFixed(2));
                        handleRun(v);
                      }}
                      className="px-2 py-1 rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-neutral-700 dark:text-neutral-300 hover:border-neutral-400 dark:hover:border-neutral-500 cursor-pointer"
                      title="상위 ~1.5% 근접 매치"
                    >
                      확장 ({analysis.thresholdGuidance.recommendedHigh.toFixed(2)})
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Min Gap Hours */}
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">중복 제거 최소 간격</label>
              <select
                value={minGapHours}
                onChange={(e) => setMinGapHours(Number(e.target.value))}
                className="rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-1.5 text-xs font-mono-tabular text-neutral-950 dark:text-neutral-50 dark:[color-scheme:dark] focus:border-orange-500 focus:outline-none"
              >
                <option value={12}>12시간 (144봉)</option>
                <option value={24}>24시간 (288봉 · 기본)</option>
                <option value={48}>48시간 (576봉)</option>
                <option value={72}>72시간 (864봉)</option>
              </select>
            </div>

            {/* Market Regime Filter */}
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">시장 체제 필터</label>
              <select
                value={regimeFilter}
                onChange={(e) => setRegimeFilter(e.target.value as MarketRegimeId | 'all')}
                className="rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-1.5 text-xs text-neutral-950 dark:text-neutral-50 dark:[color-scheme:dark] focus:border-orange-500 focus:outline-none"
              >
                <option value="all">전체 시장</option>
                {REGIME_ORDER.map((id) => (
                  <option key={id} value={id}>
                    {REGIME_LABELS[id].koreanLabel}
                  </option>
                ))}
              </select>
            </div>

            {/* Ablation Horizon */}
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">비교/Ablation 시계</label>
              <select
                value={ablationHorizon}
                onChange={(e) => setAblationHorizon(e.target.value as HorizonKey)}
                className="rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-1.5 text-xs font-mono-tabular text-neutral-950 dark:text-neutral-50 dark:[color-scheme:dark] focus:border-orange-500 focus:outline-none"
              >
                {(['30m', '1h', '3h', '6h', '12h', '24h'] as HorizonKey[]).map((hk) => (
                  <option key={hk} value={hk}>
                    {hk}
                  </option>
                ))}
              </select>
            </div>

            {/* Indicator Subset Picker Toggle & Run CTA */}
            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={() => setShowIndicatorPicker((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-1.5 text-xs text-neutral-700 dark:text-neutral-200 hover:border-neutral-400 dark:hover:border-neutral-500 cursor-pointer whitespace-nowrap"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-neutral-500 dark:text-neutral-400" />
                <span>지표 축 ({selectedIndicators.length}/8)</span>
              </button>

              <button
                type="button"
                disabled={runningAnalysis}
                onClick={() => handleRun()}
                className="inline-flex items-center gap-1.5 rounded bg-orange-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-orange-500 disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${runningAnalysis ? 'animate-spin' : ''}`} />
                <span>{runningAnalysis ? '연산 중...' : '유사 구간 분석 실행'}</span>
              </button>
            </div>
          </div>

          {/* Collapsible Indicator Picker */}
          {showIndicatorPicker && (
            <div className="rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                {ALL_INDICATOR_IDS.map((id) => {
                  const active = selectedIndicators.includes(id);
                  const excludedByIndep = analysis?.independence.excludedIndicatorIds.includes(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => handleToggleIndicator(id)}
                      className={`px-2.5 py-1 rounded border transition-colors cursor-pointer ${
                        active
                          ? 'border-orange-500 bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 font-medium'
                          : 'border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
                      }`}
                    >
                      {INDICATOR_DEFINITIONS[id].shortLabel}
                      {excludedByIndep && <span className="ml-1 text-[10px] text-orange-600 dark:text-orange-400">(중복)</span>}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-2 text-[11px]">
                {analysis && (
                  <button
                    type="button"
                    onClick={() => setSelectedIndicators(analysis.independence.activeIndicatorIds)}
                    className="text-orange-600 dark:text-orange-500 hover:underline cursor-pointer"
                  >
                    독립 {analysis.independence.activeIndicatorIds.length}개 선택
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedIndicators([...ALL_INDICATOR_IDS])}
                  className="text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:underline cursor-pointer"
                >
                  전체 8개 선택
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs text-rose-700 dark:text-rose-200">
              {error}
            </div>
          )}

          {analysis?.thresholdGuidance.warningMessage && (
            <div className="rounded border border-orange-200 dark:border-orange-800 bg-orange-50 dark:bg-orange-950/40 px-3 py-2 text-xs text-orange-800 dark:text-orange-200">
              {analysis.thresholdGuidance.warningMessage}
            </div>
          )}
        </div>
      </section>

      {/* Main Content once analysis is computed */}
      {!analysis ? (
        <div className="flex-1 flex flex-col items-center justify-center py-20 px-5 text-center space-y-3">
          <RefreshCw className="h-6 w-6 text-orange-600 animate-spin" />
          <div className="text-sm text-neutral-700 dark:text-neutral-300">
            4년 5분봉 지표 계산 및 유사도 통계 엔진을 초기화하는 중입니다...
          </div>
        </div>
      ) : (
        <>
          {/* Section B: Target Candle State & 8 Technical Indicators */}
          <section
            id="signal-indicators"
            className="mx-auto w-full max-w-[1440px] px-5 py-6 border-b border-neutral-200 dark:border-neutral-800 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="font-display text-base font-bold text-neutral-950 dark:text-neutral-50">
                    기준 시점 시장 상태 및 8대 기술적 시그널
                  </h2>
                  <span className="text-xs font-medium text-orange-600 dark:text-orange-500">
                    · {analysis.targetState.regimeLabel}
                  </span>
                </div>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 font-mono-tabular mt-0.5">
                  대상 5분봉: {new Date(analysis.targetState.openTimeMs).toISOString().replace('T', ' ').slice(0, 16)} UTC ·
                  종가 ${analysis.targetState.close.toLocaleString(undefined, { maximumFractionDigits: 1 })} ·
                  거래량 {analysis.targetState.volume.toFixed(1)} BTC
                </p>
              </div>

              {/* Compact Key KPI Strip */}
              <div className="flex flex-wrap items-center gap-6 text-xs">
                <div>
                  <div className="text-[11px] text-neutral-500 dark:text-neutral-400">원시 후보 → 독립 매치</div>
                  <div className="font-mono-tabular text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                    {analysis.clustering.rawCandidatesCount.toLocaleString()} →{' '}
                    <span className="text-orange-600 dark:text-orange-500">{analysis.clustering.acceptedCount.toLocaleString()}건</span>
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-neutral-500 dark:text-neutral-400">적용 척도 · 임계값</div>
                  <div className="font-mono-tabular text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                    {analysis.request.distanceMetric === 'mahalanobis' ? 'Mahalanobis' : 'Euclidean'} ≤{' '}
                    {analysis.request.threshold.toFixed(2)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-neutral-500 dark:text-neutral-400">24h 기대수익 / 승률</div>
                  {(() => {
                    const h24 = analysis.horizonStats.find((h) => h.horizon === '24h');
                    return (
                      <div className="font-mono-tabular text-sm font-semibold">
                        <span
                          className={
                            h24?.meanReturnPct === null || h24?.meanReturnPct === undefined
                              ? 'text-neutral-400 dark:text-neutral-500'
                              : h24.meanReturnPct >= 0
                                ? 'text-orange-600 dark:text-orange-500'
                                : 'text-neutral-950 dark:text-neutral-100'
                          }
                        >
                          {h24?.meanReturnPct !== null && h24?.meanReturnPct !== undefined
                            ? `${h24.meanReturnPct >= 0 ? '+' : ''}${h24.meanReturnPct.toFixed(3)}%`
                            : 'N/A'}
                        </span>
                        <span className="text-neutral-300 dark:text-neutral-700"> / </span>
                        <span className="text-neutral-900 dark:text-neutral-100">
                          {h24?.winRatePct !== null && h24?.winRatePct !== undefined
                            ? `${h24.winRatePct.toFixed(1)}%`
                            : 'N/A'}
                        </span>
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>

            {/* 8 Indicator Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {analysis.targetState.indicators.map((snap) => {
                const def = INDICATOR_DEFINITIONS[snap.id];
                const isSelectedAxis = analysis.request.selectedIndicators.includes(snap.id);
                const isExcludedRedundant = analysis.independence.excludedIndicatorIds.includes(snap.id);

                return (
                  <div
                    key={snap.id}
                    className={`rounded border p-3.5 transition-colors ${
                      isSelectedAxis
                        ? 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/60'
                        : 'border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/30 opacity-75'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-neutral-950 dark:text-neutral-50">{def.shortLabel}</div>
                        <div className="text-[11px] text-neutral-500 dark:text-neutral-400">{def.koreanName}</div>
                      </div>
                      <span
                        className={`text-[10px] font-medium ${
                          isSelectedAxis
                            ? 'text-orange-600 dark:text-orange-500'
                            : isExcludedRedundant
                              ? 'text-neutral-600 dark:text-neutral-400'
                              : 'text-neutral-400 dark:text-neutral-500'
                        }`}
                      >
                        {isSelectedAxis ? '벡터 포함' : isExcludedRedundant ? '중복 제외' : '비활성'}
                      </span>
                    </div>

                    <div className="mt-2.5 flex items-baseline justify-between font-mono-tabular">
                      <span className="text-lg font-semibold text-neutral-950 dark:text-neutral-50">
                        {snap.rawValue === null ? 'N/A' : snap.rawValue.toFixed(3)}
                      </span>
                      <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                        Z {snap.normalizedValue === null ? 'N/A' : `${snap.normalizedValue >= 0 ? '+' : ''}${snap.normalizedValue.toFixed(2)}σ`}
                      </span>
                    </div>

                    {/* Causal percentile bar */}
                    <div className="mt-2 space-y-1">
                      <div className="h-1 w-full rounded bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
                        <div
                          className="h-full bg-orange-600"
                          style={{ width: `${Math.max(2, snap.percentileRank ?? 0)}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-neutral-500 dark:text-neutral-400 font-mono-tabular">
                        <span>인과적 백분위</span>
                        <span>
                          {snap.percentileRank === null ? 'N/A' : `${snap.percentileRank.toFixed(1)}%`}
                        </span>
                      </div>
                    </div>

                    <div className="mt-2 pt-2 border-t border-neutral-100 dark:border-neutral-800 text-[10px] text-neutral-500 dark:text-neutral-400 truncate" title={def.formulaSummary}>
                      {def.formulaSummary}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Section C: 4-Year BTC Price & Match Map + Detail Trajectory */}
          <SignalPriceMatchesChart
            overviewSeries={analysis.priceOverviewSeries}
            matches={analysis.matches}
            targetTimestampMs={analysis.targetState.openTimeMs}
            targetClose={analysis.targetState.close}
            selectedMatchRank={selectedMatchRank}
            selectedMatchDetail={selectedMatchDetail}
            loadingMatchDetail={loadingMatchDetail}
            onSelectMatch={(m) => void onSelectMatch(m)}
          />

          {/* Section D: Forward Return Statistics Table & 4 SVG Charts */}
          <ForwardReturnChartsSection horizonStats={analysis.horizonStats} />

          {/* Section E: Tabbed Deep Quantitative Audits */}
          <SignalAuditTabs
            analysis={analysis}
            selectedMatchRank={selectedMatchRank}
            onSelectMatch={(m) => void onSelectMatch(m)}
          />
        </>
      )}
    </div>
  );
};
