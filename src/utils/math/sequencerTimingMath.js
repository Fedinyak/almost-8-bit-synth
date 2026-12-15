import { getCurrentEngineBpm } from '../../audio/bridge/core/audioEngineCore';
import {
  calculateSecondsPerBeat,
  calculateSecondsPerMeasure,
  calculateSecondsPerTick,
} from '../../audio/timeline/clock/timeMathCore';
import {
  INFRA_DRUM_PHASE_OFFSET,
  TIME_FALLBACK_SECONDS_VALUE,
} from '../../constants/audioEngineConfig';
import {
  parseTrackerCoordinates,
  isParsedCoordinatesMissing,
} from '../music/trackerTimeParser';

const isTimeString = (value) => typeof value === 'string';
const resolveActiveBpm = (bpm) => bpm || getCurrentEngineBpm();

const sumCoordinatesDuration = ({ measures, beats, sixteenths }, activeBpm) =>
  measures * calculateSecondsPerMeasure(activeBpm) +
  beats * calculateSecondsPerBeat(activeBpm) +
  sixteenths * calculateSecondsPerTick(activeBpm);

export const microTimingOffset = (drumIndex) =>
  drumIndex * INFRA_DRUM_PHASE_OFFSET;

export const parseToneTimeStringToSeconds = (timeStr, bpm) => {
  const activeBpm = resolveActiveBpm(bpm);
  const coordinates = parseTrackerCoordinates(timeStr);

  if (isParsedCoordinatesMissing(coordinates)) {
    return TIME_FALLBACK_SECONDS_VALUE;
  }

  return sumCoordinatesDuration(coordinates, activeBpm);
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
