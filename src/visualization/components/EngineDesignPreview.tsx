import React, { useId, useState } from 'react';
import { Pause, Play, Repeat, RotateCcw } from 'lucide-react';
import {
  ANIMATION_EFFECT_META,
  useVisualizationPlayback,
} from '../animations/motionPrimitives';
import { VisFlowParticle } from '../primitives/VisFlowParticle';
import { VisLine } from '../primitives/VisLine';
import { VisNode } from '../primitives/VisNode';
import { VisSceneRenderer } from '../primitives/VisSceneRenderer';
import { VisShape } from '../primitives/VisShape';
import { getGridPatternId, SvgDefs } from '../primitives/SvgDefs';
import { NEUTRAL_PREVIEW_SCENES } from '../registry/contentRegistry';
import {
  VISUALIZATION_TYPE_LABELS,
  type VisualizationType,
} from '../schema/contentSchema';
import {
  VIS_COLOR_LIST,
  VIS_COLORS,
  VIS_STROKE_LIST,
  VIS_SURFACES,
  type VisualizationAnimationEffect,
} from '../tokens/designTokens';

type PreviewMode = 'overview' | VisualizationType;

const PREVIEW_MODES: readonly { id: PreviewMode; label: string }[] = [
  { id: 'overview', label: '엔진 통합 프리뷰' },
  { id: 'line-shape', label: VISUALIZATION_TYPE_LABELS['line-shape'] },
  { id: 'node-network', label: VISUALIZATION_TYPE_LABELS['node-network'] },
  { id: 'flow-particle', label: VISUALIZATION_TYPE_LABELS['flow-particle'] },
  { id: 'graph', label: VISUALIZATION_TYPE_LABELS.graph },
  { id: 'timeline', label: VISUALIZATION_TYPE_LABELS.timeline },
  { id: 'interactive-simulation', label: VISUALIZATION_TYPE_LABELS['interactive-simulation'] },
  { id: 'structure-diagram', label: VISUALIZATION_TYPE_LABELS['structure-diagram'] },
];

const ANIMATION_KEYS: readonly VisualizationAnimationEffect[] = [
  'draw',
  'pulse',
  'flow',
  'expand',
  'fade',
  'glow',
];

