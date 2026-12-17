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

export { calculateNextHardwareCoordinates } from '../system/playheadStateMachine';

export {
  compensateLatency,
  extractNativeAudioContext,
  ensureAudioContextIsActive,
  calculateTimelineTimes,
} from '../system/audioContextHelpers';

export {
  microTimingOffset,
  parseToneTimeStringToSeconds,
  calculateAbsoluteTime,
  calculateCurrentStep,
} from './sequencerTimingMath';

import {
  FILTER_MIN_FREQUENCY_HZ,
  FILTER_MAX_FREQUENCY_HZ,
} from '../../constants/audioEngineConfig';

export const mapLinearSliderToLogFrequency = (linearHz) => {
  const span = FILTER_MAX_FREQUENCY_HZ - FILTER_MIN_FREQUENCY_HZ;
  if (span <= 0) return linearHz;

  const clamped = Math.min(
    FILTER_MAX_FREQUENCY_HZ,
    Math.max(FILTER_MIN_FREQUENCY_HZ, linearHz),
  );
  const normalized = (clamped - FILTER_MIN_FREQUENCY_HZ) / span;
  const ratio = FILTER_MAX_FREQUENCY_HZ / FILTER_MIN_FREQUENCY_HZ;

  return FILTER_MIN_FREQUENCY_HZ * Math.pow(ratio, normalized);
};
