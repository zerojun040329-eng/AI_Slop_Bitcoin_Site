import type React from 'react';
import type { VisualizationPlaybackControls } from '../animations/motionPrimitives';
import type { ContentStep, VisualizationContentModule } from '../schema/contentSchema';

export interface CustomStageProps {
  module: VisualizationContentModule;
  step: ContentStep;
  stepIndex: number;
  totalSteps: number;
  playback: VisualizationPlaybackControls;
  sharedState: Record<string, unknown>;
  setSharedState: React.Dispatch<React.SetStateAction<Record<string, unknown>>>;
  onJumpToStep: (stepId: string) => void;
}

export type CustomStageComponent = React.FC<CustomStageProps>;

const customStageRegistry = new Map<string, CustomStageComponent>();

/**
 * Registers an interactive stage component for a module step key
 * without modifying the core visualization engine or layout framework.
 */
export function registerCustomStage(
  stageKey: string,
  component: CustomStageComponent,
): void {
  customStageRegistry.set(stageKey, component);
}

export function getCustomStage(stageKey?: string): CustomStageComponent | null {
  if (!stageKey) return null;
  return customStageRegistry.get(stageKey) ?? null;
}
