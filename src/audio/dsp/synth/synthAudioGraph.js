import {
  DSP_SILENT_INITIAL_FREQUENCY_HZ,
  DSP_PITCH_SMOOTHING_DURATION_SEC,
  DSP_IMMEDIATE_START_TIME_SEC,
  AUDIO_CONTEXT_RUNNING_STATE,
  DEFAULT_PORTAMENTO_SEC,
  EPSILON_GAIN_FLOOR,
} from '../../../constants/audioEngineConfig';
import { getOscillatorType } from './synthHardware';

// --- СЕМАНТИЧЕСКИЕ ПРЕДИКАТЫ НИЗКОГО УРОВНЯ ---
const isOscillatorNodeActive = (osc) => Boolean(osc);

const isAudioContextRunning = (ctx) =>
  Boolean(ctx && ctx.state === AUDIO_CONTEXT_RUNNING_STATE);

const hasActivePortamento = (glideTimeSec) =>
  typeof glideTimeSec === 'number' && glideTimeSec > DEFAULT_PORTAMENTO_SEC;

const hasAudibleCurrentPitch = (osc) =>
  osc.frequency.value > DSP_SILENT_INITIAL_FREQUENCY_HZ;

const isValidPositiveFrequency = (freq) =>
  typeof freq === 'number' && freq > EPSILON_GAIN_FLOOR;

const shouldApplyGlideRamp = (osc, glideTimeSec, targetFrequency) =>
  hasActivePortamento(glideTimeSec) &&
  hasAudibleCurrentPitch(osc) &&
  isValidPositiveFrequency(targetFrequency);

const resolveOscillatorStartTime = (ctx) =>
  isAudioContextRunning(ctx) ? ctx.currentTime : DSP_IMMEDIATE_START_TIME_SEC;

export const applyInstantDetune = (osc, val, time) => {
  if (isOscillatorNodeActive(osc)) {
    osc.detune.setValueAtTime(val, time);
  }
};

export const applyPitchSmoothingRamp = (
  osc,
  targetFrequency,
  startTime,
  glideTimeSec = DEFAULT_PORTAMENTO_SEC,
) => {
  if (!isOscillatorNodeActive(osc)) return;

  const currentFreq = osc.frequency.value;
  osc.frequency.cancelScheduledValues(startTime);

  if (shouldApplyGlideRamp(osc, glideTimeSec, targetFrequency)) {
    const safeStartFreq = Math.max(EPSILON_GAIN_FLOOR, currentFreq);
    osc.frequency.setValueAtTime(safeStartFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(
      targetFrequency,
      startTime + glideTimeSec,
    );
    return;
  }

  osc.frequency.linearRampToValueAtTime(
    targetFrequency,
    startTime + DSP_PITCH_SMOOTHING_DURATION_SEC,
  );
};

export const executeHardwareOscillatorStart = (osc, time) => {
  osc.start(time);
};

export const executeHardwareOscillatorStop = (osc, time) => {
  osc.stop(time);
};

export const safelyStopHardwareOscillator = (osc) => {
  try {
    if (isOscillatorNodeActive(osc)) {
      osc.stop();
    }
  } catch (error) {
    // Подавляем ошибку, если осциллятор уже остановлен или контекст заморожен
  }
};

export const buildMonoOscillatorTrack = (
  state,
  presetConfig,
  applyOscillatorParameters,
) => {
  const osc = state.ctx.createOscillator();
  applyOscillatorParameters(
    osc,
    getOscillatorType(presetConfig),
    DSP_SILENT_INITIAL_FREQUENCY_HZ,
    state.detuneValue,
    state.nativeBiquad,
  );

  // Безопасный запуск вечного генератора с фиксом Autoplay Policy
  const startTime = resolveOscillatorStartTime(state.ctx);
  executeHardwareOscillatorStart(osc, startTime);

  return osc;
};
