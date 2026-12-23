import {
  LFO_AUTOMATION_PARAM_KEYS,
  LFO_AUTOMATION_RATE_FIELD_KEYS,
  LFO_AUTOMATION_DEFAULTS,
  LFO_AUTOMATION_LIMITS,
} from '../../constants/lfoAutomationConfig';
import {
  LFO_DEFAULT_RATE_HZ,
  LFO_DEFAULT_SYNC_NOTE_INDEX,
  LFO_DEFAULT_DEPTH_MULTIPLIER,
} from '../../constants/audioEngineConfig';

const isPresent = (value) => value !== null && value !== undefined;
const isRateParam = (paramKey) => paramKey === LFO_AUTOMATION_PARAM_KEYS.RATE;
const isDepthParam = (paramKey) => paramKey === LFO_AUTOMATION_PARAM_KEYS.DEPTH;
const isRateFieldValid = (fieldKey) =>
  fieldKey === LFO_AUTOMATION_RATE_FIELD_KEYS.HZ ||
  fieldKey === LFO_AUTOMATION_RATE_FIELD_KEYS.SYNC_NOTE;
const isAutomationLaneEnabled = (lane) => Boolean(lane && lane.enabled);
const isValidStepCell = (cell) => isPresent(cell);

const cloneValue = (value) =>
  typeof value === 'object' && isPresent(value) ? { ...value } : value;

export const createRateStepCell = (
  hz = LFO_AUTOMATION_DEFAULTS.RATE_HZ,
  syncNote = LFO_AUTOMATION_DEFAULTS.SYNC_NOTE_INDEX,
) => ({
  [LFO_AUTOMATION_RATE_FIELD_KEYS.HZ]: hz,
  [LFO_AUTOMATION_RATE_FIELD_KEYS.SYNC_NOTE]: syncNote,
});

export const createPatternSteps = (
  paramKey,
  seedValues = {},
  stepsCount = LFO_AUTOMATION_DEFAULTS.STEPS_PER_PATTERN,
) => {
  if (isRateParam(paramKey)) {
    const hz = seedValues.hz ?? LFO_AUTOMATION_DEFAULTS.RATE_HZ;
    const syncNote =
      seedValues.syncNote ?? LFO_AUTOMATION_DEFAULTS.SYNC_NOTE_INDEX;

    return Array.from({ length: stepsCount }, () =>
      createRateStepCell(hz, syncNote),
    );
  }

  const depth = seedValues.depth ?? LFO_AUTOMATION_DEFAULTS.DEPTH;
  return Array.from({ length: stepsCount }, () => depth);
};

export const createSeededPatternList = (paramKey, patternCount, seedValues) =>
  Array.from({ length: patternCount }, () =>
    createPatternSteps(paramKey, seedValues),
  );

export const createAutomationLane = (
  paramKey,
  patternCount = LFO_AUTOMATION_DEFAULTS.INITIAL_PATTERN_COUNT,
  seedValues = {},
) => ({
  enabled: LFO_AUTOMATION_DEFAULTS.ENABLED,
  isEditing: LFO_AUTOMATION_DEFAULTS.IS_EDITING,
  hasInitialized: LFO_AUTOMATION_DEFAULTS.HAS_INITIALIZED,
  patterns: createSeededPatternList(paramKey, patternCount, seedValues),
});

export const createInstrumentAutomation = (
  patternCount = LFO_AUTOMATION_DEFAULTS.INITIAL_PATTERN_COUNT,
) => ({
  [LFO_AUTOMATION_PARAM_KEYS.RATE]: createAutomationLane(
    LFO_AUTOMATION_PARAM_KEYS.RATE,
    patternCount,
  ),
  [LFO_AUTOMATION_PARAM_KEYS.DEPTH]: createAutomationLane(
    LFO_AUTOMATION_PARAM_KEYS.DEPTH,
    patternCount,
  ),
});

export const buildInitialLfoAutomationState = (
  instrumentNames,
  patternCount = LFO_AUTOMATION_DEFAULTS.INITIAL_PATTERN_COUNT,
) => {
  const instruments = Object.fromEntries(
    instrumentNames.map((name) => [
      name,
      createInstrumentAutomation(patternCount),
    ]),
  );

  return {
    instruments,
    deletedPatternsBuffer: [],
  };
};

