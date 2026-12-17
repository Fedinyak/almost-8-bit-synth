import {
  FILTER_TYPE_HIGHPASS,
  FILTER_Q_RESONANCE_MULTIPLIER,
} from '../../../constants/audioEngineConfig';
import { SYNTH_PARAM_STATE_MAP } from '../../../constants/soundParamsConfig';
import { mapLinearSliderToLogFrequency } from '../../../utils/math/audioMathUtils';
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

const hasActiveHighpassContext = (state) =>
  Boolean(state && state.nativeHighpassBiquad && state.ctx);

const resolveDefaultParamValue = (mapping, defaults) =>
  hasDefaultLookupKey(mapping)
    ? defaults[mapping.defaultKey]
    : mapping.defaultFallback;

const scaleFilterResonanceQ = (value) => value * FILTER_Q_RESONANCE_MULTIPLIER;

const createConfiguredBiquadFilter = (
  ctx,
  filterType,
  sliderCutoffHz,
  qValue,
) => {
  const filterNode = ctx.createBiquadFilter();
  filterNode.type = filterType;
  filterNode.frequency.value = mapLinearSliderToLogFrequency(sliderCutoffHz);
  filterNode.Q.value = qValue;
  return filterNode;
};

const applyBiquadResonanceQ = (state, value) => {
  const scaledQ = scaleFilterResonanceQ(value);
  const currentTime = state.ctx.currentTime;

  state.nativeBiquad.Q.setValueAtTime(scaledQ, currentTime);

  if (hasActiveHighpassContext(state)) {
    state.nativeHighpassBiquad.Q.setValueAtTime(scaledQ, currentTime);
  }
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

export const updateHardwareFilterCutoff = (state, value) => {
  if (hasActiveFilterContext(state)) {
    const logFrequency = mapLinearSliderToLogFrequency(value);
    state.nativeBiquad.frequency.setValueAtTime(
      logFrequency,
      state.ctx.currentTime,
    );
  }
};

export const updateHardwareHighpassCutoff = (state, value) => {
  if (hasActiveHighpassContext(state)) {
    const logFrequency = mapLinearSliderToLogFrequency(value);
    state.nativeHighpassBiquad.frequency.setValueAtTime(
      logFrequency,
      state.ctx.currentTime,
    );
  }
};

export const updateHardwareFilterQ = (state, value) => {
  if (hasActiveFilterContext(state)) {
    applyBiquadResonanceQ(state, value);
  }
};

export const executeFilterDisconnect = ({
  nativeBiquad,
  nativeHighpassBiquad,
}) => {
  disconnectAudioNodeSafely(nativeBiquad);
  disconnectAudioNodeSafely(nativeHighpassBiquad);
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
  };
};

export const assembleNativeSynthGraph = (state, pannerNode) => {
  const scaledQ = scaleFilterResonanceQ(state.filterQValue);

  const vcaNode = state.ctx.createGain();
  vcaNode.gain.value = ZERO_AUDIO_AMPLITUDE;

  const outputNode = state.ctx.createGain();
  outputNode.gain.value = dbToLinearGain(state.volumeValue);

  const nativeBiquad = createConfiguredBiquadFilter(
    state.ctx,
    FILTER_TYPE_LOWPASS,
    state.filterCutoffValue,
    scaledQ,
  );

  const nativeHighpassBiquad = createConfiguredBiquadFilter(
    state.ctx,
    FILTER_TYPE_HIGHPASS,
    state.filterHighpassCutoffValue,
    scaledQ,
  );

  nativeBiquad.connect(nativeHighpassBiquad);
  nativeHighpassBiquad.connect(vcaNode);
  vcaNode.connect(outputNode);
  outputNode.connect(pannerNode);

  return { vcaNode, outputNode, nativeBiquad, nativeHighpassBiquad };
};
