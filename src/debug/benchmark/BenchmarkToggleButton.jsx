import React from 'react';
import { useSelector } from 'react-redux';
import { BENCHMARK_MODE_ID, BENCHMARK_LABELS } from './benchmarkConfig';
import { buildBenchmarkProjectSnapshot } from './benchmarkSnapshotBuilder';

const isBenchmarkMode = (mode) => mode === BENCHMARK_MODE_ID;

const resolveButtonLabel = (activeMode, pendingMode) => {
  if (isBenchmarkMode(pendingMode)) {
    return BENCHMARK_LABELS.QUEUED;
  }
  return isBenchmarkMode(activeMode)
    ? BENCHMARK_LABELS.ACTIVE
    : BENCHMARK_LABELS.IDLE;
};

export const BenchmarkToggleButton = ({
  activeMode,
  pendingMode,
  onRequestSnapshot,
  onRequestExit,
}) => {
  const synthData = useSelector((state) => state.patterns.synthData);
  const drumKitList = useSelector((state) => state.patterns.drumKitList);
  const synthsSettings = useSelector((state) => state.soundSettings.synths);

  const handleClick = () => {
    if (isBenchmarkMode(activeMode)) {
      onRequestExit();
      return;
    }

    const snapshot = buildBenchmarkProjectSnapshot({
      synthKeys: Object.keys(synthData),
      drumKitList,
      baseSynthsMap: synthsSettings,
    });
    onRequestSnapshot(snapshot);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className="toggle-benchmark-project-btn"
    >
      {resolveButtonLabel(activeMode, pendingMode)}
    </button>
  );
};

export default BenchmarkToggleButton;
