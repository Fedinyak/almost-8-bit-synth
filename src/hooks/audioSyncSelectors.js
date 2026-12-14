const EMPTY_SETTINGS_SNAPSHOT = Object.freeze({});

const getPatternsSlice = (state) => state.patterns;
const getPlayerSlice = (state) => state.player;
const getSoundSettingsSlice = (state) => state.soundSettings;

export const selectSynthData = (state) => getPatternsSlice(state).synthData;
export const selectDrumsData = (state) => getPatternsSlice(state).drumsData;
export const selectBpm = (state) => getPlayerSlice(state).bpm;

export const selectSynthSoundSettings = (state) =>
  getSoundSettingsSlice(state)?.synths || EMPTY_SETTINGS_SNAPSHOT;

export const selectSequencerPlayState = (state) =>
  getPlayerSlice(state).sequencerPlayState;
export const selectPendingPatternIndex = (state) =>
  getPlayerSlice(state).pendingPatternIndex;
export const selectIsLooping = (state) => getPlayerSlice(state).isLooping;
export const selectPendingDeleteLast = (state) =>
  getPlayerSlice(state).pendingDeleteLast;
export const selectCurrentPlayPatternIndex = (state) =>
  getPlayerSlice(state).currentPlayPatternIndex;
export const selectPatternCount = (state) => getPlayerSlice(state).patternCount;
export const selectSelectedPatternIndex = (state) =>
  getPlayerSlice(state).selectedPatternIndex;
