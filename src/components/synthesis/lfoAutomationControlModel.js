import {
  LFO_AUTOMATION_PARAM_KEYS,
  LFO_AUTOMATION_BUTTON_LABELS,
  LFO_AUTOMATION_RATE_FIELD_KEYS,
  LFO_AUTOMATION_DEFAULTS,
  LFO_AUTOMATION_LIMITS,
} from '../../constants/lfoAutomationConfig';
import { PLAYBACK_STATES } from '../../constants/audioEngineConfig';
import {
  clampSyncNoteIndex,
  resolveSyncNoteLabel,
} from '../../audio/dsp/shared/lfoRateUtils';

const isRateParam = (paramKey) => paramKey === LFO_AUTOMATION_PARAM_KEYS.RATE;
const isSequencerPlaying = (playState) => playState === PLAYBACK_STATES.START;
const isValidIndex = (value) =>
  typeof value === 'number' && value >= LFO_AUTOMATION_LIMITS.ARRAY_START_INDEX;

const canResolveActiveStep = (
  playState,
  currentPlayPatternIndex,
  currentStep,
) =>
  isSequencerPlaying(playState) &&
  isValidIndex(currentPlayPatternIndex) &&
  isValidIndex(currentStep);

export const isLaneDisabled = (lane) => !lane.enabled;
export const isLaneEnabled = (lane) => Boolean(lane.enabled);
export const isLaneEditorVisible = (lane) =>
  Boolean(lane.enabled && lane.isEditing);

export const resolveActiveStepCoordinates = ({
  playState,
  currentPlayPatternIndex,
  currentStep,
  stepsPerPattern = LFO_AUTOMATION_DEFAULTS.STEPS_PER_PATTERN,
}) => {
  if (!canResolveActiveStep(playState, currentPlayPatternIndex, currentStep)) {
    return null;
  }

  return {
    patternIndex: currentPlayPatternIndex,
    stepIndex: currentStep % stepsPerPattern,
  };
};

export const resolveLiveAutomatedValues = ({
  instrumentAutomation,
  activeCoordinates,
  fallbackRate,
  fallbackSyncNote,
  fallbackDepth,
}) => {
  const rateLane = instrumentAutomation?.[LFO_AUTOMATION_PARAM_KEYS.RATE];
  const depthLane = instrumentAutomation?.[LFO_AUTOMATION_PARAM_KEYS.DEPTH];

  const isRateAutomated = Boolean(rateLane?.enabled);
  const isDepthAutomated = Boolean(depthLane?.enabled);

  const activeRateCell =
    isRateAutomated && activeCoordinates
      ? rateLane.patterns?.[activeCoordinates.patternIndex]?.[
          activeCoordinates.stepIndex
        ]
      : null;

  const activeDepthCell =
    isDepthAutomated && activeCoordinates
      ? depthLane.patterns?.[activeCoordinates.patternIndex]?.[
          activeCoordinates.stepIndex
        ]
      : null;

  return {
    isRateAutomated,
    isDepthAutomated,
    displayedRate:
      activeRateCell?.[LFO_AUTOMATION_RATE_FIELD_KEYS.HZ] ?? fallbackRate,
    displayedSyncNote: clampSyncNoteIndex(
      activeRateCell?.[LFO_AUTOMATION_RATE_FIELD_KEYS.SYNC_NOTE] ??
        fallbackSyncNote,
    ),
    displayedDepth:
      typeof activeDepthCell === 'number' ? activeDepthCell : fallbackDepth,
  };
};

export const isAutomationStepActive = (
  activeCoordinates,
  patternIndex,
  stepIndex,
) =>
  Boolean(
    activeCoordinates &&
    activeCoordinates.patternIndex === patternIndex &&
    activeCoordinates.stepIndex === stepIndex,
  );

export const resolvePrimaryButtonLabel = (lane) => {
  if (isLaneDisabled(lane)) {
    return LFO_AUTOMATION_BUTTON_LABELS.ON;
  }

  return isLaneEditorVisible(lane)
    ? LFO_AUTOMATION_BUTTON_LABELS.HIDE
    : LFO_AUTOMATION_BUTTON_LABELS.EDIT;
};

export const resolveRateFieldKey = (isSync) =>
  isSync
    ? LFO_AUTOMATION_RATE_FIELD_KEYS.SYNC_NOTE
    : LFO_AUTOMATION_RATE_FIELD_KEYS.HZ;

export const resolveMaxSyncIndex = (noteOptions) =>
  Math.max(
    LFO_AUTOMATION_LIMITS.SYNC_MIN_INDEX,
    noteOptions.length - LFO_AUTOMATION_LIMITS.LAST_INDEX_OFFSET,
  );

export const resolveStepSliderBounds = (paramKey, isSync, maxSyncIndex) => {
  if (isRateParam(paramKey)) {
    return {
      min: isSync
        ? LFO_AUTOMATION_LIMITS.SYNC_MIN_INDEX
        : LFO_AUTOMATION_LIMITS.RATE_MIN_HZ,
      max: isSync ? maxSyncIndex : LFO_AUTOMATION_LIMITS.RATE_MAX_HZ,
      step: isSync
        ? LFO_AUTOMATION_LIMITS.SYNC_STEP_INDEX
        : LFO_AUTOMATION_LIMITS.RATE_STEP_HZ,
    };
  }

  return {
    min: LFO_AUTOMATION_LIMITS.DEPTH_MIN,
    max: LFO_AUTOMATION_LIMITS.DEPTH_MAX,
    step: LFO_AUTOMATION_LIMITS.DEPTH_STEP,
  };
};

export const resolveStepSliderValue = (paramKey, isSync, stepCell) => {
  if (isRateParam(paramKey)) {
    if (isSync) {
      return clampSyncNoteIndex(
        stepCell?.[LFO_AUTOMATION_RATE_FIELD_KEYS.SYNC_NOTE],
      );
    }

    return (
      stepCell?.[LFO_AUTOMATION_RATE_FIELD_KEYS.HZ] ??
      LFO_AUTOMATION_DEFAULTS.RATE_HZ
    );
  }

  return stepCell ?? LFO_AUTOMATION_DEFAULTS.DEPTH;
};

export const formatStepValueLabel = (paramKey, isSync, stepCell) => {
  if (isRateParam(paramKey)) {
    if (isSync) {
      return resolveSyncNoteLabel(
        stepCell?.[LFO_AUTOMATION_RATE_FIELD_KEYS.SYNC_NOTE],
      );
    }

    const hzValue =
      stepCell?.[LFO_AUTOMATION_RATE_FIELD_KEYS.HZ] ??
      LFO_AUTOMATION_DEFAULTS.RATE_HZ;
    return `${hzValue.toFixed(LFO_AUTOMATION_LIMITS.RATE_DECIMALS)} Hz`;
  }

  const depthValue = stepCell ?? LFO_AUTOMATION_DEFAULTS.DEPTH;
  return `${Math.round(depthValue * LFO_AUTOMATION_LIMITS.PERCENT_MULTIPLIER)}%`;
};
