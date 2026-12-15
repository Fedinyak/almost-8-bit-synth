import {
  EPSILON_GAIN_FLOOR,
  ABSOLUTE_SILENCE_DELAY_SEC,
} from '../../../constants/audioEngineConfig';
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
