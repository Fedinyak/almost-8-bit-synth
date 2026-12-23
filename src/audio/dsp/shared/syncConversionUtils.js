import { ZERO_AUDIO_AMPLITUDE } from '../../../constants/audioEngineConfig';

const FIRST_CANDIDATE_INDEX = 0;

const isPositiveFiniteNumber = (value) =>
  typeof value === 'number' &&
  !Number.isNaN(value) &&
  Number.isFinite(value) &&
  value > ZERO_AUDIO_AMPLITUDE;

export const quantizeToStep = (value, step, decimals) => {
  const steppedValue = Math.round(value / step) * step;
  return Number(steppedValue.toFixed(decimals));
};

export const findClosestOctaveIndex = ({
  targetValue,
  candidateCount,
  resolveCandidateValue,
  fallbackIndex = FIRST_CANDIDATE_INDEX,
}) => {
  if (candidateCount <= FIRST_CANDIDATE_INDEX) {
    return fallbackIndex;
  }

  let bestIndex = fallbackIndex;
  let smallestOctaveDistance = Infinity;

  for (let index = FIRST_CANDIDATE_INDEX; index < candidateCount; index++) {
    const candidateValue = resolveCandidateValue(index);
    if (!isPositiveFiniteNumber(candidateValue)) continue;

    const octaveDistance = Math.abs(Math.log(candidateValue / targetValue));
    if (octaveDistance < smallestOctaveDistance) {
      smallestOctaveDistance = octaveDistance;
      bestIndex = index;
    }
  }

  return bestIndex;
};
