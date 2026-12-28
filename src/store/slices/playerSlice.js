import { createSlice } from '@reduxjs/toolkit';
import { SEQUENCER_CONFIG } from '../../constants/sequencerConfig';
import { SYNTH_LIST } from '../../constants/constants';
import { PLAYBACK_STATES } from '../../constants/audioEngineConfig';
import {
  canIncrementPatternCount,
  canDecrementPatternCount,
  hasPendingDeletePattern,
  isPlayingSamePendingPattern,
  decrementPatternCountAndBounds,
  handleRemoveLastPatternRequest,
} from '../actions/playerPatternActions';

const DRUMS_TAB_ID = 'drums';

const isFiniteBpmNumber = (value) =>
  typeof value === 'number' && Number.isFinite(value);

const normalizeBpmValue = (rawValue) => {
  const numericValue = Number(rawValue);
  if (
    rawValue === null ||
    rawValue === undefined ||
    !isFiniteBpmNumber(numericValue)
  ) {
    return null;
  }

  const stepped =
    Math.round(numericValue / SEQUENCER_CONFIG.BPM_STEP) *
    SEQUENCER_CONFIG.BPM_STEP;

  return Math.min(
    SEQUENCER_CONFIG.MAX_BPM,
    Math.max(SEQUENCER_CONFIG.MIN_BPM, stepped),
  );
};

const initialState = {
  bpm: SEQUENCER_CONFIG.DEFAULT_BPM,
  sequencerPlayState: PLAYBACK_STATES.STOP,
  isLooping: false,
  totalSteps: SEQUENCER_CONFIG.TOTAL_STEPS,
  sequencerStep: SEQUENCER_CONFIG.SEQUENCER_STEP,
  isFollowMode: true,
  patternCount: SEQUENCER_CONFIG.DEFAULT_PATTERN_COUNT,
  patternMaxCount: SEQUENCER_CONFIG.PATTERN_MAX_COUNT,
  currentPlayPatternIndex: SEQUENCER_CONFIG.INITIAL_PATTERN_INDEX,
  selectedPatternIndex: false,
  pendingPatternIndex: null,
  currentStep: SEQUENCER_CONFIG.TRACK_START_POSITION,
  pendingDeletePatternIndex: null,
  pendingDeleteLast: false,
  tabs: [DRUMS_TAB_ID, ...SYNTH_LIST],
  activeTabIndex: SEQUENCER_CONFIG.INITIAL_PATTERN_INDEX,
  activeSoundControlDrumTabIndex: SEQUENCER_CONFIG.INITIAL_PATTERN_INDEX,
  shouldRewindEngineOnPause: false,
  shouldDropPatternDataInstantly: false,
};

export const playerSlice = createSlice({
  name: 'player',
  initialState,
  reducers: {
    setBpm: (state, action) => {
      const nextBpm = normalizeBpmValue(action.payload);
      if (nextBpm === null) return;

      state.bpm = nextBpm;
    },
    setIsLoopingTrue: (state) => {
      state.isLooping = true;
    },
    setIsLoopingFalse: (state) => {
      state.isLooping = false;
    },
    setSequencerPlayState: (state, action) => {
      state.sequencerPlayState = action.payload;
    },
    setCurrentStep: (state, action) => {
      state.currentStep = action.payload;
    },
    setCurrentPlayPatternIndex: (state, action) => {
      state.currentPlayPatternIndex = action.payload;
    },
    setSelectedPatternIndex: (state, action) => {
      state.selectedPatternIndex = action.payload;
    },
    setFollowModeTrue: (state) => {
      state.isFollowMode = true;
    },
    setFollowModeFalse: (state) => {
      state.isFollowMode = false;
    },
    setPendingPattern: (state, action) => {
      state.pendingPatternIndex = action.payload;
      if (isPlayingSamePendingPattern(state, action.payload)) {
        state.currentPlayPatternIndex = null;
      }
    },
    clearPendingPattern: (state) => {
      state.pendingPatternIndex = null;
    },
    incrementPatternCount: (state) => {
      if (canIncrementPatternCount(state)) {
        state.patternCount += SEQUENCER_CONFIG.LAST_PATTERN_INDEX_OFFSET;
      }
    },
    resetPatternBoundsForProject: (state, action) => {
      state.patternCount = action.payload;
      state.currentPlayPatternIndex = SEQUENCER_CONFIG.INITIAL_PATTERN_INDEX;
      state.selectedPatternIndex = false;
      state.pendingPatternIndex = null;
      state.pendingDeletePatternIndex = null;
      state.pendingDeleteLast = false;
      state.currentStep = SEQUENCER_CONFIG.TRACK_START_POSITION;
      state.isLooping = false;
    },
    scheduleDeletePattern: (state, action) => {
      state.pendingDeletePatternIndex = action.payload;
    },
    applyDeletePatternCount: (state) => {
      if (hasPendingDeletePattern(state)) {
        decrementPatternCountAndBounds(state);
        state.pendingDeletePatternIndex = null;
      }
    },
    decrementPatternCountSync: (state) => {
      if (canDecrementPatternCount(state)) {
        decrementPatternCountAndBounds(state);
      }
    },
    scheduleDeleteLastPattern: (state) => {
      if (canDecrementPatternCount(state)) {
        state.pendingDeleteLast = true;
      }
    },
    clearPendingDeleteLastPattern: (state) => {
      state.pendingDeleteLast = false;
    },
    setActiveTabByIndex: (state, action) => {
      state.activeTabIndex = action.payload;
    },
    setActiveSoundControlDrumTabIndex: (state, action) => {
      state.activeSoundControlDrumTabIndex = action.payload;
    },
    requestRemoveLastPattern: (state) => {
      handleRemoveLastPatternRequest(state);
    },
    clearEngineControlSignals: (state) => {
      state.shouldRewindEngineOnPause = false;
      state.shouldDropPatternDataInstantly = false;
    },
  },
});

export const {
  setBpm,
  setIsLoopingTrue,
  setIsLoopingFalse,
  setSequencerPlayState,
  setCurrentStep,
  setCurrentPlayPatternIndex,
  setSelectedPatternIndex,
  setFollowModeTrue,
  setFollowModeFalse,
  setPendingPattern,
  clearPendingPattern,
  incrementPatternCount,
  resetPatternBoundsForProject,
  scheduleDeletePattern,
  applyDeletePatternCount,
  decrementPatternCountSync,
  scheduleDeleteLastPattern,
  clearPendingDeleteLastPattern,
  setActiveTabByIndex,
  setActiveSoundControlDrumTabIndex,
  requestRemoveLastPattern,
  clearEngineControlSignals,
} = playerSlice.actions;

export default playerSlice.reducer;
