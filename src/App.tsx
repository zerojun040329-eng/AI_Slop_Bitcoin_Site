import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { AppLayout } from './components/layout/AppLayout';
import { BitcoinObservatoryPage } from './components/observatory/BitcoinObservatoryPage';
import { HomePage } from './components/home/HomePage';
import { UnifiedDerivativesChart } from './components/UnifiedDerivativesChart';
import { AnalyticsDetailsPanel } from './components/AnalyticsDetailsPanel';
import { DatPage } from './components/dat/DatPage';
import { LongTermDashboardPage } from './components/longTerm/LongTermDashboardPage';
import { SignalAnalysisPage } from './components/signalAnalysis/SignalAnalysisPage';
import { RealTestPage } from './components/realTest/RealTestPage';
import { VisualizationTestPage } from './components/visualization/VisualizationTestPage';
import { useDerivativesMarketData, useLongTermMarketData } from './hooks/useMarketData';
import { useSignalAnalysis } from './hooks/useSignalAnalysis';
import { useRealTest } from './hooks/useRealTest';
import { useMarketNetwork } from './hooks/useMarketNetwork';
import { useDatAnalysis } from './hooks/useDatAnalysis';
import {
  getNavConfig,
  resolvePageFromPathname,
  type DashboardPageId,
} from './navigation/routes';
import type { LayerVisibility } from './types/derivatives';
import {
  calculateExpectedVolatilityMoves,
  calculateMaxPain,
  calculateMaxPainByMaturity,
} from './utils/analytics';

