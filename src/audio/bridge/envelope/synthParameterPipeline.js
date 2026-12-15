import {
  PARAM_GROUP_ENVELOPE,
  SYNTH_ATOMIC_PARAM_KEYS,
  ENVELOPE_PARAM_TO_FACADE_FIELD_MAP,
} from '../../../constants/audioEngineConfig';
import { SOUND_PARAMS } from '../../../constants/soundParamsConfig';
import { synthEnginesRegistry } from '../../timeline/sync/visualizerState';
import {
  updateInstrumentVolume,
  updateInstrumentPan,
} from '../modulation/audioModulationActions';

const isPresent = (target) => Boolean(target);
const isVolumeParam = (paramName) =>
  paramName === SYNTH_ATOMIC_PARAM_KEYS.VOLUME;
const isPanParam = (paramName) => paramName === SYNTH_ATOMIC_PARAM_KEYS.PAN;
const isGlideParam = (paramName) => paramName === SYNTH_ATOMIC_PARAM_KEYS.GLIDE;
const isEnvelopeGroup = (config) => config.group === PARAM_GROUP_ENVELOPE;
const isConfigurableEffect = (config) =>
  Boolean(config.isEffect && config.nodeKey);
const isTextEffectParam = (config) => Boolean(config.isTextParam);

const hasNativeDetuneSetter = (synthInstance) =>
  typeof synthInstance.setDetune === 'function';

const canApplyEffectBatchSetter = (fxNode, config) =>
  typeof fxNode.set === 'function' && Boolean(config.targetParam);

const resolveSynthInstance = (synthName) =>
  synthEnginesRegistry.current ? synthEnginesRegistry.current[synthName] : null;

const applyEnvelopeParamCommand = (synthInstance, paramName, value) => {
  const envelopeState = synthInstance.instrument?.envelope;
  if (!isPresent(envelopeState)) return;

  const targetField = ENVELOPE_PARAM_TO_FACADE_FIELD_MAP[paramName];
  if (isPresent(targetField)) {
    envelopeState[targetField] = value;
    return;
  }

  if (isGlideParam(paramName) && hasNativeDetuneSetter(synthInstance)) {
    // Заглушка под glide/portamento, если прокинут через coreAccessors
  }
};

const applyEffectParamCommand = (synthInstance, config, value) => {
  const fxNode = synthInstance[config.nodeKey];
  if (!isPresent(fxNode)) return;

  // Если параметр текстовый (нотная нотация Delay), маппинг идет на уровне handleChange
  if (isTextEffectParam(config)) return;

  if (canApplyEffectBatchSetter(fxNode, config)) {
    fxNode.set({
      [config.targetParam]: value,
    });
  }
};

export const dispatchAtomicParameterCommand = (synthName, paramName, value) => {
  const synthInstance = resolveSynthInstance(synthName);
  if (!isPresent(synthInstance)) return;

  const config = SOUND_PARAMS[paramName];
  if (!isPresent(config)) return;

  // 1. Обработка базового объема (Громкости) канала рэка
  if (isVolumeParam(paramName)) {
    if (isPresent(synthInstance.instrument)) {
      updateInstrumentVolume(synthInstance.instrument, value);
    }
    return;
  }

  // 2. Обработка стерео-панорамы на нативном StereoPannerNode
  if (isPanParam(paramName)) {
    if (isPresent(synthInstance.panner)) {
      updateInstrumentPan(synthInstance.panner, value);
    }
    return;
  }

  // 3. Обработка параметров огибающих ADSR через прокси-фасады рэка
  if (isEnvelopeGroup(config)) {
    applyEnvelopeParamCommand(synthInstance, paramName, value);
    return;
  }

  // 4. Обработка фильтров и динамических эффектов рэка (Saturator, Crusher, Distortion и т.д.)
  if (isConfigurableEffect(config)) {
    applyEffectParamCommand(synthInstance, config, value);
  }
};
