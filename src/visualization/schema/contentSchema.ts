import type {
  VisualizationAnimationEffect,
  VisualizationColorKey,
  VisualizationStrokeKey,
} from '../tokens/designTokens';

export type ContentDifficulty = 'beginner' | 'intermediate' | 'advanced';

export const DIFFICULTY_LABELS: Record<ContentDifficulty, string> = {
  beginner: '기초',
  intermediate: '중급',
  advanced: '심화',
};

export type VisualizationType =
  | 'line-shape'
  | 'node-network'
  | 'flow-particle'
  | 'graph'
  | 'timeline'
  | 'interactive-simulation'
  | 'structure-diagram';

export const VISUALIZATION_TYPE_LABELS: Record<VisualizationType, string> = {
  'line-shape': 'Line / Shape',
  'node-network': 'Node / Network',
  'flow-particle': 'Flow / Particle',
  graph: 'Graph',
  timeline: 'Timeline',
  'interactive-simulation': 'Interactive Simulation',
  'structure-diagram': 'Structure / Diagram',
};

export interface VisPoint {
  x: number;
  y: number;
}

export interface VisLineElement {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color?: VisualizationColorKey;
  stroke?: VisualizationStrokeKey;
  dashed?: boolean;
  arrowEnd?: boolean;
  arrowStart?: boolean;
  draw?: boolean;
  glow?: boolean;
  label?: string;
}

export interface VisShapeElement {
  id: string;
  kind: 'circle' | 'rect' | 'polygon' | 'ring';
  x: number;
  y: number;
  width?: number;
  height?: number;
  radius?: number;
  points?: readonly VisPoint[];
  color?: VisualizationColorKey;
  stroke?: VisualizationStrokeKey;
  fillOpacity?: number;
  dashed?: boolean;
  glow?: boolean;
  expand?: boolean;
  label?: string;
}

export interface VisNodeElement {
  id: string;
  x: number;
  y: number;
  label: string;
  sublabel?: string;
  radius?: number;
  color?: VisualizationColorKey;
  active?: boolean;
  pulse?: boolean;
  glow?: boolean;
}

export interface VisEdgeElement {
  id: string;
  from: string;
  to: string;
  color?: VisualizationColorKey;
  stroke?: VisualizationStrokeKey;
  dashed?: boolean;
  arrowEnd?: boolean;
  flow?: boolean;
  glow?: boolean;
  curveOffset?: number;
  label?: string;
}

export interface VisFlowPathElement {
  id: string;
  d: string;
  color?: VisualizationColorKey;
  particleColor?: VisualizationColorKey;
  stroke?: VisualizationStrokeKey;
  particleCount?: number;
  durationMs?: number;
  glow?: boolean;
  arrowEnd?: boolean;
  label?: string;
}

export interface VisGraphSeries {
  id: string;
  label: string;
  color?: VisualizationColorKey;
  stroke?: VisualizationStrokeKey;
  points: readonly VisPoint[];
  glow?: boolean;
  showPoints?: boolean;
}

export interface VisTimelineMarker {
  id: string;
  position: number; // 0..100 normalized
  label: string;
  sublabel?: string;
  color?: VisualizationColorKey;
  active?: boolean;
}

export interface VisTimelineRange {
  id: string;
  start: number; // 0..100
  end: number; // 0..100
  label?: string;
  color?: VisualizationColorKey;
}

export interface VisStructureNode {
  id: string;
  label: string;
  sublabel?: string;
  level: number;
  column: number;
  parentId?: string;
  color?: VisualizationColorKey;
  active?: boolean;
  glow?: boolean;
}

export type InteractiveControlSpec =
  | {
      kind: 'slider';
      id: string;
      label: string;
      min: number;
      max: number;
      step: number;
      defaultValue: number;
      unit?: string;
    }
  | {
      kind: 'toggle';
      id: string;
      label: string;
      defaultValue: boolean;
    }
  | {
      kind: 'select';
      id: string;
      label: string;
      defaultValue: string;
      options: readonly { value: string; label: string }[];
    };

export type VisualizationSceneSpec =
  | {
      type: 'line-shape';
      viewBox?: string;
      lines: readonly VisLineElement[];
      shapes: readonly VisShapeElement[];
    }
  | {
      type: 'node-network';
      viewBox?: string;
      nodes: readonly VisNodeElement[];
      edges: readonly VisEdgeElement[];
    }
  | {
      type: 'flow-particle';
      viewBox?: string;
      nodes?: readonly VisNodeElement[];
      paths: readonly VisFlowPathElement[];
    }
  | {
      type: 'graph';
      viewBox?: string;
      xLabel: string;
      yLabel: string;
      xDomain: readonly [number, number];
      yDomain: readonly [number, number];
      series: readonly VisGraphSeries[];
      referenceValueY?: number;
    }
  | {
      type: 'timeline';
      viewBox?: string;
      startLabel: string;
      endLabel: string;
      currentPosition?: number;
      ranges?: readonly VisTimelineRange[];
      markers: readonly VisTimelineMarker[];
    }
  | {
      type: 'interactive-simulation';
      viewBox?: string;
      /**
       * Key resolved via the simulation evaluator or custom renderer registry
       * so future interactive simulations plug in cleanly without changing engine core.
       */
      simulationKey: string;
      initialParams: Record<string, number | boolean | string>;
    }
  | {
      type: 'structure-diagram';
      viewBox?: string;
      orientation?: 'vertical' | 'horizontal';
      nodes: readonly VisStructureNode[];
    };

export interface RelatedConceptRef {
  id: string;
  title: string;
  summary?: string;
  targetStepId?: string;
  color?: VisualizationColorKey;
}

export interface ContentStep {
  id: string;
  order: number;
  title: string;
  coreQuestion?: string;
  shortDescription: string;
  keyTakeaway?: string;
  cautionNotes?: readonly string[];
  visualizationType: VisualizationType;
  scene: VisualizationSceneSpec;
  customStageKey?: string;
  relatedConcepts?: readonly RelatedConceptRef[];
  controls?: readonly InteractiveControlSpec[];
  animations?: readonly VisualizationAnimationEffect[];
}

export interface VisualizationContentModule {
  id: string;
  title: string;
  subtitle?: string;
  description: string;
  category: string;
  difficulty: ContentDifficulty;
  estimatedMinutes?: number;
  steps: readonly ContentStep[];
}

export interface VisualizationInteractionEvent {
  type: 'select' | 'hover' | 'control-change' | 'step-jump';
  targetId: string;
  value?: number | boolean | string;
}
