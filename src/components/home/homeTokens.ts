import type React from 'react';

/**
 * Centralized minimal 4-color terminal tokens (White / Black / Orange / Gray)
 * for the Market Overview network and detail views.
 */
export const HOME_FUI_COLORS = {
  /** Primary Orange: upward changes, positive correlations, active accents */
  cyan: '#EA580C',
  /** Neutral Gray: downward changes, negative correlations */
  coral: 'var(--home-fui-coral)',
  /** Primary Ink: general UI chrome, neutral nodes, typography, labels */
  white: 'var(--home-fui-white)',
  /** Canvas & Node Surfaces */
  bgCanvas: 'var(--home-fui-bg)',
  bgSurface: 'var(--home-fui-surface)',
  bgElevated: 'var(--home-fui-elevated)',
  bgHover: 'var(--home-fui-hover)',
  bgSelected: 'var(--home-fui-selected)',
} as const;

export const HOME_FUI_CSS_VARS: React.CSSProperties = {
  ['--home-fui-cyan' as string]: HOME_FUI_COLORS.cyan,
};

export type FuiPolarity = 'positive' | 'negative' | 'neutral';

export function getValuePolarity(value: number | null | undefined): FuiPolarity {
  if (value === null || value === undefined || !Number.isFinite(value) || value === 0) {
    return 'neutral';
  }
  return value > 0 ? 'positive' : 'negative';
}

export function getPolarityColor(polarity: FuiPolarity, isDark = false): string {
  switch (polarity) {
    case 'positive':
      return '#EA580C';
    case 'negative':
      return isDark ? '#A3A3A3' : '#737373';
    case 'neutral':
      return isDark ? '#FAFAFA' : '#0A0A0A';
  }
}

export function getValueColor(value: number | null | undefined, isDark = false): string {
  return getPolarityColor(getValuePolarity(value), isDark);
}

export function rgbaFromPolarity(
  polarity: FuiPolarity,
  alpha: number,
  isDark = false,
): string {
  switch (polarity) {
    case 'positive':
      return `rgba(234, 88, 12, ${alpha})`;
    case 'negative':
      return isDark ? `rgba(163, 163, 163, ${alpha})` : `rgba(115, 115, 115, ${alpha})`;
    case 'neutral':
      return isDark ? `rgba(250, 250, 250, ${alpha})` : `rgba(10, 10, 10, ${alpha})`;
  }
}
