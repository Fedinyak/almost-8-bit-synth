import { createSlice } from '@reduxjs/toolkit';
import { DRUM_PRESETS, SYNTH_PRESETS } from '../../constants/soundParamsConfig';
import { LFO_AUTOMATION_LIMITS } from '../../constants/lfoAutomationConfig';
import {
  buildInitialLfoAutomationState,
  createPatternSteps,
  createSeededPatternList,
  clonePatternSlice,
  excludePatternAt,
  applyStepCellUpdate,
  countExistingPatterns,
} from '../../utils/math/lfoAutomationUtils';
import { addPatternData, backupAndDropPatternData } from './patternsSlice';

const allInstrumentNames = Object.keys({
  ...DRUM_PRESETS,
  ...SYNTH_PRESETS,
});

const initialState = buildInitialLfoAutomationState(allInstrumentNames);

const isLanePresent = (lane) => Boolean(lane);
const isLaneUninitialized = (lane) => !lane.hasInitialized;
const hasBufferedSnapshots = (buffer) =>
  buffer.length > LFO_AUTOMATION_LIMITS.EMPTY_LENGTH;

const resolveLane = (state, instrumentName, paramKey) =>
  state.instruments?.[instrumentName]?.[paramKey] ?? null;

export const lfoAutomationSlice = createSlice({
  name: 'lfoAutomation',
  initialState,
  reducers: {
    enableLfoAutomation: (state, action) => {
      const { instrumentName, paramKey, seedValues } = action.payload;
      const lane = resolveLane(state, instrumentName, paramKey);
      if (!isLanePresent(lane)) return;

      if (isLaneUninitialized(lane)) {
        const patternCount = countExistingPatterns(state.instruments);
        lane.patterns = createSeededPatternList(
          paramKey,
          patternCount,
          seedValues,
        );
        lane.hasInitialized = true;
      }

      lane.enabled = true;
      lane.isEditing = true;
    },
    toggleLfoAutomationEditor: (state, action) => {
      const { instrumentName, paramKey } = action.payload;
      const lane = resolveLane(state, instrumentName, paramKey);
      if (!isLanePresent(lane)) return;

      lane.isEditing = !lane.isEditing;
    },
    disableLfoAutomation: (state, action) => {
      const { instrumentName, paramKey } = action.payload;
      const lane = resolveLane(state, instrumentName, paramKey);
      if (!isLanePresent(lane)) return;

      lane.enabled = false;
      lane.isEditing = false;
    },
    resetLfoAutomation: (state, action) => {
      const { instrumentName, paramKey, seedValues } = action.payload;
      const lane = resolveLane(state, instrumentName, paramKey);
      if (!isLanePresent(lane)) return;

      const patternCount = countExistingPatterns(state.instruments);
      lane.patterns = createSeededPatternList(
        paramKey,
        patternCount,
        seedValues,
      );
      lane.hasInitialized = true;
    },
    updateLfoAutomationStep: (state, action) => {
      const {
        instrumentName,
        paramKey,
        patternIndex,
        stepIndex,
        value,
        rateFieldKey,
      } = action.payload;
      const lane = resolveLane(state, instrumentName, paramKey);
      if (!isLanePresent(lane)) return;

      applyStepCellUpdate(
        lane,
        patternIndex,
        stepIndex,
        paramKey,
        value,
        rateFieldKey,
      );
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(addPatternData, (state) => {
        const hasSaved = hasBufferedSnapshots(state.deletedPatternsBuffer);
        const restored = hasSaved
          ? state.deletedPatternsBuffer.at(
              LFO_AUTOMATION_LIMITS.LAST_ELEMENT_OFFSET,
            )
          : null;

        if (hasSaved) {
          state.deletedPatternsBuffer = state.deletedPatternsBuffer.slice(
            LFO_AUTOMATION_LIMITS.ARRAY_START_INDEX,
            LFO_AUTOMATION_LIMITS.LAST_ELEMENT_OFFSET,
          );
        }

        Object.entries(state.instruments).forEach(([name, track]) => {
          Object.entries(track).forEach(([paramKey, lane]) => {
            const nextSteps = restored
              ? restored[name][paramKey]
              : createPatternSteps(paramKey);
            lane.patterns = [...lane.patterns, nextSteps];
          });
        });
      })
      .addCase(backupAndDropPatternData, (state, action) => {
        const targetIndex = action.payload;
        const snapshot = clonePatternSlice(state.instruments, targetIndex);
        state.deletedPatternsBuffer = [
          ...state.deletedPatternsBuffer,
          snapshot,
        ];

        Object.values(state.instruments).forEach((track) => {
          Object.values(track).forEach((lane) => {
            lane.patterns = excludePatternAt(lane.patterns, targetIndex);
          });
        });
      });
  },
});

export const {
  enableLfoAutomation,
  toggleLfoAutomationEditor,
  disableLfoAutomation,
  resetLfoAutomation,
  updateLfoAutomationStep,
} = lfoAutomationSlice.actions;

export default lfoAutomationSlice.reducer;