export const EngineDesignPreview: React.FC = () => {
  const reactId = useId();
  const scopeId = `preview-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const playback = useVisualizationPlayback({ initialPlaying: true, initialLoop: true });

  const [mode, setMode] = useState<PreviewMode>('overview');
  const [selectedElementId, setSelectedElementId] = useState<string>('node-core');
  const [simAmplitude, setSimAmplitude] = useState<number>(56);
  const [simFrequency, setSimFrequency] = useState<number>(2);
  const [simGoldAccent, setSimGoldAccent] = useState<boolean>(true);

  const renderOverviewCanvas = () => {
    const activeNodeId = selectedElementId;
    return (
      <svg
        viewBox="0 0 720 340"
        className="w-full h-full block select-none"
        role="img"
        aria-label="시각화 엔진 중립 디자인 프리뷰"
      >
        <SvgDefs scopeId={scopeId} />
        <rect x={0} y={0} width={720} height={340} fill={VIS_SURFACES.stage} />
        <rect
          x={0}
          y={0}
          width={720}
          height={340}
          fill={`url(#${getGridPatternId(scopeId)})`}
        />

        {/* Auxiliary & default lines */}
        <VisLine
          scopeId={scopeId}
          x1={56}
          y1={56}
          x2={664}
          y2={56}
          color="gray"
          stroke="auxiliary"
          dashed
          draw
          label="1px 보조 연결선"
          playback={playback}
        />

        <VisLine
          scopeId={scopeId}
          x1={116}
          y1={172}
          x2={316}
          y2={172}
          color="white"
          stroke="structure"
          arrowEnd
          draw
          drawDelayMs={100}
          label="1.5px 기본 구조선"
          playback={playback}
        />

        {/* Highlighted gold line with particle flow & glow */}
        <VisFlowParticle
          scopeId={scopeId}
          d="M 392 172 C 455 172, 480 118, 558 118"
          color="gold"
          particleColor="gold"
          stroke="active"
          particleCount={3}
          durationMs={2000}
          glow
          arrowEnd
          label="2px 금색 강조 · 입자 흐름"
          playback={playback}
        />

        <VisLine
          scopeId={scopeId}
          x1={386}
          y1={186}
          x2={558}
          y2={252}
          color="blue"
          stroke="structure"
          arrowEnd
          draw
          drawDelayMs={180}
          playback={playback}
        />

        {/* Basic geometric shapes */}
        <VisShape
          scopeId={scopeId}
          kind="rect"
          x={56}
          y={224}
          width={86}
          height={54}
          color="white"
          stroke="structure"
          expand
          label="Rect"
          playback={playback}
          onSelect={() => setSelectedElementId('shape-rect')}
        />

        <VisShape
          scopeId={scopeId}
          kind="polygon"
          x={608}
          y={252}
          points={[
            { x: 584, y: 226 },
            { x: 610, y: 252 },
            { x: 584, y: 278 },
            { x: 558, y: 252 },
          ]}
          color="purple"
          stroke="active"
          expand
          expandDelayMs={120}
          label="Poly"
          playback={playback}
          onSelect={() => setSelectedElementId('shape-poly')}
        />

        {/* Core outer ring (3px outline token) */}
        <VisShape
          scopeId={scopeId}
          kind="ring"
          x={354}
          y={172}
          radius={34}
          color="gold"
          stroke="outline"
          glow
          expand
          playback={playback}
        />

        {/* Interactive nodes */}
        <VisNode
          scopeId={scopeId}
          id="node-input"
          x={96}
          y={172}
          label="Node A"
          sublabel="기본 노드"
          radius={20}
          color="white"
          active={activeNodeId === 'node-input'}
          playback={playback}
          onSelect={setSelectedElementId}
        />

        <VisNode
          scopeId={scopeId}
          id="node-core"
          x={354}
          y={172}
          label="Node B"
          sublabel="금색 발광"
          radius={22}
          color="gold"
          active={activeNodeId === 'node-core'}
          pulse
          glow
          playback={playback}
          onSelect={setSelectedElementId}
        />

        <VisNode
          scopeId={scopeId}
          id="node-output"
          x={584}
          y={118}
          label="Node C"
          sublabel="연결 노드"
          radius={20}
          color="green"
          active={activeNodeId === 'node-output'}
          playback={playback}
          onSelect={setSelectedElementId}
        />
      </svg>
    );
  };

  return (
    <section
      aria-labelledby="engine-preview-heading"
      className="space-y-6"
    >
      {/* Header + Playback Controls */}
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1">
          <h2
            id="engine-preview-heading"
            className="text-base font-semibold text-slate-100 tracking-tight"
          >
            시각화 엔진 프리뷰
          </h2>
          <p className="text-xs text-slate-400">
            특정 주제가 아닌 공통 선 스타일, 노드 연결, 금색 강조, 애니메이션 및 7가지 렌더링 기반을 확인합니다.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={playback.togglePlay}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700/80 bg-[#0A0F1A] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800/80 hover:text-white transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0"
          >
            {playback.playing ? (
              <>
                <Pause className="h-3.5 w-3.5 text-[#D6AD55]" />
                <span>일시정지</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 text-[#52C49A]" />
                <span>재생</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={playback.toggleLoop}
            aria-pressed={playback.loop}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
              playback.loop
                ? 'border-[#D6AD55]/60 bg-[#D6AD55]/10 text-[#D6AD55]'
                : 'border-slate-700/80 bg-[#0A0F1A] text-slate-400 hover:text-slate-200'
            }`}
          >
            <Repeat className="h-3.5 w-3.5" />
            <span>반복 {playback.loop ? '켜짐' : '꺼짐'}</span>
          </button>

          <button
            type="button"
            onClick={playback.restart}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700/80 bg-[#0A0F1A] px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800/80 hover:text-white transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>다시 재생</span>
          </button>
        </div>
      </div>

      {/* Mode Switcher */}
      <div
        role="tablist"
        aria-label="엔진 렌더링 유형 선택"
        className="flex flex-wrap items-center gap-1.5 border-b border-slate-800/80 pb-3"
      >
        {PREVIEW_MODES.map((tab) => {
          const isActive = mode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setMode(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-slate-800 text-[#D6AD55] border border-slate-700/90'
                  : 'border border-transparent text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Preview Stage */}
      <div className="rounded-lg border border-slate-800/90 bg-[#0B111E] overflow-hidden">
        <div className="aspect-[720/340] w-full max-h-[400px]">
          {mode === 'overview' ? (
            renderOverviewCanvas()
          ) : (
            <VisSceneRenderer
              scene={NEUTRAL_PREVIEW_SCENES[mode]}
              playback={playback}
              simulationParams={
                mode === 'interactive-simulation'
                  ? {
                      amplitude: simAmplitude,
                      frequency: simFrequency,
                      highlightGold: simGoldAccent,
                    }
                  : undefined
              }
              onInteraction={(evt) => setSelectedElementId(evt.targetId)}
            />
          )}
        </div>

        {/* Interactive simulation parameter strip when testing interactive-simulation */}
        {mode === 'interactive-simulation' && (
          <div className="border-t border-slate-800/80 bg-[#0A0F1A] px-4 py-3 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="flex flex-col gap-1.5 text-xs text-slate-300">
              <span className="flex items-center justify-between">
                <span>진폭 (Amplitude)</span>
                <span className="font-mono-tabular text-[#D6AD55]">{simAmplitude}</span>
              </span>
              <input
                type="range"
                min={16}
                max={100}
                step={4}
                value={simAmplitude}
                onChange={(e) => setSimAmplitude(Number(e.target.value))}
                className="accent-[#D6AD55] cursor-pointer"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-xs text-slate-300">
              <span className="flex items-center justify-between">
                <span>주기 (Frequency)</span>
                <span className="font-mono-tabular text-[#56B4D3]">{simFrequency}x</span>
              </span>
              <input
                type="range"
                min={1}
                max={4}
                step={0.5}
                value={simFrequency}
                onChange={(e) => setSimFrequency(Number(e.target.value))}
                className="accent-[#56B4D3] cursor-pointer"
              />
            </label>

            <div className="flex items-center justify-between sm:justify-end gap-3">
              <span className="text-xs text-slate-400">금색 강조</span>
              <button
                type="button"
                role="switch"
                aria-checked={simGoldAccent}
                onClick={() => setSimGoldAccent((prev) => !prev)}
                className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  simGoldAccent
                    ? 'border-[#D6AD55]/70 bg-[#D6AD55]/12 text-[#D6AD55]'
                    : 'border-slate-700 bg-slate-900 text-slate-400'
                }`}
              >
                {simGoldAccent ? '활성화' : '기본색'}
              </button>
            </div>
          </div>
        )}

        {/* Stage Footer: Interaction Echo + Reduced Motion Status */}
        <div className="border-t border-slate-800/80 bg-[#0A0F1A] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <span>선택된 요소</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular text-slate-200">{selectedElementId}</span>
          </div>
          <div className="flex items-center gap-2 text-slate-500">
            <span>요소를 클릭 또는 탭하여 강조 상태를 전환할 수 있습니다</span>
            {playback.reducedMotion && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-slate-300">동작 축소(Reduced Motion) 활성</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Standard Design System Tokens Reference (Palette, Stroke Scale, Animations) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
        {/* Standard 8-color Palette */}
        <div className="lg:col-span-6 space-y-3">
          <h3 className="text-sm font-medium text-slate-200">표준 색상 팔레트</h3>
          <div className="border border-slate-800/80 rounded-lg divide-y divide-slate-800/70 bg-[#0A0F1A]">
            {VIS_COLOR_LIST.map((token) => (
              <div
                key={token.key}
                className="flex items-center justify-between gap-3 px-3.5 py-2 text-xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    aria-hidden="true"
                    className="h-3 w-3 rounded-sm shrink-0 border border-white/10"
                    style={{
                      backgroundColor: token.hex,
                      boxShadow:
                        token.key === 'gold'
                          ? `0 0 8px ${VIS_COLORS.gold.hex}`
                          : undefined,
                    }}
                  />
                  <span className="font-medium text-slate-200 shrink-0">{token.name}</span>
                  <span className="text-slate-400 truncate">{token.meaning}</span>
                </div>
                <span className="font-mono-tabular text-slate-400 shrink-0">{token.hex}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Stroke Widths & Animation Primitives */}
        <div className="lg:col-span-6 space-y-6">
          <div className="space-y-3">
            <h3 className="text-sm font-medium text-slate-200">선 굵기 규격</h3>
            <div className="border border-slate-800/80 rounded-lg divide-y divide-slate-800/70 bg-[#0A0F1A]">
              {VIS_STROKE_LIST.map((stroke) => (
                <div
                  key={stroke.key}
                  className="flex items-center justify-between gap-4 px-3.5 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono-tabular text-slate-200 w-9 shrink-0">
                      {stroke.label}
                    </span>
                    <span className="text-slate-400 truncate">{stroke.usage}</span>
                  </div>
                  <svg width="88" height="12" aria-hidden="true" className="shrink-0">
                    <line
                      x1="0"
                      y1="6"
                      x2="88"
                      y2="6"
                      stroke={
                        stroke.key === 'active' || stroke.key === 'outline'
                          ? VIS_COLORS.gold.hex
                          : VIS_COLORS.white.hex
                      }
                      strokeWidth={stroke.width}
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-medium text-slate-200">공통 애니메이션 효과</h3>
            <div className="border border-slate-800/80 rounded-lg divide-y divide-slate-800/70 bg-[#0A0F1A]">
              {ANIMATION_KEYS.map((key) => {
                const meta = ANIMATION_EFFECT_META[key];
                return (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-3 px-3.5 py-2 text-xs"
                  >
                    <span className="font-mono-tabular text-[#D6AD55] shrink-0">
                      {meta.label}
                    </span>
                    <span className="text-slate-400 text-right truncate">
                      {meta.description}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
