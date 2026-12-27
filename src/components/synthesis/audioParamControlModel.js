import { TEXT_PARAM_DICTIONARIES } from '../../constants/soundParamsConfig';
import {
  PARAM_GROUP_OSC2,
  OSC2_ACTIVE_PARAM_KEY,
  OSC2_ENVELOPE_PARAM_KEYS,
  LFO_DEFAULT_SYNC_STATE,
  LFO_DEFAULT_SYNC_NOTE_INDEX,
  ZERO_AUDIO_AMPLITUDE,
  SIGNAL_MAX_AMPLITUDE,
} from '../../constants/audioEngineConfig';
import {
  clampSyncNoteIndex,
  resolveSyncNoteLabel,
} from '../../audio/dsp/shared/lfoRateUtils';
import {
  MIN_DELAY_TIME_SEC,
  MAX_DELAY_TIME_SEC,
  FREE_DELAY_STEP_SEC,
  DEFAULT_DELAY_TIME_SEC,
  DEFAULT_DELAY_SYNC_STATE,
} from '../../audio/dsp/shared/delayTimeUtils';
import {
  resolveRateSyncDevice,
  resolveTimeSyncDevice,
  resolveMaxSyncNoteIndex,
  resolveModeToggle,
} from './audioParamSyncModel';

const DEFAULT_ENGINE_TYPE = 'monoSynth';
const MAX_LFO_MODULATION_SPAN = 0.5;
const PERCENT_MULTIPLIER = 100;
const SYNC_SLIDER_MIN_INDEX = 0;
const SYNC_SLIDER_STEP_INDEX = 1;
const NUMERIC_DECIMAL_PLACES = 3;
const SECONDS_DECIMAL_PLACES = 2;
const FALLBACK_DISPLAY_TEXT = '0.000';
const ERROR_DISPLAY_TEXT = 'error';
const EMPTY_CORRIDOR = Object.freeze({ left: '0%', width: '0%' });

const hasTextDictionary = (config) =>
  Boolean(config.isTextParam && config.dictionaryKey);

const isBooleanControl = (config) => Boolean(config.isBooleanParam);

const storesDictionaryAudioValue = (config) =>
  Boolean(config.storesDictionaryAudioValue);

const hasBypassIndicatorConfig = (config) =>
  Boolean(config.isEffect && typeof config.bypassValue === 'number');

const hasSupportedEnginesList = (config) =>
  Array.isArray(config.supportedEngines);

const isNumericValue = (value) => typeof value === 'number';

const isPositiveRange = (range) => range > ZERO_AUDIO_AMPLITUDE;

const isSecondaryGroupControl = (paramName, config) =>
  config.group === PARAM_GROUP_OSC2 && paramName !== OSC2_ACTIVE_PARAM_KEY;

const isOsc2DisabledInSettings = (instrumentSettings) =>
  !instrumentSettings?.osc2Active;

const isOsc2ControlLocked = (paramName, config, instrumentSettings) => {
  if (!isSecondaryGroupControl(paramName, config)) {
    return false;
  }

  if (isOsc2DisabledInSettings(instrumentSettings)) {
    return true;
  }

  const isAdsrSynced = Boolean(instrumentSettings?.oscAdsrSync);
  return isAdsrSynced && OSC2_ENVELOPE_PARAM_KEYS.includes(paramName);
};

const resolveDictionarySliderIndex = (rawValue, targetDictionary) => {
  if (!targetDictionary) {
    return rawValue;
  }

  if (isNumericValue(rawValue)) {
    return rawValue;
  }

  const matchedIndex = targetDictionary.audioValues.indexOf(rawValue);
  return matchedIndex >= SYNC_SLIDER_MIN_INDEX
    ? matchedIndex
    : SYNC_SLIDER_MIN_INDEX;
};

const formatDefaultDisplayValue = (sliderValue, targetDictionary) => {
  if (targetDictionary) {
    return targetDictionary.options[sliderValue] ?? ERROR_DISPLAY_TEXT;
  }

  return isNumericValue(sliderValue)
    ? sliderValue.toFixed(NUMERIC_DECIMAL_PLACES)
    : FALLBACK_DISPLAY_TEXT;
};

const calculateLfoCorridorBounds = (config, sliderValue, lfoDepth) => {
  const min = config.min ?? ZERO_AUDIO_AMPLITUDE;
  const max = config.max ?? SIGNAL_MAX_AMPLITUDE;
  const range = max - min;
  const currentPercent = isPositiveRange(range)
    ? (sliderValue - min) / range
    : ZERO_AUDIO_AMPLITUDE;
  const currentSpan = Math.abs(lfoDepth) * MAX_LFO_MODULATION_SPAN;
  const leftBound = Math.max(
    ZERO_AUDIO_AMPLITUDE,
    currentPercent - currentSpan,
  );
  const rightBound = Math.min(
    SIGNAL_MAX_AMPLITUDE,
    currentPercent + currentSpan,
  );

  return {
    left: `${leftBound * PERCENT_MULTIPLIER}%`,
    width: `${(rightBound - leftBound) * PERCENT_MULTIPLIER}%`,
  };
};

