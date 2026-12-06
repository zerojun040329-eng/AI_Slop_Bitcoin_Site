import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Info,
  RefreshCw,
} from 'lucide-react';
import type {
  DatCompanySummary,
  DatDashboardResponse,
  DatTimeframeId,
} from '../../types/dat';
import {
  DatAssetVsLiabilityChart,
  DatBtcVsStockChart,
  DatCapitalRaiseChart,
  DatDilutionVsBtcChart,
  DatFlowVsPriceChart,
  DatHoldingsTrendChart,
  DatMnavCompareChart,
  DatMnavHistoryChart,
  DatNetFlowChart,
  DatRegimePremiumChart,
  DatShareBreakdownChart,
  DatStressTestChart,
  formatBtc,
  formatMultiple,
  formatPct,
  formatUsdCompact,
  formatUsdExact,
} from './DatCharts';
import { DatCompanyDetailModal } from './DatCompanyDetailModal';
import { ThemeToggleButton } from '../layout/ThemeToggleButton';

interface DatPageProps {
  data: DatDashboardResponse | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  onRefresh: () => void;
}

type DatSectionTab = 'all' | 'overview' | 'comparison' | 'valuation' | 'capital' | 'efficiency';
type SortKey =
  | 'btcHoldings'
  | 'btcValuationUsd'
  | 'avgEntryPriceUsd'
  | 'unrealizedPnlUsd'
  | 'marketCapUsd'
  | 'basicMnav'
  | 'adjustedMnav'
  | 'btcYieldPct'
  | 'debtAndPreferredUsd';

const SECTION_TABS: ReadonlyArray<{ id: DatSectionTab; label: string }> = [
  { id: 'all', label: '전체' },
  { id: 'overview', label: '시장 개요' },
  { id: 'comparison', label: '기업 비교' },
  { id: 'valuation', label: '가치평가' },
  { id: 'capital', label: '자본 · 위험' },
  { id: 'efficiency', label: '축적 효율' },
];

const TIMEFRAMES: readonly DatTimeframeId[] = ['3M', '6M', '1Y', 'ALL'];

function filterByTimeframe<T extends { date: string }>(
  series: T[],
  tf: DatTimeframeId,
): T[] {
  if (tf === 'ALL' || series.length === 0) return series;
  const days = tf === '3M' ? 92 : tf === '6M' ? 184 : 366;
  const cutoffMs = Date.now() - days * 86_400_000;
  const cutoffIso = new Date(cutoffMs).toISOString().slice(0, 10);
  const filtered = series.filter((d) => d.date >= cutoffIso);
  return filtered.length >= 2 ? filtered : series;
}

