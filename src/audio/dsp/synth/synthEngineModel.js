import {
  ZERO_AUDIO_AMPLITUDE,
  SIGNAL_MAX_AMPLITUDE,
  ANALYSER_SIZE,
  AUDIO_DEFAULT_CUTOFF,
  DEFAULT_OSC2_ACTIVE,
  DEFAULT_OSC2_WAVEFORM,
  DEFAULT_OSC_MIX_RATIO,
  DEFAULT_OSC2_DETUNE_CENTS,
  DEFAULT_NOISE_LEVEL,
  DEFAULT_NOISE_COLOR,
} from '../../../constants/audioEngineConfig';
import { SYNTH_PARAM_STATE_MAP } from '../../../constants/soundParamsConfig';
import {
  buildDualBiquadFilterChain,
  updateBiquadFilterFrequency,
  updateDualBiquadResonanceQ,
  disconnectDualBiquadChain,
} from '../shared/biquadFilterUtils';
import { isNodeMissing, isNumberValue } from './synthHardware';

export {
  hasDisposeMethod,
  executeHardwareDisconnect,
  updateHardwareVolume as updateHardwareSynthVolume,
} from '../shared/audioNodeLifecycle';

export {
  executeEnvelopeAccessorsMapping,
  resolvePresetStrategyValue,
} from './synthPresetMapper';

const hasDefaultLookupKey = (mapping) => typeof mapping.defaultKey === 'string';

const resolveDefaultParamValue = (mapping, defaults) =>
  hasDefaultLookupKey(mapping)
    ? defaults[mapping.defaultKey]
    : mapping.defaultFallback;

const disconnectAudioNodeSafely = (node) => {
  if (isNodeMissing(node)) return;
  try {
    node.disconnect();
  } catch (e) {}
};

const safelyStopConstantSource = (sourceNode) => {
  if (isNodeMissing(sourceNode)) return;
  try {
    sourceNode.stop();
    sourceNode.disconnect();
  } catch (e) {}
};

const reduceConfigParameters = (presetConfig, defaults, mapDefinition) => {
  const result = {};
  const keys = Object.keys(mapDefinition);
  const totalKeys = keys.length;

  for (let i = 0; i < totalKeys; i++) {
    const configKey = keys[i];
    const mapping = mapDefinition[configKey];
    const configValue = presetConfig[configKey];
    const fallbackValue = resolveDefaultParamValue(mapping, defaults);

    result[mapping.stateKey] = isNumberValue(configValue)
      ? configValue
      : fallbackValue;
  }

  return result;
};

export const updateHardwareFilterCutoff = (state, value) => {
  updateBiquadFilterFrequency(state.nativeBiquad, state.ctx, value);
};

export const updateHardwareHighpassCutoff = (state, value) => {
  updateBiquadFilterFrequency(state.nativeHighpassBiquad, state.ctx, value);
};

export const updateHardwareFilterQ = (state, value) => {
  updateDualBiquadResonanceQ(
    state.nativeBiquad,
    state.nativeHighpassBiquad,
    state.ctx,
    value,
  );
};

export const executeFilterDisconnect = ({
  nativeBiquad,
  nativeHighpassBiquad,
  filterEnvModSource,
  filterEnvModAnalyser,
}) => {
  disconnectDualBiquadChain(nativeBiquad, nativeHighpassBiquad);
  safelyStopConstantSource(filterEnvModSource);
  disconnectAudioNodeSafely(filterEnvModAnalyser);
};

export const executeVcaDisconnect = ({
  vcaNode,
  osc1EnvGain,
  osc1MixGain,
  osc2EnvGain,
  osc2MixGain,
  noiseSource,
  noiseEnvGain,
  noiseFilter,
  noiseLevelGain,
}) => {
  safelyStopConstantSource(noiseSource);
  disconnectAudioNodeSafely(osc1EnvGain);
  disconnectAudioNodeSafely(osc1MixGain);
  disconnectAudioNodeSafely(osc2EnvGain);
  disconnectAudioNodeSafely(osc2MixGain);
  disconnectAudioNodeSafely(noiseEnvGain);
  disconnectAudioNodeSafely(noiseFilter);
  disconnectAudioNodeSafely(noiseLevelGain);
  disconnectAudioNodeSafely(vcaNode);
};

export const createInitialSynthState = (presetConfig, defaults) => {
  const coreAndEnvelopeParams = reduceConfigParameters(
    presetConfig,
    defaults,
    SYNTH_PARAM_STATE_MAP,
  );
  const initialWaveform = presetConfig?.oscillatorType ?? DEFAULT_OSC2_WAVEFORM;

  return {
    ...coreAndEnvelopeParams,
    oscillatorType: initialWaveform,
    noiseLevel: presetConfig?.noiseLevel ?? DEFAULT_NOISE_LEVEL,
    noiseColor: presetConfig?.noiseColor ?? DEFAULT_NOISE_COLOR,
    noiseTone: presetConfig?.noiseTone ?? AUDIO_DEFAULT_CUTOFF,
    osc2Active: Boolean(presetConfig?.osc2Active ?? DEFAULT_OSC2_ACTIVE),
    osc2Type: presetConfig?.osc2Type ?? initialWaveform,
    oscMix: presetConfig?.oscMix ?? DEFAULT_OSC_MIX_RATIO,
    osc2Detune: presetConfig?.osc2Detune ?? DEFAULT_OSC2_DETUNE_CENTS,
    oscAdsrSync: presetConfig?.oscAdsrSync ?? true,
    isInitialized: false,
    isConnectedToHardware: false,
    ctx: null,
    nativeOsc: null,
    nativeOsc2: null,
    osc1EnvGain: null,
    osc1MixGain: null,
    osc2EnvGain: null,
    osc2MixGain: null,
    noiseSource: null,
    noiseEnvGain: null,
    noiseFilter: null,
    noiseLevelGain: null,
    vcaNode: null,
    outputNode: null,
    rackOutputNode: null,
    nativeBiquad: null,
    nativeHighpassBiquad: null,
    filterEnvModSource: null,
    filterEnvModAnalyser: null,
    filterEnvModBuffer: null,
  };
};

export const assembleNativeSynthGraph = (state, pannerNode) => {
  const vcaNode = state.ctx.createGain();
  vcaNode.gain.value = SIGNAL_MAX_AMPLITUDE;

  const outputNode = state.ctx.createGain();
  outputNode.gain.value = SIGNAL_MAX_AMPLITUDE;

  const filterEnvModSource = state.ctx.createConstantSource();
  filterEnvModSource.offset.value = ZERO_AUDIO_AMPLITUDE;

  const filterEnvModAnalyser = state.ctx.createAnalyser();
  filterEnvModAnalyser.fftSize = ANALYSER_SIZE;
  const filterEnvModBuffer = new Float32Array(filterEnvModAnalyser.fftSize);

  filterEnvModSource.connect(filterEnvModAnalyser);
  filterEnvModSource.start(state.ctx.currentTime);

  const { nativeBiquad, nativeHighpassBiquad } = buildDualBiquadFilterChain(
    state.ctx,
    state.filterCutoffValue,
    state.filterHighpassCutoffValue,
    state.filterQValue,
  );

  nativeHighpassBiquad.connect(vcaNode);
  vcaNode.connect(outputNode);
  outputNode.connect(pannerNode);

  return {
    vcaNode,
    outputNode,
    nativeBiquad,
    nativeHighpassBiquad,
    filterEnvModSource,
    filterEnvModAnalyser,
    filterEnvModBuffer,
  };
};
