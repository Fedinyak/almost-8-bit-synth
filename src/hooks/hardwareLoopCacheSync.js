import { useRef, useMemo } from 'react';
import { updateHardwareLoopState } from '../audio/timeline/scheduler';
import { isHardwareStateUnchanged } from '../audio/timeline/hardwareStatePredicates';
import { writeRefValue } from './refUtils';

export const useHardwareLoopCache = () => {
  const isLooping = useRef(null);
  const loopTarget = useRef(null);
  const playbackIndex = useRef(null);
  const pendingIndex = useRef(null);

  return useMemo(
    () => ({
      isLooping,
      loopTarget,
      playbackIndex,
      pendingIndex,
    }),
    [],
  );
};

const calculateEffectiveLoopTarget = (
  isLooping,
  currentPlayIndex,
  selectedIndex,
) => (isLooping ? currentPlayIndex : selectedIndex);

const captureHardwareState = (
  isLooping,
  effectiveLoopTarget,
  currentPlayPatternIndex,
  pendingPatternIndex,
) => ({
  isLooping,
  effectiveLoopTarget,
  currentPlayPatternIndex,
  pendingPatternIndex,
});

const commitCacheValues = (cache, state) => {
  writeRefValue(cache.isLooping, state.isLooping);
  writeRefValue(cache.loopTarget, state.effectiveLoopTarget);
  writeRefValue(cache.playbackIndex, state.currentPlayPatternIndex);
  writeRefValue(cache.pendingIndex, state.pendingPatternIndex);
};

export const syncHardwareLoopIfChanged = (
  hardwareCache,
  {
    isLooping,
    currentPlayPatternIndex,
    selectedPatternIndex,
    pendingPatternIndex,
  },
) => {
  const effectiveLoopTarget = calculateEffectiveLoopTarget(
    isLooping,
    currentPlayPatternIndex,
    selectedPatternIndex,
  );

  const currentHardwareState = captureHardwareState(
    isLooping,
    effectiveLoopTarget,
    currentPlayPatternIndex,
    pendingPatternIndex,
  );

  if (isHardwareStateUnchanged(hardwareCache, currentHardwareState)) return;

  commitCacheValues(hardwareCache, currentHardwareState);

  updateHardwareLoopState(
    isLooping,
    effectiveLoopTarget,
    currentPlayPatternIndex,
    pendingPatternIndex,
  );
};
