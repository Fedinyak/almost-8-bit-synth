import {
  calculatePrimaryDetuneCents,
  calculateCombinedDetuneCents,
} from '../shared/dualOscillatorMath';
import { applyInstantDetune } from './synthAudioGraph';
import { updateDualOscillatorMixNodes } from './synthVoiceController';

const hasLivePrimaryOscillator = (state) => Boolean(state.nativeOsc);
const hasLiveSecondaryOscillator = (state) => Boolean(state.nativeOsc2);
const hasAudioContext = (state) => Boolean(state.ctx);
const canRetunePrimaryOscillator = (state) =>
  hasLivePrimaryOscillator(state) && hasAudioContext(state);
const canRetuneSecondaryOscillator = (state) =>
  hasLiveSecondaryOscillator(state) && hasAudioContext(state);
const isEnablingFlag = (value) => value === true;
const isDisablingFlag = (value) => value === false;

const syncCopiedSecondaryEnvelope = (state, settingsSnapshot) => {
  if (!settingsSnapshot) return;

  state.osc2AttackTime = settingsSnapshot.osc2Attack ?? state.attackTime;
  state.osc2DecayTime = settingsSnapshot.osc2Decay ?? state.decayTime;
  state.osc2SustainLevel = settingsSnapshot.osc2Sustain ?? state.sustainLevel;
  state.osc2ReleaseTime = settingsSnapshot.osc2Release ?? state.releaseTime;
};

const applyPrimaryWaveform = (state, value) => {
  if (hasLivePrimaryOscillator(state)) {
    state.nativeOsc.type = value;
  }
};

const applyPrimaryOctave = (state, value) => {
  if (!canRetunePrimaryOscillator(state)) return;

  applyInstantDetune(
    state.nativeOsc,
    calculatePrimaryDetuneCents(state.detuneValue, value),
    state.ctx.currentTime,
  );
};

const applySecondaryWaveform = (state, value) => {
  if (hasLiveSecondaryOscillator(state)) {
    state.nativeOsc2.type = value;
  }
};

const applySecondaryActiveToggle = (state, value, settingsSnapshot) => {
  if (isEnablingFlag(value)) {
    syncCopiedSecondaryEnvelope(state, settingsSnapshot);
  }
  updateDualOscillatorMixNodes(state);
};

const applySecondaryMix = (state) => {
  updateDualOscillatorMixNodes(state);
};

const applyAdsrSyncToggle = (state, value, settingsSnapshot) => {
  if (isDisablingFlag(value)) {
    syncCopiedSecondaryEnvelope(state, settingsSnapshot);
  }
};

const applySecondaryPitchOffset = (state) => {
  if (!canRetuneSecondaryOscillator(state)) return;

  applyInstantDetune(
    state.nativeOsc2,
    calculateCombinedDetuneCents(
      state.detuneValue,
      state.osc2Detune,
      state.osc2Octave,
    ),
    state.ctx.currentTime,
  );
};

const SYNTH_OSCILLATOR_PARAM_HANDLERS = Object.freeze({
  oscillatorType: applyPrimaryWaveform,
  osc1Octave: applyPrimaryOctave,
  osc2Type: applySecondaryWaveform,
  osc2Active: applySecondaryActiveToggle,
  oscMix: applySecondaryMix,
  oscAdsrSync: applyAdsrSyncToggle,
  osc2Detune: applySecondaryPitchOffset,
  osc2Octave: applySecondaryPitchOffset,
});

export const applySynthOscillatorParamAction = (
  state,
  paramName,
  value,
  settingsSnapshot = null,
) => {
  const handler = SYNTH_OSCILLATOR_PARAM_HANDLERS[paramName];
  if (!handler) return;

  handler(state, value, settingsSnapshot);
};
