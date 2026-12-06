export type DashboardPageId =
  | 'home'
  | 'market_overview'
  | 'derivatives'
  | 'dat'
  | 'long_term'
  | 'signal_analysis'
  | 'real_test'
  | 'visualization_test';

export type NavGroupId = 'market_analysis' | 'quant_research' | 'other';

export type NavIconKey =
  | 'home'
  | 'market_analysis'
  | 'quant_research'
  | 'other'
  | 'market_overview'
  | 'derivatives'
  | 'dat'
  | 'long_term'
  | 'signal_analysis'
  | 'real_test'
  | 'visualization_test';

export interface NavItemConfig {
  id: DashboardPageId;
  path: string;
  label: string;
  pageTitle: string;
  iconKey: NavIconKey;
}

export type NavMenuNode =
  | {
      kind: 'item';
      id: DashboardPageId;
      iconKey: NavIconKey;
    }
  | {
      kind: 'group';
      id: NavGroupId;
      label: string;
      iconKey: NavIconKey;
      children: readonly DashboardPageId[];
    };

export const NAV_ITEMS: readonly NavItemConfig[] = [
  {
    id: 'market_overview',
    path: '/market-overview',
    label: '자산시장 개요',
    pageTitle: '자산시장 개요 — BTC Desk',
    iconKey: 'market_overview',
  },
  {
    id: 'derivatives',
    path: '/derivatives',
    label: '파생상품 분석',
    pageTitle: '파생상품 분석 — BTC Desk',
    iconKey: 'derivatives',
  },
  {
    id: 'dat',
    path: '/dat',
    label: 'DAT',
    pageTitle: 'DAT 분석 — BTC Desk',
    iconKey: 'dat',
  },
  {
    id: 'long_term',
    path: '/long-term',
    label: '장기투자지표',
    pageTitle: '장기투자지표 — BTC Desk',
    iconKey: 'long_term',
  },
  {
    id: 'signal_analysis',
    path: '/signal-analysis',
    label: '시그널 유사도',
    pageTitle: '시그널 유사도 — BTC Desk',
    iconKey: 'signal_analysis',
  },
  {
    id: 'real_test',
    path: '/real-test',
    label: '장기투자 전략',
    pageTitle: '장기투자 전략 — BTC Desk',
    iconKey: 'real_test',
  },
  {
    id: 'home',
    path: '/',
    label: '홈',
    pageTitle: 'BTC Desk — Financial Market Analytics Platform',
    iconKey: 'home',
  },
  {
    id: 'visualization_test',
    path: '/visualization-test',
    label: '시각화(테스트)',
    pageTitle: '시각화(테스트) — BTC Desk',
    iconKey: 'visualization_test',
  },
] as const;

/**
 * Extensible hierarchical sidebar menu configuration:
 * - 시장 분석: 자산시장 개요, 파생상품 분석, DAT
 * - 퀀트 연구: 장기투자지표, 시그널 유사도, 장기투자 전략
 * - 기타: 홈, 시각화(테스트)
 */
export const NAV_MENU_TREE: readonly NavMenuNode[] = [
  {
    kind: 'group',
    id: 'market_analysis',
    label: '시장 분석',
    iconKey: 'market_analysis',
    children: ['market_overview', 'derivatives', 'dat'],
  },
  {
    kind: 'group',
    id: 'quant_research',
    label: '퀀트 연구',
    iconKey: 'quant_research',
    children: ['long_term', 'signal_analysis', 'real_test'],
  },
  {
    kind: 'group',
    id: 'other',
    label: '기타',
    iconKey: 'other',
    children: ['home', 'visualization_test'],
  },
] as const;

export function findParentGroupId(page: DashboardPageId): NavGroupId | null {
  for (const node of NAV_MENU_TREE) {
    if (node.kind === 'group' && node.children.includes(page)) {
      return node.id;
    }
  }
  return null;
}

export function resolvePageFromPathname(pathname: string): DashboardPageId {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  switch (normalized) {
    case '/':
      return 'home';
    case '/market-overview':
      return 'market_overview';
    case '/derivatives':
      return 'derivatives';
    case '/dat':
      return 'dat';
    case '/long-term':
      return 'long_term';
    case '/signal-analysis':
      return 'signal_analysis';
    case '/real-test':
    case '/strategy-backtest':
      return 'real_test';
    case '/visualization-test':
      return 'visualization_test';
    default:
      return 'home';
  }
}

export function getNavConfig(page: DashboardPageId): NavItemConfig {
  return NAV_ITEMS.find((item) => item.id === page) ?? NAV_ITEMS[0];
}
