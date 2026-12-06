import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Building2,
  ChartCandlestick,
  ChevronDown,
  FlaskConical,
  GitCompareArrows,
  Home,
  Layers,
  Menu,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  Radar,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  findParentGroupId,
  getNavConfig,
  NAV_MENU_TREE,
  type DashboardPageId,
  type NavGroupId,
  type NavIconKey,
} from '../../navigation/routes';

interface SidebarNavigationProps {
  activePage: DashboardPageId;
  onSelectPage: (page: DashboardPageId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

const NAV_ICONS: Record<NavIconKey, React.ComponentType<{ className?: string }>> = {
  home: Home,
  market_analysis: BarChart3,
  quant_research: Radar,
  other: Layers,
  market_overview: Network,
  derivatives: ChartCandlestick,
  dat: Building2,
  long_term: TrendingUp,
  signal_analysis: GitCompareArrows,
  real_test: FlaskConical,
  visualization_test: Sparkles,
};

export const SidebarNavigation: React.FC<SidebarNavigationProps> = ({
  activePage,
  onSelectPage,
  collapsed,
  onToggleCollapse,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Record<NavGroupId, boolean>>(() => {
    const activeParent = findParentGroupId(activePage);
    return {
      market_analysis: activeParent === 'market_analysis' || activeParent === null,
      quant_research: activeParent === 'quant_research',
      other: activeParent === 'other',
    };
  });

  // Keep the active parent group automatically expanded
  useEffect(() => {
    const activeParent = findParentGroupId(activePage);
    if (!activeParent) return;
    setExpandedGroups((prev) => (prev[activeParent] ? prev : { ...prev, [activeParent]: true }));
  }, [activePage]);

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen]);

  const handleNavigate = (page: DashboardPageId) => {
    onSelectPage(page);
    setMobileOpen(false);
  };

  const handleToggleGroup = (groupId: NavGroupId) => {
    setExpandedGroups((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  };

  const renderExpandedMenuList = (isMobile: boolean) => (
    <div className="space-y-1.5">
      {NAV_MENU_TREE.map((node) => {
        if (node.kind === 'item') {
          const item = getNavConfig(node.id);
          const Icon = NAV_ICONS[node.iconKey];
          const isActive = activePage === item.id;

          return (
            <a
              key={item.id}
              href={item.path}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                handleNavigate(item.id);
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`group flex items-center gap-3 rounded-md px-3 ${
                isMobile ? 'py-2.5 text-sm' : 'py-2 text-[13px]'
              } font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/40 ${
                isActive
                  ? 'bg-orange-50 text-neutral-950 border border-orange-200 dark:bg-orange-950/40 dark:text-neutral-50 dark:border-orange-800/70'
                  : 'border border-transparent text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-neutral-100'
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 transition-colors duration-150 ${
                  isActive
                    ? 'text-orange-600 dark:text-orange-500'
                    : 'text-neutral-400 group-hover:text-neutral-700 dark:text-neutral-500 dark:group-hover:text-neutral-200'
                }`}
              />
              <span className="whitespace-nowrap shrink-0 truncate">{item.label}</span>
            </a>
          );
        }

        const GroupIcon = NAV_ICONS[node.iconKey];
        const isGroupExpanded = Boolean(expandedGroups[node.id]);
        const hasActiveChild = node.children.includes(activePage);
        const submenuId = `${isMobile ? 'mobile' : 'desktop'}-submenu-${node.id}`;

        return (
          <div key={node.id} className="pt-1">
            <button
              type="button"
              onClick={() => handleToggleGroup(node.id)}
              aria-expanded={isGroupExpanded}
              aria-controls={submenuId}
              className={`group flex w-full items-center justify-between rounded-md px-3 ${
                isMobile ? 'py-2.5 text-sm' : 'py-2 text-[13px]'
              } font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/40 cursor-pointer ${
                hasActiveChild
                  ? 'text-neutral-950 bg-neutral-100/80 dark:text-neutral-50 dark:bg-neutral-900/90'
                  : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-neutral-100'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <GroupIcon
                  className={`h-4 w-4 shrink-0 transition-colors duration-150 ${
                    hasActiveChild
                      ? 'text-orange-600 dark:text-orange-500'
                      : 'text-neutral-400 group-hover:text-neutral-700 dark:text-neutral-500 dark:group-hover:text-neutral-200'
                  }`}
                />
                <span className="whitespace-nowrap shrink-0 truncate">{node.label}</span>
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-neutral-400 dark:text-neutral-500 transition-transform duration-200 ${
                  isGroupExpanded ? 'rotate-180 text-neutral-700 dark:text-neutral-200' : ''
                }`}
              />
            </button>

            {isGroupExpanded && (
              <div
                id={submenuId}
                className="mt-1 ml-3.5 pl-2.5 border-l border-neutral-200 dark:border-neutral-800 space-y-0.5"
              >
                {node.children.map((childId) => {
                  const child = getNavConfig(childId);
                  const ChildIcon = NAV_ICONS[child.iconKey];
                  const isChildActive = activePage === child.id;

                  return (
                    <a
                      key={child.id}
                      href={child.path}
                      onClick={(e) => {
                        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                        e.preventDefault();
                        handleNavigate(child.id);
                      }}
                      aria-current={isChildActive ? 'page' : undefined}
                      className={`group flex items-center gap-2.5 rounded-md px-2.5 ${
                        isMobile ? 'py-2 text-[13px]' : 'py-1.5 text-[12.5px]'
                      } font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/40 ${
                        isChildActive
                          ? 'bg-orange-50 text-neutral-950 border border-orange-200 font-semibold dark:bg-orange-950/40 dark:text-neutral-50 dark:border-orange-800/70'
                          : 'border border-transparent text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-neutral-100'
                      }`}
                    >
                      <ChildIcon
                        className={`h-3.5 w-3.5 shrink-0 transition-colors duration-150 ${
                          isChildActive
                            ? 'text-orange-600 dark:text-orange-500'
                            : 'text-neutral-400 group-hover:text-neutral-700 dark:text-neutral-500 dark:group-hover:text-neutral-200'
                        }`}
                      />
                      <span className="whitespace-nowrap shrink-0 truncate">{child.label}</span>
                    </a>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  const renderCollapsedMenuList = () => (
    <div className="space-y-1.5">
      {NAV_MENU_TREE.map((node, nodeIdx) => {
        if (node.kind === 'item') {
          const item = getNavConfig(node.id);
          const Icon = NAV_ICONS[node.iconKey];
          const isActive = activePage === item.id;
          return (
            <a
              key={item.id}
              href={item.path}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                handleNavigate(item.id);
              }}
              aria-current={isActive ? 'page' : undefined}
              title={item.label}
              className={`group flex items-center justify-center rounded-md px-0 py-2.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/40 ${
                isActive
                  ? 'bg-orange-50 text-neutral-950 border border-orange-200 dark:bg-orange-950/40 dark:text-neutral-50 dark:border-orange-800/70'
                  : 'border border-transparent text-neutral-500 hover:bg-neutral-100 hover:text-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-neutral-100'
              }`}
            >
              <Icon
                className={`h-[17px] w-[17px] shrink-0 transition-colors duration-150 ${
                  isActive
                    ? 'text-orange-600 dark:text-orange-500'
                    : 'text-neutral-400 group-hover:text-neutral-700 dark:text-neutral-500 dark:group-hover:text-neutral-200'
                }`}
              />
            </a>
          );
        }

        return (
          <div key={node.id} className="space-y-1 pt-1">
            {nodeIdx > 0 && (
              <div className="mx-2 my-1 h-px bg-neutral-200 dark:bg-neutral-800" aria-hidden="true" />
            )}
            {node.children.map((childId) => {
              const child = getNavConfig(childId);
              const ChildIcon = NAV_ICONS[child.iconKey];
              const isChildActive = activePage === child.id;
              return (
                <a
                  key={child.id}
                  href={child.path}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                    e.preventDefault();
                    handleNavigate(child.id);
                  }}
                  aria-current={isChildActive ? 'page' : undefined}
                  title={`${node.label} · ${child.label}`}
                  className={`group flex items-center justify-center rounded-md px-0 py-2.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/40 ${
                    isChildActive
                      ? 'bg-orange-50 text-neutral-950 border border-orange-200 dark:bg-orange-950/40 dark:text-neutral-50 dark:border-orange-800/70'
                      : 'border border-transparent text-neutral-500 hover:bg-neutral-100 hover:text-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-neutral-100'
                  }`}
                >
                  <ChildIcon
                    className={`h-[17px] w-[17px] shrink-0 transition-colors duration-150 ${
                      isChildActive
                        ? 'text-orange-600 dark:text-orange-500'
                        : 'text-neutral-400 group-hover:text-neutral-700 dark:text-neutral-500 dark:group-hover:text-neutral-200'
                    }`}
                  />
                </a>
              );
            })}
          </div>
        );
      })}
    </div>
  );

  return (
    <>
      {/* Desktop Slim Left Sidebar */}
      <aside
        aria-label="주 메뉴"
        className={`hidden lg:flex flex-col shrink-0 sticky top-0 h-screen border-r border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 select-none transition-[width] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none z-30 ${
          collapsed ? 'w-[64px]' : 'w-[216px]'
        }`}
      >
        {/* Minimal Brand Header + Collapse Toggle */}
        <div
          className={`flex items-center h-14 border-b border-neutral-200 dark:border-neutral-800 ${
            collapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          {!collapsed && (
            <button
              type="button"
              onClick={() => handleNavigate('home')}
              className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/40 rounded cursor-pointer whitespace-nowrap shrink-0"
            >
              <span
                aria-hidden="true"
                className="flex h-6 w-6 items-center justify-center rounded border border-neutral-900 dark:border-neutral-700 bg-neutral-950 dark:bg-neutral-900 text-[11px] font-bold font-mono-tabular text-orange-500"
              >
                B
              </span>
              <span className="font-display text-sm font-bold tracking-tight text-neutral-950 dark:text-neutral-50 whitespace-nowrap shrink-0">
                BTC Desk
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? '사이드바 펼치기' : '사이드바 접기'}
            title={collapsed ? '사이드바 펼치기' : '사이드바 접기'}
            className="flex h-8 w-8 items-center justify-center rounded-md text-neutral-500 hover:bg-neutral-100 hover:text-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-neutral-100 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/40 cursor-pointer shrink-0"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Hierarchical Navigation Links */}
        <nav aria-label="플랫폼 페이지 이동" className="flex-1 px-2.5 py-4 overflow-y-auto">
          {collapsed ? renderCollapsedMenuList() : renderExpandedMenuList(false)}
        </nav>
      </aside>

      {/* Mobile Compact Header + Collapsible Drawer */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between h-12 px-4 border-b border-neutral-200 dark:border-neutral-800 bg-white/95 dark:bg-neutral-950/95 backdrop-blur-sm">
        <button
          type="button"
          onClick={() => handleNavigate('home')}
          className="flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/40 rounded cursor-pointer whitespace-nowrap shrink-0"
        >
          <span
            aria-hidden="true"
            className="flex h-6 w-6 items-center justify-center rounded border border-neutral-900 dark:border-neutral-700 bg-neutral-950 dark:bg-neutral-900 text-[11px] font-bold font-mono-tabular text-orange-500"
          >
            B
          </span>
          <span className="font-display text-sm font-bold tracking-tight text-neutral-950 dark:text-neutral-50 whitespace-nowrap shrink-0">
            BTC Desk
          </span>
        </button>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? '메뉴 닫기' : '메뉴 열기'}
          className="flex h-9 w-9 items-center justify-center rounded-md text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-900 dark:hover:text-neutral-100 transition-colors duration-150 cursor-pointer"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </header>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div
            aria-hidden="true"
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-neutral-950/35 dark:bg-black/65 backdrop-blur-[1px] transition-opacity duration-200"
          />
          <aside
            aria-label="모바일 내비게이션"
            className="relative z-50 w-64 max-w-[80vw] h-full bg-white dark:bg-neutral-950 border-r border-neutral-200 dark:border-neutral-800 flex flex-col page-enter"
          >
            <div className="flex items-center justify-between h-12 px-4 border-b border-neutral-200 dark:border-neutral-800">
              <span className="font-display text-sm font-bold tracking-tight text-neutral-950 dark:text-neutral-50 whitespace-nowrap shrink-0">
                BTC Desk
              </span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="메뉴 닫기"
                className="flex h-8 w-8 items-center justify-center rounded-md text-neutral-500 hover:bg-neutral-100 hover:text-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-neutral-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 overflow-y-auto">
              {renderExpandedMenuList(true)}
            </nav>
          </aside>
        </div>
      )}
    </>
  );
};
