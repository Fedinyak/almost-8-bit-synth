import { configureStore } from '@reduxjs/toolkit';
import noteSlice from './slices/noteSlice';
import playerReducer from './slices/playerSlice';
import patternsReducer from './slices/patternsSlice';
import soundSettingsReducer from './slices/soundSettingsSlice';

export const store = configureStore({
  reducer: {
    note: noteSlice,
    player: playerReducer,
    patterns: patternsReducer,
    soundSettings: soundSettingsReducer,
  },
});
