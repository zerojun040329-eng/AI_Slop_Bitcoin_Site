import React, { useEffect, useRef, useState } from 'react';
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
  Radar,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  findParentGroupId,
  getNavConfig,
  NAV_MENU_TREE,
  type DashboardPageId,
  type NavGroupId,
  type NavIconKey,
} from '../../navigation/routes';

interface HomeFloatingMenuProps {
  activePage: DashboardPageId;
  onSelectPage: (page: DashboardPageId) => void;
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

export const HomeFloatingMenu: React.FC<HomeFloatingMenuProps> = ({
  activePage,
  onSelectPage,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Record<NavGroupId, boolean>>(() => {
    const activeParent = findParentGroupId(activePage);
    return {
      market_analysis: activeParent === 'market_analysis',
      quant_research: activeParent === 'quant_research',
      other: activeParent === 'other' || activePage === 'home',
    };
  });
  const menuContainerRef = useRef<HTMLDivElement | null>(null);
  const navRef = useRef<HTMLElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const prefersReducedMotion = Boolean(useReducedMotion());

  // Automatically close floating menu when leaving Home
  useEffect(() => {
    if (activePage !== 'home') {
      setIsOpen(false);
    }
    const activeParent = findParentGroupId(activePage);
    if (activeParent) {
      setExpandedGroups((prev) => (prev[activeParent] ? prev : { ...prev, [activeParent]: true }));
    }
  }, [activePage]);

  // Close on outside click (pointerdown + click fallback) and Escape key
  useEffect(() => {
    if (!isOpen) return;

    const handleOutsideEvent = (event: Event) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (menuContainerRef.current?.contains(target)) {
        return;
      }
      setIsOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setIsOpen(false);
        buttonRef.current?.focus();
        return;
      }

      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        const items = Array.from(
          navRef.current?.querySelectorAll<HTMLElement>('a[href], button') ?? [],
        );
        if (items.length === 0) return;
        event.preventDefault();
        const activeIdx = items.findIndex((el) => el === document.activeElement);
        const nextIdx =
          event.key === 'ArrowDown'
            ? (activeIdx + 1) % items.length
            : (activeIdx - 1 + items.length) % items.length;
        items[nextIdx]?.focus();
      }
    };

    document.addEventListener('pointerdown', handleOutsideEvent);
    document.addEventListener('click', handleOutsideEvent);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handleOutsideEvent);
      document.removeEventListener('click', handleOutsideEvent);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleSelectItem = (page: DashboardPageId) => {
    setIsOpen(false);
    onSelectPage(page);
  };

