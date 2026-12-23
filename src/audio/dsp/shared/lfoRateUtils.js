import {
  LFO_DEFAULT_RATE_HZ,
  LFO_DEFAULT_SYNC_STATE,
  LFO_DEFAULT_SYNC_NOTE_INDEX,
  ZERO_AUDIO_AMPLITUDE,
} from '../../../constants/audioEngineConfig';
import { TEXT_PARAM_DICTIONARIES } from '../../../constants/soundParamsConfig';
import { LFO_AUTOMATION_LIMITS } from '../../../constants/lfoAutomationConfig';
import { resolveDelayTimeSeconds } from './delayTimeUtils';

const NOTE_DICTIONARY_KEY = 'NOTE_VALUES';
const EMPTY_LIST = Object.freeze([]);
const PERIOD_TO_FREQUENCY_NUMERATOR = 1;
const LAST_ELEMENT_OFFSET = 1;
const MIN_INDEX = 0;

const isFiniteNumber = (val) =>
  typeof val === 'number' && !Number.isNaN(val) && Number.isFinite(val);

const isBooleanValue = (val) => typeof val === 'boolean';

const isSyncEnabled = (settings) =>
  Boolean(settings?.lfoSync ?? LFO_DEFAULT_SYNC_STATE);

const isPositivePeriod = (periodSeconds) =>
  isFiniteNumber(periodSeconds) && periodSeconds > ZERO_AUDIO_AMPLITUDE;

const isPositiveFrequency = (frequencyHz) =>
  isFiniteNumber(frequencyHz) && frequencyHz > ZERO_AUDIO_AMPLITUDE;

const getNoteDictionary = () => TEXT_PARAM_DICTIONARIES[NOTE_DICTIONARY_KEY];

export const getNoteSyncOptions = () =>
  getNoteDictionary()?.options ?? EMPTY_LIST;

const getNoteAudioValues = () => getNoteDictionary()?.audioValues ?? EMPTY_LIST;

export const clampSyncNoteIndex = (rawIndex) => {
  const options = getNoteSyncOptions();
  if (options.length === MIN_INDEX) return MIN_INDEX;

  const numericIndex = isFiniteNumber(rawIndex)
    ? Math.round(rawIndex)
    : LFO_DEFAULT_SYNC_NOTE_INDEX;
  const maxIndex = options.length - LAST_ELEMENT_OFFSET;

  return Math.min(maxIndex, Math.max(MIN_INDEX, numericIndex));
};

export const resolveSyncNoteLabel = (rawIndex) => {
  const options = getNoteSyncOptions();
  const safeIndex = clampSyncNoteIndex(rawIndex);
  return options[safeIndex] ?? '';
};

export const resolveSyncNoteFrequencyHz = (
  rawIndex,
  fallbackHz = LFO_DEFAULT_RATE_HZ,
) => {
  const audioValues = getNoteAudioValues();
  const safeIndex = clampSyncNoteIndex(rawIndex);
  const notation = audioValues[safeIndex];
  const periodSeconds = resolveDelayTimeSeconds(notation);

  if (!isPositivePeriod(periodSeconds)) {
    return fallbackHz;
  }

  return PERIOD_TO_FREQUENCY_NUMERATOR / periodSeconds;
};

export const convertSyncNoteToRateHz = (
  rawIndex,
  minHz = LFO_AUTOMATION_LIMITS.RATE_MIN_HZ,
  maxHz = LFO_AUTOMATION_LIMITS.RATE_MAX_HZ,
  stepHz = LFO_AUTOMATION_LIMITS.RATE_STEP_HZ,
) => {
  const rawFrequencyHz = resolveSyncNoteFrequencyHz(rawIndex);
  const steppedHz = Math.round(rawFrequencyHz / stepHz) * stepHz;
  const roundedHz = Number(
    steppedHz.toFixed(LFO_AUTOMATION_LIMITS.RATE_DECIMALS),
  );

  return Math.min(maxHz, Math.max(minHz, roundedHz));
};

export const findNearestSyncNoteIndex = (rawRateHz) => {
  const options = getNoteSyncOptions();
  if (options.length === MIN_INDEX) {
    return LFO_DEFAULT_SYNC_NOTE_INDEX;
  }

  const safeRateHz = isPositiveFrequency(rawRateHz)
    ? rawRateHz
    : LFO_DEFAULT_RATE_HZ;

  let bestIndex = LFO_DEFAULT_SYNC_NOTE_INDEX;
  let smallestOctaveDistance = Infinity;

  for (let index = MIN_INDEX; index < options.length; index++) {
    const candidateHz = resolveSyncNoteFrequencyHz(index);
    if (!isPositiveFrequency(candidateHz)) continue;

    const octaveDistance = Math.abs(Math.log(candidateHz / safeRateHz));
    if (octaveDistance < smallestOctaveDistance) {
      smallestOctaveDistance = octaveDistance;
      bestIndex = index;
    }
  }

  return bestIndex;
};

export const resolveEffectiveLfoRateHz = (settings) => {
  if (isSyncEnabled(settings)) {
    return resolveSyncNoteFrequencyHz(settings?.lfoSyncNote);
  }

  return settings?.lfoRate ?? LFO_DEFAULT_RATE_HZ;
};

export const createEffectRateTracker = (defaultFrequencyHz) => {
  let currentFrequencyHz = defaultFrequencyHz;
  let isEffectSyncEnabled = LFO_DEFAULT_SYNC_STATE;
  let currentSyncNoteIndex = LFO_DEFAULT_SYNC_NOTE_INDEX;

  const hasRateFieldUpdate = (params) =>
    isFiniteNumber(params?.frequency) ||
    isBooleanValue(params?.sync) ||
    isFiniteNumber(params?.syncNote);

  const resolveFrequencyHz = () =>
    isEffectSyncEnabled
      ? resolveSyncNoteFrequencyHz(currentSyncNoteIndex, currentFrequencyHz)
      : currentFrequencyHz;

  const applyParams = (params) => {
    if (!hasRateFieldUpdate(params)) return false;

    if (isFiniteNumber(params?.frequency)) {
      currentFrequencyHz = params.frequency;
    }

    if (isBooleanValue(params?.sync)) {
      isEffectSyncEnabled = params.sync;
    }

    if (isFiniteNumber(params?.syncNote)) {
      currentSyncNoteIndex = clampSyncNoteIndex(params.syncNote);
    }

    return true;
  };

  return {
    applyParams,
    resolveFrequencyHz,
  };
};
