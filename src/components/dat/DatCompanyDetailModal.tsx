import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import type { DatCompanyDetail, DatCompanySummary } from '../../types/dat';
import {
  formatBtc,
  formatMultiple,
  formatPct,
  formatUsdCompact,
  formatUsdExact,
} from './DatCharts';

interface DatCompanyDetailModalProps {
  company: DatCompanySummary | null;
  detail: DatCompanyDetail | null;
  onClose: () => void;
}

export const DatCompanyDetailModal: React.FC<DatCompanyDetailModalProps> = ({
  company,
  detail,
  onClose,
}) => {
  useEffect(() => {
    if (!company) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [company, onClose]);

  if (!company || !detail) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-neutral-950/35 dark:bg-black/65 backdrop-blur-[1px]">
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${company.name} 상세 분석`}
        className="relative z-10 w-full max-w-3xl h-full overflow-y-auto bg-white dark:bg-neutral-950 border-l border-neutral-200 dark:border-neutral-800 p-6 space-y-6 page-enter text-neutral-950 dark:text-neutral-50"
      >
        <div className="flex items-start justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-xl font-bold text-neutral-950 dark:text-neutral-50">{company.name}</h2>
              <span className="font-mono-tabular text-xs font-semibold text-orange-600 dark:text-orange-500">
                {company.ticker}
              </span>
              <span className="text-xs text-neutral-500 dark:text-neutral-400">
                {company.exchange} · {company.businessModel}
              </span>
            </div>
            <div className="mt-1 text-xs text-neutral-500 dark:text-neutral-400 font-mono-tabular">
              최근 공시: {detail.secLatestForm ?? 'Yahoo 재무'} (
              {detail.secLatestFiledDate ?? company.latestFilingDate ?? 'N/A'})
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="상세 창 닫기"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-950 dark:hover:text-neutral-50 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Core Snapshot Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/50 p-3">
            <div className="text-[11px] text-neutral-500 dark:text-neutral-400">BTC 보유량</div>
            <div className="mt-1 font-mono-tabular text-base font-bold text-orange-600 dark:text-orange-500">
              {formatBtc(company.btcHoldings)}
            </div>
            <div className="text-[11px] font-mono-tabular text-neutral-500 dark:text-neutral-400">
              {formatUsdCompact(company.btcValuationUsd)}
            </div>
          </div>

          <div className="rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/50 p-3">
            <div className="text-[11px] text-neutral-500 dark:text-neutral-400">기본 / 조정 mNAV</div>
            <div className="mt-1 font-mono-tabular text-base font-bold text-neutral-950 dark:text-neutral-50">
              {formatMultiple(company.basicMnav)} /{' '}
              <span className="text-orange-600 dark:text-orange-500">{formatMultiple(company.adjustedMnav)}</span>
            </div>
            <div className="text-[11px] font-mono-tabular text-neutral-500 dark:text-neutral-400">
              시총 {formatUsdCompact(company.marketCapUsd)}
            </div>
          </div>

          <div className="rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/50 p-3">
            <div className="text-[11px] text-neutral-500 dark:text-neutral-400">평균 매입단가</div>
            <div className="mt-1 font-mono-tabular text-base font-bold text-neutral-950 dark:text-neutral-50">
              {formatUsdExact(company.avgEntryPriceUsd)}
            </div>
            <div className="text-[11px] font-mono-tabular text-neutral-500 dark:text-neutral-400">
              미실현 {formatPct(company.unrealizedPnlPct)}
            </div>
          </div>

          <div className="rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/50 p-3">
            <div className="text-[11px] text-neutral-500 dark:text-neutral-400">BTC Yield · 손익분기 BTC</div>
            <div className="mt-1 font-mono-tabular text-base font-bold text-neutral-950 dark:text-neutral-50">
              {formatPct(company.btcYieldPct)}
            </div>
            <div className="text-[11px] font-mono-tabular text-neutral-500 dark:text-neutral-400">
              부채커버 {formatUsdExact(company.breakEvenBtcPriceUsd)}
            </div>
          </div>
        </div>

        {/* Debt Maturity Ladder */}
        {detail.debtMaturities.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-neutral-950 dark:text-neutral-50 uppercase tracking-wide">
              부채 만기 분포 (SEC XBRL)
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {detail.debtMaturities.map((m) => (
                <div
                  key={m.label}
                  className="flex items-center justify-between rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/50 px-3 py-2 text-xs"
                >
                  <span className="text-neutral-600 dark:text-neutral-400">{m.label}</span>
                  <span className="font-mono-tabular font-semibold text-neutral-950 dark:text-neutral-50">
                    {formatUsdCompact(m.amountUsd)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Stress Test Scenarios */}
        {detail.stressScenarios.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-neutral-950 dark:text-neutral-50 uppercase tracking-wide">
              BTC 하락 스트레스 테스트
            </h3>
            <div className="overflow-x-auto rounded border border-neutral-200 dark:border-neutral-800">
              <table className="w-full text-xs">
                <thead className="bg-neutral-50 dark:bg-neutral-900/80 border-b border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium">시나리오</th>
                    <th className="px-3 py-2 text-right font-medium">BTC 가격</th>
                    <th className="px-3 py-2 text-right font-medium">BTC NAV</th>
                    <th className="px-3 py-2 text-right font-medium">순부채+우선주</th>
                    <th className="px-3 py-2 text-right font-medium">LTV</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800 font-mono-tabular">
                  {detail.stressScenarios.map((s) => (
                    <tr key={s.shockPct}>
                      <td className="px-3 py-2 font-semibold text-neutral-950 dark:text-neutral-50">
                        {s.shockPct === 0 ? '현재' : `${s.shockPct}%`}
                      </td>
                      <td className="px-3 py-2 text-right text-neutral-700 dark:text-neutral-300">
                        {formatUsdExact(s.shockedBtcPriceUsd)}
                      </td>
                      <td className="px-3 py-2 text-right text-neutral-950 dark:text-neutral-100">
                        {formatUsdCompact(s.btcNavUsd)}
                      </td>
                      <td className="px-3 py-2 text-right text-neutral-700 dark:text-neutral-300">
                        {formatUsdCompact(s.netDebtAndPrefUsd)}
                      </td>
                      <td
                        className={`px-3 py-2 text-right font-semibold ${
                          (s.ltvPct ?? 0) >= 80 ? 'text-orange-600 dark:text-orange-500' : 'text-neutral-950 dark:text-neutral-100'
                        }`}
                      >
                        {s.ltvPct !== null ? `${s.ltvPct.toFixed(1)}%` : 'N/A'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Quarterly Financial History */}
        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-neutral-950 dark:text-neutral-50 uppercase tracking-wide">
            분기별 재무 및 BTC 공시 내역
          </h3>
          <div className="overflow-x-auto rounded border border-neutral-200 dark:border-neutral-800">
            <table className="w-full text-[11px]">
              <thead className="bg-neutral-50 dark:bg-neutral-900/80 border-b border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400">
                <tr>
                  <th className="px-2.5 py-2 text-left font-medium">분기</th>
                  <th className="px-2.5 py-2 text-right font-medium">보유 BTC</th>
                  <th className="px-2.5 py-2 text-right font-medium">BTC Yield</th>
                  <th className="px-2.5 py-2 text-right font-medium">총부채</th>
                  <th className="px-2.5 py-2 text-right font-medium">우선주</th>
                  <th className="px-2.5 py-2 text-right font-medium">현금</th>
                  <th className="px-2.5 py-2 text-right font-medium">자본조달</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800 font-mono-tabular">
                {[...detail.quarterlyHistory].reverse().map((q) => {
                  const raised =
                    q.equityIssuanceUsd !== null ||
                    q.debtIssuanceUsd !== null ||
                    q.preferredIssuanceUsd !== null
                      ? Math.max(0, q.equityIssuanceUsd ?? 0) +
                        Math.max(0, q.debtIssuanceUsd ?? 0) +
                        Math.max(0, q.preferredIssuanceUsd ?? 0)
                      : null;
                  return (
                    <tr key={q.periodEnd}>
                      <td className="px-2.5 py-2 font-medium text-neutral-950 dark:text-neutral-50">{q.quarterLabel}</td>
                      <td className="px-2.5 py-2 text-right text-orange-600 dark:text-orange-500">
                        {q.btcHoldings !== null ? q.btcHoldings.toLocaleString('en-US') : 'N/A'}
                      </td>
                      <td className="px-2.5 py-2 text-right text-neutral-800 dark:text-neutral-200">
                        {formatPct(q.btcYieldQoqPct)}
                      </td>
                      <td className="px-2.5 py-2 text-right text-neutral-700 dark:text-neutral-300">
                        {formatUsdCompact(q.totalDebtUsd)}
                      </td>
                      <td className="px-2.5 py-2 text-right text-neutral-700 dark:text-neutral-300">
                        {formatUsdCompact(q.preferredStockUsd)}
                      </td>
                      <td className="px-2.5 py-2 text-right text-neutral-700 dark:text-neutral-300">
                        {formatUsdCompact(q.cashUsd)}
                      </td>
                      <td className="px-2.5 py-2 text-right text-neutral-950 dark:text-neutral-100">
                        {formatUsdCompact(raised)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