  const handleToggleGroup = (groupId: NavGroupId) => {
    setExpandedGroups((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  };

  return (
    <div className="fixed top-4 left-4 z-50 pointer-events-none select-none">
      {/* Top-left minimal cluster: Compact Logo + Hamburger Button anchored Floating Menu */}
      <div className="inline-flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => handleSelectItem('home')}
          aria-label="Home으로 이동"
          className="pointer-events-auto flex items-center gap-2 rounded-md px-1 py-1 text-left focus:outline-none focus-visible:ring-1 focus-visible:ring-[#F2F5F7]/50 cursor-pointer whitespace-nowrap shrink-0"
        >
          <span
            aria-hidden="true"
            className="flex h-6 w-6 items-center justify-center rounded border border-[#F2F5F7]/20 bg-[#080E1A]/90 text-[11px] font-semibold font-mono-tabular text-orange-400"
          >
            B
          </span>
          <span className="font-display text-sm font-semibold tracking-tight text-[#F2F5F7] whitespace-nowrap shrink-0">
            BTC Desk
          </span>
        </button>

        {/* Hamburger trigger + anchored floating menu */}
        <div ref={menuContainerRef} className="relative pointer-events-auto">
          <button
            ref={buttonRef}
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            aria-expanded={isOpen}
            aria-haspopup="menu"
            aria-controls="home-floating-nav-menu"
            aria-label={isOpen ? '메뉴 닫기' : '메뉴 열기'}
            className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors duration-150 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#F2F5F7]/50 cursor-pointer shrink-0 ${
              isOpen
                ? 'bg-[#F2F5F7]/14 text-[#F2F5F7]'
                : 'text-[#F2F5F7]/60 hover:bg-[#F2F5F7]/10 hover:text-[#F2F5F7]'
            }`}
          >
            <Menu className="h-[18px] w-[18px]" />
          </button>

          <AnimatePresence>
            {isOpen && (
              <motion.div
                id="home-floating-nav-menu"
                role="menu"
                aria-label="페이지 탐색 메뉴"
                initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: -8 }}
                animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={{
                  duration: prefersReducedMotion ? 0 : 0.18,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="absolute left-0 top-full mt-2 w-56 origin-top-left rounded-lg border border-neutral-200 bg-white/95 p-1.5 shadow-xl backdrop-blur-md"
              >
                <nav ref={navRef} className="space-y-1">
                  {NAV_MENU_TREE.map((node) => {
                    if (node.kind === 'item') {
                      const item = getNavConfig(node.id);
                      const Icon = NAV_ICONS[node.iconKey];
                      const isActive = activePage === item.id;
                      return (
                        <a
                          key={item.id}
                          href={item.path}
                          role="menuitem"
                          aria-current={isActive ? 'page' : undefined}
                          onClick={(e) => {
                            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                            e.preventDefault();
                            handleSelectItem(item.id);
                          }}
                          className={`group flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors duration-150 focus:outline-none focus-visible:ring-1 focus-visible:ring-orange-500/40 ${
                            isActive
                              ? 'bg-orange-50 text-neutral-950 font-semibold'
                              : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950'
                          }`}
                        >
                          <Icon
                            className={`h-4 w-4 shrink-0 transition-colors duration-150 ${
                              isActive
                                ? 'text-orange-600'
                                : 'text-neutral-400 group-hover:text-neutral-700'
                            }`}
                          />
                          <span className="whitespace-nowrap shrink-0">{item.label}</span>
                        </a>
                      );
                    }

                    const GroupIcon = NAV_ICONS[node.iconKey];
                    const isGroupExpanded = Boolean(expandedGroups[node.id]);
                    const hasActiveChild = node.children.includes(activePage);
                    const submenuId = `home-floating-submenu-${node.id}`;

                    return (
                      <div key={node.id} className="pt-0.5">
                        <button
                          type="button"
                          onClick={() => handleToggleGroup(node.id)}
                          aria-expanded={isGroupExpanded}
                          aria-controls={submenuId}
                          className={`group flex w-full items-center justify-between rounded-md px-2.5 py-2 text-[13px] font-semibold transition-colors duration-150 focus:outline-none focus-visible:ring-1 focus-visible:ring-orange-500/40 cursor-pointer ${
                            hasActiveChild
                              ? 'bg-neutral-100 text-neutral-950'
                              : 'text-neutral-700 hover:bg-neutral-100 hover:text-neutral-950'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <GroupIcon
                              className={`h-4 w-4 shrink-0 transition-colors duration-150 ${
                                hasActiveChild
                                  ? 'text-orange-600'
                                  : 'text-neutral-400 group-hover:text-neutral-700'
                              }`}
                            />
                            <span className="whitespace-nowrap shrink-0">{node.label}</span>
                          </span>
                          <ChevronDown
                            className={`h-3.5 w-3.5 shrink-0 text-neutral-400 transition-transform duration-200 ${
                              isGroupExpanded ? 'rotate-180 text-neutral-700' : ''
                            }`}
                          />
                        </button>

                        {isGroupExpanded && (
                          <div
                            id={submenuId}
                            className="mt-0.5 ml-3 pl-2.5 border-l border-neutral-200 space-y-0.5"
                          >
                            {node.children.map((childId) => {
                              const child = getNavConfig(childId);
                              const ChildIcon = NAV_ICONS[child.iconKey];
                              const isChildActive = activePage === child.id;

                              return (
                                <a
                                  key={child.id}
                                  href={child.path}
                                  role="menuitem"
                                  aria-current={isChildActive ? 'page' : undefined}
                                  onClick={(e) => {
                                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                                    e.preventDefault();
                                    handleSelectItem(child.id);
                                  }}
                                  className={`group flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[12.5px] font-medium transition-colors duration-150 focus:outline-none focus-visible:ring-1 focus-visible:ring-orange-500/40 ${
                                    isChildActive
                                      ? 'bg-orange-50 text-neutral-950 font-semibold'
                                      : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950'
                                  }`}
                                >
                                  <ChildIcon
                                    className={`h-3.5 w-3.5 shrink-0 transition-colors duration-150 ${
                                      isChildActive
                                        ? 'text-orange-600'
                                        : 'text-neutral-400 group-hover:text-neutral-700'
                                    }`}
                                  />
                                  <span className="whitespace-nowrap shrink-0">{child.label}</span>
                                </a>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </nav>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};
