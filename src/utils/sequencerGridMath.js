import { STEPS_PER_BEAT, STEPS_IN_MEASURE } from '../constants/constants';
import { SEQUENCER_CONFIG } from '../constants/sequencerConfig';
import {
  NOTE_DECIMAL_RADIX,
  TIME_VALID_COORDINATES_COUNT,
  TIME_BEATS_INDEX,
  TIME_SIXTEENTHS_INDEX,
  TIME_FALLBACK_COORDINATE_VALUE,
  TIME_STRING_SPLIT_CHAR,
} from '../constants/audioEngineConfig';

const isCoordinateCountInvalid = (partsArray) =>
  partsArray.length !== TIME_VALID_COORDINATES_COUNT;

const splitTimeCoordinates = (timeStr) => timeStr.split(TIME_STRING_SPLIT_CHAR);

const parseCoordinateValue = (coordinateStr) =>
  parseInt(coordinateStr, NOTE_DECIMAL_RADIX) || TIME_FALLBACK_COORDINATE_VALUE;

export const getStepsPerPattern = () =>
  SEQUENCER_CONFIG.SEQUENCER_STEP || STEPS_IN_MEASURE;

export const calculateMeasureIndex = (absoluteTick) =>
  Math.floor(absoluteTick / getStepsPerPattern());

export const calculateStepIndexInMeasure = (absoluteTick) =>
  absoluteTick % getStepsPerPattern();

export const calculateAbsoluteTick = (measureIndex, beats, sixteenths) => {
  const stepInPattern = beats * STEPS_PER_BEAT + sixteenths;
  return measureIndex * getStepsPerPattern() + stepInPattern;
};

export const parseSynthTimeToAbsoluteTick = (timeStr, measureIndex) => {
  const timeCoordinates = splitTimeCoordinates(timeStr);

  if (isCoordinateCountInvalid(timeCoordinates)) {
    return measureIndex * getStepsPerPattern();
  }

  const beats = parseCoordinateValue(timeCoordinates[TIME_BEATS_INDEX]);
  const sixteenths = parseCoordinateValue(
    timeCoordinates[TIME_SIXTEENTHS_INDEX],
  );

  return calculateAbsoluteTick(measureIndex, beats, sixteenths);
};

export const getTotalSteps = (patterns, stepsPerMeasure = STEPS_IN_MEASURE) => {
  const patternsCount = patterns?.length || SEQUENCER_CONFIG.MIN_PATTERN_COUNT;
  return patternsCount * stepsPerMeasure;
};

export const calculateCurrentPlayPattern = (step, stepsInMeasure) =>
  Math.floor(step / stepsInMeasure);
