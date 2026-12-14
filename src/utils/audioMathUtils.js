import { getCurrentEngineBpm } from '../audio/bridge/audioEngineCore';
import {
  calculateSecondsPerBeat,
  calculateSecondsPerMeasure,
  calculateSecondsPerTick,
} from '../audio/timeline/timeMathCore';
import {
  INFRA_DRUM_PHASE_OFFSET,
  NOTE_DECIMAL_RADIX,
  TIME_VALID_COORDINATES_COUNT,
  TIME_MEASURES_INDEX,
  TIME_BEATS_INDEX,
  TIME_SIXTEENTHS_INDEX,
  TIME_FALLBACK_SECONDS_VALUE,
  TIME_FALLBACK_COORDINATE_VALUE,
  TIME_STRING_SPLIT_CHAR,
} from '../constants/audioEngineConfig';

export {
  dbToLinearGain,
  linearGainToDb,
  isParamChangeSignificant,
  checkBypassCondition,
} from './audioGainMath';

export {
  getStepsPerPattern,
  calculateMeasureIndex,
  calculateStepIndexInMeasure,
  calculateAbsoluteTick,
  parseSynthTimeToAbsoluteTick,
  getTotalSteps,
  calculateCurrentPlayPattern,
} from './sequencerGridMath';

export { calculateNextHardwareCoordinates } from './playheadStateMachine';

export {
  compensateLatency,
  extractNativeAudioContext,
  ensureAudioContextIsActive,
  calculateTimelineTimes,
} from './audioContextHelpers';

const isCoordinateCountInvalid = (partsArray) =>
  partsArray.length !== TIME_VALID_COORDINATES_COUNT;

const isTimeString = (value) => typeof value === 'string';

const resolveActiveBpm = (bpm) => bpm || getCurrentEngineBpm();

const splitTimeCoordinates = (timeStr) => timeStr.split(TIME_STRING_SPLIT_CHAR);

const parseCoordinateValue = (coordinateStr) =>
  parseInt(coordinateStr, NOTE_DECIMAL_RADIX) || TIME_FALLBACK_COORDINATE_VALUE;

export const microTimingOffset = (drumIndex) =>
  drumIndex * INFRA_DRUM_PHASE_OFFSET;

export const parseToneTimeStringToSeconds = (timeStr, bpm) => {
  const activeBpm = resolveActiveBpm(bpm);
  const parts = splitTimeCoordinates(timeStr);

  if (isCoordinateCountInvalid(parts)) return TIME_FALLBACK_SECONDS_VALUE;

  const measures = parseCoordinateValue(parts[TIME_MEASURES_INDEX]);
  const beats = parseCoordinateValue(parts[TIME_BEATS_INDEX]);
  const sixteenths = parseCoordinateValue(parts[TIME_SIXTEENTHS_INDEX]);

  return (
    measures * calculateSecondsPerMeasure(activeBpm) +
    beats * calculateSecondsPerBeat(activeBpm) +
    sixteenths * calculateSecondsPerTick(activeBpm)
  );
};

export const calculateAbsoluteTime = (time, measureIndex, bpm) => {
  const activeBpm = resolveActiveBpm(bpm);

  const stepSeconds = isTimeString(time)
    ? parseToneTimeStringToSeconds(time, activeBpm)
    : time;
  const measureSeconds = measureIndex * calculateSecondsPerMeasure(activeBpm);

  return stepSeconds + measureSeconds;
};

export const calculateCurrentStep = (timeSeconds, bpm) => {
  const activeBpm = resolveActiveBpm(bpm);
  const secondsPerStep = calculateSecondsPerTick(activeBpm);

  return Math.floor(timeSeconds / secondsPerStep);
};
