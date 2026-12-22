import {
  LFO_DEFAULT_RATE_HZ,
  LFO_DEFAULT_SYNC_STATE,
  LFO_DEFAULT_SYNC_NOTE_INDEX,
  ZERO_AUDIO_AMPLITUDE,
} from '../../../constants/audioEngineConfig';
import { TEXT_PARAM_DICTIONARIES } from '../../../constants/soundParamsConfig';
import { resolveDelayTimeSeconds } from './delayTimeUtils';

const NOTE_DICTIONARY_KEY = 'NOTE_VALUES';
const EMPTY_LIST = Object.freeze([]);
const PERIOD_TO_FREQUENCY_NUMERATOR = 1;
const LAST_ELEMENT_OFFSET = 1;
const MIN_INDEX = 0;

const isSyncEnabled = (settings) =>
  Boolean(settings?.lfoSync ?? LFO_DEFAULT_SYNC_STATE);

const isPositivePeriod = (periodSeconds) =>
  typeof periodSeconds === 'number' &&
  !Number.isNaN(periodSeconds) &&
  periodSeconds > ZERO_AUDIO_AMPLITUDE;

const getNoteDictionary = () => TEXT_PARAM_DICTIONARIES[NOTE_DICTIONARY_KEY];

export const getNoteSyncOptions = () =>
  getNoteDictionary()?.options ?? EMPTY_LIST;

const getNoteAudioValues = () => getNoteDictionary()?.audioValues ?? EMPTY_LIST;

export const clampSyncNoteIndex = (rawIndex) => {
  const options = getNoteSyncOptions();
  if (options.length === MIN_INDEX) return MIN_INDEX;

  const numericIndex =
    typeof rawIndex === 'number' && !Number.isNaN(rawIndex)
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

const resolveSyncNoteFrequencyHz = (rawIndex) => {
  const audioValues = getNoteAudioValues();
  const safeIndex = clampSyncNoteIndex(rawIndex);
  const notation = audioValues[safeIndex];
  const periodSeconds = resolveDelayTimeSeconds(notation);

  if (!isPositivePeriod(periodSeconds)) {
    return LFO_DEFAULT_RATE_HZ;
  }

  return PERIOD_TO_FREQUENCY_NUMERATOR / periodSeconds;
};

export const resolveEffectiveLfoRateHz = (settings) => {
  if (isSyncEnabled(settings)) {
    return resolveSyncNoteFrequencyHz(settings?.lfoSyncNote);
  }

  return settings?.lfoRate ?? LFO_DEFAULT_RATE_HZ;
};
