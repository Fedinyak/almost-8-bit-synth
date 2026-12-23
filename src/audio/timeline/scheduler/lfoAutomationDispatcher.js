import {
  synthEnginesRegistry,
  drumsEngineRegistry,
} from '../sync/visualizerState';
import { LFO_PARAM_KEYS } from '../../../constants/audioEngineConfig';
import { compensateLatency } from '../../../utils/math/audioMathUtils';
import { resolveAutomatedLfoSettings } from '../../../utils/math/lfoAutomationUtils';

const automationRuntimeSnapshot = {
  instruments: null,
  soundSettings: null,
};

const manualOverrides = {};

const isPresent = (target) => Boolean(target);

const hasNativeLfoController = (instance) =>
  Boolean(
    instance &&
    instance.lfoController &&
    typeof instance.lfoController.applySettings === 'function',
  );

const mergeManualOverrides = (effectiveSettings, instrumentName) => {
  const overrideEntry = manualOverrides[instrumentName];
  if (!isPresent(overrideEntry)) {
    return effectiveSettings;
  }

  return {
    ...effectiveSettings,
    ...overrideEntry,
  };
};

const applyGroupStepAutomation = (
  enginesMap,
  patternIndex,
  stepIndex,
  scheduleTime,
) => {
  if (!isPresent(enginesMap)) return;

  const { instruments, soundSettings } = automationRuntimeSnapshot;
  if (!isPresent(instruments) || !isPresent(soundSettings)) return;

  Object.entries(enginesMap).forEach(([instrumentName, instance]) => {
    if (!hasNativeLfoController(instance)) return;

    const effectiveSettings = resolveAutomatedLfoSettings(
      soundSettings[instrumentName],
      instruments[instrumentName],
      patternIndex,
      stepIndex,
    );

    if (isPresent(effectiveSettings)) {
      const nextSettings = mergeManualOverrides(
        effectiveSettings,
        instrumentName,
      );
      instance.lfoController.applySettings(nextSettings, scheduleTime);
    }
  });
};

export const setLfoManualOverride = (instrumentName, paramName, value) => {
  if (!isPresent(instrumentName) || !isPresent(paramName)) return;

  manualOverrides[instrumentName] = {
    ...(manualOverrides[instrumentName] || {}),
    [paramName]: value,
  };
};

export const clearLfoManualOverride = (instrumentName, paramNames = []) => {
  const currentEntry = manualOverrides[instrumentName];
  if (!isPresent(currentEntry)) return;

  if (paramNames.length === 0) {
    delete manualOverrides[instrumentName];
    return;
  }

  const nextEntry = { ...currentEntry };
  paramNames.forEach((paramName) => {
    delete nextEntry[paramName];
  });

  if (Object.keys(nextEntry).length === 0) {
    delete manualOverrides[instrumentName];
    return;
  }

  manualOverrides[instrumentName] = nextEntry;
};

export const clearAllInstrumentLfoOverrides = (instrumentName) => {
  clearLfoManualOverride(instrumentName, [
    LFO_PARAM_KEYS.RATE,
    LFO_PARAM_KEYS.SYNC_NOTE,
    LFO_PARAM_KEYS.DEPTH,
  ]);
};

export const syncLfoAutomationRuntimeSnapshot = ({
  instruments,
  soundSettings,
}) => {
  automationRuntimeSnapshot.instruments = instruments ?? null;
  automationRuntimeSnapshot.soundSettings = soundSettings ?? null;
};

export const dispatchLfoAutomationStep = (
  safeAudioTime,
  stepIndex,
  patternIndex,
) => {
  const scheduleTime = compensateLatency(safeAudioTime);

  applyGroupStepAutomation(
    synthEnginesRegistry.current,
    patternIndex,
    stepIndex,
    scheduleTime,
  );
  applyGroupStepAutomation(
    drumsEngineRegistry.current,
    patternIndex,
    stepIndex,
    scheduleTime,
  );
};
