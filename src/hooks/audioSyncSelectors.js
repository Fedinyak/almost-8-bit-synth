const EMPTY_SETTINGS_SNAPSHOT = Object.freeze({});

const getPatternsSlice = (state) => state.patterns;
const getPlayerSlice = (state) => state.player;
const getSoundSettingsSlice = (state) => state.soundSettings;

export const selectSynthData = (state) => getPatternsSlice(state).synthData;
export const selectDrumsData = (state) => getPatternsSlice(state).drumsData;
export const selectBpm = (state) => getPlayerSlice(state).bpm;
export const selectSequencerPlayState = (state) =>
  getPlayerSlice(state).sequencerPlayState;

export const selectSynthSoundSettings = (state) =>
  getSoundSettingsSlice(state)?.synths || EMPTY_SETTINGS_SNAPSHOT;
