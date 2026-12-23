import {
  SECONDS_IN_MINUTE,
  STEPS_PER_BEAT,
} from '../../../constants/constants';
import { ZERO_AUDIO_AMPLITUDE } from '../../../constants/audioEngineConfig';
import { getCurrentEngineBpm } from '../../bridge/core/audioEngineCore';

const NOTE_NOTATION_SUFFIX = 'n';
const FALLBACK_BPM = 120;
const DECIMAL_RADIX = 10;
const MIN_INDEX = 0;
const SECONDS_DECIMAL_PLACES = 2;

export const MIN_DELAY_TIME_SEC = 0.01;
export const MAX_DELAY_TIME_SEC = 2.0;
export const FREE_DELAY_STEP_SEC = 0.01;
export const DEFAULT_DELAY_TIME_SEC = 0.25;
export const DEFAULT_DELAY_FEEDBACK = 0.25;
export const MAX_SAFE_FEEDBACK = 0.95;
export const DEFAULT_DELAY_SYNC_STATE = true;

const isFiniteNumber = (val) =>
  typeof val === 'number' && !Number.isNaN(val) && Number.isFinite(val);

const isBooleanValue = (val) => typeof val === 'boolean';

const isNoteNotationString = (val) =>
  typeof val === 'string' && val.endsWith(NOTE_NOTATION_SUFFIX);

const isSyncedDelayInput = (value) =>
  isFiniteNumber(value) || isNoteNotationString(value);

const isPositiveSeconds = (seconds) =>
  isFiniteNumber(seconds) && seconds > ZERO_AUDIO_AMPLITUDE;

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

export const convertDelayNotationToFreeSeconds = (notation) => {
  const resolvedSec = resolveDelayTimeSeconds(notation);
  const steppedSec =
    Math.round(resolvedSec / FREE_DELAY_STEP_SEC) * FREE_DELAY_STEP_SEC;
  const roundedSec = Number(steppedSec.toFixed(SECONDS_DECIMAL_PLACES));

  return clampDelaySeconds(roundedSec);
};

export const findNearestDelayNoteIndex = (rawSeconds, audioValues = []) => {
  if (!Array.isArray(audioValues) || audioValues.length === MIN_INDEX) {
    return MIN_INDEX;
  }

  const safeSeconds = isPositiveSeconds(rawSeconds)
    ? clampDelaySeconds(rawSeconds)
    : DEFAULT_DELAY_TIME_SEC;

  let bestIndex = MIN_INDEX;
  let smallestOctaveDistance = Infinity;

  for (let index = MIN_INDEX; index < audioValues.length; index++) {
    const candidateSec = resolveDelayTimeSeconds(audioValues[index]);
    if (!isPositiveSeconds(candidateSec)) continue;

    const octaveDistance = Math.abs(Math.log(candidateSec / safeSeconds));
    if (octaveDistance < smallestOctaveDistance) {
      smallestOctaveDistance = octaveDistance;
      bestIndex = index;
    }
  }

  return bestIndex;
};

export const createDelayTimeTracker = (
  defaultDelayInput = DEFAULT_DELAY_TIME_SEC,
) => {
  const initialSec = resolveDelayTimeSeconds(defaultDelayInput);
  let isSyncEnabled = DEFAULT_DELAY_SYNC_STATE;
  let currentSyncedSeconds = initialSec;
  let currentFreeSeconds = initialSec;

  const hasTimeUpdate = (params) =>
    isBooleanValue(params?.sync) ||
    isSyncedDelayInput(params?.delayTime) ||
    isFiniteNumber(params?.freeTime);

  const applyParams = (params) => {
    if (!hasTimeUpdate(params)) return false;

    if (isBooleanValue(params?.sync)) {
      isSyncEnabled = params.sync;
    }

    if (isSyncedDelayInput(params?.delayTime)) {
      currentSyncedSeconds = resolveDelayTimeSeconds(params.delayTime);
    }

    if (isFiniteNumber(params?.freeTime)) {
      currentFreeSeconds = clampDelaySeconds(params.freeTime);
    }

    return true;
  };

  const resolveSeconds = () =>
    isSyncEnabled ? currentSyncedSeconds : currentFreeSeconds;

  return {
    applyParams,
    resolveSeconds,
  };
};
