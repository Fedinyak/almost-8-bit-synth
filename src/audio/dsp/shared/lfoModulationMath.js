import {
  LFO_DEFAULT_DEPTH_MULTIPLIER,
  LFO_MODULATION_SPAN_RATIO,
  LFO_VOLUME_MAX_GAIN_OFFSET,
  LFO_MIN_SAFE_Q_FLOOR,
  FILTER_Q_RESONANCE_MULTIPLIER,
  DRUM_DETUNE_SCALE_MULTIPLIER,
  ZERO_AUDIO_AMPLITUDE,
  SIGNAL_MAX_AMPLITUDE,
  DSP_BIPOLAR_RANGE_MULTIPLIER,
  EQUAL_TEMPERAMENT_RATIO_BASE,
  FILTER_MIN_FREQUENCY_HZ,
  FILTER_MAX_FREQUENCY_HZ,
  SYNTH_DEFAULT_FILTER_Q_VALUE,
  WAVEFORM_SQUARE,
  WAVEFORM_SAWTOOTH,
  WAVEFORM_TRIANGLE,
} from '../../../constants/audioEngineConfig';
import {
  SOUND_PARAMS,
  TEXT_PARAM_DICTIONARIES,
} from '../../../constants/soundParamsConfig';
import { mapLinearSliderToLogFrequency } from '../../../utils/math/audioMathUtils';
import {
  MIN_DELAY_TIME_SEC,
  MAX_DELAY_TIME_SEC,
  FREE_DELAY_STEP_SEC,
  DEFAULT_DELAY_TIME_SEC,
  DEFAULT_DELAY_SYNC_STATE,
} from './delayTimeUtils';

const FULL_CYCLE_RADIANS = Math.PI * EQUAL_TEMPERAMENT_RATIO_BASE;
const UNIT_PHASE_SPAN = SIGNAL_MAX_AMPLITUDE;
const HALF_CYCLE_PHASE = LFO_MODULATION_SPAN_RATIO;
const TRIANGLE_SLOPE_SCALE = DSP_BIPOLAR_RANGE_MULTIPLIER;
const QUARTER_CYCLE_OFFSET = HALF_CYCLE_PHASE * LFO_MODULATION_SPAN_RATIO;
const QUANTIZED_DECIMAL_PLACES = 6;
const FIRST_OPTION_INDEX = 0;

const LOG_FREQUENCY_TARGET_KEYS = Object.freeze([
  'filterLowpassCutoff',
  'filterHighpassCutoff',
  'noiseTone',
]);
const DETUNE_TARGET_KEYS = Object.freeze(['detune', 'osc2Detune']);
const FILTER_Q_TARGET_KEY = 'filterQ';
const VOLUME_TARGET_KEY = 'volume';

export const DELAY_TIME_MODE_META = Object.freeze({
  delayTime: Object.freeze({
    syncKey: 'delaySync',
    freeTimeKey: 'delayTimeFree',
  }),
  pingpongTime: Object.freeze({
    syncKey: 'pingpongSync',
    freeTimeKey: 'pingpongTimeFree',
  }),
});

const resolveFreeDelayBounds = () => ({
  min: MIN_DELAY_TIME_SEC,
  max: MAX_DELAY_TIME_SEC,
  step: FREE_DELAY_STEP_SEC,
});

const isPresent = (target) => Boolean(target);
const isNegativeMultiplier = (multiplier) => multiplier < ZERO_AUDIO_AMPLITUDE;
const isLogFrequencyTarget = (targetKey) =>
  LOG_FREQUENCY_TARGET_KEYS.includes(targetKey);
const isFilterQTarget = (targetKey) => targetKey === FILTER_Q_TARGET_KEY;
const isVolumeTarget = (targetKey) => targetKey === VOLUME_TARGET_KEY;
const isScaledDrumDetuneTarget = (targetKey, isDrum) =>
  isDrum && DETUNE_TARGET_KEYS.includes(targetKey);
const hasPositiveStep = (step) =>
  typeof step === 'number' && step > ZERO_AUDIO_AMPLITUDE;
const isFirstHalfCycle = (phase) => phase < HALF_CYCLE_PHASE;

export const isDelayTimeModulationTarget = (targetKey) =>
  Boolean(DELAY_TIME_MODE_META[targetKey]);

const wrapNormalizedPhase = (phase) =>
  ((phase % UNIT_PHASE_SPAN) + UNIT_PHASE_SPAN) % UNIT_PHASE_SPAN;

const applyDirectionSign = (magnitude, depthMultiplier) =>
  isNegativeMultiplier(depthMultiplier) ? -magnitude : magnitude;

