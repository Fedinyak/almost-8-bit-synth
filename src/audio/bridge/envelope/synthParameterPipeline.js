import {
  PARAM_GROUP_ENVELOPE,
  SYNTH_ATOMIC_PARAM_KEYS,
  ENVELOPE_PARAM_TO_FACADE_FIELD_MAP,
  CHANNEL_PARAM_ROUTES,
  LFO_PARAM_KEYS,
} from '../../../constants/audioEngineConfig';
import { SOUND_PARAMS } from '../../../constants/soundParamsConfig';
import {
  synthEnginesRegistry,
  drumsEngineRegistry,
} from '../../timeline/sync/visualizerState';
import { applyChannelParamRoute } from '../sync/instrumentChannelActions';

const LFO_PARAM_VALUES = Object.values(LFO_PARAM_KEYS);

const isPresent = (target) => Boolean(target);
const isGlideParam = (paramName) => paramName === SYNTH_ATOMIC_PARAM_KEYS.GLIDE;
const isLfoParam = (paramName) => LFO_PARAM_VALUES.includes(paramName);
const isEnvelopeGroup = (config) => config.group === PARAM_GROUP_ENVELOPE;
const isConfigurableEffect = (config) =>
  Boolean(config.isEffect && config.nodeKey);
const isTextEffectParam = (config) => Boolean(config.isTextParam);

const hasNativeDetuneSetter = (instrumentInstance) =>
  typeof instrumentInstance.setDetune === 'function';

const hasNativeLfoController = (instrumentInstance) =>
  Boolean(
    instrumentInstance.lfoController &&
    typeof instrumentInstance.lfoController.applySettings === 'function',
  );

const canApplyEffectBatchSetter = (fxNode, config) =>
  typeof fxNode.set === 'function' && Boolean(config.targetParam);

const resolveInstrumentInstance = (instrumentName) =>
  synthEnginesRegistry.current?.[instrumentName] ??
  drumsEngineRegistry.current?.[instrumentName] ??
  null;

const findChannelParamRoute = (paramName) =>
  CHANNEL_PARAM_ROUTES.find((route) => route.paramKey === paramName);

const applyLfoCommand = (instrumentInstance, settingsSnapshot) => {
  if (hasNativeLfoController(instrumentInstance)) {
    instrumentInstance.lfoController.applySettings(settingsSnapshot);
  }
};

const applyEnvelopeParamCommand = (instrumentInstance, paramName, value) => {
  const envelopeState = instrumentInstance.instrument?.envelope;
  if (!isPresent(envelopeState)) return;

  const targetField = ENVELOPE_PARAM_TO_FACADE_FIELD_MAP[paramName];
  if (isPresent(targetField)) {
    envelopeState[targetField] = value;
    return;
  }

  if (isGlideParam(paramName) && hasNativeDetuneSetter(instrumentInstance)) {
    // Заглушка под glide/portamento, если прокинут через coreAccessors
  }
};

const applyEffectParamCommand = (instrumentInstance, config, value) => {
  const fxNode = instrumentInstance[config.nodeKey];
  if (!isPresent(fxNode)) return;

  // Если параметр текстовый (нотная нотация Delay), маппинг идет на уровне handleChange
  if (isTextEffectParam(config)) return;

  if (canApplyEffectBatchSetter(fxNode, config)) {
    fxNode.set({
      [config.targetParam]: value,
    });
  }
};

export const dispatchAtomicParameterCommand = (
  synthName,
  paramName,
  value,
  fullSettingsSnapshot = null,
) => {
  const instrumentInstance = resolveInstrumentInstance(synthName);
  if (!isPresent(instrumentInstance)) return;

  // 1. Импульсное обновление LFO в реальном времени
  if (isLfoParam(paramName)) {
    const mergedSettings = {
      ...(fullSettingsSnapshot || {}),
      [paramName]: value,
    };
    applyLfoCommand(instrumentInstance, mergedSettings);
    return;
  }

  // 2. Единый реестр маршрутов канала (volume, pan, detune, filterLowpassCutoff, filterHighpassCutoff, filterQ, filterEnvOctaves, synthGlide)
  const channelRoute = findChannelParamRoute(paramName);
  if (isPresent(channelRoute)) {
    applyChannelParamRoute(
      instrumentInstance,
      { [paramName]: value },
      channelRoute,
    );

    if (
      isPresent(fullSettingsSnapshot) &&
      fullSettingsSnapshot.lfoActive &&
      fullSettingsSnapshot.lfoTarget === paramName
    ) {
      applyLfoCommand(instrumentInstance, {
        ...fullSettingsSnapshot,
        [paramName]: value,
      });
    }
    return;
  }

  const config = SOUND_PARAMS[paramName];
  if (!isPresent(config)) return;

  // 3. Обработка параметров огибающих ADSR через прокси-фасады рэка
  if (isEnvelopeGroup(config)) {
    applyEnvelopeParamCommand(instrumentInstance, paramName, value);
    return;
  }

  // 4. Обработка фильтров и динамических эффектов рэка (Saturator, Crusher, Distortion и т.д.)
  if (isConfigurableEffect(config)) {
    applyEffectParamCommand(instrumentInstance, config, value);
  }
};
