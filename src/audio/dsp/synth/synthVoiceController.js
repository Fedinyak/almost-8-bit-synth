import {
  ZERO_AUDIO_AMPLITUDE,
  AUDIO_DEFAULT_CUTOFF,
  DEFAULT_NOISE_LEVEL,
  DEFAULT_NOISE_COLOR,
  DSP_SILENT_INITIAL_FREQUENCY_HZ,
} from '../../../constants/audioEngineConfig';
import {
  calculateDualOscillatorWeights,
  resolveSecondaryEnvelope,
  calculatePrimaryDetuneCents,
  calculateCombinedDetuneCents,
} from '../shared/dualOscillatorMath';
import { createColoredNoiseBuffer } from '../shared/noiseBufferGenerator';
import { extractNativeAudioContext, getOscillatorType } from './synthHardware';
import { assembleNativeSynthGraph } from './synthEngineModel';
import {
  applyOscillatorParameters,
  applyEnvelopeAutomations,
  applyFilterEnvelopeAutomations,
} from './synthSynthesis';
import { applyPitchSmoothingRamp } from './synthAudioGraph';

const UNITY_ENVELOPE_DECIBELS = 0;
const NOISE_FILTER_TYPE = 'lowpass';

const createVoiceBranchNodes = (ctx, targetNode, initialMixWeight) => {
  const envGain = ctx.createGain();
  envGain.gain.value = ZERO_AUDIO_AMPLITUDE;

  const mixGain = ctx.createGain();
  mixGain.gain.value = initialMixWeight;

  envGain.connect(mixGain);
  mixGain.connect(targetNode);

  return { envGain, mixGain };
};

const setupNoiseBranch = (state) => {
  const envGain = state.ctx.createGain();
  envGain.gain.value = ZERO_AUDIO_AMPLITUDE;

  const noiseFilter = state.ctx.createBiquadFilter();
  noiseFilter.type = NOISE_FILTER_TYPE;
  noiseFilter.frequency.setValueAtTime(
    state.noiseTone ?? AUDIO_DEFAULT_CUTOFF,
    state.ctx.currentTime,
  );

  const levelGain = state.ctx.createGain();
  levelGain.gain.value = state.noiseLevel ?? DEFAULT_NOISE_LEVEL;

  const noiseSource = state.ctx.createBufferSource();
  noiseSource.buffer = createColoredNoiseBuffer(
    state.ctx,
    state.noiseColor ?? DEFAULT_NOISE_COLOR,
  );
  noiseSource.loop = true;

  noiseSource.connect(envGain);
  envGain.connect(noiseFilter);
  noiseFilter.connect(levelGain);
  levelGain.connect(state.nativeBiquad);
  noiseSource.start(state.ctx.currentTime);

  state.noiseSource = noiseSource;
  state.noiseEnvGain = envGain;
  state.noiseFilter = noiseFilter;
  state.noiseLevelGain = levelGain;
};

const buildSecondaryEnvelopeState = (state) => {
  const primaryEnvelope = {
    attackTime: state.attackTime,
    decayTime: state.decayTime,
    sustainLevel: state.sustainLevel,
    releaseTime: state.releaseTime,
  };
  const secondaryEnvelope = {
    attackTime: state.osc2AttackTime ?? state.attackTime,
    decayTime: state.osc2DecayTime ?? state.decayTime,
    sustainLevel: state.osc2SustainLevel ?? state.sustainLevel,
    releaseTime: state.osc2ReleaseTime ?? state.releaseTime,
  };

  return resolveSecondaryEnvelope({
    oscAdsrSync: Boolean(state.oscAdsrSync),
    primaryEnvelope,
    secondaryEnvelope,
  });
};

export const updateDualOscillatorMixNodes = (state) => {
  if (!state.ctx || !state.osc1MixGain || !state.osc2MixGain) return;

  const { primaryWeight, secondaryWeight } = calculateDualOscillatorWeights(
    Boolean(state.osc2Active),
    state.oscMix,
  );
  const now = state.ctx.currentTime;

  state.osc1MixGain.gain.setValueAtTime(primaryWeight, now);
  state.osc2MixGain.gain.setValueAtTime(secondaryWeight, now);
};

export const initializeNativeSynthGraph = (state, pannerNode) => {
  state.ctx = extractNativeAudioContext(pannerNode);

  const nativeGraph = assembleNativeSynthGraph(state, pannerNode);
  state.vcaNode = nativeGraph.vcaNode;
  state.outputNode = nativeGraph.outputNode;
  state.nativeBiquad = nativeGraph.nativeBiquad;
  state.nativeHighpassBiquad = nativeGraph.nativeHighpassBiquad;
  state.filterEnvModSource = nativeGraph.filterEnvModSource;
  state.filterEnvModAnalyser = nativeGraph.filterEnvModAnalyser;
  state.filterEnvModBuffer = nativeGraph.filterEnvModBuffer;
  state.isInitialized = true;
};

