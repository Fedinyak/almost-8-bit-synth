import { createSlice } from '@reduxjs/toolkit';
import { SEQUENCER_CONFIG } from '../../constants/sequencerConfig';
import {
  INITIAL_SYNTH_DATA,
  INITIAL_DRUM_KIT_LIST,
  INITIAL_DRUMS_DATA,
  DEFAULT_SYNTH_NOTE_DURATION,
  DRUM_STEP_OFF,
  DRUM_STEP_ON,
} from '../../constants/defaultPatternsConfig';
import {
  hasItems,
  isPatternDirty,
  createEmptyPattern,
  clonePatternAt,
} from '../utils/patternHelpers';
import {
  PROJECT_PRESET_MODES,
  buildEmptyProjectPatterns,
  buildDemoProjectPatterns,
} from '../utils/projectPresetBuilder';

const LAST_ELEMENT_OFFSET = -1;
const ARRAY_START_INDEX = 0;

const isDrumStepOn = (step) => step === DRUM_STEP_ON;
const excludeIndex = (list, targetIndex) =>
  list.filter((_, idx) => idx !== targetIndex);
const isValidPatternIndex = (targetIndex, totalCount) =>
  typeof targetIndex === 'number' &&
  targetIndex >= ARRAY_START_INDEX &&
  targetIndex < totalCount;
const canAppendMorePatterns = (totalCount) =>
  totalCount < SEQUENCER_CONFIG.PATTERN_MAX_COUNT;
const hasDirectPatternSnapshot = (payload) =>
  Boolean(
    payload &&
    typeof payload === 'object' &&
    payload.synthData &&
    payload.drumsData,
  );
const isEmptyProjectMode = (mode) => mode === PROJECT_PRESET_MODES.EMPTY;

const resolveProjectPatternsBundle = (payload, synthKeys, drumKitList) => {
  if (hasDirectPatternSnapshot(payload)) {
    return payload;
  }
  return isEmptyProjectMode(payload)
    ? buildEmptyProjectPatterns(synthKeys, drumKitList)
    : buildDemoProjectPatterns();
};

const getSynthStep = (state, { instrument, patternIndex, step }) =>
  state.synthData[instrument].patterns[patternIndex][step];

const getDrumTrack = (state, { patternIndex, drumName }) =>
  state.drumsData.patterns[patternIndex][drumName];

const initialState = {
  visibleNotesCount: SEQUENCER_CONFIG.VISIBLE_NOTES_COUNT,
  deletedPatternsBuffer: [],
  synthData: INITIAL_SYNTH_DATA,
  drumKitList: INITIAL_DRUM_KIT_LIST,
  drumsData: INITIAL_DRUMS_DATA,
};

export const patternsSlice = createSlice({
  name: 'patterns',
  initialState,
  reducers: {
    setSequencerInstrumentNote: (state, action) => {
      const targetStep = getSynthStep(state, action.payload);
      targetStep.note = action.payload.note;
      targetStep.duration = DEFAULT_SYNTH_NOTE_DURATION;
    },
    toggleDrumStep: (state, action) => {
      const { stepIndex } = action.payload;
      const track = getDrumTrack(state, action.payload);
      track[stepIndex] = isDrumStepOn(track[stepIndex])
        ? DRUM_STEP_OFF
        : DRUM_STEP_ON;
    },
    addPatternData: (state) => {
      const synthKeys = Object.keys(state.synthData);
      const hasSaved = hasItems(state.deletedPatternsBuffer);

      const bundle = hasSaved
        ? state.deletedPatternsBuffer.at(LAST_ELEMENT_OFFSET)
        : createEmptyPattern(synthKeys, state.drumKitList);

      if (hasSaved) {
        state.deletedPatternsBuffer = state.deletedPatternsBuffer.slice(
          ARRAY_START_INDEX,
          LAST_ELEMENT_OFFSET,
        );
      }

      synthKeys.forEach((key) => {
        state.synthData[key].patterns = [
          ...state.synthData[key].patterns,
          bundle.synths[key],
        ];
      });

      state.drumsData.patterns = [...state.drumsData.patterns, bundle.drums];
    },
    duplicatePatternData: (state, action) => {
      const targetIndex = action.payload;
      const currentTotal = state.drumsData.patterns.length;
      if (
        !canAppendMorePatterns(currentTotal) ||
        !isValidPatternIndex(targetIndex, currentTotal)
      ) {
        return;
      }

      const clonedBundle = clonePatternAt(
        state.synthData,
        state.drumsData.patterns,
        targetIndex,
      );

      Object.keys(state.synthData).forEach((key) => {
        state.synthData[key].patterns = [
          ...state.synthData[key].patterns,
          clonedBundle.synths[key],
        ];
      });

      state.drumsData.patterns = [
        ...state.drumsData.patterns,
        clonedBundle.drums,
      ];
    },
    backupAndDropPatternData: (state, action) => {
      const targetIndex = action.payload;

      if (
        isPatternDirty(state.synthData, state.drumsData.patterns, targetIndex)
      ) {
        const snapshot = clonePatternAt(
          state.synthData,
          state.drumsData.patterns,
          targetIndex,
        );
        state.deletedPatternsBuffer = [
          ...state.deletedPatternsBuffer,
          snapshot,
        ];
      }

      Object.keys(state.synthData).forEach((key) => {
        state.synthData[key].patterns = excludeIndex(
          state.synthData[key].patterns,
          targetIndex,
        );
      });

      state.drumsData.patterns = excludeIndex(
        state.drumsData.patterns,
        targetIndex,
      );
    },
    replaceProjectPatterns: (state, action) => {
      const synthKeys = Object.keys(state.synthData);
      const nextBundle = resolveProjectPatternsBundle(
        action.payload,
        synthKeys,
        state.drumKitList,
      );

      state.synthData = nextBundle.synthData;
      state.drumsData = nextBundle.drumsData;
      state.deletedPatternsBuffer = [];
    },
  },
});

export const {
  setSequencerInstrumentNote,
  toggleDrumStep,
  addPatternData,
  duplicatePatternData,
  backupAndDropPatternData,
  replaceProjectPatterns,
} = patternsSlice.actions;

export default patternsSlice.reducer;
