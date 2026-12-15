import { SEQUENCER_CONFIG } from '../../../constants/sequencerConfig';
import { transport } from '../clock/transport';
import { schedulerPlayhead } from '../sync/schedulerPlayhead';
import { syncNextStepAudioTime } from '../scheduler/schedulerCore';
import { getStepsPerPattern } from '../../../utils/math/audioMathUtils';

const calculateStepDurationSec = () => {
  const secondsPerMeasure = transport.getSecondsPerMeasure();
  return secondsPerMeasure / getStepsPerPattern();
};

export const resetHardwareCounters = (
  startingPattern = SEQUENCER_CONFIG.INITIAL_PATTERN_INDEX,
) => {
  syncNextStepAudioTime(calculateStepDurationSec());
  schedulerPlayhead.reset(startingPattern);
};

export const updateHardwarePatternBounds = (count) => {
  schedulerPlayhead.setMaxPatterns(count);
};

export const updateHardwareLoopState = (
  isLooping,
  selectedPatternIndex,
  _currentPlayPatternIndex,
  pendingPatternIndex,
) => {
  schedulerPlayhead.setLoopState(
    isLooping,
    selectedPatternIndex,
    pendingPatternIndex,
  );
};

export const getHardwareLoopState = () => {
  const { isLooping, pendingJumpIndex } = schedulerPlayhead.getConfig();
  return { isLooping, loopPatternIndex: pendingJumpIndex };
};