export const clonePatternSlice = (instruments, patternIndex) =>
  Object.fromEntries(
    Object.entries(instruments).map(([name, track]) => [
      name,
      {
        [LFO_AUTOMATION_PARAM_KEYS.RATE]: (
          track[LFO_AUTOMATION_PARAM_KEYS.RATE].patterns[patternIndex] || []
        ).map(cloneValue),
        [LFO_AUTOMATION_PARAM_KEYS.DEPTH]: (
          track[LFO_AUTOMATION_PARAM_KEYS.DEPTH].patterns[patternIndex] || []
        ).map(cloneValue),
      },
    ]),
  );

export const excludePatternAt = (patterns, targetIndex) =>
  patterns.filter((_, idx) => idx !== targetIndex);

export const extractSeedValuesFromSettings = (settings) => ({
  hz: settings?.lfoRate ?? LFO_DEFAULT_RATE_HZ,
  syncNote: settings?.lfoSyncNote ?? LFO_DEFAULT_SYNC_NOTE_INDEX,
  depth: settings?.lfoDepth ?? LFO_DEFAULT_DEPTH_MULTIPLIER,
});

export const resolveAutomatedLfoSettings = (
  baseSettings,
  instrumentAutomation,
  patternIndex,
  stepIndex,
) => {
  if (!isPresent(baseSettings) || !isPresent(instrumentAutomation)) {
    return null;
  }

  const rateLane = instrumentAutomation[LFO_AUTOMATION_PARAM_KEYS.RATE];
  const depthLane = instrumentAutomation[LFO_AUTOMATION_PARAM_KEYS.DEPTH];

  const isRateActive = isAutomationLaneEnabled(rateLane);
  const isDepthActive = isAutomationLaneEnabled(depthLane);

  if (!isRateActive && !isDepthActive) {
    return null;
  }

  const nextSettings = { ...baseSettings };

  if (isRateActive) {
    const rateCell = rateLane.patterns?.[patternIndex]?.[stepIndex];
    if (isValidStepCell(rateCell)) {
      nextSettings.lfoRate =
        rateCell[LFO_AUTOMATION_RATE_FIELD_KEYS.HZ] ?? nextSettings.lfoRate;
      nextSettings.lfoSyncNote =
        rateCell[LFO_AUTOMATION_RATE_FIELD_KEYS.SYNC_NOTE] ??
        nextSettings.lfoSyncNote;
    }
  }

  if (isDepthActive) {
    const depthCell = depthLane.patterns?.[patternIndex]?.[stepIndex];
    if (isValidStepCell(depthCell)) {
      nextSettings.lfoDepth = depthCell;
    }
  }

  return nextSettings;
};

export const applyStepCellUpdate = (
  patternSteps,
  stepIndex,
  paramKey,
  value,
  rateFieldKey,
) => {
  if (!Array.isArray(patternSteps)) return null;

  if (isRateParam(paramKey) && isRateFieldValid(rateFieldKey)) {
    const currentCell = patternSteps[stepIndex] || createRateStepCell();
    return patternSteps.map((cell, idx) =>
      idx === stepIndex ? { ...currentCell, [rateFieldKey]: value } : cell,
    );
  }

  if (isDepthParam(paramKey)) {
    return patternSteps.map((cell, idx) => (idx === stepIndex ? value : cell));
  }

  return patternSteps;
};

export const countExistingPatterns = (instruments) => {
  const firstInstrument =
    Object.values(instruments)[LFO_AUTOMATION_LIMITS.ARRAY_START_INDEX];
  if (!isPresent(firstInstrument)) {
    return LFO_AUTOMATION_DEFAULTS.INITIAL_PATTERN_COUNT;
  }

  return (
    firstInstrument[LFO_AUTOMATION_PARAM_KEYS.RATE]?.patterns?.length ??
    LFO_AUTOMATION_LIMITS.EMPTY_LENGTH
  );
};
