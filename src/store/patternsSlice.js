import { createSlice } from '@reduxjs/toolkit';
import { SEQUENCER_CONFIG } from '../constants/sequencerConfig';
import {
  INITIAL_SYNTH_DATA,
  INITIAL_DRUM_KIT_LIST,
  INITIAL_DRUMS_DATA,
} from '../constants/defaultPatternsConfig';
import {
  hasDeletedPatternsInBuffer,
  updateSynthNoteStep,
  toggleDrumTrackStep,
  pushPatternToAllInstruments,
  backupAndDropPatternFromAllInstruments,
} from './patternBufferOperations';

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
      updateSynthNoteStep(state, action.payload);
    },
    toggleDrumStep: (state, action) => {
      toggleDrumTrackStep(state, action.payload);
    },
    addPatternData: (state) => {
      const sourceData = hasDeletedPatternsInBuffer(state.deletedPatternsBuffer)
        ? state.deletedPatternsBuffer.pop()
        : null;
      pushPatternToAllInstruments(state, sourceData);
    },
    backupAndDropPatternData: (state, action) => {
      backupAndDropPatternFromAllInstruments(state, action.payload);
    },
  },
});

export const {
  setSequencerInstrumentNote,
  toggleDrumStep,
  addPatternData,
  backupAndDropPatternData,
} = patternsSlice.actions;

export default patternsSlice.reducer;
