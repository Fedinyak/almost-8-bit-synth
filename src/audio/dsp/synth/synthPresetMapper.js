import {
  isGetterMethod,
  isReleaseMethod,
  executeSafeAudioParameterMutation,
} from './synthHardware';

const createEnvelopeSetter =
  (state, adapter, methodName, stateField) => (val) => {
    executeSafeAudioParameterMutation(state, stateField, val);
    if (isReleaseMethod(methodName)) {
      adapter.releaseTime = val;
    }
  };

export const executeEnvelopeAccessorsMapping = (
  rack,
  state,
  adapter,
  routingConfig,
) => {
  const keys = Object.keys(routingConfig);
  const totalKeys = keys.length;

  for (let i = 0; i < totalKeys; i++) {
    const methodName = keys[i];
    const stateField = routingConfig[methodName];

    rack[methodName] = isGetterMethod(methodName)
      ? () => state[stateField]
      : createEnvelopeSetter(state, adapter, methodName, stateField);
  }
};

export const resolvePresetStrategyValue = (
  strategy,
  presetConfig,
  isNumberFn,
  isOscillatorFn,
  isNestedFn,
  getOscTypeFn,
) => {
  if (isOscillatorFn(strategy.type)) {
    return getOscTypeFn(presetConfig);
  }

  const configValue = presetConfig[strategy.configKey];
  const resolvedBaseValue = isNumberFn(configValue)
    ? configValue
    : strategy.fallback;

  if (isNestedFn(strategy.type)) {
    return { octaves: resolvedBaseValue };
  }

  return resolvedBaseValue;
};