export default function App() {
  const [activePage, setActivePage] = useState<DashboardPageId>(() =>
    resolvePageFromPathname(window.location.pathname),
  );
  const [visitedPages, setVisitedPages] = useState<Set<DashboardPageId>>(
    () => new Set([resolvePageFromPathname(window.location.pathname)]),
  );

  const [visibility, setVisibility] = useState<LayerVisibility>({
    showIV: true,
    showMaxPain: true,
  });
  const [selectedTenor, setSelectedTenor] = useState<string | null>(null);

  const derivativesState = useDerivativesMarketData(activePage === 'derivatives');
  const datState = useDatAnalysis(activePage === 'dat');
  const longTermState = useLongTermMarketData(
    activePage === 'long_term' || activePage === 'visualization_test',
  );
  const signalState = useSignalAnalysis(activePage === 'signal_analysis');
  const realTestState = useRealTest(activePage === 'real_test');
  const marketNetworkState = useMarketNetwork(activePage === 'market_overview');

  const navigateToPage = useCallback((page: DashboardPageId) => {
    const config = getNavConfig(page);
    if (window.location.pathname !== config.path) {
      window.history.pushState({ page }, '', config.path);
    }
    setActivePage(page);
    setVisitedPages((prev) => {
      if (prev.has(page)) return prev;
      const next = new Set(prev);
      next.add(page);
      return next;
    });
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      const targetPage = resolvePageFromPathname(window.location.pathname);
      setActivePage(targetPage);
      setVisitedPages((prev) => {
        if (prev.has(targetPage)) return prev;
        const next = new Set(prev);
        next.add(targetPage);
        return next;
      });
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    document.title = getNavConfig(activePage).pageTitle;
  }, [activePage]);

  const snapshot = derivativesState.data;

  const expectedMoves = useMemo(
    () =>
      snapshot
        ? calculateExpectedVolatilityMoves(snapshot.currentPrice, snapshot.optionMaturities)
        : [],
    [snapshot],
  );

  const maxPain = useMemo(
    () =>
      snapshot
        ? calculateMaxPain(snapshot.optionStrikesOI, snapshot.currentPrice)
        : null,
    [snapshot],
  );

  const maturityMaxPains = useMemo(
    () =>
      snapshot
        ? calculateMaxPainByMaturity(snapshot.optionMaturities, snapshot.currentPrice)
        : [],
    [snapshot],
  );

  const handleToggleLayer = (key: keyof LayerVisibility) => {
    setVisibility((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  return (
    <AppLayout activePage={activePage} onSelectPage={navigateToPage}>
      {/* Home — Bitcoin Observatory: The Living Network */}
      {visitedPages.has('home') && (
        <main
          className={activePage === 'home' ? 'flex-1 flex flex-col' : 'hidden'}
          aria-hidden={activePage !== 'home'}
        >
          <BitcoinObservatoryPage isActive={activePage === 'home'} />
        </main>
      )}

      {/* 자산시장 개요 */}
      {visitedPages.has('market_overview') && (
        <main
          className={
            activePage === 'market_overview'
              ? 'flex-1 flex flex-col bg-white dark:bg-neutral-950'
              : 'hidden'
          }
          aria-hidden={activePage !== 'market_overview'}
        >
          <HomePage
            isActive={activePage === 'market_overview'}
            overview={marketNetworkState.data}
            loading={marketNetworkState.loading}
            syncing={marketNetworkState.syncing}
            error={marketNetworkState.error}
            onRefresh={marketNetworkState.refresh}
            onSyncNow={marketNetworkState.syncNow}
          />
        </main>
      )}

      {/* 파생상품 분석 */}
      {visitedPages.has('derivatives') && (
        <main
          className={
            activePage === 'derivatives'
              ? 'page-enter flex-1 flex flex-col bg-white dark:bg-neutral-950'
              : 'hidden'
          }
          aria-hidden={activePage !== 'derivatives'}
        >
          {derivativesState.loading && !snapshot ? (
            <div className="flex-1 flex flex-col items-center justify-center px-5 py-24 text-center space-y-3 bg-white dark:bg-neutral-950">
              <RefreshCw className="h-6 w-6 text-orange-600 animate-spin" />
              <div className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
                Deribit 실시간 BTC 파생상품 데이터를 불러오는 중입니다
              </div>
            </div>
          ) : !snapshot || !maxPain ? (
            <div className="flex-1 flex flex-col items-center justify-center px-5 py-24 text-center space-y-4 bg-white dark:bg-neutral-950">
              <AlertTriangle className="h-7 w-7 text-orange-600" />
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-neutral-950 dark:text-neutral-50">
                  파생상품 실시간 API 연동 실패
                </h2>
                <p className="text-xs text-neutral-600 dark:text-neutral-400 max-w-lg font-mono-tabular">
                  {derivativesState.error ?? 'Deribit 공개 API 응답을 수신하지 못했습니다.'}
                </p>
              </div>
              <button
                type="button"
                onClick={derivativesState.refresh}
                className="inline-flex items-center gap-1.5 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-3.5 py-2 text-xs font-medium text-neutral-900 dark:text-neutral-100 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>다시 시도</span>
              </button>
            </div>
          ) : (
            <>
              {derivativesState.error && (
                <div className="border-b border-neutral-200 dark:border-neutral-800 bg-orange-50 dark:bg-orange-950/30 px-5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-800 dark:text-neutral-200">
                  <span>갱신 지연 ({derivativesState.error})</span>
                  <button
                    type="button"
                    onClick={derivativesState.refresh}
                    className="underline font-medium hover:text-orange-600 dark:hover:text-orange-400 cursor-pointer"
                  >
                    재시도
                  </button>
                </div>
              )}

              <UnifiedDerivativesChart
                snapshot={snapshot}
                expectedMoves={expectedMoves}
                maxPain={maxPain}
                maturityMaxPains={maturityMaxPains}
                visibility={visibility}
                onToggleLayer={handleToggleLayer}
                selectedTenor={selectedTenor}
                onSelectTenor={setSelectedTenor}
                onRefresh={derivativesState.refresh}
                isRefreshing={derivativesState.refreshing}
              />

              <AnalyticsDetailsPanel
                snapshot={snapshot}
                expectedMoves={expectedMoves}
                maxPain={maxPain}
                selectedTenor={selectedTenor}
                onSelectTenor={setSelectedTenor}
              />
            </>
          )}
        </main>
      )}

      {/* DAT 분석 */}
      {visitedPages.has('dat') && (
        <main
          className={
            activePage === 'dat'
              ? 'page-enter flex-1 flex flex-col bg-white dark:bg-neutral-950'
              : 'hidden'
          }
          aria-hidden={activePage !== 'dat'}
        >
          <DatPage
            data={datState.data}
            loading={datState.loading}
            refreshing={datState.refreshing}
            error={datState.error}
            onRefresh={datState.refresh}
          />
        </main>
      )}

      {/* 장기투자지표 */}
      {visitedPages.has('long_term') && (
        <main
          className={
            activePage === 'long_term'
              ? 'page-enter flex-1 flex flex-col bg-white dark:bg-neutral-950'
              : 'hidden'
          }
          aria-hidden={activePage !== 'long_term'}
        >
          {longTermState.loading && !longTermState.data ? (
            <div className="flex-1 flex flex-col items-center justify-center px-5 py-24 text-center space-y-3 bg-white dark:bg-neutral-950">
              <RefreshCw className="h-6 w-6 text-orange-600 animate-spin" />
              <div className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
                장기 온체인 · 초장기 가격 데이터를 불러오는 중입니다
              </div>
            </div>
          ) : !longTermState.data ? (
            <div className="flex-1 flex flex-col items-center justify-center px-5 py-24 text-center space-y-4 bg-white dark:bg-neutral-950">
              <AlertTriangle className="h-7 w-7 text-orange-600" />
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-neutral-950 dark:text-neutral-50">
                  장기투자 데이터 API 연동 실패
                </h2>
                <p className="text-xs text-neutral-600 dark:text-neutral-400 max-w-lg font-mono-tabular">
                  {longTermState.error ??
                    'Coin Metrics 또는 Mempool.space API 응답을 수신하지 못했습니다.'}
                </p>
              </div>
              <button
                type="button"
                onClick={longTermState.refresh}
                className="inline-flex items-center gap-1.5 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-3.5 py-2 text-xs font-medium text-neutral-900 dark:text-neutral-100 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>다시 시도</span>
              </button>
            </div>
          ) : (
            <>
              {longTermState.error && (
                <div className="border-b border-neutral-200 dark:border-neutral-800 bg-orange-50 dark:bg-orange-950/30 px-5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-800 dark:text-neutral-200">
                  <span>갱신 지연 ({longTermState.error})</span>
                  <button
                    type="button"
                    onClick={longTermState.refresh}
                    className="underline font-medium hover:text-orange-600 dark:hover:text-orange-400 cursor-pointer"
                  >
                    재시도
                  </button>
                </div>
              )}

              <LongTermDashboardPage
                dataset={longTermState.data}
                onRefresh={longTermState.refresh}
                isRefreshing={longTermState.refreshing}
              />
            </>
          )}
        </main>
      )}

      {/* 시그널 유사도 */}
      {visitedPages.has('signal_analysis') && (
        <main
          className={
            activePage === 'signal_analysis'
              ? 'page-enter flex-1 flex flex-col bg-white dark:bg-neutral-950'
              : 'hidden'
          }
          aria-hidden={activePage !== 'signal_analysis'}
        >
          <SignalAnalysisPage
            status={signalState.status}
            analysis={signalState.analysis}
            selectedMatchDetail={signalState.selectedMatchDetail}
            selectedMatchRank={signalState.selectedMatchRank}
            loadingStatus={signalState.loadingStatus}
            runningAnalysis={signalState.runningAnalysis}
            loadingMatchDetail={signalState.loadingMatchDetail}
            error={signalState.error}
            onTriggerSync={signalState.triggerSync}
            onRunAnalysis={signalState.run}
            onSelectMatch={signalState.selectMatch}
          />
        </main>
      )}

      {/* 장기투자 전략 */}
      {visitedPages.has('real_test') && (
        <main
          className={
            activePage === 'real_test'
              ? 'page-enter flex-1 flex flex-col bg-white dark:bg-neutral-950'
              : 'hidden'
          }
          aria-hidden={activePage !== 'real_test'}
        >
          <RealTestPage
            inputs={realTestState.inputs}
            onChangeBudget={realTestState.setTotalBudgetUsd}
            onChangeFee={realTestState.setFeeRatePct}
            result={realTestState.result}
            provenance={realTestState.provenance}
            loading={realTestState.loading}
            refreshing={realTestState.refreshing}
            error={realTestState.error}
            onRefresh={realTestState.refresh}
          />
        </main>
      )}

      {/* 시각화(테스트) */}
      {visitedPages.has('visualization_test') && (
        <main
          className={
            activePage === 'visualization_test'
              ? 'page-enter flex-1 flex flex-col bg-white dark:bg-neutral-950'
              : 'hidden'
          }
          aria-hidden={activePage !== 'visualization_test'}
        >
          <VisualizationTestPage
            dataset={longTermState.data}
            loading={longTermState.loading}
            error={longTermState.error}
            onRefresh={longTermState.refresh}
          />
        </main>
      )}
    </AppLayout>
  );
}
