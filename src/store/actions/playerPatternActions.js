import { SEQUENCER_CONFIG } from '../../constants/sequencerConfig';
import { PLAYBACK_STATES } from '../../constants/audioEngineConfig';

const isStoppedState = (playState) => playState === PLAYBACK_STATES.STOP;
const isPausedState = (playState) => playState === PLAYBACK_STATES.PAUSE;
const isPlayingState = (playState) => playState === PLAYBACK_STATES.START;
const isLoopingEnabled = (state) => Boolean(state.isLooping);
const isBelowMinPatternCount = (state) =>
  state.patternCount <= SEQUENCER_CONFIG.MIN_PATTERN_COUNT;
const isIndexOutOfBounds = (index, patternCount) => index >= patternCount;
const isPlayingTargetPattern = (state, targetIndex) =>
  state.currentPlayPatternIndex === targetIndex;

export const canIncrementPatternCount = (state) =>
  state.patternCount < state.patternMaxCount;

export const canDecrementPatternCount = (state) =>
  state.patternCount > SEQUENCER_CONFIG.MIN_PATTERN_COUNT;

export const hasPendingDeletePattern = (state) =>
  state.pendingDeletePatternIndex !== null;

export const isPlayingSamePendingPattern = (state, targetPatternIndex) =>
  isPlayingState(state.sequencerPlayState) &&
  isPlayingTargetPattern(state, targetPatternIndex);

const calculateLastPatternIndex = (patternCount) =>
  Math.max(
    SEQUENCER_CONFIG.INITIAL_PATTERN_INDEX,
    patternCount - SEQUENCER_CONFIG.LAST_PATTERN_INDEX_OFFSET,
  );

export const safelyAdjustPlayBounds = (state) => {
  const lastValidIndex = calculateLastPatternIndex(state.patternCount);

  if (isIndexOutOfBounds(state.currentPlayPatternIndex, state.patternCount)) {
    state.currentPlayPatternIndex = lastValidIndex;
  }
  if (isIndexOutOfBounds(state.selectedPatternIndex, state.patternCount)) {
    state.selectedPatternIndex = lastValidIndex;
  }
};

export const decrementPatternCountAndBounds = (state) => {
  state.patternCount -= SEQUENCER_CONFIG.LAST_PATTERN_INDEX_OFFSET;
  safelyAdjustPlayBounds(state);
};

const dropPatternImmediately = (state) => {
  decrementPatternCountAndBounds(state);
  state.shouldDropPatternDataInstantly = true;
};

const handlePausedLastPatternRemoval = (state, lastPatternIndex) => {
  if (isPlayingTargetPattern(state, lastPatternIndex)) {
    state.currentPlayPatternIndex = SEQUENCER_CONFIG.INITIAL_PATTERN_INDEX;
    state.shouldRewindEngineOnPause = true;
  }

  dropPatternImmediately(state);
};

const handlePlayingLastPatternRemoval = (state, lastPatternIndex) => {
  if (isPlayingTargetPattern(state, lastPatternIndex)) {
    state.pendingDeleteLast = true;
    return;
  }

  dropPatternImmediately(state);
};

export const handleRemoveLastPatternRequest = (state) => {
  if (isBelowMinPatternCount(state)) return;

  const lastPatternIndex = calculateLastPatternIndex(state.patternCount);

  if (isStoppedState(state.sequencerPlayState)) {
    dropPatternImmediately(state);
    return;
  }

  if (isLoopingEnabled(state)) {
    state.pendingDeleteLast = true;
    return;
  }

  if (isPausedState(state.sequencerPlayState)) {
    handlePausedLastPatternRemoval(state, lastPatternIndex);
    return;
  }

  if (isPlayingState(state.sequencerPlayState)) {
    handlePlayingLastPatternRemoval(state, lastPatternIndex);
  }
};
