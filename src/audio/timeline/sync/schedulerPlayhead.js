import { SEQUENCER_CONFIG } from '../../../constants/sequencerConfig';
import { calculateNextHardwareCoordinates } from '../../../utils/math/audioMathUtils';

let step = SEQUENCER_CONFIG.TRACK_START_POSITION;
let pattern = SEQUENCER_CONFIG.INITIAL_PATTERN_INDEX;
let maxPatterns = SEQUENCER_CONFIG.DEFAULT_PATTERN_COUNT;
let isLooping = false;
let pendingJumpIndex = null;

const isValidPatternIndex = (index) => typeof index === 'number';
const shouldLockSelectedPattern = (loopEnabled, selectedIndex) =>
  Boolean(loopEnabled && isValidPatternIndex(selectedIndex));

const resolvePendingJumpIndex = (newIsLooping, selectedIndex, pendingIndex) => {
  if (isValidPatternIndex(pendingIndex)) return pendingIndex;
  if (shouldLockSelectedPattern(newIsLooping, selectedIndex)) {
    return selectedIndex;
  }

  return null;
};

const resolveStartingPattern = (startingPattern) =>
  isValidPatternIndex(startingPattern)
    ? startingPattern
    : SEQUENCER_CONFIG.INITIAL_PATTERN_INDEX;

export const schedulerPlayhead = {
  getCoordinates() {
    return { currentStep: step, currentPattern: pattern };
  },

  getConfig() {
    return { isLooping, pendingJumpIndex, maxPatterns };
  },

  setLoopState(newIsLooping, selectedIndex, pendingIndex) {
    isLooping = newIsLooping;
    pendingJumpIndex = resolvePendingJumpIndex(
      newIsLooping,
      selectedIndex,
      pendingIndex,
    );
  },

  setMaxPatterns(count) {
    maxPatterns = count;
  },

  reset(startingPattern = SEQUENCER_CONFIG.INITIAL_PATTERN_INDEX) {
    step = SEQUENCER_CONFIG.TRACK_START_POSITION;
    pattern = resolveStartingPattern(startingPattern);
  },

  advance() {
    const nextState = calculateNextHardwareCoordinates(
      schedulerPlayhead.getCoordinates(),
      schedulerPlayhead.getConfig(),
    );

    step = nextState.nextStep;
    pattern = nextState.nextPattern;
    pendingJumpIndex = nextState.nextJumpIndex;
  },
};