const resolveBaseParamValue = (targetKey, paramConfig, settings, fallback) =>
  settings?.[targetKey] ?? paramConfig?.default ?? fallback;

const calculateLogFilterModulationDepth = (
  targetKey,
  settings,
  depthMultiplier,
) => {
  const paramConfig = SOUND_PARAMS[targetKey];
  const minSlider = paramConfig?.min ?? FILTER_MIN_FREQUENCY_HZ;
  const maxSlider = paramConfig?.max ?? FILTER_MAX_FREQUENCY_HZ;
  const baseSliderValue = resolveBaseParamValue(
    targetKey,
    paramConfig,
    settings,
    minSlider,
  );
  const halfSwing =
    (maxSlider - minSlider) *
    LFO_MODULATION_SPAN_RATIO *
    Math.abs(depthMultiplier);

  const upperSlider = Math.min(maxSlider, baseSliderValue + halfSwing);
  const lowerSlider = Math.max(minSlider, baseSliderValue - halfSwing);

  const baseHz = mapLinearSliderToLogFrequency(baseSliderValue);
  const upperHz = mapLinearSliderToLogFrequency(upperSlider);
  const lowerHz = mapLinearSliderToLogFrequency(lowerSlider);
  const rawHalfHzSwing = (upperHz - lowerHz) * LFO_MODULATION_SPAN_RATIO;
  const downwardHeadroomHz = Math.max(
    ZERO_AUDIO_AMPLITUDE,
    baseHz - FILTER_MIN_FREQUENCY_HZ,
  );
  const safeHzSwing = Math.min(rawHalfHzSwing, downwardHeadroomHz);

  return applyDirectionSign(safeHzSwing, depthMultiplier);
};

const calculateSafeFilterQModulation = (settings, depthMultiplier) => {
  const paramConfig = SOUND_PARAMS[FILTER_Q_TARGET_KEY];
  const baseQSlider = resolveBaseParamValue(
    FILTER_Q_TARGET_KEY,
    paramConfig,
    settings,
    SYNTH_DEFAULT_FILTER_Q_VALUE,
  );
  const activeScaledQ = baseQSlider * FILTER_Q_RESONANCE_MULTIPLIER;
  const fullRange =
    (paramConfig?.max ?? FILTER_MIN_FREQUENCY_HZ) -
    (paramConfig?.min ?? LFO_MIN_SAFE_Q_FLOOR);
  const requestedSwing =
    fullRange *
    LFO_MODULATION_SPAN_RATIO *
    Math.abs(depthMultiplier) *
    FILTER_Q_RESONANCE_MULTIPLIER;
  const maxSafeSwing = Math.max(
    ZERO_AUDIO_AMPLITUDE,
    activeScaledQ - LFO_MIN_SAFE_Q_FLOOR,
  );

  return applyDirectionSign(
    Math.min(requestedSwing, maxSafeSwing),
    depthMultiplier,
  );
};

export const calculateModulationGain = ({
  targetKey,
  settings,
  depthMultiplier,
  isDrum,
}) => {
  const paramConfig = SOUND_PARAMS[targetKey];
  if (!isPresent(paramConfig)) return ZERO_AUDIO_AMPLITUDE;

  if (isLogFrequencyTarget(targetKey)) {
    return calculateLogFilterModulationDepth(
      targetKey,
      settings,
      depthMultiplier,
    );
  }

  if (isFilterQTarget(targetKey)) {
    return calculateSafeFilterQModulation(settings, depthMultiplier);
  }

  if (isVolumeTarget(targetKey)) {
    return LFO_VOLUME_MAX_GAIN_OFFSET * depthMultiplier;
  }

  const fullRange =
    (paramConfig.max ?? ZERO_AUDIO_AMPLITUDE) -
    (paramConfig.min ?? ZERO_AUDIO_AMPLITUDE);
  const rawAmplitude = fullRange * LFO_MODULATION_SPAN_RATIO * depthMultiplier;

  return isScaledDrumDetuneTarget(targetKey, isDrum)
    ? rawAmplitude * DRUM_DETUNE_SCALE_MULTIPLIER
    : rawAmplitude;
};

const evaluateTriangleSample = (cyclePhase) => {
  const shiftedPhase = wrapNormalizedPhase(cyclePhase + QUARTER_CYCLE_OFFSET);
  const ramp = isFirstHalfCycle(shiftedPhase)
    ? shiftedPhase * TRIANGLE_SLOPE_SCALE
    : (UNIT_PHASE_SPAN - shiftedPhase) * TRIANGLE_SLOPE_SCALE;

  return ramp * DSP_BIPOLAR_RANGE_MULTIPLIER - SIGNAL_MAX_AMPLITUDE;
};

