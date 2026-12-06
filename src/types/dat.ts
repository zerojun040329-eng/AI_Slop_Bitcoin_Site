export type DatTimeframeId = '3M' | '6M' | '1Y' | 'ALL';

export interface DatCompanyRegistryEntry {
  id: string;
  ticker: string;
  yahooSymbol: string;
  name: string;
  shortName: string;
  exchange: string;
  country: string;
  nativeCurrency: 'USD' | 'JPY';
  secCik: string | null;
  cgSymbolHints: readonly string[];
  cgNameHints: readonly string[];
  businessModel: 'Pure DAT' | 'Miner + DAT' | 'Bitcoin Treasury';
}

export interface DatQuarterlyPoint {
  periodEnd: string; // YYYY-MM-DD
  quarterLabel: string; // e.g. 2026 Q3
  btcHoldings: number | null;
  btcCostBasisUsd: number | null;
  btcFairValueUsd: number | null;
  sharesOutstanding: number | null;
  btcPerThousandShares: number | null;
  btcYieldQoqPct: number | null;
  dilutionQoqPct: number | null;
  cashUsd: number | null;
  totalDebtUsd: number | null;
  convertibleDebtUsd: number | null;
  preferredStockUsd: number | null;
  netDebtUsd: number | null;
  equityIssuanceUsd: number | null;
  debtIssuanceUsd: number | null;
  preferredIssuanceUsd: number | null;
  interestExpenseUsd: number | null;
  preferredDividendUsd: number | null;
  btcNetChange: number | null;
  sourceNote: string;
}

export interface DatDebtMaturityBucket {
  label: string;
  amountUsd: number;
}

export interface DatDailyValuationPoint {
  date: string; // YYYY-MM-DD
  stockPriceUsd: number;
  stockPriceNative: number;
  btcPriceUsd: number;
  marketCapUsd: number | null;
  btcHoldingsEst: number | null;
  btcNavUsd: number | null;
  basicMnav: number | null;
  adjustedMnav: number | null;
  btcRegime: 'bull' | 'bear';
}

export interface DatRegimePremiumStats {
  bullAvgMnav: number | null;
  bearAvgMnav: number | null;
  bullDays: number;
  bearDays: number;
  premiumDeltaPct: number | null;
}

export interface DatStressScenario {
  shockPct: number; // e.g. 0, -20, -40, -60, -75
  shockedBtcPriceUsd: number;
  btcNavUsd: number;
  netDebtAndPrefUsd: number;
  ltvPct: number | null;
  btcCoverageRatio: number | null;
  impliedEquityBufferUsd: number;
}

export interface DatEfficiencyMetrics {
  btcGrowthPct: number | null;
  btcYieldLatestQoqPct: number | null;
  btcYieldCumulativePct: number | null;
  dilutionCumulativePct: number | null;
  totalCapitalRaisedUsd: number | null;
  btcAcquiredInPeriod: number | null;
  btcPerMillionRaised: number | null;
  capitalEfficiencyPct: number | null;
  btcPerThousandSharesNow: number | null;
  btcPerThousandSharesStart: number | null;
  efficiencyPeriodLabel: string | null;
}

export interface DatCompanySummary {
  id: string;
  ticker: string;
  yahooSymbol: string;
  name: string;
  shortName: string;
  exchange: string;
  country: string;
  nativeCurrency: 'USD' | 'JPY';
  businessModel: string;

  // Holdings & Cost
  btcHoldings: number | null;
  btcHoldingsSource: string;
  pctOf21mSupply: number | null;
  btcValuationUsd: number | null;
  totalEntryCostUsd: number | null;
  avgEntryPriceUsd: number | null;
  unrealizedPnlUsd: number | null;
  unrealizedPnlPct: number | null;
  recentNetBuyBtc: number | null;
  recentNetBuyLabel: string | null;

  // Equity & Valuation
  stockPriceNative: number | null;
  stockPriceUsd: number | null;
  stockChange1dPct: number | null;
  sharesOutstanding: number | null;
  marketCapUsd: number | null;
  btcNavUsd: number | null;
  basicMnav: number | null;
  adjustedMnav: number | null;

  // Per-share & Efficiency
  btcPerThousandShares: number | null;
  btcYieldPct: number | null;
  btcYieldLabel: string | null;
  dilutionPct: number | null;
  dilutionLabel: string | null;

  // Capital Structure & Burden
  cashUsd: number | null;
  totalDebtUsd: number | null;
  convertibleDebtUsd: number | null;
  preferredStockUsd: number | null;
  debtAndPreferredUsd: number | null;
  netDebtUsd: number | null;
  latestQuarterInterestUsd: number | null;
  latestQuarterPrefDivUsd: number | null;
  debtToBtcNavPct: number | null;
  breakEvenBtcPriceUsd: number | null;
  latestFilingDate: string | null;

  efficiency: DatEfficiencyMetrics;
}

export interface DatCompanyDetail {
  id: string;
  quarterlyHistory: DatQuarterlyPoint[];
  dailySeries: DatDailyValuationPoint[];
  debtMaturities: DatDebtMaturityBucket[];
  regimeStats: DatRegimePremiumStats;
  stressScenarios: DatStressScenario[];
  secEntityName: string | null;
  secLatestForm: string | null;
  secLatestFiledDate: string | null;
}

export interface DatPeerHolding {
  rank: number;
  name: string;
  symbol: string;
  country: string;
  btcHoldings: number;
  entryValueUsd: number | null;
  currentValueUsd: number | null;
  pctOfTotalSupply: number | null;
  shareOfCorporateBtcPct: number;
}

export interface DatAggregateFlowPoint {
  periodEnd: string;
  quarterLabel: string;
  trackedTotalBtc: number;
  trackedNetFlowBtc: number | null;
  btcPriceAtQuarterEnd: number | null;
  disclosedCompaniesCount: number;
}

export interface DatMarketOverview {
  globalCorporateBtcTotal: number | null;
  globalCorporateBtcValueUsd: number | null;
  globalCorporateSupplyPct: number | null;
  globalCorporateCompanyCount: number | null;
  focusGroupBtcTotal: number;
  focusGroupBtcValueUsd: number;
  focusGroupCompanyCount: number;
  focusGroupRecentNetBuyBtc: number | null;
  aggregateQuarterlySeries: DatAggregateFlowPoint[];
  topHolders: DatPeerHolding[];
}

export interface DatProvenanceSource {
  name: string;
  cadence: string;
  fetchedAt: string | null;
  status: 'ok' | 'partial' | 'unavailable';
  note: string;
}

export interface DatDashboardResponse {
  fetchedAt: string;
  btcSpotUsd: number;
  btcDailyCount: number;
  jpyPerUsd: number | null;
  marketOverview: DatMarketOverview;
  companies: DatCompanySummary[];
  detailsById: Record<string, DatCompanyDetail>;
  provenance: DatProvenanceSource[];
}
