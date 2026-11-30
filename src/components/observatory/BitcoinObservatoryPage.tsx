import React, { useEffect, useState } from 'react';
import { useBitcoinObservatory } from '../../hooks/useBitcoinObservatory';
import type { ObservatorySelection } from '../../types/observatory';
import { ObservatoryCanvas, type ObservatoryQualityMode } from './ObservatoryCanvas';
import { ObservatoryHud } from './ObservatoryHud';

interface BitcoinObservatoryPageProps {
  isActive: boolean;
}

export const BitcoinObservatoryPage: React.FC<BitcoinObservatoryPageProps> = ({ isActive }) => {
  const { snapshot, wsStatus, blockEventSeq } = useBitcoinObservatory(isActive);
  const [selection, setSelection] = useState<ObservatorySelection | null>(null);
  const [qualityMode, setQualityMode] = useState<ObservatoryQualityMode>('high');

  useEffect(() => {
    if (!selection) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelection(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selection]);

  const handleToggleQuality = () => {
    setQualityMode((prev) => (prev === 'high' ? 'eco' : 'high'));
  };

  const handleSelectLatestBlock = () => {
    const latest = snapshot?.blocks[0];
    if (!latest) return;
    setSelection({ kind: 'block', block: latest });
  };

  return (
    <section
      id="bitcoin-observatory-stage"
      aria-label="Bitcoin Observatory — The Living Network"
      className="relative flex-1 w-full h-screen min-h-[600px] overflow-hidden bg-[#05070B]"
    >
      <ObservatoryCanvas
        active={isActive}
        snapshot={snapshot}
        blockEventSeq={blockEventSeq}
        qualityMode={qualityMode}
        onSelect={setSelection}
      />
      <ObservatoryHud
        snapshot={snapshot}
        wsStatus={wsStatus}
        blockEventSeq={blockEventSeq}
        selection={selection}
        qualityMode={qualityMode}
        onToggleQuality={handleToggleQuality}
        onClearSelection={() => setSelection(null)}
        onSelectLatestBlock={handleSelectLatestBlock}
      />
    </section>
  );
};
