import { STEP_DURATION_NOTATION } from '../constants/constants';
import { PLAYBACK_STATES } from '../constants/audioEngineConfig';
import { startDrawingLoop, stopDrawingLoop } from '../audio/timeline/draw';
import { updateHardwareLoopState } from '../audio/timeline/scheduler';
import {
  isHardwareStateUnchanged,
  handleStepSync,
} from '../audio/timeline/schedulerUtils';

export const isPlaybackInactive = (state) => state !== PLAYBACK_STATES.START;

export const syncRefValue = (refContainer, value) => {
  refContainer.current = value;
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
  syncRefValue(cache.isLooping, state.isLooping);
  syncRefValue(cache.loopTarget, state.effectiveLoopTarget);
  syncRefValue(cache.playbackIndex, state.currentPlayPatternIndex);
  syncRefValue(cache.pendingIndex, state.pendingPatternIndex);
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

export const bindSequencerDrawingLoop = ({
  dispatch,
  pendingPatternRef,
  pendingDeleteLastRef,
  patternCountRef,
}) => {
  const drawingProcessId = startDrawingLoop(
    (time, hardwareStep, hardwarePattern) =>
      handleStepSync(
        time,
        hardwareStep,
        hardwarePattern,
        pendingPatternRef,
        dispatch,
        pendingDeleteLastRef,
        patternCountRef,
      ),
    STEP_DURATION_NOTATION,
  );

  return () => stopDrawingLoop(drawingProcessId);
};
