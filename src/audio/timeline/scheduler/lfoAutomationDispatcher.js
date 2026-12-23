import {
  synthEnginesRegistry,
  drumsEngineRegistry,
} from '../sync/visualizerState';
import { compensateLatency } from '../../../utils/math/audioMathUtils';
import { resolveAutomatedLfoSettings } from '../../../utils/math/lfoAutomationUtils';

const automationRuntimeSnapshot = {
  instruments: null,
  soundSettings: null,
};

const isPresent = (target) => Boolean(target);

const hasNativeLfoController = (instance) =>
  Boolean(
    instance &&
    instance.lfoController &&
    typeof instance.lfoController.applySettings === 'function',
  );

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
      instance.lfoController.applySettings(effectiveSettings, scheduleTime);
    }
  });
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
