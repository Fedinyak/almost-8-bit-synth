import { SEQUENCER_CONFIG } from '../constants/sequencerConfig';
import { getStepsPerPattern } from './sequencerGridMath';

const isLastStepOfPattern = (stepIndex) =>
  stepIndex ===
  getStepsPerPattern() - SEQUENCER_CONFIG.LAST_PATTERN_INDEX_OFFSET;

const isNotLastStepOfPattern = (stepIndex) => !isLastStepOfPattern(stepIndex);

const hasPendingJump = (jumpIndex) => jumpIndex !== null;

const isPatternOutOfBound = (patternIndex, maxCount) =>
  patternIndex >= maxCount;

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
    return {
      nextStep: currentStep + SEQUENCER_CONFIG.LAST_PATTERN_INDEX_OFFSET,
      nextPattern: currentPattern,
      nextJumpIndex: pendingJumpIndex,
    };
  }

  const resetStep = SEQUENCER_CONFIG.TRACK_START_POSITION;

  if (hasPendingJump(pendingJumpIndex)) {
    return {
      nextStep: resetStep,
      nextPattern: pendingJumpIndex,
      nextJumpIndex: isLooping ? pendingJumpIndex : null,
    };
  }

  if (isLooping) {
    return {
      nextStep: resetStep,
      nextPattern: currentPattern,
      nextJumpIndex: pendingJumpIndex,
    };
  }

  return {
    nextStep: resetStep,
    nextPattern: resolveNextPatternAfterMeasure(currentPattern, maxPatterns),
    nextJumpIndex: pendingJumpIndex,
  };
};
