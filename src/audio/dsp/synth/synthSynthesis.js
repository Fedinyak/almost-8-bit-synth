import {
  EPSILON_GAIN_FLOOR,
  ENVELOPE_ZERO_TAIL_FADE_SEC,
  EQUAL_TEMPERAMENT_RATIO_BASE,
  FILTER_MIN_FREQUENCY_HZ,
  FILTER_ENV_MAX_SWEEP_HZ,
  DEFAULT_FILTER_ENV_OCTAVES,
  DSP_PRIMARY_CHANNEL_INDEX,
} from '../../../constants/audioEngineConfig';
import { mapLinearSliderToLogFrequency } from '../../../utils/math/audioMathUtils';
import { ZERO_AUDIO_AMPLITUDE, dbToLinearGain } from './synthHardware';
import {
  calculateSafeGain,
  calculateSustainGain,
  getEnvelopeConfig,
  calculateAdsrTimeline,
} from './synthEnvelopeMath';

const hasGainParameter = (param) => Boolean(param);

const isValidAudioParam = (param) =>
  Boolean(param && typeof param.setValueAtTime === 'function');

const supportsCancelAndHold = (param) =>
  Boolean(param && typeof param.cancelAndHoldAtTime === 'function');

const hasFilterEnvAnalyser = (state) =>
  Boolean(state?.filterEnvModAnalyser && state?.filterEnvModBuffer);

const isPositiveOctaveDepth = (octaves) =>
  typeof octaves === 'number' && octaves > DEFAULT_FILTER_ENV_OCTAVES;

const hasActiveFilterEnvelope = (filterNode, octaves) =>
  Boolean(
    filterNode &&
    isValidAudioParam(filterNode.frequency) &&
    isPositiveOctaveDepth(octaves),
  );

const readOscillatorContextTime = (osc) => osc.context.currentTime;

const readCurrentParamValue = (param) => param.value;

const resetAudioSchedule = (param, startTime) => {
  if (supportsCancelAndHold(param)) {
    param.cancelAndHoldAtTime(startTime);
    return;
  }
  param.cancelScheduledValues(startTime);
};

const applyInstantValue = (param, value, time) => {
  param.setValueAtTime(value, time);
};

const anchorCurrentParamValue = (param, anchorTime) => {
  applyInstantValue(param, readCurrentParamValue(param), anchorTime);
};

const applyLinearRamp = (param, value, time) => {
  param.linearRampToValueAtTime(value, time);
};

const applyExponentialRamp = (param, value, time) => {
  param.exponentialRampToValueAtTime(value, time);
};

const clampFilterSweepFrequency = (frequencyHz) =>
  Math.min(
    FILTER_ENV_MAX_SWEEP_HZ,
    Math.max(FILTER_MIN_FREQUENCY_HZ, frequencyHz),
  );

const calculateOctaveShiftedFrequency = (baseFrequency, octaves) =>
  clampFilterSweepFrequency(
    baseFrequency * Math.pow(EQUAL_TEMPERAMENT_RATIO_BASE, octaves),
  );

const readCurrentLfoEnvOffset = (state) => {
  if (!hasFilterEnvAnalyser(state)) return ZERO_AUDIO_AMPLITUDE;

  state.filterEnvModAnalyser.getFloatTimeDomainData(state.filterEnvModBuffer);
  return (
    state.filterEnvModBuffer[DSP_PRIMARY_CHANNEL_INDEX] ?? ZERO_AUDIO_AMPLITUDE
  );
};

const resolveModulatedFilterOctaves = (state, defaults) => {
  const baseOctaves =
    state?.filterEnvOctavesValue ?? defaults.DEFAULT_FILTER_ENV_OCTAVES;
  const lfoOffset = readCurrentLfoEnvOffset(state);

  return Math.max(DEFAULT_FILTER_ENV_OCTAVES, baseOctaves + lfoOffset);
};

