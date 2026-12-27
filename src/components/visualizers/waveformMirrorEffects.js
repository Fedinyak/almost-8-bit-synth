import {
  ZERO_AUDIO_AMPLITUDE,
  SIGNAL_MAX_AMPLITUDE,
  EQUAL_TEMPERAMENT_RATIO_BASE,
  FILTER_MIN_FREQUENCY_HZ,
  FILTER_MAX_FREQUENCY_HZ,
  SYNTH_DEFAULT_FILTER_Q_VALUE,
} from '../../constants/audioEngineConfig';
import { DRUM_EFFECTS_CHAIN } from '../../constants/soundParamsConfig';

const SATURATOR_DEFAULT_ORDER = 3;
const SATURATOR_HARMONIC_GAIN = 0.25;
const CRUSHER_DEFAULT_BITS = 4;
const CRUSHER_MIN_STEPS = 2;
const DISTORTION_DEFAULT_DRIVE = 1.5;
const DISTORTION_LIMIT_MIN = 0.1;
const DISTORTION_LIMIT_SCALE = 2;
const DISTORTION_BOOST_SCALE = 3;
const FILTER_BYPASS_CUTOFF_HZ = 9900;
const FILTER_HIGHPASS_BYPASS_HZ = 25;
const FILTER_HIGHPASS_DIVISOR = 250;
const FILTER_MIN_SMOOTHNESS = 1;
const FILTER_MAX_SMOOTHNESS = 48;
const FILTER_PASSES_COUNT = 2;
const FILTER_Q_BOOST_FACTOR = 0.2;
const INITIAL_PASS_INDEX = 0;

const isActiveWetEffect = (isActive, wet) =>
  isActive && wet > ZERO_AUDIO_AMPLITUDE;

const isLowpassBypassed = (cutoffHz, filterQ) =>
  cutoffHz >= FILTER_BYPASS_CUTOFF_HZ &&
  filterQ <= SYNTH_DEFAULT_FILTER_Q_VALUE;

const isHighpassBypassed = (cutoffHz) => cutoffHz <= FILTER_HIGHPASS_BYPASS_HZ;

const hasResonantQBoost = (filterQ) => filterQ > SYNTH_DEFAULT_FILTER_Q_VALUE;

const hasEffectTransformer = (transformer) => typeof transformer === 'function';

const clampBipolar = (sample) =>
  Math.min(SIGNAL_MAX_AMPLITUDE, Math.max(-SIGNAL_MAX_AMPLITUDE, sample));

const blendDryWetSample = (drySample, wetSample, wetRatio) =>
  drySample * (SIGNAL_MAX_AMPLITUDE - wetRatio) + wetSample * wetRatio;

const wrapPointIndex = (index, totalCount) =>
  ((index % totalCount) + totalCount) % totalCount;

const calculateNormalizedLogCutoff = (cutoffHz) => {
  const clampedCutoff = Math.min(
    FILTER_MAX_FREQUENCY_HZ,
    Math.max(FILTER_MIN_FREQUENCY_HZ, cutoffHz),
  );
  const logMin = Math.log(FILTER_MIN_FREQUENCY_HZ);
  const logMax = Math.log(FILTER_MAX_FREQUENCY_HZ);

  return (Math.log(clampedCutoff) - logMin) / (logMax - logMin);
};

const calculateCircularAverageY = (points, centerIndex, radius) => {
  const totalCount = points.length;
  let sumY = ZERO_AUDIO_AMPLITUDE;
  let sampleCount = ZERO_AUDIO_AMPLITUDE;

  for (let offset = -radius; offset <= radius; offset++) {
    const wrappedIndex = wrapPointIndex(centerIndex + offset, totalCount);
    sumY += points[wrappedIndex].y;
    sampleCount++;
  }

  return sumY / sampleCount;
};

const applyMultiPassCircularSmooth = (points, radius, passes) => {
  let currentPoints = points;

  for (let pass = INITIAL_PASS_INDEX; pass < passes; pass++) {
    currentPoints = currentPoints.map((point, index) => ({
      x: point.x,
      y: calculateCircularAverageY(currentPoints, index, radius),
    }));
  }

  return currentPoints;
};

