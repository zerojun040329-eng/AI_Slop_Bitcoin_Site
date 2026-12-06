import React from 'react';
import { ArrowRight, Layers } from 'lucide-react';
import {
  DIFFICULTY_LABELS,
  type VisualizationContentModule,
} from '../schema/contentSchema';

interface ContentExplorerViewProps {
  modules: readonly VisualizationContentModule[];
  onOpenModule: (moduleId: string) => void;
  onInspectDetailSkeleton: () => void;
}

export const ContentExplorerView: React.FC<ContentExplorerViewProps> = ({
  modules,
  onOpenModule,
  onInspectDetailSkeleton,
}) => {
  return (
    <section aria-labelledby="content-explorer-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h2
            id="content-explorer-heading"
            className="text-base font-semibold text-slate-100 tracking-tight"
          >
            콘텐츠 목록
          </h2>
          <p className="text-xs text-slate-400">
            향후 주제별 인터랙티브 시각화 모듈이 추가되면 이 영역에 표시됩니다.
          </p>
        </div>

        <button
          type="button"
          onClick={onInspectDetailSkeleton}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-700/80 bg-[#0A0F1A] px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800/80 hover:text-white transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0"
        >
          <span>상세 화면 골격 보기</span>
          <ArrowRight className="h-3.5 w-3.5 text-[#D6AD55]" />
        </button>
      </div>

      {modules.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-800 bg-[#0A0F1A]/80 px-6 py-12 text-center">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-md border border-slate-800 bg-[#0B111E] text-slate-400">
            <Layers className="h-5 w-5" />
          </div>
          <h3 className="mt-4 text-sm font-medium text-slate-200">
            아직 등록된 시각화 콘텐츠가 없습니다
          </h3>
          <p className="mt-1.5 mx-auto max-w-md text-xs leading-relaxed text-slate-400">
            현재 화면은 범용 시각화 엔진과 콘텐츠 프레임워크의 기본 구조를 검증하기 위한 빈 상태입니다.
            새 모듈을 등록하면 목록 탐색과 단계별 상세 화면이 자동으로 연결됩니다.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onInspectDetailSkeleton}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#D6AD55]/50 bg-[#D6AD55]/10 px-4 py-2 text-xs font-medium text-[#D6AD55] hover:bg-[#D6AD55]/15 transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>상세 레이아웃 골격 확인</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {modules.map((mod) => (
            <button
              key={mod.id}
              type="button"
              onClick={() => onOpenModule(mod.id)}
              className="group text-left rounded-lg border border-slate-800/90 bg-[#0A0F1A] p-5 hover:border-[#D6AD55]/50 hover:bg-[#0E1422] transition-colors duration-150 cursor-pointer flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <span>{mod.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{DIFFICULTY_LABELS[mod.difficulty]}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">{mod.steps.length}단계</span>
                </div>
                <h3 className="text-sm font-semibold text-slate-100 group-hover:text-[#D6AD55] transition-colors">
                  {mod.title}
                </h3>
                {mod.subtitle && (
                  <p className="text-[11px] font-mono-tabular text-[#D6AD55]/85 leading-snug">
                    {mod.subtitle}
                  </p>
                )}
                <p className="text-xs leading-relaxed text-slate-400 line-clamp-2">
                  {mod.description}
                </p>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-slate-800/70">
                <span>단계별 탐색 열기</span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-500 group-hover:text-[#D6AD55] transition-colors" />
              </div>
            </button>
          ))}
        </div>
      )}
    </section>
  );
};
