import {
  INFRA_PARAM_MUTATION_EPSILON,
  DB_CONVERSION_BASE,
  DB_CONVERSION_DIVISOR,
  ABSOLUTE_SILENCE_THRESHOLD_DB,
  LINEAR_ZERO_AMPLITUDE,
} from '../../constants/audioEngineConfig';
import { SEQUENCER_CONFIG } from '../../constants/sequencerConfig';

const isBelowSilenceFloor = (dbValue) =>
  dbValue <= ABSOLUTE_SILENCE_THRESHOLD_DB;
const isPositiveLinearGain = (linearGain) => linearGain > LINEAR_ZERO_AMPLITUDE;
const isNumericValue = (value) => typeof value === 'number';

export const dbToLinearGain = (dbValue) => {
  if (isBelowSilenceFloor(dbValue)) {
    return LINEAR_ZERO_AMPLITUDE;
  }
  return Math.pow(DB_CONVERSION_BASE, dbValue / DB_CONVERSION_DIVISOR);
};

export const linearGainToDb = (linearGain) =>
  isPositiveLinearGain(linearGain)
    ? DB_CONVERSION_DIVISOR * Math.log10(linearGain)
    : -Infinity;

export const isParamChangeSignificant = (currentValue, targetValue) =>
  Math.abs(currentValue - targetValue) >= INFRA_PARAM_MUTATION_EPSILON;

export const checkBypassCondition = (liveValue, bypassValue) => {
  const targetBypassValue = isNumericValue(bypassValue)
    ? bypassValue
    : SEQUENCER_CONFIG.TRACK_START_POSITION;

  return liveValue === targetBypassValue;
};
