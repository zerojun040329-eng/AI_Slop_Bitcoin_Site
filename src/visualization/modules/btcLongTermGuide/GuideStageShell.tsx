import React, { useState } from 'react';
import { AlertTriangle, ChevronDown, RefreshCw } from 'lucide-react';
import type { CustomStageProps } from '../../registry/customStageRegistry';
import { useBtcGuideData, type BtcGuideDataBundle } from './useBtcGuideData';

interface GuideStageShellProps {
  stageProps: CustomStageProps;
  headerRight?: React.ReactNode;
  children: (bundle: BtcGuideDataBundle) => React.ReactNode;
}

export const GuideStageShell: React.FC<GuideStageShellProps> = ({
  stageProps,
  headerRight,
  children,
}) => {
  const { data, loading, error, refresh } = useBtcGuideData();
  const [notesOpen, setNotesOpen] = useState(false);
  const { step } = stageProps;

  if (loading && !data) {
    return (
      <div className="rounded-lg border border-slate-800/90 bg-[#0B111E] px-6 py-24 flex flex-col items-center justify-center text-center gap-3">
        <RefreshCw className="h-5 w-5 text-[#D6AD55] animate-spin" />
        <div className="text-xs font-medium text-slate-200">
          실제 BTC 일봉 데이터를 불러오는 중입니다
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-lg border border-rose-900/60 bg-[#0B111E] px-6 py-20 flex flex-col items-center justify-center text-center gap-3">
        <AlertTriangle className="h-5 w-5 text-[#E77B7B]" />
        <div className="text-xs text-slate-200">
          {error ?? 'BTC 장기 일봉 데이터를 불러오지 못했습니다.'}
        </div>
        <button
          type="button"
          onClick={refresh}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800 cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>다시 시도</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Compact Documentary Header: Question + Key Sentence */}
      <div className="rounded-lg border border-slate-800/80 bg-[#0A0F1A] px-4 py-3.5 flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1 min-w-0">
          {step.coreQuestion && (
            <div className="text-xs font-medium text-[#D6AD55]">
              {step.coreQuestion}
            </div>
          )}
          <p className="text-sm text-slate-100 leading-snug">
            {step.shortDescription}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {headerRight}
          {step.cautionNotes && step.cautionNotes.length > 0 && (
            <button
              type="button"
              onClick={() => setNotesOpen((prev) => !prev)}
              aria-expanded={notesOpen}
              className="inline-flex items-center gap-1 rounded-md border border-slate-700/80 bg-[#090D16] px-2.5 py-1.5 text-xs text-slate-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>보충 설명</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-150 ${
                  notesOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
          )}
        </div>
      </div>

      {/* Expandable Caution / Context Notes (keeps main visual clean by default) */}
      {notesOpen && step.cautionNotes && step.cautionNotes.length > 0 && (
        <div className="rounded-lg border border-slate-800/80 bg-[#0A0F1A] px-4 py-3 text-xs text-slate-300 space-y-1">
          {step.cautionNotes.map((note, idx) => (
            <div key={idx} className="flex items-start gap-2">
              <span className="text-[#D6AD55] shrink-0">·</span>
              <span className="leading-relaxed">{note}</span>
            </div>
          ))}
        </div>
      )}

      {/* Main Visual Stage */}
      {children(data)}
    </div>
  );
};
