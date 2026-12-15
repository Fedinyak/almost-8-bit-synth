import { SEQUENCER_CONFIG } from '../../constants/sequencerConfig';
import { getStepsPerPattern } from '../math/sequencerGridMath';

const isLastStepOfPattern = (stepIndex) =>
  stepIndex ===
  getStepsPerPattern() - SEQUENCER_CONFIG.LAST_PATTERN_INDEX_OFFSET;

const isNotLastStepOfPattern = (stepIndex) => !isLastStepOfPattern(stepIndex);

const hasPendingJump = (jumpIndex) => jumpIndex !== null;

const isPatternOutOfBound = (patternIndex, maxCount) =>
  patternIndex >= maxCount;

const createHardwareCoordinates = (nextStep, nextPattern, nextJumpIndex) => ({
  nextStep,
  nextPattern,
  nextJumpIndex,
});

const resolveNextPatternAfterMeasure = (currentPattern, maxPatterns) => {
  const nextPatternCandidate =
    currentPattern + SEQUENCER_CONFIG.LAST_PATTERN_INDEX_OFFSET;

  return isPatternOutOfBound(nextPatternCandidate, maxPatterns)
    ? SEQUENCER_CONFIG.INITIAL_PATTERN_INDEX
    : nextPatternCandidate;
};

export const calculateNextHardwareCoordinates = (currentState, config) => {
  const { currentStep, currentPattern } = currentState;
  const { isLooping, pendingJumpIndex, maxPatterns } = config;

  if (isNotLastStepOfPattern(currentStep)) {
    return createHardwareCoordinates(
      currentStep + SEQUENCER_CONFIG.LAST_PATTERN_INDEX_OFFSET,
      currentPattern,
      pendingJumpIndex,
    );
  }

  const resetStep = SEQUENCER_CONFIG.TRACK_START_POSITION;

  if (hasPendingJump(pendingJumpIndex)) {
    return createHardwareCoordinates(
      resetStep,
      pendingJumpIndex,
      isLooping ? pendingJumpIndex : null,
    );
  }

  if (isLooping) {
    return createHardwareCoordinates(
      resetStep,
      currentPattern,
      pendingJumpIndex,
    );
  }

  return createHardwareCoordinates(
    resetStep,
    resolveNextPatternAfterMeasure(currentPattern, maxPatterns),
    pendingJumpIndex,
  );
};
