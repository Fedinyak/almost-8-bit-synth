import { STEPS_IN_MEASURE } from '../../../constants/constants';
import { SEQUENCER_CONFIG } from '../../../constants/sequencerConfig';

const LAST_STEP_INDEX =
  STEPS_IN_MEASURE - SEQUENCER_CONFIG.LAST_PATTERN_INDEX_OFFSET;

const isRefValueEqual = (refContainer, targetValue) =>
  refContainer.current === targetValue;

export const isLastStepOfPattern = (step) => step === LAST_STEP_INDEX;
export const hasPendingPattern = (patternIndex) => patternIndex !== null;
export const shouldDeleteLastPattern = (pendingDeleteLastRef) =>
  Boolean(pendingDeleteLastRef?.current);

export const isHardwareStateUnchanged = (cache, current) =>
  isRefValueEqual(cache.isLooping, current.isLooping) &&
  isRefValueEqual(cache.loopTarget, current.effectiveLoopTarget) &&
  isRefValueEqual(cache.playbackIndex, current.currentPlayPatternIndex) &&
  isRefValueEqual(cache.pendingIndex, current.pendingPatternIndex);
