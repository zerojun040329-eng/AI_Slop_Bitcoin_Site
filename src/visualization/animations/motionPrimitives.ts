import { useCallback, useEffect, useState } from 'react';
import { VIS_TIMING, type VisualizationAnimationEffect } from '../tokens/designTokens';

export interface VisualizationPlaybackState {
  playing: boolean;
  loop: boolean;
  reducedMotion: boolean;
  generation: number;
}

export interface VisualizationPlaybackControls extends VisualizationPlaybackState {
  play: () => void;
  pause: () => void;
  togglePlay: () => void;
  toggleLoop: () => void;
  setLoop: (loop: boolean) => void;
  restart: () => void;
}

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = (event: MediaQueryListEvent) => {
      setReduced(event.matches);
    };
    setReduced(mediaQuery.matches);
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  return reduced;
}

export function useVisualizationPlayback(options?: {
  initialPlaying?: boolean;
  initialLoop?: boolean;
}): VisualizationPlaybackControls {
  const reducedMotion = usePrefersReducedMotion();
  const [playing, setPlaying] = useState<boolean>(options?.initialPlaying ?? true);
  const [loop, setLoop] = useState<boolean>(options?.initialLoop ?? true);
  const [generation, setGeneration] = useState<number>(0);

  const play = useCallback(() => {
    setPlaying(true);
  }, []);

  const pause = useCallback(() => {
    setPlaying(false);
  }, []);

  const togglePlay = useCallback(() => {
    setPlaying((prev) => !prev);
  }, []);

  const toggleLoop = useCallback(() => {
    setLoop((prev) => !prev);
  }, []);

  const restart = useCallback(() => {
    setGeneration((prev) => prev + 1);
    setPlaying(true);
  }, []);

  return {
    playing: reducedMotion ? false : playing,
    loop,
    reducedMotion,
    generation,
    play,
    pause,
    togglePlay,
    toggleLoop,
    setLoop,
    restart,
  };
}

export const ANIMATION_EFFECT_META: Record<
  VisualizationAnimationEffect,
  { label: string; description: string }
> = {
  draw: {
    label: 'Draw',
    description: '선이 경로를 따라 그려지는 효과',
  },
  pulse: {
    label: 'Pulse',
    description: '노드와 중심점이 부드럽게 호흡하는 효과',
  },
  flow: {
    label: 'Flow',
    description: '경로를 따라 입자 또는 빛이 이동하는 효과',
  },
  expand: {
    label: 'Expand',
    description: '요소가 중심에서 확장되는 효과',
  },
  fade: {
    label: 'Fade',
    description: '단계 및 콘텐츠 전환 페이드 효과',
  },
  glow: {
    label: 'Glow',
    description: '핵심 요소를 강조하는 금색 발광 효과',
  },
};

export function getDrawAnimationStyle(
  enabled: boolean,
  playback: VisualizationPlaybackState,
  delayMs = 0,
): React.CSSProperties {
  if (!enabled || playback.reducedMotion) {
    return {};
  }
  return {
    animationName: 'visLineDraw',
    animationDuration: `${VIS_TIMING.drawMs}ms`,
    animationDelay: `${delayMs}ms`,
    animationTimingFunction: VIS_TIMING.easing,
    animationFillMode: 'both',
    animationPlayState: playback.playing ? 'running' : 'paused',
  };
}

export function getExpandAnimationStyle(
  enabled: boolean,
  playback: VisualizationPlaybackState,
  delayMs = 0,
): React.CSSProperties {
  if (!enabled || playback.reducedMotion) {
    return {};
  }
  return {
    animationName: 'visExpandIn',
    animationDuration: `${VIS_TIMING.expandMs}ms`,
    animationDelay: `${delayMs}ms`,
    animationTimingFunction: VIS_TIMING.easing,
    animationFillMode: 'both',
    animationPlayState: playback.playing ? 'running' : 'paused',
  };
}

export function getPulseAnimationStyle(
  enabled: boolean,
  playback: VisualizationPlaybackState,
): React.CSSProperties {
  if (!enabled || playback.reducedMotion) {
    return {};
  }
  return {
    animationName: 'visNodePulse',
    animationDuration: `${VIS_TIMING.pulseMs}ms`,
    animationTimingFunction: 'ease-in-out',
    animationIterationCount: playback.loop ? 'infinite' : 1,
    animationPlayState: playback.playing ? 'running' : 'paused',
  };
}
