import { PLAYBACK_STATES } from '../../constants/audioEngineConfig';
import { SEQUENCER_CONFIG } from '../../constants/sequencerConfig';

const isFirstPatternIndex = (index) =>
  index === SEQUENCER_CONFIG.INITIAL_PATTERN_INDEX;

export const isPlayingState = (state) => state === PLAYBACK_STATES.START;
export const isPlaybackActive = (isPlaying) => Boolean(isPlaying);
export const isLoopDisabled = (isLooping) => !isLooping;
export const isPatternNotPlaying = (isActivePlayback) => !isActivePlayback;

export const isCurrentPatternPlaying = (currentPlayIndex, index) =>
  currentPlayIndex === index;

export const isPatternPendingTransition = (pendingIndex, index) =>
  pendingIndex === index;

export const hasNoPendingPattern = (pendingIndex) => pendingIndex === null;

export const isNoPendingOrTargetingSelf = (pendingIndex, index) =>
  hasNoPendingPattern(pendingIndex) || pendingIndex === index;

const isDefaultFirstPatternFallback = (selectedIndex, index) =>
  selectedIndex === false && isFirstPatternIndex(index);

export const isPatternSelectedOrFallbackFirst = (selectedIndex, index) =>
  selectedIndex === index ||
  isDefaultFirstPatternFallback(selectedIndex, index);
