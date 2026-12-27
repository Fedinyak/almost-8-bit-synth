import {
  PARAM_GROUP_ENVELOPE,
  PARAM_GROUP_OSC2,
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
const isEnvelopeOrOsc2Group = (config) =>
  config.group === PARAM_GROUP_ENVELOPE || config.group === PARAM_GROUP_OSC2;
const isConfigurableEffect = (config) =>
  Boolean(config.isEffect && config.nodeKey);
const isTextEffectParam = (config) => Boolean(config.isTextParam);

const hasNativeDetuneSetter = (instrumentInstance) =>
  typeof instrumentInstance.setDetune === 'function';

const resolveOscillatorParamHandler = (instrumentInstance) => {
  const targetInstrument = instrumentInstance?.instrument;
  const handler = targetInstrument?.applyOscillatorParam;
  return typeof handler === 'function' ? handler.bind(targetInstrument) : null;
};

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

const applyEnvelopeParamCommand = (
  instrumentInstance,
  paramName,
  value,
  settingsSnapshot,
) => {
  const envelopeState = instrumentInstance.instrument?.envelope;
  if (!isPresent(envelopeState)) return;

  const targetField = ENVELOPE_PARAM_TO_FACADE_FIELD_MAP[paramName];
  if (isPresent(targetField)) {
    envelopeState[targetField] = value;

    const applyOscillatorParam =
      resolveOscillatorParamHandler(instrumentInstance);
    if (isPresent(applyOscillatorParam)) {
      applyOscillatorParam(paramName, value, settingsSnapshot);
    }
    return;
  }

  if (isGlideParam(paramName) && hasNativeDetuneSetter(instrumentInstance)) {
    // Заглушка под glide/portamento, если прокинут через coreAccessors
  }
};

const applyEffectParamCommand = (instrumentInstance, config, value) => {
  const fxNode = instrumentInstance[config.nodeKey];
  if (!isPresent(fxNode)) return;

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

  if (isLfoParam(paramName)) {
    const mergedSettings = {
      ...(fullSettingsSnapshot || {}),
      [paramName]: value,
    };
    applyLfoCommand(instrumentInstance, mergedSettings);
    return;
  }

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

  if (isEnvelopeOrOsc2Group(config)) {
    applyEnvelopeParamCommand(
      instrumentInstance,
      paramName,
      value,
      fullSettingsSnapshot,
    );
    return;
  }

  if (isConfigurableEffect(config)) {
    applyEffectParamCommand(instrumentInstance, config, value);
  }
};
