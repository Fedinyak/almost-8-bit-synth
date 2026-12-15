import {
  AUDIO_DEFAULT_ATTACK,
  AUDIO_DEFAULT_DECAY,
  AUDIO_DEFAULT_SUSTAIN,
  AUDIO_DEFAULT_RELEASE,
  AUDIO_DEFAULT_VOLUME,
  AUDIO_DEFAULT_CUTOFF,
  WAVEFORM_SQUARE,
  SYNTH_DEFAULT_FILTER_Q_VALUE,
  SYNTH_DEFAULT_PLAYBACK_DURATION_SEC,
} from '../../../constants/audioEngineConfig';

import { isValidAdsrParam } from './synthValidators';

export {
  WAVEFORM_SQUARE,
  WAVEFORM_SAWTOOTH,
  WAVEFORM_TRIANGLE,
  FILTER_TYPE_LOWPASS,
  ZERO_AUDIO_AMPLITUDE,
  DEFAULT_PORTAMENTO_SEC,
  DEFAULT_FILTER_ENV_OCTAVES,
} from '../../../constants/audioEngineConfig';

export {
  extractNativeAudioContext,
  ensureAudioContextIsActive,
  calculateTimelineTimes,
  dbToLinearGain,
} from '../../../utils/math/audioMathUtils';

export { updateHardwareVolume } from '../shared/audioNodeLifecycle';

export {
  isNumberValue,
  isValidVolumeNumber,
  isValidDetuneNumber,
  isCutoffParamValid,
  isValidFilterQ,
  isValidAdsrParam,
  isReleaseMethod,
  isGetterMethod,
  isStrategyOscillator,
  isStrategyNested,
  isToneNodeConnectable,
} from './synthValidators';

export const DEFAULT_LOG_GAIN_DECIBELS = AUDIO_DEFAULT_VOLUME;
export const DEFAULT_FILTER_CUTOFF_HZ = AUDIO_DEFAULT_CUTOFF;
export const DEFAULT_FILTER_Q_VALUE = SYNTH_DEFAULT_FILTER_Q_VALUE;
export const DEFAULT_PLAYBACK_DURATION_SEC =
  SYNTH_DEFAULT_PLAYBACK_DURATION_SEC;

export const DEFAULT_ATTACK_RAMP_TIME_SEC = AUDIO_DEFAULT_ATTACK;
export const DEFAULT_DECAY_RAMP_TIME_SEC = AUDIO_DEFAULT_DECAY;
export const DEFAULT_RELEASE_RAMP_TIME_SEC = AUDIO_DEFAULT_RELEASE;
export const DEFAULT_SUSTAIN_GAIN_MULTIPLIER = AUDIO_DEFAULT_SUSTAIN;

// --- ПРЕДИКАТЫ СОСТОЯНИЯ ЖЕЛЕЗА ---

export const isNodeMissing = (node) => !node;

export const isNodePresent = (node) => Boolean(node);

export const isSynthReadyForPlayback = (isInitialized, ctx) =>
  Boolean(isInitialized && ctx);

export const shouldUpdateActiveAudioHardware = (state) =>
  Boolean(state.isInitialized && state.outputNode && state.ctx);

export const isAudioEngineContextMissing = (state) => !state.isInitialized;

export const canDisconnectFromHardware = (state) =>
  Boolean(state.isConnectedToHardware && state.outputNode);

// --- ОПЕРАЦИИ УПРАВЛЕНИЯ СТЕЙТОМ И ОСЦИЛЛЯТОРОМ ---

export const executeSafeAudioParameterMutation = (state, field, val) => {
  if (isValidAdsrParam(val)) {
    state[field] = val;
  }
};

export const getOscillatorType = (presetConfig) =>
  presetConfig.oscillatorType || WAVEFORM_SQUARE;

export const applyOscillatorParameters = (
  osc,
  oscillatorType,
  frequencyHz,
  detuneValue,
  targetInputNode,
) => {
  const currentTime = osc.context.currentTime;

  osc.type = oscillatorType;
  osc.frequency.setValueAtTime(frequencyHz, currentTime);
  osc.detune.setValueAtTime(detuneValue, currentTime);
  osc.connect(targetInputNode);
};
