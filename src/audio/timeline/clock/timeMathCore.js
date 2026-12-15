import { SECONDS_IN_MINUTE, STEPS_PER_BEAT } from '../../../constants/constants';
import { BEATS_PER_MEASURE } from '../../../constants/audioEngineConfig';

export const calculateSecondsPerBeat = (bpm) => SECONDS_IN_MINUTE / bpm;

export const calculateSecondsPerTick = (bpm) =>
  calculateSecondsPerBeat(bpm) / STEPS_PER_BEAT;

export const calculateSecondsPerMeasure = (bpm) =>
  calculateSecondsPerBeat(bpm) * BEATS_PER_MEASURE;

export const calculateExactAudioTime = (
  projectedTime,
  currentTransportTime,
  currentContextTime,
) => {
  const timeOffset = projectedTime - currentTransportTime;
  return currentContextTime + timeOffset;
};
