export type VisualizationColorKey =
  | 'white'
  | 'gold'
  | 'gray'
  | 'blue'
  | 'green'
  | 'red'
  | 'purple'
  | 'orange';

export interface VisualizationColorToken {
  key: VisualizationColorKey;
  name: string;
  hex: string;
  meaning: string;
}

export const VIS_COLORS: Record<VisualizationColorKey, VisualizationColorToken> = {
  white: {
    key: 'white',
    name: 'White',
    hex: '#F5F5F5',
    meaning: '기본 구조 및 데이터',
  },
  gold: {
    key: 'gold',
    name: 'Gold',
    hex: '#D6AD55',
    meaning: '핵심 개념 및 활성화 요소',
  },
  gray: {
    key: 'gray',
    name: 'Gray',
    hex: '#858B96',
    meaning: '비활성 요소 및 보조 정보',
  },
  blue: {
    key: 'blue',
    name: 'Blue',
    hex: '#56B4D3',
    meaning: '정보 및 외부 입력',
  },
  green: {
    key: 'green',
    name: 'Green',
    hex: '#52C49A',
    meaning: '증가 및 긍정',
  },
  red: {
    key: 'red',
    name: 'Red',
    hex: '#E77B7B',
    meaning: '감소 및 위험',
  },
  purple: {
    key: 'purple',
    name: 'Purple',
    hex: '#AB91E8',
    meaning: '별도 시스템 및 파생 요소',
  },
  orange: {
    key: 'orange',
    name: 'Orange',
    hex: '#E5A56B',
    meaning: '경고 및 불확실성',
  },
} as const;

export const VIS_COLOR_LIST: readonly VisualizationColorToken[] = [
  VIS_COLORS.white,
  VIS_COLORS.gold,
  VIS_COLORS.gray,
  VIS_COLORS.blue,
  VIS_COLORS.green,
  VIS_COLORS.red,
  VIS_COLORS.purple,
  VIS_COLORS.orange,
];

export type VisualizationStrokeKey = 'auxiliary' | 'structure' | 'active' | 'outline';

export interface VisualizationStrokeToken {
  key: VisualizationStrokeKey;
  width: number;
  label: string;
  usage: string;
}

export const VIS_STROKES: Record<VisualizationStrokeKey, VisualizationStrokeToken> = {
  auxiliary: {
    key: 'auxiliary',
    width: 1,
    label: '1px',
    usage: '보조 연결선',
  },
  structure: {
    key: 'structure',
    width: 1.5,
    label: '1.5px',
    usage: '기본 구조선',
  },
  active: {
    key: 'active',
    width: 2,
    label: '2px',
    usage: '활성화된 선',
  },
  outline: {
    key: 'outline',
    width: 3,
    label: '3px',
    usage: '핵심 외곽선',
  },
} as const;

export const VIS_STROKE_LIST: readonly VisualizationStrokeToken[] = [
  VIS_STROKES.auxiliary,
  VIS_STROKES.structure,
  VIS_STROKES.active,
  VIS_STROKES.outline,
];

export const VIS_SURFACES = {
  canvas: '#090D16',
  panel: '#0A0F1A',
  stage: '#0B111E',
  elevated: '#111827',
  gridLine: 'rgba(133, 139, 150, 0.12)',
  borderSubtle: 'rgba(133, 139, 150, 0.2)',
  goldGlowSoft: 'rgba(214, 173, 85, 0.35)',
  goldGlowStrong: 'rgba(214, 173, 85, 0.65)',
} as const;

export type VisualizationAnimationEffect =
  | 'draw'
  | 'pulse'
  | 'flow'
  | 'expand'
  | 'fade'
  | 'glow';

export const VIS_TIMING = {
  drawMs: 750,
  pulseMs: 2200,
  flowMs: 2400,
  expandMs: 360,
  fadeMs: 220,
  glowMs: 2400,
  easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
} as const;

export function resolveVisColor(color?: VisualizationColorKey): string {
  return VIS_COLORS[color ?? 'white'].hex;
}

export function resolveVisStrokeWidth(stroke?: VisualizationStrokeKey): number {
  return VIS_STROKES[stroke ?? 'structure'].width;
}
