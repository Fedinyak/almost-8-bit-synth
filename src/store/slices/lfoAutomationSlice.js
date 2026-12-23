import { createSlice } from '@reduxjs/toolkit';
import { DRUM_PRESETS, SYNTH_PRESETS } from '../../constants/soundParamsConfig';
import {
  buildInitialLfoAutomationState,
  createSeededPatternList,
  applyStepCellUpdate,
  countExistingPatterns,
} from '../../utils/math/lfoAutomationUtils';
import {
  appendAutomationPattern,
  archiveAndDropAutomationPattern,
} from '../utils/lfoAutomationPatternSync';
import { addPatternData, backupAndDropPatternData } from './patternsSlice';

const allInstrumentNames = Object.keys({
  ...DRUM_PRESETS,
  ...SYNTH_PRESETS,
});

const initialState = buildInitialLfoAutomationState(allInstrumentNames);

const isLanePresent = (lane) => Boolean(lane);
const isLaneUninitialized = (lane) => !lane.hasInitialized;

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

      const updatedSteps = applyStepCellUpdate(
        lane.patterns?.[patternIndex],
        stepIndex,
        paramKey,
        value,
        rateFieldKey,
      );
      if (updatedSteps) {
        lane.patterns[patternIndex] = updatedSteps;
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(addPatternData, (state) => {
        appendAutomationPattern(state);
      })
      .addCase(backupAndDropPatternData, (state, action) => {
        archiveAndDropAutomationPattern(state, action.payload);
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
