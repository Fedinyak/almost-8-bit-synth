import { createSlice } from '@reduxjs/toolkit';
import {
  MIN_OCTAVE,
  MAX_OCTAVE,
  DEFAULT_OCTAVE,
  OCTAVE_STEP,
} from '../../constants/constants';

const canDecreaseOctave = (currentOctave) => currentOctave > MIN_OCTAVE;
const canIncreaseOctave = (currentOctave) => currentOctave < MAX_OCTAVE;

const initialState = {
  activeNote: null,
  octave: DEFAULT_OCTAVE,
};

export const noteSlice = createSlice({
  name: 'note',
  initialState,
  reducers: {
    setActiveNote: (state, action) => {
      state.activeNote = action.payload;
    },
    decreaseOctave: (state) => {
      if (canDecreaseOctave(state.octave)) {
        state.octave -= OCTAVE_STEP;
      }
    },
    increaseOctave: (state) => {
      if (canIncreaseOctave(state.octave)) {
        state.octave += OCTAVE_STEP;
      }
    },
  },
});

export const { setActiveNote, decreaseOctave, increaseOctave } =
  noteSlice.actions;

export default noteSlice.reducer;
