import {
  DSP_SILENT_INITIAL_FREQUENCY_HZ,
  DSP_PITCH_SMOOTHING_DURATION_SEC,
  DSP_IMMEDIATE_START_TIME_SEC,
  AUDIO_CONTEXT_RUNNING_STATE,
} from '../../../constants/audioEngineConfig';
import { getOscillatorType } from './synthHardware';

// --- СЕМАНТИЧЕСКИЕ ПРЕДИКАТЫ НИЗКОГО УРОВНЯ ---
const isOscillatorNodeActive = (osc) => Boolean(osc);

const isAudioContextRunning = (ctx) =>
  Boolean(ctx && ctx.state === AUDIO_CONTEXT_RUNNING_STATE);

const resolveOscillatorStartTime = (ctx) =>
  isAudioContextRunning(ctx) ? ctx.currentTime : DSP_IMMEDIATE_START_TIME_SEC;

export const applyInstantDetune = (osc, val, time) => {
  if (isOscillatorNodeActive(osc)) {
    osc.detune.setValueAtTime(val, time);
  }
};

export const applyPitchSmoothingRamp = (osc, targetFrequency, startTime) => {
  if (isOscillatorNodeActive(osc)) {
    osc.frequency.cancelScheduledValues(startTime);
    osc.frequency.linearRampToValueAtTime(
      targetFrequency,
      startTime + DSP_PITCH_SMOOTHING_DURATION_SEC,
    );
  }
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
