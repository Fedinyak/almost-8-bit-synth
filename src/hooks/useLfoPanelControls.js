import { useState, useEffect, useCallback } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { updateSynthParam } from '../store/slices/soundSettingsSlice';
import { convertLfoRateAutomationMode } from '../store/slices/lfoAutomationSlice';
import { SOUND_PARAMS } from '../constants/soundParamsConfig';
import {
  SUPPORTED_LFO_TARGETS,
  LFO_DEFAULT_ACTIVE_STATE,
  LFO_DEFAULT_RATE_HZ,
  LFO_DEFAULT_SYNC_STATE,
  LFO_DEFAULT_SYNC_NOTE_INDEX,
  LFO_DEFAULT_DEPTH_MULTIPLIER,
  LFO_DEFAULT_WAVEFORM,
  LFO_DEFAULT_TARGET_PARAM,
  LFO_PARAM_KEYS,
} from '../constants/audioEngineConfig';
import { LFO_AUTOMATION_LIMITS } from '../constants/lfoAutomationConfig';
import { dispatchAtomicParameterCommand } from '../audio/bridge/envelope/synthParameterPipeline';
import {
  setLfoManualOverride,
  clearLfoManualOverride,
  clearAllInstrumentLfoOverrides,
} from '../audio/timeline/scheduler/lfoAutomationDispatcher';
import {
  getNoteSyncOptions,
  clampSyncNoteIndex,
  resolveSyncNoteLabel,
  resolveEffectiveLfoRateHz,
  convertSyncNoteToRateHz,
  findNearestSyncNoteIndex,
} from '../audio/dsp/shared/lfoRateUtils';
import {
  resolveActiveStepCoordinates,
  resolveLiveAutomatedValues,
  resolveMaxSyncIndex,
} from '../components/synthesis/lfoAutomationControlModel';

const DEFAULT_ENGINE_TYPE = 'monoSynth';
const EMPTY_HELD_SLIDERS = Object.freeze({ rate: null, depth: null });

const isHeldValuePresent = (value) => value !== null && value !== undefined;

const isTargetAvailableForEngine = (paramKey, paramConfig, engineType) => {
  if (!SUPPORTED_LFO_TARGETS.includes(paramKey)) return false;
  if (
    paramConfig.supportedEngines &&
    !paramConfig.supportedEngines.includes(engineType)
  ) {
    return false;
  }
  return true;
};