const WAVEFORM_EVALUATORS = Object.freeze({
  [WAVEFORM_SQUARE]: (cyclePhase) =>
    isFirstHalfCycle(cyclePhase) ? SIGNAL_MAX_AMPLITUDE : -SIGNAL_MAX_AMPLITUDE,
  [WAVEFORM_SAWTOOTH]: (cyclePhase) =>
    cyclePhase * DSP_BIPOLAR_RANGE_MULTIPLIER - SIGNAL_MAX_AMPLITUDE,
  [WAVEFORM_TRIANGLE]: evaluateTriangleSample,
});

export const evaluateLfoWaveform = (waveform, timeSec, rateHz) => {
  const cyclePhase = wrapNormalizedPhase(timeSec * rateHz);
  const evaluator = WAVEFORM_EVALUATORS[waveform];

  return evaluator
    ? evaluator(cyclePhase)
    : Math.sin(cyclePhase * FULL_CYCLE_RADIANS);
};

export const quantizeToParamStep = (rawValue, paramConfig) => {
  const min = paramConfig.min ?? ZERO_AUDIO_AMPLITUDE;
  const max = paramConfig.max ?? SIGNAL_MAX_AMPLITUDE;
  const clamped = Math.min(max, Math.max(min, rawValue));
  const step = paramConfig.step;

  if (!hasPositiveStep(step)) {
    return clamped;
  }

  const snapped = min + Math.round((clamped - min) / step) * step;
  const bounded = Math.min(max, Math.max(min, snapped));

  return Number(bounded.toFixed(QUANTIZED_DECIMAL_PLACES));
};

const readNoteAudioValues = () =>
  TEXT_PARAM_DICTIONARIES.NOTE_VALUES?.audioValues ?? [];

export const resolveDelayTargetStep = (
  targetKey,
  paramConfig,
  settings,
  lfoSample,
) => {
  const modeMeta = DELAY_TIME_MODE_META[targetKey];
  if (!isPresent(modeMeta)) return null;

  const isSync = Boolean(
    settings?.[modeMeta.syncKey] ?? DEFAULT_DELAY_SYNC_STATE,
  );
  const depth = settings?.lfoDepth ?? LFO_DEFAULT_DEPTH_MULTIPLIER;

  if (isSync) {
    const noteAudioValues = readNoteAudioValues();
    const baseIndex = resolveBaseParamValue(
      targetKey,
      paramConfig,
      settings,
      FIRST_OPTION_INDEX,
    );
    const swing =
      (paramConfig.max - paramConfig.min) * LFO_MODULATION_SPAN_RATIO * depth;
    const nextIndex = quantizeToParamStep(
      baseIndex + lfoSample * swing,
      paramConfig,
    );
    const notation =
      noteAudioValues[nextIndex] ?? noteAudioValues[FIRST_OPTION_INDEX];

    return {
      dedupKey: `sync:${notation}`,
      payload: { sync: true, delayTime: notation },
    };
  }

  const freeDelayBounds = resolveFreeDelayBounds();
  const baseSeconds =
    settings?.[modeMeta.freeTimeKey] ?? DEFAULT_DELAY_TIME_SEC;
  const freeSwing =
    (freeDelayBounds.max - freeDelayBounds.min) *
    LFO_MODULATION_SPAN_RATIO *
    depth;
  const nextSeconds = quantizeToParamStep(
    baseSeconds + lfoSample * freeSwing,
    freeDelayBounds,
  );

  return {
    dedupKey: `free:${nextSeconds}`,
    payload: { sync: false, freeTime: nextSeconds },
  };
};

export const resolveStandardControlStep = (
  targetKey,
  paramConfig,
  settings,
  lfoSample,
) => {
  const min = paramConfig.min ?? ZERO_AUDIO_AMPLITUDE;
  const max = paramConfig.max ?? SIGNAL_MAX_AMPLITUDE;
  const baseValue = resolveBaseParamValue(
    targetKey,
    paramConfig,
    settings,
    min,
  );
  const depth = settings?.lfoDepth ?? LFO_DEFAULT_DEPTH_MULTIPLIER;
  const swing = (max - min) * LFO_MODULATION_SPAN_RATIO * depth;
  const nextValue = quantizeToParamStep(
    baseValue + lfoSample * swing,
    paramConfig,
  );

  return {
    dedupKey: nextValue,
    payload: nextValue,
  };
};
