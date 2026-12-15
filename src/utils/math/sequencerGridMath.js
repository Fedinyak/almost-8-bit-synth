import { STEPS_PER_BEAT, STEPS_IN_MEASURE } from '../../constants/constants';
import { SEQUENCER_CONFIG } from '../../constants/sequencerConfig';
import {
  parseTrackerCoordinates,
  isParsedCoordinatesMissing,
} from '../music/trackerTimeParser';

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
  const coordinates = parseTrackerCoordinates(timeStr);

  if (isParsedCoordinatesMissing(coordinates)) {
    return measureIndex * getStepsPerPattern();
  }

  return calculateAbsoluteTick(
    measureIndex,
    coordinates.beats,
    coordinates.sixteenths,
  );
};

export const getTotalSteps = (patterns, stepsPerMeasure = STEPS_IN_MEASURE) => {
  const patternsCount = patterns?.length || SEQUENCER_CONFIG.MIN_PATTERN_COUNT;
  return patternsCount * stepsPerMeasure;
};

export const calculateCurrentPlayPattern = (step, stepsInMeasure) =>
  Math.floor(step / stepsInMeasure);