const resolveSliderViewModel = ({
  paramName,
  config,
  rateDevice,
  timeDevice,
  isRateSync,
  isFreeDelay,
  syncNoteIndex,
  freeDelaySec,
  sliderValue,
  targetDictionary,
}) => {
  if (isRateSync) {
    return {
      min: SYNC_SLIDER_MIN_INDEX,
      max: resolveMaxSyncNoteIndex(),
      step: SYNC_SLIDER_STEP_INDEX,
      value: syncNoteIndex,
      targetParamName: rateDevice.syncNoteKey,
      usesDictionaryDirectSet: false,
      storesDictionaryAudioValue: false,
      displayValue: resolveSyncNoteLabel(syncNoteIndex),
    };
  }

  if (isFreeDelay) {
    return {
      min: MIN_DELAY_TIME_SEC,
      max: MAX_DELAY_TIME_SEC,
      step: FREE_DELAY_STEP_SEC,
      value: freeDelaySec,
      targetParamName: timeDevice.freeTimeKey,
      usesDictionaryDirectSet: false,
      storesDictionaryAudioValue: false,
      displayValue: `${freeDelaySec.toFixed(SECONDS_DECIMAL_PLACES)} s`,
    };
  }

  const resolvedIndex = storesDictionaryAudioValue(config)
    ? resolveDictionarySliderIndex(sliderValue, targetDictionary)
    : sliderValue;

  return {
    min: config.min,
    max: config.max,
    step: config.step,
    value: resolvedIndex,
    targetParamName: paramName,
    usesDictionaryDirectSet: Boolean(
      targetDictionary && !storesDictionaryAudioValue(config),
    ),
    storesDictionaryAudioValue: storesDictionaryAudioValue(config),
    displayValue: formatDefaultDisplayValue(resolvedIndex, targetDictionary),
  };
};

export const buildAudioParamControlViewModel = ({
  paramName,
  config,
  initialValue,
  instrumentSettings,
}) => {
  const rawInitialValue =
    initialValue ?? config.defaultValue ?? ZERO_AUDIO_AMPLITUDE;
  const targetDictionary = hasTextDictionary(config)
    ? TEXT_PARAM_DICTIONARIES[config.dictionaryKey]
    : null;

  const rateDevice = resolveRateSyncDevice(config);
  const timeDevice = resolveTimeSyncDevice(config);
  const isRateSync = rateDevice
    ? Boolean(
        instrumentSettings?.[rateDevice.syncKey] ?? LFO_DEFAULT_SYNC_STATE,
      )
    : false;
  const isTimeSync = timeDevice
    ? Boolean(
        instrumentSettings?.[timeDevice.timeSyncKey] ??
        DEFAULT_DELAY_SYNC_STATE,
      )
    : true;
  const isFreeDelay = Boolean(timeDevice && !isTimeSync);

  const syncNoteIndex = clampSyncNoteIndex(
    instrumentSettings?.[rateDevice?.syncNoteKey] ??
      LFO_DEFAULT_SYNC_NOTE_INDEX,
  );
  const freeDelaySec =
    instrumentSettings?.[timeDevice?.freeTimeKey] ?? DEFAULT_DELAY_TIME_SEC;

  const engineType = instrumentSettings?.engineType || DEFAULT_ENGINE_TYPE;
  const isEngineUnsupported = hasSupportedEnginesList(config)
    ? !config.supportedEngines.includes(engineType)
    : false;
  const isDisabled =
    isEngineUnsupported ||
    isOsc2ControlLocked(paramName, config, instrumentSettings);
  const hasBypassIndicator = hasBypassIndicatorConfig(config);
  const isEffectActive = hasBypassIndicator
    ? rawInitialValue !== config.bypassValue
    : false;

  const isLfoTarget =
    Boolean(instrumentSettings?.lfoActive) &&
    instrumentSettings?.lfoTarget === paramName &&
    !isDisabled &&
    !isRateSync &&
    !isFreeDelay;
  const lfoDepth = instrumentSettings?.lfoDepth ?? ZERO_AUDIO_AMPLITUDE;

  return {
    isDisabled,
    isBoolean: isBooleanControl(config),
    booleanValue: Boolean(initialValue),
    hasBypassIndicator,
    isEffectActive,
    isLfoTarget,
    corridor: isLfoTarget
      ? calculateLfoCorridorBounds(config, rawInitialValue, lfoDepth)
      : EMPTY_CORRIDOR,
    modeToggle: resolveModeToggle({
      paramName,
      config,
      rateDevice,
      timeDevice,
      targetDictionary,
      sliderValue: rawInitialValue,
      syncNoteIndex,
      freeDelaySec,
      isRateSync,
      isTimeSync,
    }),
    targetDictionary,
    slider: resolveSliderViewModel({
      paramName,
      config,
      rateDevice,
      timeDevice,
      isRateSync,
      isFreeDelay,
      syncNoteIndex,
      freeDelaySec,
      sliderValue: rawInitialValue,
      targetDictionary,
    }),
  };
};