const EFFECT_TRANSFORMERS = Object.freeze({
  saturator: (points, settings) => {
    const isActive = settings?.saturatorActive ?? true;
    const wet = settings?.saturatorWet ?? ZERO_AUDIO_AMPLITUDE;
    if (!isActiveWetEffect(isActive, wet)) return points;

    const order = settings?.saturatorOrder ?? SATURATOR_DEFAULT_ORDER;

    return points.map((point) => {
      const harmonic =
        Math.sin(Math.asin(clampBipolar(point.y)) * order) *
        SATURATOR_HARMONIC_GAIN;
      const saturatedY = Math.tanh(point.y + harmonic * order);

      return {
        ...point,
        y: blendDryWetSample(point.y, saturatedY, wet),
      };
    });
  },

  crusher: (points, settings) => {
    const isActive = settings?.bitcrusherActive ?? true;
    const wet = settings?.bitcrusherWet ?? ZERO_AUDIO_AMPLITUDE;
    if (!isActiveWetEffect(isActive, wet)) return points;

    const bits = settings?.bitcrusherBits ?? CRUSHER_DEFAULT_BITS;
    const steps = Math.max(
      CRUSHER_MIN_STEPS,
      Math.round(Math.pow(EQUAL_TEMPERAMENT_RATIO_BASE, bits)),
    );

    return points.map((point) => {
      const steppedY = Math.round(point.y * steps) / steps;

      return {
        ...point,
        y: blendDryWetSample(point.y, steppedY, wet),
      };
    });
  },

  distortion: (points, settings) => {
    const isActive = settings?.distortionActive ?? true;
    const wet = settings?.distortionWet ?? ZERO_AUDIO_AMPLITUDE;
    if (!isActiveWetEffect(isActive, wet)) return points;

    const drive = settings?.distortionDrive ?? DISTORTION_DEFAULT_DRIVE;
    const limit = Math.max(
      DISTORTION_LIMIT_MIN,
      SIGNAL_MAX_AMPLITUDE /
        (SIGNAL_MAX_AMPLITUDE + drive * DISTORTION_LIMIT_SCALE),
    );

    return points.map((point) => {
      const boostedY =
        point.y * (SIGNAL_MAX_AMPLITUDE + drive * DISTORTION_BOOST_SCALE);
      const clippedY = Math.min(limit, Math.max(-limit, boostedY));
      const finalY = clippedY * (SIGNAL_MAX_AMPLITUDE / limit);

      return {
        ...point,
        y: blendDryWetSample(point.y, finalY, wet),
      };
    });
  },

  filter: (points, settings) => {
    const cutoffHz = settings?.filterLowpassCutoff ?? FILTER_MAX_FREQUENCY_HZ;
    const filterQ = settings?.filterQ ?? SYNTH_DEFAULT_FILTER_Q_VALUE;
    if (isLowpassBypassed(cutoffHz, filterQ)) return points;

    const normalizedCutoff = calculateNormalizedLogCutoff(cutoffHz);
    const closedAmount = SIGNAL_MAX_AMPLITUDE - normalizedCutoff;
    const radius = Math.max(
      FILTER_MIN_SMOOTHNESS,
      Math.round(closedAmount * FILTER_MAX_SMOOTHNESS),
    );
    const smoothedPoints = applyMultiPassCircularSmooth(
      points,
      radius,
      FILTER_PASSES_COUNT,
    );
    const qBoost =
      (filterQ - SYNTH_DEFAULT_FILTER_Q_VALUE) * FILTER_Q_BOOST_FACTOR;

    return points.map((point, index) => {
      const averagedY = smoothedPoints[index].y;
      const resonantY = hasResonantQBoost(filterQ)
        ? averagedY + (point.y - averagedY) * qBoost
        : averagedY;

      return {
        ...point,
        y: blendDryWetSample(point.y, resonantY, closedAmount),
      };
    });
  },

  filterHigh: (points, settings) => {
    const cutoffHz =
      settings?.filterHighpassCutoff ?? FILTER_HIGHPASS_BYPASS_HZ;
    if (isHighpassBypassed(cutoffHz)) return points;

    const lowRadius = Math.min(
      FILTER_MAX_SMOOTHNESS,
      Math.max(
        FILTER_MIN_SMOOTHNESS,
        Math.round(
          (FILTER_MAX_FREQUENCY_HZ - cutoffHz) / FILTER_HIGHPASS_DIVISOR,
        ),
      ),
    );
    const blendRatio = Math.min(
      SIGNAL_MAX_AMPLITUDE,
      cutoffHz / FILTER_MAX_FREQUENCY_HZ,
    );

    return points.map((point, index) => {
      const lowComponent = calculateCircularAverageY(points, index, lowRadius);
      const highComponent = point.y - lowComponent;

      return {
        ...point,
        y: blendDryWetSample(point.y, highComponent, blendRatio),
      };
    });
  },
});

export const applyWaveformPreviewEffects = (points, instrumentSettings) => {
  const transformedPoints = DRUM_EFFECTS_CHAIN.reduce(
    (currentPoints, effectKey) => {
      const transformer = EFFECT_TRANSFORMERS[effectKey];
      return hasEffectTransformer(transformer)
        ? transformer(currentPoints, instrumentSettings)
        : currentPoints;
    },
    points,
  );

  return transformedPoints.map((point) => ({
    x: point.x,
    y: clampBipolar(point.y),
  }));
};
