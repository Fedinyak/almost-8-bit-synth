import {
  SECONDS_IN_MINUTE,
  STEPS_PER_BEAT,
  STEP_DURATION_NOTATION,
} from '../../constants/constants';
import {
  NOTE_DECIMAL_RADIX,
  TIME_VALID_COORDINATES_COUNT,
  TIME_MEASURES_INDEX,
  TIME_BEATS_INDEX,
  TIME_SIXTEENTHS_INDEX,
  TIME_FALLBACK_SECONDS_VALUE,
  TIME_FALLBACK_COORDINATE_VALUE,
  TIME_STRING_SPLIT_CHAR,
  BEATS_PER_MEASURE,
} from '../../constants/audioEngineConfig';
import { SEQUENCER_CONFIG } from '../../constants/sequencerConfig';
import { advanceRepeaterLoop } from './repeaterSchedulerMath';

const isSixteenthNoteRate = (rate) => rate === STEP_DURATION_NOTATION;
const isStringValue = (value) => typeof value === 'string';
const isNumberValue = (value) => typeof value === 'number';
const isInvalidCoordinatesCount = (coordinates) =>
  coordinates.length !== TIME_VALID_COORDINATES_COUNT;

export const calculateSecondsPerBeat = (bpm) => SECONDS_IN_MINUTE / bpm;

export const calculateSecondsPerTick = (bpm) =>
  calculateSecondsPerBeat(bpm) / STEPS_PER_BEAT;

export const calculateSecondsPerMeasure = (bpm) =>
  calculateSecondsPerBeat(bpm) * BEATS_PER_MEASURE;

const parseCoordinatePart = (partString) =>
  parseInt(partString, NOTE_DECIMAL_RADIX) || TIME_FALLBACK_COORDINATE_VALUE;

const measuresToSeconds = (numberOfMeasures, bpm) =>
  numberOfMeasures * calculateSecondsPerMeasure(bpm);

const parsePositionToSeconds = (timeStr, bpm) => {
  const timeCoordinates = timeStr.split(TIME_STRING_SPLIT_CHAR);
  if (isInvalidCoordinatesCount(timeCoordinates)) {
    return TIME_FALLBACK_SECONDS_VALUE;
  }

  const measures = parseCoordinatePart(timeCoordinates[TIME_MEASURES_INDEX]);
  const beats = parseCoordinatePart(timeCoordinates[TIME_BEATS_INDEX]);
  const sixteenths = parseCoordinatePart(
    timeCoordinates[TIME_SIXTEENTHS_INDEX],
  );

  return (
    measures * calculateSecondsPerMeasure(bpm) +
    beats * calculateSecondsPerBeat(bpm) +
    sixteenths * calculateSecondsPerTick(bpm)
  );
};

const calculateAbsoluteSeconds = (musicalTimeValue, measureIndex, bpm) => {
  const stepSeconds = isStringValue(musicalTimeValue)
    ? parsePositionToSeconds(musicalTimeValue, bpm)
    : musicalTimeValue;

  const measureSeconds = measuresToSeconds(measureIndex, bpm);
  return stepSeconds + measureSeconds;
};

const noteToSeconds = (rate, bpm) => {
  if (isNumberValue(rate)) return rate;
  if (isSixteenthNoteRate(rate)) return calculateSecondsPerTick(bpm);

  return calculateSecondsPerTick(SEQUENCER_CONFIG.DEFAULT_BPM);
};

export const calculateExactAudioTime = (
  projectedTime,
  currentTransportTime,
  currentContextTime,
) => {
  const timeOffset = projectedTime - currentTransportTime;
  return currentContextTime + timeOffset;
};

export const musicalTime = {
  measuresToSeconds,
  parsePositionToSeconds,
  calculateAbsoluteSeconds,
  noteToSeconds,
  calculateExactAudioTime,
  advanceRepeaterLoop,
};
