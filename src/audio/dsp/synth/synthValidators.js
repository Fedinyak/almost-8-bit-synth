import {
  STRATEGY_TYPE_OSCILLATOR,
  STRATEGY_TYPE_NESTED,
  METHOD_NAME_SET_RELEASE,
  GETTER_METHOD_PREFIX,
  MIN_NON_NEGATIVE_PARAM_VALUE,
} from '../../../constants/audioEngineConfig';

export const isNumberValue = (val) => typeof val === 'number';

export const isValidFiniteNumber = (val) =>
  isNumberValue(val) && !Number.isNaN(val);

export const isNonNegativeNumber = (val) =>
  isValidFiniteNumber(val) && val >= MIN_NON_NEGATIVE_PARAM_VALUE;

export const isValidVolumeNumber = (val) => isValidFiniteNumber(val);

export const isValidDetuneNumber = (val) => isValidFiniteNumber(val);

export const isCutoffParamValid = (val) => isValidFiniteNumber(val);

export const isValidFilterQ = (val) => isNonNegativeNumber(val);

export const isValidAdsrParam = (val) => isNonNegativeNumber(val);

export const isReleaseMethod = (methodName) =>
  methodName === METHOD_NAME_SET_RELEASE;

export const isGetterMethod = (methodName) =>
  methodName.startsWith(GETTER_METHOD_PREFIX);

export const isStrategyOscillator = (strategyType) =>
  strategyType === STRATEGY_TYPE_OSCILLATOR;

export const isStrategyNested = (strategyType) =>
  strategyType === STRATEGY_TYPE_NESTED;

export const isToneNodeConnectable = (toneNode) =>
  Boolean(toneNode && typeof toneNode.connect === 'function');
