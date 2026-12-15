import { SYNTH_PARAM_STATE_MAP } from '../../../constants/soundParamsConfig';
import {
  dbToLinearGain,
  isNodeMissing,
  FILTER_TYPE_LOWPASS,
  isNumberValue,
  ZERO_AUDIO_AMPLITUDE,
} from './synthHardware';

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

const hasActiveFilterContext = (state) =>
  Boolean(state && state.nativeBiquad && state.ctx);

const resolveDefaultParamValue = (mapping, defaults) =>
  hasDefaultLookupKey(mapping)
    ? defaults[mapping.defaultKey]
    : mapping.defaultFallback;

const applyBiquadResonanceQ = (state, value) => {
  state.nativeBiquad.Q.setValueAtTime(value, state.ctx.currentTime);
};

const disconnectAudioNodeSafely = (node) => {
  if (isNodeMissing(node)) return;
  try {
    node.disconnect();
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

export const updateHardwareFilterQ = (state, value) => {
  if (hasActiveFilterContext(state)) {
    applyBiquadResonanceQ(state, value);
  }
};

export const executeFilterDisconnect = ({ nativeBiquad }) => {
  disconnectAudioNodeSafely(nativeBiquad);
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
  };
};

export const assembleNativeSynthGraph = (state, pannerNode) => {
  const vcaNode = state.ctx.createGain();
  vcaNode.gain.value = ZERO_AUDIO_AMPLITUDE;

  const outputNode = state.ctx.createGain();
  outputNode.gain.value = dbToLinearGain(state.volumeValue);

  const nativeBiquad = state.ctx.createBiquadFilter();
  nativeBiquad.type = FILTER_TYPE_LOWPASS;
  nativeBiquad.frequency.value = state.filterCutoffValue;
  nativeBiquad.Q.value = state.filterQValue;

  nativeBiquad.connect(vcaNode);
  vcaNode.connect(outputNode);
  outputNode.connect(pannerNode);

  return { vcaNode, outputNode, nativeBiquad };
};