export const setupEternalMonoOscillator = (state, presetConfig) => {
  const primaryType = state.oscillatorType || getOscillatorType(presetConfig);
  const secondaryType = state.osc2Type || primaryType;
  const { primaryWeight, secondaryWeight } = calculateDualOscillatorWeights(
    Boolean(state.osc2Active),
    state.oscMix,
  );

  const primaryBranch = createVoiceBranchNodes(
    state.ctx,
    state.nativeBiquad,
    primaryWeight,
  );
  const secondaryBranch = createVoiceBranchNodes(
    state.ctx,
    state.nativeBiquad,
    secondaryWeight,
  );

  const osc = state.ctx.createOscillator();
  applyOscillatorParameters(
    osc,
    primaryType,
    DSP_SILENT_INITIAL_FREQUENCY_HZ,
    calculatePrimaryDetuneCents(state.detuneValue, state.osc1Octave),
    primaryBranch.envGain,
  );
  osc.start(state.ctx.currentTime);

  const osc2 = state.ctx.createOscillator();
  applyOscillatorParameters(
    osc2,
    secondaryType,
    DSP_SILENT_INITIAL_FREQUENCY_HZ,
    calculateCombinedDetuneCents(
      state.detuneValue,
      state.osc2Detune,
      state.osc2Octave,
    ),
    secondaryBranch.envGain,
  );
  osc2.start(state.ctx.currentTime);

  state.osc1EnvGain = primaryBranch.envGain;
  state.osc1MixGain = primaryBranch.mixGain;
  state.osc2EnvGain = secondaryBranch.envGain;
  state.osc2MixGain = secondaryBranch.mixGain;
  state.nativeOsc = osc;
  state.nativeOsc2 = osc2;

  setupNoiseBranch(state);
  console.log('   └─> [🎯 ВЕЧНЫЙ МОНОФОНИЧЕСКИЙ ОСЦИЛЛЯТОР ИНИЦИАЛИЗИРОВАН]');
};

export const triggerMonoSynthVoice = (
  state,
  targetFrequency,
  ctxTime,
  parsedDuration,
  synthDefaults,
) => {
  applyPitchSmoothingRamp(
    state.nativeOsc,
    targetFrequency,
    ctxTime,
    state.portamentoTime,
  );

  if (state.nativeOsc2) {
    applyPitchSmoothingRamp(
      state.nativeOsc2,
      targetFrequency,
      ctxTime,
      state.portamentoTime,
    );
  }

  applyFilterEnvelopeAutomations(
    state.nativeBiquad,
    ctxTime,
    parsedDuration,
    state,
    synthDefaults,
  );

  const primaryTargetGain = state.osc1EnvGain
    ? state.osc1EnvGain.gain
    : state.vcaNode.gain;

  applyEnvelopeAutomations(
    primaryTargetGain,
    ctxTime,
    parsedDuration,
    UNITY_ENVELOPE_DECIBELS,
    state,
    synthDefaults,
  );

  if (state.noiseEnvGain) {
    applyEnvelopeAutomations(
      state.noiseEnvGain.gain,
      ctxTime,
      parsedDuration,
      UNITY_ENVELOPE_DECIBELS,
      state,
      synthDefaults,
    );
  }

  if (state.osc2EnvGain) {
    const secondaryEnvelopeState = buildSecondaryEnvelopeState(state);
    applyEnvelopeAutomations(
      state.osc2EnvGain.gain,
      ctxTime,
      parsedDuration,
      UNITY_ENVELOPE_DECIBELS,
      secondaryEnvelopeState,
      synthDefaults,
    );
  }
};

export const triggerPolySynthVoice = (
  state,
  presetConfig,
  targetFrequency,
  ctxTime,
  parsedDuration,
  synthDefaults,
) => {
  const osc = state.ctx.createOscillator();

  applyOscillatorParameters(
    osc,
    getOscillatorType(presetConfig),
    targetFrequency,
    calculatePrimaryDetuneCents(state.detuneValue, state.osc1Octave),
    state.nativeBiquad,
  );

  applyEnvelopeAutomations(
    state.vcaNode.gain,
    ctxTime,
    parsedDuration,
    UNITY_ENVELOPE_DECIBELS,
    state,
    synthDefaults,
  );

  const releaseStartTime = ctxTime + parsedDuration;
  osc.start(ctxTime);
  osc.stop(releaseStartTime + state.releaseTime);
};
