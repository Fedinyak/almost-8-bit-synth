import { getOscillatorType } from './synthHardware';

const SILENT_INITIAL_FREQUENCY_HZ = 0;
const PITCH_SMOOTHING_DURATION_SEC = 0.002;

// --- СЕМАНТИЧЕСКИЕ ПРЕДИКАТЫ НИЗКОГО УРОВНЯ ---
const isOscillatorNodeActive = (osc) => osc !== null && osc !== undefined;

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
      startTime + PITCH_SMOOTHING_DURATION_SEC,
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
    SILENT_INITIAL_FREQUENCY_HZ,
    state.detuneValue,
    state.nativeBiquad,
  );

  // Безопасный запуск вечного генератора с фиксом Autoplay Policy
  if (state.ctx && state.ctx.state === 'running') {
    executeHardwareOscillatorStart(osc, state.ctx.currentTime);
  } else {
    executeHardwareOscillatorStart(osc, 0);
  }

  return osc;
};
