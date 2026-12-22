import {
  SECONDS_IN_MINUTE,
  STEPS_PER_BEAT,
} from '../../../constants/constants';
import { ZERO_AUDIO_AMPLITUDE } from '../../../constants/audioEngineConfig';
import { getCurrentEngineBpm } from '../../bridge/core/audioEngineCore';

const NOTE_NOTATION_SUFFIX = 'n';
const FALLBACK_BPM = 120;
const MIN_DELAY_TIME_SEC = 0.001;
const DECIMAL_RADIX = 10;

export const MAX_DELAY_TIME_SEC = 2.0;
export const DEFAULT_DELAY_TIME_SEC = 0.25;
export const DEFAULT_DELAY_FEEDBACK = 0.25;
export const MAX_SAFE_FEEDBACK = 0.95;

const isFiniteNumber = (val) =>
  typeof val === 'number' && !Number.isNaN(val) && Number.isFinite(val);

const isNoteNotationString = (val) =>
  typeof val === 'string' && val.endsWith(NOTE_NOTATION_SUFFIX);

export const isDelayTimeParamPresent = (params) =>
  isFiniteNumber(params?.delayTime) || isNoteNotationString(params?.delayTime);

export const isFeedbackParamPresent = (params) =>
  isFiniteNumber(params?.feedback);

export const clampDelaySeconds = (seconds) =>
  Math.min(MAX_DELAY_TIME_SEC, Math.max(MIN_DELAY_TIME_SEC, seconds));

export const clampFeedbackGain = (feedback) =>
  Math.min(MAX_SAFE_FEEDBACK, Math.max(ZERO_AUDIO_AMPLITUDE, feedback));

const resolveActiveBpm = () => {
  const currentBpm = getCurrentEngineBpm();
  return isFiniteNumber(currentBpm) && currentBpm > ZERO_AUDIO_AMPLITUDE
    ? currentBpm
    : FALLBACK_BPM;
};

const convertNoteNotationToSeconds = (notation) => {
  const rawDenominator = notation.slice(0, -NOTE_NOTATION_SUFFIX.length);
  const denominator = Number.parseInt(rawDenominator, DECIMAL_RADIX);

  if (!isFiniteNumber(denominator) || denominator <= ZERO_AUDIO_AMPLITUDE) {
    return DEFAULT_DELAY_TIME_SEC;
  }

  const secondsPerBeat = SECONDS_IN_MINUTE / resolveActiveBpm();
  const beatsPerNote = STEPS_PER_BEAT / denominator;

  return secondsPerBeat * beatsPerNote;
};

export const resolveDelayTimeSeconds = (rawDelayTime) => {
  if (isFiniteNumber(rawDelayTime)) {
    return clampDelaySeconds(rawDelayTime);
  }

  if (isNoteNotationString(rawDelayTime)) {
    return clampDelaySeconds(convertNoteNotationToSeconds(rawDelayTime));
  }

  return DEFAULT_DELAY_TIME_SEC;
};