export const applyOscillatorParameters = (
  osc,
  oscillatorType,
  frequencyHz,
  detuneValue,
  targetInputNode,
) => {
  const currentTime = readOscillatorContextTime(osc);

  osc.type = oscillatorType;
  applyInstantValue(osc.frequency, frequencyHz, currentTime);
  applyInstantValue(osc.detune, detuneValue, currentTime);
  osc.connect(targetInputNode);
};

const executeAdsrPipeline = (
  gainParam,
  ctxTime,
  durationSeconds,
  targetGain,
  config,
) => {
  const safeTargetGain = calculateSafeGain(targetGain);
  const sustainGain = calculateSustainGain(
    safeTargetGain,
    config.sustainMultiplier,
  );
  const {
    newAttackStartTime,
    attackEndTime,
    decayEndTime,
    releaseStartTime,
    releaseEndTime,
  } = calculateAdsrTimeline(ctxTime, durationSeconds, config);
  const silenceEndTime = releaseEndTime + ENVELOPE_ZERO_TAIL_FADE_SEC;

  resetAudioSchedule(gainParam, ctxTime);
  anchorCurrentParamValue(gainParam, ctxTime);
  applyLinearRamp(gainParam, EPSILON_GAIN_FLOOR, newAttackStartTime);
  applyLinearRamp(gainParam, safeTargetGain, attackEndTime);
  applyExponentialRamp(gainParam, sustainGain, decayEndTime);
  applyInstantValue(gainParam, sustainGain, releaseStartTime);
  applyExponentialRamp(gainParam, EPSILON_GAIN_FLOOR, releaseEndTime);
  applyLinearRamp(gainParam, ZERO_AUDIO_AMPLITUDE, silenceEndTime);
};

const executeFallbackGatePipeline = (
  gainParam,
  ctxTime,
  durationSeconds,
  targetGain,
) => {
  applyInstantValue(gainParam, targetGain, ctxTime);
  applyInstantValue(gainParam, ZERO_AUDIO_AMPLITUDE, ctxTime + durationSeconds);
};

export const applyEnvelopeAutomations = (
  gainParam,
  ctxTime,
  durationSeconds,
  volumeDecibels,
  state,
  defaults,
) => {
  const targetGain = dbToLinearGain(volumeDecibels);

  if (isValidAudioParam(gainParam)) {
    const config = getEnvelopeConfig(state, defaults);
    executeAdsrPipeline(
      gainParam,
      ctxTime,
      durationSeconds,
      targetGain,
      config,
    );
    return;
  }

  if (hasGainParameter(gainParam)) {
    executeFallbackGatePipeline(
      gainParam,
      ctxTime,
      durationSeconds,
      targetGain,
    );
  }
};

export const applyFilterEnvelopeAutomations = (
  filterNode,
  ctxTime,
  durationSeconds,
  state,
  defaults,
) => {
  const octaves = resolveModulatedFilterOctaves(state, defaults);

  if (!hasActiveFilterEnvelope(filterNode, octaves)) return;

  const config = getEnvelopeConfig(state, defaults);
  const {
    newAttackStartTime,
    attackEndTime,
    decayEndTime,
    releaseStartTime,
    releaseEndTime,
  } = calculateAdsrTimeline(ctxTime, durationSeconds, config);

  const baseFreq = clampFilterSweepFrequency(
    mapLinearSliderToLogFrequency(state.filterCutoffValue),
  );
  const peakFreq = calculateOctaveShiftedFrequency(baseFreq, octaves);
  const sustainFreq = calculateOctaveShiftedFrequency(
    baseFreq,
    octaves * config.sustainMultiplier,
  );

  const freqParam = filterNode.frequency;
  resetAudioSchedule(freqParam, ctxTime);
  anchorCurrentParamValue(freqParam, ctxTime);
  applyLinearRamp(freqParam, baseFreq, newAttackStartTime);
  applyExponentialRamp(freqParam, peakFreq, attackEndTime);
  applyExponentialRamp(freqParam, sustainFreq, decayEndTime);
  applyInstantValue(freqParam, sustainFreq, releaseStartTime);
  applyExponentialRamp(freqParam, baseFreq, releaseEndTime);
};
