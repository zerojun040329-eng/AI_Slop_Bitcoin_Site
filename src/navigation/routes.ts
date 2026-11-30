export type DashboardPageId =
  | 'home'
  | 'market_overview'
  | 'derivatives'
  | 'long_term'
  | 'signal_analysis'
  | 'real_test';

export type NavGroupId = 'market_analysis' | 'strategy';

export type NavIconKey =
  | 'home'
  | 'market_analysis'
  | 'strategy'
  | 'market_overview'
  | 'derivatives'
  | 'long_term'
  | 'signal_analysis'
  | 'real_test';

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
    id: 'home',
    path: '/',
    label: '홈',
    pageTitle: 'BTC Desk — Financial Market Analytics Platform',
    iconKey: 'home',
  },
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
] as const;

/**
 * Extensible hierarchical sidebar menu configuration.
 * Add new standalone items or parent groups (e.g. 온체인 분석, 거시경제 분석)
 * and attach existing/future page IDs in `children` without changing sidebar rendering logic.
 */
export const NAV_MENU_TREE: readonly NavMenuNode[] = [
  {
    kind: 'item',
    id: 'home',
    iconKey: 'home',
  },
  {
    kind: 'group',
    id: 'market_analysis',
    label: '시장 분석',
    iconKey: 'market_analysis',
    children: ['market_overview', 'derivatives', 'long_term'],
  },
  {
    kind: 'group',
    id: 'strategy',
    label: '전략',
    iconKey: 'strategy',
    children: ['signal_analysis', 'real_test'],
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
    case '/long-term':
      return 'long_term';
    case '/signal-analysis':
      return 'signal_analysis';
    case '/real-test':
    case '/strategy-backtest':
      return 'real_test';
    default:
      return 'home';
  }
}

export function getNavConfig(page: DashboardPageId): NavItemConfig {
  return NAV_ITEMS.find((item) => item.id === page) ?? NAV_ITEMS[0];
}