export const useLfoPanelControls = (synthName) => {
  const dispatch = useDispatch();
  const [heldSliders, setHeldSliders] = useState(EMPTY_HELD_SLIDERS);

  const instrumentSettings = useSelector(
    (state) => state.soundSettings?.synths?.[synthName],
  );
  const instrumentAutomation = useSelector(
    (state) => state.lfoAutomation?.instruments?.[synthName],
  );
  const playState = useSelector((state) => state.player?.sequencerPlayState);
  const currentPlayPatternIndex = useSelector(
    (state) => state.player?.currentPlayPatternIndex,
  );
  const currentStep = useSelector((state) => state.player?.currentStep);

  const releaseHeldSliders = useCallback(() => {
    setHeldSliders(EMPTY_HELD_SLIDERS);
    clearAllInstrumentLfoOverrides(synthName);
  }, [synthName]);

  useEffect(() => {
    window.addEventListener('pointerup', releaseHeldSliders);
    window.addEventListener('pointercancel', releaseHeldSliders);

    return () => {
      window.removeEventListener('pointerup', releaseHeldSliders);
      window.removeEventListener('pointercancel', releaseHeldSliders);
      clearAllInstrumentLfoOverrides(synthName);
    };
  }, [synthName, releaseHeldSliders]);

  if (!instrumentSettings) return null;

  const isActive = instrumentSettings.lfoActive ?? LFO_DEFAULT_ACTIVE_STATE;
  const currentRate = instrumentSettings.lfoRate ?? LFO_DEFAULT_RATE_HZ;
  const isSync = instrumentSettings.lfoSync ?? LFO_DEFAULT_SYNC_STATE;
  const currentSyncNote = clampSyncNoteIndex(
    instrumentSettings.lfoSyncNote ?? LFO_DEFAULT_SYNC_NOTE_INDEX,
  );
  const currentDepth =
    instrumentSettings.lfoDepth ?? LFO_DEFAULT_DEPTH_MULTIPLIER;
  const currentWaveform =
    instrumentSettings.lfoWaveform ?? LFO_DEFAULT_WAVEFORM;
  const currentTarget =
    instrumentSettings.lfoTarget ?? LFO_DEFAULT_TARGET_PARAM;
  const engineType = instrumentSettings.engineType || DEFAULT_ENGINE_TYPE;

  const activeCoordinates = resolveActiveStepCoordinates({
    playState,
    currentPlayPatternIndex,
    currentStep,
  });
  const liveValues = resolveLiveAutomatedValues({
    instrumentAutomation,
    activeCoordinates,
    fallbackRate: currentRate,
    fallbackSyncNote: currentSyncNote,
    fallbackDepth: currentDepth,
  });

  const shownRate =
    !isSync && isHeldValuePresent(heldSliders.rate)
      ? heldSliders.rate
      : liveValues.displayedRate;
  const shownSyncNote =
    isSync && isHeldValuePresent(heldSliders.rate)
      ? clampSyncNoteIndex(heldSliders.rate)
      : liveValues.displayedSyncNote;
  const shownDepth = isHeldValuePresent(heldSliders.depth)
    ? heldSliders.depth
    : liveValues.displayedDepth;

  const liveSettingsSnapshot = {
    ...instrumentSettings,
    lfoRate: shownRate,
    lfoSyncNote: shownSyncNote,
    lfoDepth: shownDepth,
  };

  const handleParamChange = (paramName, value) => {
    dispatch(updateSynthParam({ synthName, paramName, value }));
    dispatchAtomicParameterCommand(
      synthName,
      paramName,
      value,
      instrumentSettings,
    );
  };

  const handleSliderHoldStart = (slotKey, paramName, value, isAutomated) => {
    if (!isAutomated) return;
    setHeldSliders((prev) => ({ ...prev, [slotKey]: value }));
    setLfoManualOverride(synthName, paramName, value);
  };

  const handleAutomatedSliderInput = (
    slotKey,
    paramName,
    value,
    isAutomated,
  ) => {
    if (isAutomated) {
      setHeldSliders((prev) => ({ ...prev, [slotKey]: value }));
      setLfoManualOverride(synthName, paramName, value);
      dispatchAtomicParameterCommand(
        synthName,
        paramName,
        value,
        liveSettingsSnapshot,
      );
      return;
    }

    clearLfoManualOverride(synthName, [paramName]);
    handleParamChange(paramName, value);
  };

  const handleRateModeSwitch = (nextSync) => {
    if (isSync === nextSync) return;
    releaseHeldSliders();

    const convertedParamName = nextSync
      ? LFO_PARAM_KEYS.SYNC_NOTE
      : LFO_PARAM_KEYS.RATE;
    const convertedValue = nextSync
      ? findNearestSyncNoteIndex(currentRate)
      : convertSyncNoteToRateHz(
          currentSyncNote,
          LFO_AUTOMATION_LIMITS.RATE_MIN_HZ,
          LFO_AUTOMATION_LIMITS.RATE_MAX_HZ,
          LFO_AUTOMATION_LIMITS.RATE_STEP_HZ,
        );
    const mergedSettings = {
      ...instrumentSettings,
      [LFO_PARAM_KEYS.SYNC]: nextSync,
      [convertedParamName]: convertedValue,
    };

    dispatch(
      updateSynthParam({
        synthName,
        paramName: convertedParamName,
        value: convertedValue,
      }),
    );
    dispatch(
      updateSynthParam({
        synthName,
        paramName: LFO_PARAM_KEYS.SYNC,
        value: nextSync,
      }),
    );
    dispatch(
      convertLfoRateAutomationMode({
        instrumentName: synthName,
        targetSync: nextSync,
      }),
    );
    dispatchAtomicParameterCommand(
      synthName,
      LFO_PARAM_KEYS.SYNC,
      nextSync,
      mergedSettings,
    );
  };

  const availableTargets = Object.entries(SOUND_PARAMS)
    .filter(([paramKey, paramConfig]) =>
      isTargetAvailableForEngine(paramKey, paramConfig, engineType),
    )
    .map(([paramKey, paramConfig]) => ({
      key: paramKey,
      label: paramConfig.label || paramKey,
    }));

  return {
    instrumentSettings,
    isActive,
    isSync,
    currentRate,
    currentSyncNote,
    currentDepth,
    currentWaveform,
    currentTarget,
    shownDepth,
    isRateAutomated: liveValues.isRateAutomated,
    isDepthAutomated: liveValues.isDepthAutomated,
    activeRateParamKey: isSync ? LFO_PARAM_KEYS.SYNC_NOTE : LFO_PARAM_KEYS.RATE,
    activeRateValue: isSync ? shownSyncNote : shownRate,
    maxSyncIndex: resolveMaxSyncIndex(getNoteSyncOptions()),
    effectiveRateHz: resolveEffectiveLfoRateHz(liveSettingsSnapshot),
    rateDisplayLabel: isSync
      ? resolveSyncNoteLabel(shownSyncNote)
      : `${shownRate.toFixed(LFO_AUTOMATION_LIMITS.RATE_DECIMALS)} Hz`,
    availableTargets,
    handleParamChange,
    handleSliderHoldStart,
    handleAutomatedSliderInput,
    handleRateModeSwitch,
  };
};
