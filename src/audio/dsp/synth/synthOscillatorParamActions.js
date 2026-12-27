import {
  calculatePrimaryDetuneCents,
  calculateCombinedDetuneCents,
} from '../shared/dualOscillatorMath';
import { createColoredNoiseBuffer } from '../shared/noiseBufferGenerator';
import { updateBiquadFilterFrequency } from '../shared/biquadFilterUtils';
import { applyInstantDetune } from './synthAudioGraph';
import { updateDualOscillatorMixNodes } from './synthVoiceController';

const hasLivePrimaryOscillator = (state) => Boolean(state.nativeOsc);
const hasLiveSecondaryOscillator = (state) => Boolean(state.nativeOsc2);
const hasAudioContext = (state) => Boolean(state.ctx);
const canRetunePrimaryOscillator = (state) =>
  hasLivePrimaryOscillator(state) && hasAudioContext(state);
const canRetuneSecondaryOscillator = (state) =>
  hasLiveSecondaryOscillator(state) && hasAudioContext(state);
const canUpdateNoiseLevel = (state) =>
  Boolean(state.noiseLevelGain && state.ctx);
const canUpdateNoiseTone = (state) => Boolean(state.noiseFilter && state.ctx);
const canRestartNoiseBuffer = (state) =>
  Boolean(state.noiseEnvGain && state.ctx);
const isEnablingFlag = (value) => value === true;
const isDisablingFlag = (value) => value === false;

const stopPreviousNoiseSource = (noiseSource) => {
  if (!noiseSource) return;
  try {
    noiseSource.stop();
    noiseSource.disconnect();
  } catch (e) {}
};

const syncCopiedSecondaryEnvelope = (state, settingsSnapshot) => {
  if (!settingsSnapshot) return;

  state.osc2AttackTime = settingsSnapshot.osc2Attack ?? state.attackTime;
  state.osc2DecayTime = settingsSnapshot.osc2Decay ?? state.decayTime;
  state.osc2SustainLevel = settingsSnapshot.osc2Sustain ?? state.sustainLevel;
  state.osc2ReleaseTime = settingsSnapshot.osc2Release ?? state.releaseTime;
};

const applyPrimaryWaveform = (state, value) => {
  state.oscillatorType = value;
  if (hasLivePrimaryOscillator(state)) {
    state.nativeOsc.type = value;
  }
};

const applyPrimaryOctave = (state, value) => {
  state.osc1Octave = value;
  if (!canRetunePrimaryOscillator(state)) return;

  applyInstantDetune(
    state.nativeOsc,
    calculatePrimaryDetuneCents(state.detuneValue, value),
    state.ctx.currentTime,
  );
};

const applySecondaryWaveform = (state, value) => {
  state.osc2Type = value;
  if (hasLiveSecondaryOscillator(state)) {
    state.nativeOsc2.type = value;
  }
};

const applySecondaryActiveToggle = (state, value, settingsSnapshot) => {
  state.osc2Active = Boolean(value);
  if (isEnablingFlag(value)) {
    syncCopiedSecondaryEnvelope(state, settingsSnapshot);
  }
  updateDualOscillatorMixNodes(state);
};

const applySecondaryMix = (state, value) => {
  state.oscMix = value;
  updateDualOscillatorMixNodes(state);
};

const applyAdsrSyncToggle = (state, value, settingsSnapshot) => {
  state.oscAdsrSync = Boolean(value);
  if (isDisablingFlag(value)) {
    syncCopiedSecondaryEnvelope(state, settingsSnapshot);
  }
};

const applySecondaryDetune = (state, value) => {
  state.osc2Detune = value;
  if (!canRetuneSecondaryOscillator(state)) return;

  applyInstantDetune(
    state.nativeOsc2,
    calculateCombinedDetuneCents(state.detuneValue, value, state.osc2Octave),
    state.ctx.currentTime,
  );
};

const applySecondaryOctave = (state, value) => {
  state.osc2Octave = value;
  if (!canRetuneSecondaryOscillator(state)) return;

  applyInstantDetune(
    state.nativeOsc2,
    calculateCombinedDetuneCents(state.detuneValue, state.osc2Detune, value),
    state.ctx.currentTime,
  );
};

const applyNoiseLevel = (state, value) => {
  state.noiseLevel = value;
  if (!canUpdateNoiseLevel(state)) return;
  state.noiseLevelGain.gain.setValueAtTime(value, state.ctx.currentTime);
};

const applyNoiseTone = (state, value) => {
  state.noiseTone = value;
  if (!canUpdateNoiseTone(state)) return;
  updateBiquadFilterFrequency(state.noiseFilter, state.ctx, value);
};

const applyNoiseColor = (state, value) => {
  state.noiseColor = value;
  if (!canRestartNoiseBuffer(state)) return;

  stopPreviousNoiseSource(state.noiseSource);
  const nextSource = state.ctx.createBufferSource();
  nextSource.buffer = createColoredNoiseBuffer(state.ctx, value);
  nextSource.loop = true;
  nextSource.connect(state.noiseEnvGain);
  nextSource.start(state.ctx.currentTime);
  state.noiseSource = nextSource;
};

const SYNTH_OSCILLATOR_PARAM_HANDLERS = Object.freeze({
  oscillatorType: applyPrimaryWaveform,
  osc1Octave: applyPrimaryOctave,
  osc2Type: applySecondaryWaveform,
  osc2Active: applySecondaryActiveToggle,
  oscMix: applySecondaryMix,
  oscAdsrSync: applyAdsrSyncToggle,
  osc2Detune: applySecondaryDetune,
  osc2Octave: applySecondaryOctave,
  noiseLevel: applyNoiseLevel,
  noiseTone: applyNoiseTone,
  noiseColor: applyNoiseColor,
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
