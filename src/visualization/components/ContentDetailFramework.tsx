import React, { useEffect, useId, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ListTree,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useVisualizationPlayback } from '../animations/motionPrimitives';
import { getGridPatternId, SvgDefs } from '../primitives/SvgDefs';
import { VisSceneRenderer } from '../primitives/VisSceneRenderer';
import { getCustomStage } from '../registry/customStageRegistry';
import {
  DIFFICULTY_LABELS,
  VISUALIZATION_TYPE_LABELS,
  type ContentStep,
  type InteractiveControlSpec,
  type VisualizationContentModule,
} from '../schema/contentSchema';
import { VIS_COLORS, VIS_SURFACES } from '../tokens/designTokens';

interface ContentDetailFrameworkProps {
  module: VisualizationContentModule | null;
  onBackToExplorer: () => void;
}

export const ContentDetailFramework: React.FC<ContentDetailFrameworkProps> = ({
  module,
  onBackToExplorer,
}) => {
  const reactId = useId();
  const scopeId = `skeleton-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const playback = useVisualizationPlayback({ initialPlaying: true, initialLoop: true });

  const steps = module?.steps ?? [];
  const totalSteps = steps.length;

  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [tocOpen, setTocOpen] = useState<boolean>(true);
  const [controlValues, setControlValues] = useState<
    Record<string, number | boolean | string>
  >({});
  const [sharedState, setSharedState] = useState<Record<string, unknown>>({});

  // Reset step index, control defaults, and cross-step shared state when module changes
  useEffect(() => {
    setCurrentIndex(0);
    setSharedState({});
  }, [module?.id]);

  const currentStep: ContentStep | null =
    totalSteps > 0 ? steps[Math.min(currentIndex, totalSteps - 1)] ?? null : null;
  const CustomStage = currentStep?.customStageKey
    ? getCustomStage(currentStep.customStageKey)
    : null;

  useEffect(() => {
    if (!currentStep?.controls) {
      setControlValues({});
      return;
    }
    const defaults: Record<string, number | boolean | string> = {};
    for (const ctrl of currentStep.controls) {
      defaults[ctrl.id] = ctrl.defaultValue;
    }
    setControlValues(defaults);
  }, [currentStep?.id]);

  const canGoPrev = totalSteps > 0 && currentIndex > 0;
  const canGoNext = totalSteps > 0 && currentIndex < totalSteps - 1;
  const progressPct = totalSteps > 0 ? ((currentIndex + 1) / totalSteps) * 100 : 0;

  const jumpToStepIndex = (index: number) => {
    if (index < 0 || index >= totalSteps) return;
    setCurrentIndex(index);
  };

  const jumpToStepId = (stepId: string) => {
    const idx = steps.findIndex((s) => s.id === stepId);
    if (idx >= 0) {
      setCurrentIndex(idx);
    }
  };

  const renderControl = (ctrl: InteractiveControlSpec) => {
    const currentValue = controlValues[ctrl.id] ?? ctrl.defaultValue;
    if (ctrl.kind === 'slider') {
      const numericVal = Number(currentValue);
      return (
        <label key={ctrl.id} className="flex flex-col gap-1.5 text-xs text-slate-300">
          <span className="flex items-center justify-between gap-2">
            <span>{ctrl.label}</span>
            <span className="font-mono-tabular text-[#D6AD55]">
              {numericVal}
              {ctrl.unit ?? ''}
            </span>
          </span>
          <input
            type="range"
            min={ctrl.min}
            max={ctrl.max}
            step={ctrl.step}
            value={numericVal}
            onChange={(e) =>
              setControlValues((prev) => ({
                ...prev,
                [ctrl.id]: Number(e.target.value),
              }))
            }
            className="accent-[#D6AD55] cursor-pointer"
          />
        </label>
      );
    }

    if (ctrl.kind === 'toggle') {
      const boolVal = Boolean(currentValue);
      return (
        <div key={ctrl.id} className="flex items-center justify-between gap-3">
          <span className="text-xs text-slate-300">{ctrl.label}</span>
          <button
            type="button"
            role="switch"
            aria-checked={boolVal}
            onClick={() =>
              setControlValues((prev) => ({
                ...prev,
                [ctrl.id]: !boolVal,
              }))
            }
            className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              boolVal
                ? 'border-[#D6AD55]/70 bg-[#D6AD55]/12 text-[#D6AD55]'
                : 'border-slate-700 bg-slate-900 text-slate-400'
            }`}
          >
            {boolVal ? '켜짐' : '꺼짐'}
          </button>
        </div>
      );
    }

    return (
      <label key={ctrl.id} className="flex flex-col gap-1.5 text-xs text-slate-300">
        <span>{ctrl.label}</span>
        <select
          value={String(currentValue)}
          onChange={(e) =>
            setControlValues((prev) => ({
              ...prev,
              [ctrl.id]: e.target.value,
            }))
          }
          className="rounded-md border border-slate-700 bg-[#090D16] px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-[#D6AD55]"
        >
          {ctrl.options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </label>
    );
  };

  return (
    <div className="space-y-4">
      {/* Top Bar: Back + Title / Category + TOC Toggle + Playback Controls */}
      <div className="rounded-lg border border-slate-800/80 bg-[#0A0F1A] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackToExplorer}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700/80 bg-[#090D16] px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>탐색으로</span>
          </button>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
              <span>{module ? module.category : '카테고리 영역'}</span>
              <span aria-hidden="true">·</span>
              <span>
                {module ? DIFFICULTY_LABELS[module.difficulty] : '난이도 영역'}
              </span>
              {currentStep && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular text-[#D6AD55]">
                    {VISUALIZATION_TYPE_LABELS[currentStep.visualizationType]}
                  </span>
                </>
              )}
            </div>
            <h2 className="text-sm sm:text-base font-semibold text-slate-100 truncate">
              {module ? module.title : '콘텐츠 제목 영역 (상세 화면 기본 골격)'}
            </h2>
            {module?.subtitle && (
              <p className="text-[11px] font-mono-tabular text-[#D6AD55]/85 truncate">
                {module.subtitle}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setTocOpen((prev) => !prev)}
            aria-expanded={tocOpen}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              tocOpen
                ? 'border-[#D6AD55]/60 bg-[#D6AD55]/10 text-[#D6AD55]'
                : 'border-slate-700/80 bg-[#090D16] text-slate-300 hover:text-white'
            }`}
          >
            <ListTree className="h-3.5 w-3.5" />
            <span>{tocOpen ? '목차 닫기' : '목차 열기'}</span>
          </button>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={playback.togglePlay}
              aria-label={playback.playing ? '애니메이션 일시정지' : '애니메이션 재생'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-700/80 bg-[#090D16] text-slate-300 hover:text-white cursor-pointer"
            >
              {playback.playing ? (
                <Pause className="h-3.5 w-3.5 text-[#D6AD55]" />
              ) : (
                <Play className="h-3.5 w-3.5 text-[#52C49A]" />
              )}
            </button>
            <button
              type="button"
              onClick={playback.toggleLoop}
              aria-label="애니메이션 반복 전환"
              aria-pressed={playback.loop}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-md border cursor-pointer ${
                playback.loop
                  ? 'border-[#D6AD55]/60 bg-[#D6AD55]/10 text-[#D6AD55]'
                  : 'border-slate-700/80 bg-[#090D16] text-slate-400 hover:text-white'
              }`}
            >
              <Repeat className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={playback.restart}
              aria-label="애니메이션 다시 재생"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-700/80 bg-[#090D16] text-slate-300 hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Responsive Workspace: Collapsible TOC + Central Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {tocOpen && (
          <aside
            aria-label="콘텐츠 전체 목차"
            className="lg:col-span-3 rounded-lg border border-slate-800/80 bg-[#0A0F1A] p-4 space-y-3"
          >
            <div className="flex items-center justify-between border-b border-slate-800/70 pb-2.5">
              <span className="text-xs font-semibold text-slate-200">전체 목차</span>
              <button
                type="button"
                onClick={() => setTocOpen(false)}
                aria-label="목차 닫기"
                className="lg:hidden inline-flex h-6 w-6 items-center justify-center rounded text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {totalSteps === 0 ? (
              <div className="py-6 text-center space-y-1.5">
                <p className="text-xs font-medium text-slate-300">목차 단계 영역</p>
                <p className="text-[11px] leading-relaxed text-slate-500">
                  등록된 단계가 없습니다. 콘텐츠 모듈이 연결되면 단계별 목차가 이곳에 나열되며 각 단계로 즉시 이동할 수 있습니다.
                </p>
              </div>
            ) : (
              <ol className="space-y-1">
                {steps.map((step, idx) => {
                  const isActive = idx === currentIndex;
                  return (
                    <li key={step.id}>
                      <button
                        type="button"
                        onClick={() => jumpToStepIndex(idx)}
                        aria-current={isActive ? 'step' : undefined}
                        className={`w-full text-left rounded-md px-2.5 py-2 text-xs transition-colors duration-150 cursor-pointer flex items-start gap-2.5 ${
                          isActive
                            ? 'bg-slate-800/90 text-[#D6AD55] border border-slate-700/80'
                            : 'border border-transparent text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                        }`}
                      >
                        <span className="font-mono-tabular text-[11px] shrink-0 pt-0.5">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className="leading-snug">{step.title}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            )}
          </aside>
        )}

        {/* Central Visualization Stage + Step Explanation + Related Concepts */}
        <div
          className={`${
            tocOpen ? 'lg:col-span-9' : 'lg:col-span-12'
          } space-y-4`}
        >
          {/* Visualization Canvas */}
          {CustomStage && module && currentStep ? (
            <AnimatePresence mode="wait">
              <motion.div
                key={currentStep.id}
                initial={playback.reducedMotion ? { opacity: 1 } : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={playback.reducedMotion ? { opacity: 1 } : { opacity: 0 }}
                transition={{ duration: playback.reducedMotion ? 0 : 0.22 }}
              >
                <CustomStage
                  module={module}
                  step={currentStep}
                  stepIndex={currentIndex}
                  totalSteps={totalSteps}
                  playback={playback}
                  sharedState={sharedState}
                  setSharedState={setSharedState}
                  onJumpToStep={jumpToStepId}
                />
              </motion.div>
            </AnimatePresence>
          ) : (
            <div className="rounded-lg border border-slate-800/90 bg-[#0B111E] overflow-hidden">
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentStep ? currentStep.id : 'skeleton-empty'}
                  initial={playback.reducedMotion ? { opacity: 1 } : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={playback.reducedMotion ? { opacity: 1 } : { opacity: 0 }}
                  transition={{ duration: playback.reducedMotion ? 0 : 0.22 }}
                  className="aspect-[720/340] w-full max-h-[420px]"
                >
                  {currentStep ? (
                    <VisSceneRenderer
                      scene={currentStep.scene}
                      playback={playback}
                      simulationParams={controlValues}
                    />
                  ) : (
                    <svg
                      viewBox="0 0 720 340"
                      className="w-full h-full block select-none"
                      role="img"
                      aria-label="시각화 영역 기본 골격"
                    >
                      <SvgDefs scopeId={scopeId} />
                      <rect
                        x={0}
                        y={0}
                        width={720}
                        height={340}
                        fill={VIS_SURFACES.stage}
                      />
                      <rect
                        x={0}
                        y={0}
                        width={720}
                        height={340}
                        fill={`url(#${getGridPatternId(scopeId)})`}
                      />
                      {/* Neutral structural alignment guides */}
                      <line
                        x1={360}
                        y1={40}
                        x2={360}
                        y2={300}
                        stroke={VIS_COLORS.gray.hex}
                        strokeWidth={1}
                        strokeDasharray="4 6"
                        strokeOpacity={0.3}
                      />
                      <line
                        x1={80}
                        y1={170}
                        x2={640}
                        y2={170}
                        stroke={VIS_COLORS.gray.hex}
                        strokeWidth={1}
                        strokeDasharray="4 6"
                        strokeOpacity={0.3}
                      />
                      <rect
                        x={220}
                        y={114}
                        width={280}
                        height={112}
                        rx={8}
                        fill={VIS_SURFACES.panel}
                        fillOpacity={0.75}
                        stroke={VIS_COLORS.gray.hex}
                        strokeWidth={1}
                        strokeDasharray="4 4"
                        strokeOpacity={0.45}
                      />
                      <text
                        x={360}
                        y={164}
                        textAnchor="middle"
                        fill={VIS_COLORS.white.hex}
                        fontSize="13"
                        fontWeight={500}
                      >
                        시각화 렌더링 영역
                      </text>
                      <text
                        x={360}
                        y={186}
                        textAnchor="middle"
                        fill={VIS_COLORS.gray.hex}
                        fontSize="11"
                        className="font-mono-tabular"
                      >
                        콘텐츠 단계가 연결되면 SVG 시각화 장면이 렌더링됩니다
                      </text>
                    </svg>
                  )}
                </motion.div>
              </AnimatePresence>

              {/* Interactive Step Controls (only rendered when defined by step) */}
              {currentStep?.controls && currentStep.controls.length > 0 && (
                <div className="border-t border-slate-800/80 bg-[#0A0F1A] px-4 py-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {currentStep.controls.map(renderControl)}
                </div>
              )}
            </div>
          )}

          {/* Short Description (or Key Takeaway for Custom Stages) + Related Concepts */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-8 rounded-lg border border-slate-800/80 bg-[#0A0F1A] p-4 space-y-1.5">
              <div className="text-xs font-medium text-slate-400">
                {CustomStage && currentStep
                  ? `핵심 요약 · 단계 ${currentIndex + 1} (${currentStep.title})`
                  : currentStep
                    ? `단계 ${currentIndex + 1} · ${currentStep.title}`
                    : '단계별 설명 영역'}
              </div>
              <p className="text-sm leading-relaxed text-slate-200">
                {CustomStage && currentStep
                  ? currentStep.keyTakeaway ?? currentStep.shortDescription
                  : currentStep
                    ? currentStep.shortDescription
                    : '각 단계의 핵심 개념을 짧고 명확하게 전달하는 텍스트가 표시될 영역입니다.'}
              </p>
            </div>

            <div className="md:col-span-4 rounded-lg border border-slate-800/80 bg-[#0A0F1A] p-4 space-y-2">
              <div className="text-xs font-medium text-slate-400">관련 개념</div>
              {currentStep?.relatedConcepts && currentStep.relatedConcepts.length > 0 ? (
                <div className="space-y-1.5">
                  {currentStep.relatedConcepts.map((concept) => (
                    <button
                      key={concept.id}
                      type="button"
                      disabled={!concept.targetStepId}
                      onClick={() =>
                        concept.targetStepId && jumpToStepId(concept.targetStepId)
                      }
                      className="w-full text-left text-xs text-slate-300 hover:text-[#D6AD55] disabled:hover:text-slate-300 disabled:cursor-default cursor-pointer transition-colors"
                    >
                      <span className="font-medium">{concept.title}</span>
                      {concept.summary && (
                        <span className="text-slate-500"> · {concept.summary}</span>
                      )}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500 leading-relaxed">
                  연결된 보조 개념 및 다른 단계로의 이동 링크가 표시될 영역입니다.
                </p>
              )}
            </div>
          </div>

          {/* Footer: Prev / Next + Progress Indicator */}
          <div className="rounded-lg border border-slate-800/80 bg-[#0A0F1A] px-4 py-3 space-y-2.5">
            <div className="h-1 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-[#D6AD55] transition-[width] duration-200"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={!canGoPrev}
                onClick={() => jumpToStepIndex(currentIndex - 1)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-700/80 bg-[#090D16] px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>이전 단계</span>
              </button>

              <div className="text-xs font-mono-tabular text-slate-300">
                {totalSteps > 0 ? `${currentIndex + 1} / ${totalSteps} 단계` : '0 / 0 단계'}
              </div>

              <button
                type="button"
                disabled={!canGoNext}
                onClick={() => jumpToStepIndex(currentIndex + 1)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-700/80 bg-[#090D16] px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                <span>다음 단계</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