export const DatPage: React.FC<DatPageProps> = ({
  data,
  loading,
  refreshing,
  error,
  onRefresh,
}) => {
  const [sectionTab, setSectionTab] = useState<DatSectionTab>('all');
  const [timeframe, setTimeframe] = useState<DatTimeframeId>('1Y');
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>('mstr');
  const [detailCompanyId, setDetailCompanyId] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>('btcHoldings');
  const [sortAsc, setSortAsc] = useState<boolean>(false);
  const [showProvenance, setShowProvenance] = useState<boolean>(false);

  const companies = data?.companies ?? [];

  const activeCompany = useMemo(() => {
    if (companies.length === 0) return null;
    return companies.find((c) => c.id === selectedCompanyId) ?? companies[0];
  }, [companies, selectedCompanyId]);

  const activeDetail = useMemo(() => {
    if (!data || !activeCompany) return null;
    return data.detailsById[activeCompany.id] ?? null;
  }, [data, activeCompany]);

  const sortedCompanies = useMemo(() => {
    const copy = [...companies];
    copy.sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (av === null && bv === null) return 0;
      if (av === null) return 1;
      if (bv === null) return -1;
      return sortAsc ? av - bv : bv - av;
    });
    return copy;
  }, [companies, sortKey, sortAsc]);

  const filteredDailySeries = useMemo(() => {
    if (!activeDetail) return [];
    return filterByTimeframe(activeDetail.dailySeries, timeframe);
  }, [activeDetail, timeframe]);

  const detailTargetCompany = useMemo(
    () => companies.find((c) => c.id === detailCompanyId) ?? null,
    [companies, detailCompanyId],
  );

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center px-5 py-24 text-center space-y-3 bg-white dark:bg-neutral-950">
        <RefreshCw className="h-6 w-6 text-orange-600 animate-spin" />
        <div className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
          DAT 기업 보유량 · SEC 공시 · 주가 데이터를 조회하는 중입니다
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center px-5 py-24 text-center space-y-4 bg-white dark:bg-neutral-950">
        <AlertTriangle className="h-7 w-7 text-orange-600" />
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-neutral-950 dark:text-neutral-50">DAT 데이터 조회 실패</h2>
          <p className="text-xs text-neutral-600 dark:text-neutral-400 max-w-md font-mono-tabular">
            {error ?? '외부 공시 및 시세 API 응답을 수신하지 못했습니다.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex items-center gap-1.5 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-3.5 py-2 text-xs font-medium text-neutral-900 dark:text-neutral-100 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>다시 시도</span>
        </button>
      </div>
    );
  }

  const mo = data.marketOverview;
  const showSection = (id: Exclude<DatSectionTab, 'all'>) =>
    sectionTab === 'all' || sectionTab === id;

  return (
    <div className="flex-1 bg-white dark:bg-neutral-950 text-neutral-950 dark:text-neutral-50">
      {/* Compact Header Bar */}
      <div className="border-b border-neutral-200 dark:border-neutral-800 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="font-display text-lg font-bold tracking-tight text-neutral-950 dark:text-neutral-50">
            DAT 분석
          </h1>
          <span className="text-xs font-mono-tabular text-neutral-600 dark:text-neutral-400">
            BTC {formatUsdExact(data.btcSpotUsd)}
          </span>
          {data.jpyPerUsd !== null && (
            <span className="text-xs font-mono-tabular text-neutral-500 dark:text-neutral-400">
              USD/JPY {data.jpyPerUsd.toFixed(2)}
            </span>
          )}
          <span className="text-xs font-mono-tabular text-neutral-400 dark:text-neutral-500">
            {data.fetchedAt.replace('T', ' ').slice(0, 16)} UTC
          </span>
        </div>

        <div className="flex items-center gap-2 relative">
          <button
            type="button"
            onClick={() => setShowProvenance((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-2.5 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
          >
            <Info className="h-3.5 w-3.5 text-neutral-500 dark:text-neutral-400" />
            <span>데이터 출처</span>
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded border border-neutral-900 dark:border-neutral-200 bg-neutral-950 dark:bg-neutral-100 px-3 py-1.5 text-xs font-medium text-white dark:text-neutral-950 hover:bg-neutral-800 dark:hover:bg-neutral-200 disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>새로고침</span>
          </button>

          <ThemeToggleButton />

          {showProvenance && (
            <div className="absolute right-0 top-full mt-2 z-30 w-80 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-3.5 shadow-lg text-xs space-y-2">
              <div className="font-semibold text-neutral-950 dark:text-neutral-50 border-b border-neutral-100 dark:border-neutral-800 pb-1.5">
                실시간 연동 소스
              </div>
              {data.provenance.map((p) => (
                <div key={p.name} className="space-y-0.5">
                  <div className="flex items-center justify-between font-medium text-neutral-900 dark:text-neutral-100">
                    <span>{p.name}</span>
                    <span
                      className={`font-mono-tabular text-[11px] ${
                        p.status === 'ok' ? 'text-orange-600 dark:text-orange-500' : 'text-neutral-500 dark:text-neutral-400'
                      }`}
                    >
                      {p.status}
                    </span>
                  </div>
                  <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    {p.cadence} · {p.note}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Section Navigation Bar */}
      <div className="border-b border-neutral-200 dark:border-neutral-800 px-5 py-2 flex flex-wrap items-center justify-between gap-2 bg-neutral-50/60 dark:bg-neutral-900/50">
        <div className="flex flex-wrap items-center gap-1">
          {SECTION_TABS.map((tab) => {
            const active = sectionTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSectionTab(tab.id)}
                className={`rounded px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-neutral-950 dark:bg-neutral-100 text-white dark:text-neutral-950'
                    : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200/60 dark:hover:bg-neutral-800 hover:text-neutral-950 dark:hover:text-neutral-50'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Company Selector for Valuation & Capital Detail Charts */}
        <div className="flex items-center gap-1.5">
          {companies.map((c) => {
            const selected = activeCompany?.id === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCompanyId(c.id)}
                className={`rounded border px-2.5 py-1 text-xs font-mono-tabular transition-colors cursor-pointer ${
                  selected
                    ? 'border-orange-600 dark:border-orange-500 bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-400 font-semibold'
                    : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400 hover:border-neutral-400 dark:hover:border-neutral-600'
                }`}
              >
                {c.ticker}
              </button>
            );
          })}
        </div>
      </div>

      <div className="p-5 space-y-8 max-w-[1440px] mx-auto">
        {/* 4-1. 시장 개요 */}
        {showSection('overview') && (
          <section className="space-y-4">
            <div className="flex items-baseline justify-between border-b border-neutral-200 dark:border-neutral-800 pb-2">
              <h2 className="font-display text-sm font-bold text-neutral-950 dark:text-neutral-50">시장 개요</h2>
              <span className="text-xs font-mono-tabular text-neutral-500 dark:text-neutral-400">
                글로벌 상장사 {mo.globalCorporateCompanyCount ?? 'N/A'}개사 · 핵심 추적{' '}
                {mo.focusGroupCompanyCount}개사
              </span>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-4">
                <div className="text-xs text-neutral-500 dark:text-neutral-400">추적 기업 총 BTC 보유량</div>
                <div className="mt-1.5 font-mono-tabular text-xl font-bold text-orange-600 dark:text-orange-500">
                  {formatBtc(mo.focusGroupBtcTotal)}
                </div>
                <div className="mt-1 text-xs font-mono-tabular text-neutral-500 dark:text-neutral-400">
                  글로벌 전체 {formatBtc(mo.globalCorporateBtcTotal)}
                </div>
              </div>

              <div className="rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-4">
                <div className="text-xs text-neutral-500 dark:text-neutral-400">추적 기업 BTC 평가액</div>
                <div className="mt-1.5 font-mono-tabular text-xl font-bold text-neutral-950 dark:text-neutral-50">
                  {formatUsdCompact(mo.focusGroupBtcValueUsd)}
                </div>
                <div className="mt-1 text-xs font-mono-tabular text-neutral-500 dark:text-neutral-400">
                  글로벌 전체 {formatUsdCompact(mo.globalCorporateBtcValueUsd)}
                </div>
              </div>

              <div className="rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-4">
                <div className="text-xs text-neutral-500 dark:text-neutral-400">분석 대상 기업 수</div>
                <div className="mt-1.5 font-mono-tabular text-xl font-bold text-neutral-950 dark:text-neutral-50">
                  {mo.focusGroupCompanyCount}개사
                </div>
                <div className="mt-1 text-xs font-mono-tabular text-neutral-500 dark:text-neutral-400">
                  21M 공급 비중{' '}
                  {((mo.focusGroupBtcTotal / 21_000_000) * 100).toFixed(2)}%
                </div>
              </div>

              <div className="rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-4">
                <div className="text-xs text-neutral-500 dark:text-neutral-400">직전 분기 이후 순매수</div>
                <div className="mt-1.5 font-mono-tabular text-xl font-bold text-orange-600 dark:text-orange-500">
                  {mo.focusGroupRecentNetBuyBtc !== null
                    ? `${mo.focusGroupRecentNetBuyBtc >= 0 ? '+' : ''}${formatBtc(
                        mo.focusGroupRecentNetBuyBtc,
                      )}`
                    : 'N/A'}
                </div>
                <div className="mt-1 text-xs font-mono-tabular text-neutral-500 dark:text-neutral-400">
                  SEC 공시 대비 실시간 증가분
                </div>
              </div>
            </div>

            {/* 4 Overview Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-neutral-950 dark:text-neutral-50">전체 BTC 보유량 변화</span>
                  <span className="font-mono-tabular text-neutral-500 dark:text-neutral-400">SEC 공시 분기 합산</span>
                </div>
                <DatHoldingsTrendChart series={mo.aggregateQuarterlySeries} />
              </div>

              <div className="rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-neutral-950 dark:text-neutral-50">기업별 보유량 비중</span>
                  <span className="font-mono-tabular text-neutral-500 dark:text-neutral-400">상위 상장사 기준</span>
                </div>
                <DatShareBreakdownChart companies={companies} topHolders={mo.topHolders} />
              </div>

              <div className="rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-neutral-950 dark:text-neutral-50">기간별 순매수 · 순매도 추이</span>
                  <span className="font-mono-tabular text-neutral-500 dark:text-neutral-400">분기 증감 (BTC)</span>
                </div>
                <DatNetFlowChart series={mo.aggregateQuarterlySeries} />
              </div>

              <div className="rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-neutral-950 dark:text-neutral-50">매입 변화 vs BTC 가격</span>
                  <span className="font-mono-tabular text-neutral-500 dark:text-neutral-400">순매수(주황) · BTC(검정)</span>
                </div>
                <DatFlowVsPriceChart series={mo.aggregateQuarterlySeries} />
              </div>
            </div>
          </section>
        )}

        {/* 4-2. 기업 비교 */}
        {showSection('comparison') && (
          <section className="space-y-3">
            <div className="flex items-baseline justify-between border-b border-neutral-200 dark:border-neutral-800 pb-2">
              <h2 className="font-display text-sm font-bold text-neutral-950 dark:text-neutral-50">기업 비교</h2>
              <span className="text-xs text-neutral-500 dark:text-neutral-400">행 클릭 시 상세 공시 및 재무 내역 표시</span>
            </div>

            <div className="overflow-x-auto rounded border border-neutral-200 dark:border-neutral-800">
              <table className="w-full text-xs whitespace-nowrap">
                <thead className="bg-neutral-50 dark:bg-neutral-900/80 border-b border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400">
                  <tr>
                    <th className="px-3 py-2.5 text-left font-semibold">기업</th>
                    {(
                      [
                        ['btcHoldings', 'BTC 보유량'],
                        ['btcValuationUsd', 'BTC 평가액'],
                        ['avgEntryPriceUsd', '평균 매입단가'],
                        ['unrealizedPnlUsd', '미실현 손익'],
                        ['marketCapUsd', '시가총액'],
                        ['basicMnav', '기본 mNAV'],
                        ['adjustedMnav', '조정 mNAV'],
                        ['btcYieldPct', 'BTC Yield'],
                        ['debtAndPreferredUsd', '부채 · 우선주'],
                      ] as Array<[SortKey, string]>
                    ).map(([key, label]) => (
                      <th key={key} className="px-3 py-2.5 text-right font-semibold">
                        <button
                          type="button"
                          onClick={() => handleSort(key)}
                          className="inline-flex items-center gap-1 hover:text-neutral-950 dark:hover:text-neutral-50 cursor-pointer"
                        >
                          <span>{label}</span>
                          <ArrowUpDown className="h-3 w-3 text-neutral-400 dark:text-neutral-500" />
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800 font-mono-tabular">
                  {sortedCompanies.map((c: DatCompanySummary) => {
                    const pnlPos = (c.unrealizedPnlUsd ?? 0) >= 0;
                    return (
                      <tr
                        key={c.id}
                        onClick={() => setDetailCompanyId(c.id)}
                        className="hover:bg-orange-50/40 dark:hover:bg-orange-950/25 transition-colors cursor-pointer"
                      >
                        <td className="px-3 py-3 text-left font-sans">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-neutral-950 dark:text-neutral-50">{c.name}</span>
                            <span className="font-mono-tabular text-[11px] font-semibold text-orange-600 dark:text-orange-500">
                              {c.ticker}
                            </span>
                          </div>
                          <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                            {c.exchange} · {c.businessModel}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right font-semibold text-orange-600 dark:text-orange-500">
                          {c.btcHoldings !== null
                            ? c.btcHoldings.toLocaleString('en-US', { maximumFractionDigits: 0 })
                            : 'N/A'}
                        </td>
                        <td className="px-3 py-3 text-right text-neutral-950 dark:text-neutral-100">
                          {formatUsdCompact(c.btcValuationUsd)}
                        </td>
                        <td className="px-3 py-3 text-right text-neutral-700 dark:text-neutral-300">
                          {formatUsdExact(c.avgEntryPriceUsd)}
                        </td>
                        <td
                          className={`px-3 py-3 text-right font-medium ${
                            c.unrealizedPnlUsd === null
                              ? 'text-neutral-500 dark:text-neutral-400'
                              : pnlPos
                                ? 'text-orange-600 dark:text-orange-500'
                                : 'text-neutral-700 dark:text-neutral-300'
                          }`}
                        >
                          {c.unrealizedPnlUsd !== null
                            ? `${formatUsdCompact(c.unrealizedPnlUsd)} (${formatPct(
                                c.unrealizedPnlPct,
                              )})`
                            : 'N/A'}
                        </td>
                        <td className="px-3 py-3 text-right text-neutral-950 dark:text-neutral-100">
                          {formatUsdCompact(c.marketCapUsd)}
                        </td>
                        <td className="px-3 py-3 text-right font-semibold text-neutral-950 dark:text-neutral-100">
                          {formatMultiple(c.basicMnav)}
                        </td>
                        <td className="px-3 py-3 text-right font-semibold text-orange-600 dark:text-orange-500">
                          {formatMultiple(c.adjustedMnav)}
                        </td>
                        <td className="px-3 py-3 text-right text-neutral-900 dark:text-neutral-200">
                          {formatPct(c.btcYieldPct)}
                        </td>
                        <td className="px-3 py-3 text-right text-neutral-700 dark:text-neutral-300">
                          {formatUsdCompact(c.debtAndPreferredUsd)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* 4-3. 가치평가 */}
        {showSection('valuation') && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-2">
              <div className="flex items-baseline gap-3">
                <h2 className="font-display text-sm font-bold text-neutral-950 dark:text-neutral-50">가치평가 (mNAV · BTC Yield)</h2>
                <span className="text-xs font-mono-tabular text-neutral-500 dark:text-neutral-400">
                  기준 종목: {activeCompany?.shortName} ({activeCompany?.ticker})
                </span>
              </div>
              <div className="flex items-center gap-1">
                {TIMEFRAMES.map((tf) => (
                  <button
                    key={tf}
                    type="button"
                    onClick={() => setTimeframe(tf)}
                    className={`rounded px-2.5 py-1 text-xs font-mono-tabular cursor-pointer ${
                      timeframe === tf
                        ? 'bg-neutral-950 dark:bg-neutral-100 text-white dark:text-neutral-950'
                        : 'border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    }`}
                  >
                    {tf}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-neutral-950 dark:text-neutral-50">기업별 mNAV 비교</span>
                  <span className="font-mono-tabular text-neutral-500 dark:text-neutral-400">기본(검정) · 조정(주황)</span>
                </div>
                <DatMnavCompareChart companies={companies} />
              </div>

              <div className="rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-neutral-950 dark:text-neutral-50">
                    기간별 mNAV 추이 ({activeCompany?.ticker})
                  </span>
                  <span className="font-mono-tabular text-neutral-500 dark:text-neutral-400">기본(검정) · 조정(주황)</span>
                </div>
                <DatMnavHistoryChart series={filteredDailySeries} />
              </div>

              <div className="rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-neutral-950 dark:text-neutral-50">
                    BTC vs {activeCompany?.ticker} 주가 (기준=100)
                  </span>
                  <span className="font-mono-tabular text-neutral-500 dark:text-neutral-400">
                    {activeCompany?.ticker}(주황) · BTC(검정)
                  </span>
                </div>
                <DatBtcVsStockChart
                  series={filteredDailySeries}
                  ticker={activeCompany?.ticker ?? ''}
                />
              </div>

              <div className="rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-neutral-950 dark:text-neutral-50">
                    상승장 vs 하락장 mNAV 프리미엄
                  </span>
                  <span className="font-mono-tabular text-neutral-500 dark:text-neutral-400">상승장(주황) · 하락장(회색)</span>
                </div>
                <DatRegimePremiumChart
                  companies={companies}
                  detailsById={data.detailsById}
                />
              </div>
            </div>
          </section>
        )}

        {/* 4-4. 자본조달 및 위험 */}
        {showSection('capital') && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-2">
              <h2 className="font-display text-sm font-bold text-neutral-950 dark:text-neutral-50">자본조달 및 위험</h2>
              <span className="text-xs font-mono-tabular text-neutral-500 dark:text-neutral-400">
                선택 기업: {activeCompany?.name} · 순부채 {formatUsdCompact(activeCompany?.netDebtUsd)}
              </span>
            </div>

            {/* Capital Structure Summary Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-3">
                <div className="text-[11px] text-neutral-500 dark:text-neutral-400">발행주식수</div>
                <div className="mt-1 font-mono-tabular text-sm font-bold text-neutral-950 dark:text-neutral-50">
                  {activeCompany?.sharesOutstanding
                    ? `${(activeCompany.sharesOutstanding / 1e6).toFixed(1)}M`
                    : 'N/A'}
                </div>
              </div>
              <div className="rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-3">
                <div className="text-[11px] text-neutral-500 dark:text-neutral-400">총부채 (전환사채 포함)</div>
                <div className="mt-1 font-mono-tabular text-sm font-bold text-neutral-950 dark:text-neutral-50">
                  {formatUsdCompact(activeCompany?.totalDebtUsd)}
                </div>
              </div>
              <div className="rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-3">
                <div className="text-[11px] text-neutral-500 dark:text-neutral-400">우선주 규모</div>
                <div className="mt-1 font-mono-tabular text-sm font-bold text-neutral-950 dark:text-neutral-50">
                  {formatUsdCompact(activeCompany?.preferredStockUsd)}
                </div>
              </div>
              <div className="rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-3">
                <div className="text-[11px] text-neutral-500 dark:text-neutral-400">현금성 자산</div>
                <div className="mt-1 font-mono-tabular text-sm font-bold text-neutral-950 dark:text-neutral-50">
                  {formatUsdCompact(activeCompany?.cashUsd)}
                </div>
              </div>
              <div className="rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-3">
                <div className="text-[11px] text-neutral-500 dark:text-neutral-400">부채/BTC NAV 비중</div>
                <div className="mt-1 font-mono-tabular text-sm font-bold text-orange-600 dark:text-orange-500">
                  {formatPct(activeCompany?.debtToBtcNavPct, 1, false)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-neutral-950 dark:text-neutral-50">BTC 보유 자산 vs 총부채 · 우선주</span>
                  <span className="font-mono-tabular text-neutral-500 dark:text-neutral-400">NAV(주황) · 부채/우선주(검정/회색)</span>
                </div>
                <DatAssetVsLiabilityChart companies={companies} />
              </div>

              <div className="rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-neutral-950 dark:text-neutral-50">발행주식수 증가 vs BTC 증가</span>
                  <span className="font-mono-tabular text-neutral-500 dark:text-neutral-400">BTC(주황) · 주식수(검정)</span>
                </div>
                <DatDilutionVsBtcChart companies={companies} />
              </div>

              <div className="rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-neutral-950 dark:text-neutral-50">
                    분기별 자본조달 추이 ({activeCompany?.ticker})
                  </span>
                  <span className="font-mono-tabular text-neutral-500 dark:text-neutral-400">주식(주황) · 부채(검정) · 우선주(회색)</span>
                </div>
                <DatCapitalRaiseChart quarters={activeDetail?.quarterlyHistory ?? []} />
              </div>

              <div className="rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-neutral-950 dark:text-neutral-50">
                    BTC 하락 스트레스 테스트 ({activeCompany?.ticker})
                  </span>
                  <span className="font-mono-tabular text-neutral-500 dark:text-neutral-400">순부채+우선주 대비 LTV</span>
                </div>
                <DatStressTestChart scenarios={activeDetail?.stressScenarios ?? []} />
              </div>
            </div>
          </section>
        )}

        {/* 4-5. BTC 축적 효율 비교 */}
        {showSection('efficiency') && (
          <section className="space-y-3">
            <div className="flex items-baseline justify-between border-b border-neutral-200 dark:border-neutral-800 pb-2">
              <h2 className="font-display text-sm font-bold text-neutral-950 dark:text-neutral-50">BTC 축적 효율 비교</h2>
              <span className="text-xs font-mono-tabular text-neutral-500 dark:text-neutral-400">
                주당 BTC 변화 및 조달 자본 대비 취득 효율
              </span>
            </div>

            <div className="overflow-x-auto rounded border border-neutral-200 dark:border-neutral-800">
              <table className="w-full text-xs whitespace-nowrap">
                <thead className="bg-neutral-50 dark:bg-neutral-900/80 border-b border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400">
                  <tr>
                    <th className="px-3 py-2.5 text-left font-semibold">기업</th>
                    <th className="px-3 py-2.5 text-right font-semibold">BTC 보유 증가율</th>
                    <th className="px-3 py-2.5 text-right font-semibold">최근 BTC Yield</th>
                    <th className="px-3 py-2.5 text-right font-semibold">누적 BTC Yield</th>
                    <th className="px-3 py-2.5 text-right font-semibold">주식 희석률</th>
                    <th className="px-3 py-2.5 text-right font-semibold">$1M당 취득 BTC</th>
                    <th className="px-3 py-2.5 text-right font-semibold">자본조달 투입비율</th>
                    <th className="px-3 py-2.5 text-right font-semibold">1,000주당 BTC</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800 font-mono-tabular">
                  {companies.map((c) => {
                    const eff = c.efficiency;
                    return (
                      <tr key={c.id} className="hover:bg-neutral-50 dark:hover:bg-neutral-900/60">
                        <td className="px-3 py-2.5 text-left font-sans font-semibold text-neutral-950 dark:text-neutral-50">
                          {c.shortName}{' '}
                          <span className="font-mono-tabular text-orange-600 dark:text-orange-500">{c.ticker}</span>
                        </td>
                        <td className="px-3 py-2.5 text-right text-neutral-950 dark:text-neutral-100">
                          {formatPct(eff.btcGrowthPct)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold text-orange-600 dark:text-orange-500">
                          {formatPct(eff.btcYieldLatestQoqPct)}
                        </td>
                        <td className="px-3 py-2.5 text-right text-neutral-900 dark:text-neutral-200">
                          {formatPct(eff.btcYieldCumulativePct)}
                        </td>
                        <td className="px-3 py-2.5 text-right text-neutral-700 dark:text-neutral-300">
                          {formatPct(eff.dilutionCumulativePct)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold text-neutral-950 dark:text-neutral-100">
                          {eff.btcPerMillionRaised !== null
                            ? `${eff.btcPerMillionRaised.toFixed(2)} BTC`
                            : 'N/A'}
                        </td>
                        <td className="px-3 py-2.5 text-right text-neutral-700 dark:text-neutral-300">
                          {formatPct(eff.capitalEfficiencyPct, 1, false)}
                        </td>
                        <td className="px-3 py-2.5 text-right text-neutral-950 dark:text-neutral-100">
                          {c.btcPerThousandShares !== null
                            ? c.btcPerThousandShares.toFixed(3)
                            : 'N/A'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>

      <DatCompanyDetailModal
        company={detailTargetCompany}
        detail={detailTargetCompany ? data.detailsById[detailTargetCompany.id] ?? null : null}
        onClose={() => setDetailCompanyId(null)}
      />
    </div>
  );
};
