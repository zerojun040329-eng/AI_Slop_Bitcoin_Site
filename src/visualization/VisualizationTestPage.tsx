import React, { useState } from 'react';
import {
  getContentModuleById,
  getRegisteredContentModules,
} from './registry/contentRegistry';
import { ContentDetailFramework } from './components/ContentDetailFramework';
import { ContentExplorerView } from './components/ContentExplorerView';
import { EngineDesignPreview } from './components/EngineDesignPreview';

type ActiveWorkspaceView = 'explorer' | 'detail';

export const VisualizationTestPage: React.FC = () => {
  const modules = getRegisteredContentModules();
  const [view, setView] = useState<ActiveWorkspaceView>('explorer');
  const [selectedModuleId, setSelectedModuleId] = useState<string | null>(null);

  const selectedModule = getContentModuleById(selectedModuleId);

  const handleOpenModule = (moduleId: string) => {
    setSelectedModuleId(moduleId);
    setView('detail');
  };

  const handleInspectSkeleton = () => {
    setSelectedModuleId(null);
    setView('detail');
  };

  const handleBackToExplorer = () => {
    setSelectedModuleId(null);
    setView('explorer');
  };

  return (
    <div className="flex-1 flex flex-col bg-[#090D16] text-slate-100">
      {/* Page Header */}
      <header className="border-b border-slate-800/80 bg-[#0A0F1A] px-5 sm:px-8 py-5">
        <div className="max-w-6xl mx-auto flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1.5">
            <div className="text-xs text-slate-400">
              <span>범용 인터랙티브 시각화 엔진</span>
              <span aria-hidden="true"> · </span>
              <span>공통 레이아웃 프레임워크</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-50">
              시각화(테스트)
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 max-w-2xl">
              향후 다양한 주제를 동일한 선 중심 디자인 시스템과 단계별 화면 구조로 제작하기 위한 독립 시각화 엔진 및 프레임워크 테스트 공간입니다.
            </p>
          </div>

          {/* View Switcher: Explorer + Preview vs Detail Layout Skeleton */}
          <div
            role="tablist"
            aria-label="시각화 작업 화면 전환"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-[#090D16] p-1 self-start sm:self-auto shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={view === 'explorer'}
              onClick={handleBackToExplorer}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                view === 'explorer'
                  ? 'bg-slate-800 text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              콘텐츠 탐색 · 프리뷰
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === 'detail'}
              onClick={() => setView('detail')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                view === 'detail'
                  ? 'bg-slate-800 text-[#D6AD55]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              상세 화면 골격
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 px-5 sm:px-8 py-6">
        <div className="max-w-6xl mx-auto space-y-10">
          {view === 'explorer' ? (
            <>
              <ContentExplorerView
                modules={modules}
                onOpenModule={handleOpenModule}
                onInspectDetailSkeleton={handleInspectSkeleton}
              />
              <div className="border-t border-slate-800/80 pt-8">
                <EngineDesignPreview />
              </div>
            </>
          ) : (
            <ContentDetailFramework
              module={selectedModule}
              onBackToExplorer={handleBackToExplorer}
            />
          )}
        </div>
      </div>
    </div>
  );
};
