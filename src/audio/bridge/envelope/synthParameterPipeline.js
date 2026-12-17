import {
  PARAM_GROUP_ENVELOPE,
  SYNTH_ATOMIC_PARAM_KEYS,
  ENVELOPE_PARAM_TO_FACADE_FIELD_MAP,
  CHANNEL_PARAM_ROUTES,
} from '../../../constants/audioEngineConfig';
import { SOUND_PARAMS } from '../../../constants/soundParamsConfig';
import { synthEnginesRegistry } from '../../timeline/sync/visualizerState';
import { applyChannelParamRoute } from '../sync/instrumentChannelActions';

const isPresent = (target) => Boolean(target);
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

const findChannelParamRoute = (paramName) =>
  CHANNEL_PARAM_ROUTES.find((route) => route.paramKey === paramName);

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

  // 1. Единый реестр маршрутов канала (volume, pan, detune, filterLowpassCutoff, filterQ)
  const channelRoute = findChannelParamRoute(paramName);
  if (isPresent(channelRoute)) {
    applyChannelParamRoute(synthInstance, { [paramName]: value }, channelRoute);
    return;
  }

  const config = SOUND_PARAMS[paramName];
  if (!isPresent(config)) return;

  // 2. Обработка параметров огибающих ADSR через прокси-фасады рэка
  if (isEnvelopeGroup(config)) {
    applyEnvelopeParamCommand(synthInstance, paramName, value);
    return;
  }

  // 3. Обработка фильтров и динамических эффектов рэка (Saturator, Crusher, Distortion и т.д.)
  if (isConfigurableEffect(config)) {
    applyEffectParamCommand(synthInstance, config, value);
  }
};
