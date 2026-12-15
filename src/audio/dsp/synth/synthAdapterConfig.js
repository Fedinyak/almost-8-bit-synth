import {
  ENGINE_TYPE_MONO_SYNTH,
  MIN_POSITIVE_DURATION_SEC,
} from '../../../constants/audioEngineConfig';
import {
  DEFAULT_PLAYBACK_DURATION_SEC,
  DEFAULT_LOG_GAIN_DECIBELS,
  DEFAULT_FILTER_CUTOFF_HZ,
  DEFAULT_FILTER_Q_VALUE,
  DEFAULT_ATTACK_RAMP_TIME_SEC,
  DEFAULT_DECAY_RAMP_TIME_SEC,
  DEFAULT_RELEASE_RAMP_TIME_SEC,
  DEFAULT_SUSTAIN_GAIN_MULTIPLIER,
  DEFAULT_PORTAMENTO_SEC,
  DEFAULT_FILTER_ENV_OCTAVES,
} from './synthHardware';

export const SYNTH_DEFAULTS = Object.freeze({
  DEFAULT_LOG_GAIN_DECIBELS,
  DEFAULT_FILTER_CUTOFF_HZ,
  DEFAULT_FILTER_Q_VALUE,
  DEFAULT_ATTACK_RAMP_TIME_SEC,
  DEFAULT_DECAY_RAMP_TIME_SEC,
  DEFAULT_RELEASE_RAMP_TIME_SEC,
  DEFAULT_SUSTAIN_GAIN_MULTIPLIER,
  DEFAULT_PORTAMENTO_SEC,
  DEFAULT_FILTER_ENV_OCTAVES,
});

export const isMonoSynthPreset = (presetConfig) =>
  presetConfig?.engineType === ENGINE_TYPE_MONO_SYNTH;

export const hasValidDuration = (duration) =>
  typeof duration === 'number' && duration > MIN_POSITIVE_DURATION_SEC;

export const hasActiveMonoOscillator = (isMonoEngine, state) =>
  Boolean(isMonoEngine && state.nativeOsc);

export const canUpdateActiveMonoDetune = (isMonoEngine, state) =>
  Boolean(isMonoEngine && state.isInitialized && state.nativeOsc);

export const resolvePlaybackDuration = (duration) =>
  hasValidDuration(duration) ? duration : DEFAULT_PLAYBACK_DURATION_SEC;
