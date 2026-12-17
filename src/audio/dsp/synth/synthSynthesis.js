import {
  EPSILON_GAIN_FLOOR,
  ABSOLUTE_SILENCE_DELAY_SEC,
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

// --- СЕМАНТИЧЕСКИЕ ПРЕДИКАТЫ ---
const hasGainParameter = (param) => Boolean(param);

const isValidAudioParam = (param) =>
  Boolean(param && typeof param.setValueAtTime === 'function');

const supportsCancelAndHold = (param) =>
  Boolean(param && typeof param.cancelAndHoldAtTime === 'function');

const hasFilterEnvAnalyser = (state) =>
  Boolean(state && state.filterEnvModAnalyser && state.filterEnvModBuffer);

const hasActiveFilterEnvelope = (filterNode, octaves) =>
  Boolean(
    filterNode &&
    isValidAudioParam(filterNode.frequency) &&
    typeof octaves === 'number' &&
    octaves > DEFAULT_FILTER_ENV_OCTAVES,
  );

// --- ОБЁРТКИ НАД МЕТОДАМИ AUDIO PARAM ---
const resetAudioSchedule = (param, startTime) => {
  if (supportsCancelAndHold(param)) {
    param.cancelAndHoldAtTime(startTime);
    return;
  }
  param.cancelScheduledValues(startTime);
};

const applyInstantGain = (param, value, time) => {
  param.setValueAtTime(value, time);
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

// --- ОСНОВНАЯ ЛОГИКА АВТОМАТИЗАЦИИ ---

export const applyOscillatorParameters = (
  osc,
  oscillatorType,
  frequencyHz,
  detuneValue,
  targetInputNode,
) => {
  const currentTime = osc.context.currentTime;

  osc.type = oscillatorType;
  applyInstantGain(osc.frequency, frequencyHz, currentTime);
  applyInstantGain(osc.detune, detuneValue, currentTime);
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

  // 1. Стадия декликинга и инициализации новой ноты
  resetAudioSchedule(gainParam, ctxTime);
  applyLinearRamp(gainParam, EPSILON_GAIN_FLOOR, newAttackStartTime);

  // 2. Стадия атаки (Линейный взлет для 8-битного транзиента)
  applyLinearRamp(gainParam, safeTargetGain, attackEndTime);

  // 3. Стадия спада (Экспоненциальный спуск до сустейна)
  applyExponentialRamp(gainParam, sustainGain, decayEndTime);

  // 4. Якорная точка удержания сустейна до начала релиза
  applyInstantGain(gainParam, sustainGain, releaseStartTime);

  // 5. Стадия релиза (Экспоненциальное затухание)
  applyExponentialRamp(gainParam, EPSILON_GAIN_FLOOR, releaseEndTime);

  // 6. Полная отсечка сигнала в абсолютный ноль
  applyInstantGain(
    gainParam,
    ZERO_AUDIO_AMPLITUDE,
    releaseEndTime + ABSOLUTE_SILENCE_DELAY_SEC,
  );
};

const executeFallbackGatePipeline = (
  gainParam,
  ctxTime,
  durationSeconds,
  targetGain,
) => {
  applyInstantGain(gainParam, targetGain, ctxTime);
  applyInstantGain(gainParam, ZERO_AUDIO_AMPLITUDE, ctxTime + durationSeconds);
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
  applyInstantGain(freqParam, baseFreq, newAttackStartTime);
  applyExponentialRamp(freqParam, peakFreq, attackEndTime);
  applyExponentialRamp(freqParam, sustainFreq, decayEndTime);
  applyInstantGain(freqParam, sustainFreq, releaseStartTime);
  applyExponentialRamp(freqParam, baseFreq, releaseEndTime);
};
