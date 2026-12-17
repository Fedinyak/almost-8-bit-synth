import {
  ZERO_AUDIO_AMPLITUDE,
  ANALYSER_SIZE,
} from '../../../constants/audioEngineConfig';
import { SYNTH_PARAM_STATE_MAP } from '../../../constants/soundParamsConfig';
import {
  buildDualBiquadFilterChain,
  updateBiquadFilterFrequency,
  updateDualBiquadResonanceQ,
  disconnectDualBiquadChain,
} from '../shared/biquadFilterUtils';
import { dbToLinearGain, isNodeMissing, isNumberValue } from './synthHardware';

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

// --- СБОРЩИКИ ПАРАМЕТРОВ ---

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

// --- СИСТЕМНЫЕ МЕТОДЫ ЖИЗНЕННОГО ЦИКЛА И ГРАФА ---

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

export const executeVcaDisconnect = ({ vcaNode }) => {
  disconnectAudioNodeSafely(vcaNode);
};

export const createInitialSynthState = (presetConfig, defaults) => {
  // Унифицированно собираем все физические параметры и ADSR в один проход
  const coreAndEnvelopeParams = reduceConfigParameters(
    presetConfig,
    defaults,
    SYNTH_PARAM_STATE_MAP,
  );

  return {
    ...coreAndEnvelopeParams,
    isInitialized: false,
    isConnectedToHardware: false,
    ctx: null,
    vcaNode: null,
    outputNode: null,
    nativeBiquad: null,
    nativeHighpassBiquad: null,
    filterEnvModSource: null,
    filterEnvModAnalyser: null,
    filterEnvModBuffer: null,
  };
};

export const assembleNativeSynthGraph = (state, pannerNode) => {
  const vcaNode = state.ctx.createGain();
  vcaNode.gain.value = ZERO_AUDIO_AMPLITUDE;

  const outputNode = state.ctx.createGain();
  outputNode.gain.value = dbToLinearGain(state.volumeValue);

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
