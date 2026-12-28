import { createSlice } from '@reduxjs/toolkit';
import { DRUM_PRESETS, SYNTH_PRESETS } from '../../constants/soundParamsConfig';
import {
  LFO_AUTOMATION_PARAM_KEYS,
  LFO_AUTOMATION_RATE_FIELD_KEYS,
} from '../../constants/lfoAutomationConfig';
import {
  buildInitialLfoAutomationState,
  createSeededPatternList,
  applyStepCellUpdate,
  countExistingPatterns,
} from '../../utils/math/lfoAutomationUtils';
import {
  convertSyncNoteToRateHz,
  findNearestSyncNoteIndex,
} from '../../audio/dsp/shared/lfoRateUtils';
import {
  appendAutomationPattern,
  duplicateAutomationPattern,
  archiveAndDropAutomationPattern,
} from '../utils/lfoAutomationPatternSync';
import {
  addPatternData,
  duplicatePatternData,
  backupAndDropPatternData,
  replaceProjectPatterns,
} from './patternsSlice';

const allInstrumentNames = Object.keys({
  ...DRUM_PRESETS,
  ...SYNTH_PRESETS,
});

const initialState = buildInitialLfoAutomationState(allInstrumentNames);

const isLanePresent = (lane) => Boolean(lane);
const isLaneUninitialized = (lane) => !lane.hasInitialized;
const hasDirectAutomationSnapshot = (payload) =>
  Boolean(payload && typeof payload === 'object' && payload.lfoAutomation);

const resolveLane = (state, instrumentName, paramKey) =>
  state.instruments?.[instrumentName]?.[paramKey] ?? null;

const convertRateStepCell = (cell, targetSync) => {
  if (targetSync) {
    return {
      ...cell,
      [LFO_AUTOMATION_RATE_FIELD_KEYS.SYNC_NOTE]: findNearestSyncNoteIndex(
        cell?.[LFO_AUTOMATION_RATE_FIELD_KEYS.HZ],
      ),
    };
  }

  return {
    ...cell,
    [LFO_AUTOMATION_RATE_FIELD_KEYS.HZ]: convertSyncNoteToRateHz(
      cell?.[LFO_AUTOMATION_RATE_FIELD_KEYS.SYNC_NOTE],
    ),
  };
};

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
    convertLfoRateAutomationMode: (state, action) => {
      const { instrumentName, targetSync } = action.payload;
      const rateLane = resolveLane(
        state,
        instrumentName,
        LFO_AUTOMATION_PARAM_KEYS.RATE,
      );
      if (!isLanePresent(rateLane) || isLaneUninitialized(rateLane)) return;

      rateLane.patterns = rateLane.patterns.map((patternSteps) =>
        patternSteps.map((cell) => convertRateStepCell(cell, targetSync)),
      );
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
      .addCase(duplicatePatternData, (state, action) => {
        duplicateAutomationPattern(state, action.payload);
      })
      .addCase(backupAndDropPatternData, (state, action) => {
        archiveAndDropAutomationPattern(state, action.payload);
      })
      .addCase(replaceProjectPatterns, (_, action) =>
        hasDirectAutomationSnapshot(action.payload)
          ? action.payload.lfoAutomation
          : buildInitialLfoAutomationState(allInstrumentNames),
      );
  },
});

export const {
  enableLfoAutomation,
  toggleLfoAutomationEditor,
  disableLfoAutomation,
  resetLfoAutomation,
  convertLfoRateAutomationMode,
  updateLfoAutomationStep,
} = lfoAutomationSlice.actions;

export default lfoAutomationSlice.reducer;
