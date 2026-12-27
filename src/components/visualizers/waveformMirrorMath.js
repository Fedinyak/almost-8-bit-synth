import {
  ZERO_AUDIO_AMPLITUDE,
  SIGNAL_MAX_AMPLITUDE,
  DSP_BIPOLAR_RANGE_MULTIPLIER,
  WAVEFORM_SINE,
  WAVEFORM_SQUARE,
  WAVEFORM_SAWTOOTH,
  WAVEFORM_TRIANGLE,
  MEMBRANE_SYNTH_TYPE,
  METAL_SYNTH_TYPE,
} from '../../constants/audioEngineConfig';
import { DRUM_EFFECTS_CHAIN } from '../../constants/soundParamsConfig';
import { calculateDualOscillatorWeights } from '../../audio/dsp/shared/dualOscillatorMath';

const NOISE_SYNTH_TYPE = 'NoiseSynth';
const WAVEFORM_PREVIEW_POINTS = 200;
const HALF_CYCLE_RADIANS = Math.PI * 4;
const SAW_CYCLE_MULTIPLIER = 4;
const SAW_WRAP_MODULO = 2;
const ENV_PHASE_MOD_WEIGHT = 0.5;
const CRUSHER_DEFAULT_BITS = 4;
const CRUSHER_MIN_STEPS = 2;
const CRUSHER_RADIX_BASE = 2;
const DISTORTION_DEFAULT_DRIVE = 1.5;
const DISTORTION_LIMIT_MIN = 0.1;
const DISTORTION_LIMIT_SCALE = 2;
const DISTORTION_BOOST_SCALE = 3;
const FILTER_DEFAULT_CUTOFF_HZ = 10000;
const FILTER_BYPASS_CUTOFF_HZ = 9500;
const FILTER_DEFAULT_Q = 1;
const FILTER_SMOOTH_DIVISOR = 400;
const FILTER_MIN_SMOOTHNESS = 1;
const FILTER_Q_BOOST_FACTOR = 0.15;
const DELAY_DEFAULT_FEEDBACK = 0.4;
const DELAY_DEFAULT_TIME_INDEX = 2;
const DELAY_MAX_TIME_INDEX = 5;
const DELAY_MIN_SHIFT_SAMPLES = 4;
const DELAY_SHIFT_MULTIPLIER = 8;
const PINGPONG_DEFAULT_FEEDBACK = 0.3;
const PINGPONG_MIN_SHIFT_SAMPLES = 6;
const PINGPONG_SHIFT_MULTIPLIER = 11;

const isActiveWetEffect = (isActive, wet) =>
  isActive && wet > ZERO_AUDIO_AMPLITUDE;

const isFilterBypassed = (cutoffHz, filterQ) =>
  cutoffHz >= FILTER_BYPASS_CUTOFF_HZ && filterQ <= FILTER_DEFAULT_Q;

const isSineLikeWaveform = (oscillatorType) =>
  oscillatorType === WAVEFORM_SINE || oscillatorType === MEMBRANE_SYNTH_TYPE;

const isNoiseLikeWaveform = (oscillatorType) =>
  oscillatorType === NOISE_SYNTH_TYPE || oscillatorType === METAL_SYNTH_TYPE;

const isSecondaryWaveformEnabled = (instrumentSettings) =>
  Boolean(instrumentSettings?.osc2Active);

const hasAudibleNoiseLevel = (noiseLevel) => noiseLevel > ZERO_AUDIO_AMPLITUDE;

const sampleBipolarNoise = () =>
  Math.random() * DSP_BIPOLAR_RANGE_MULTIPLIER - SIGNAL_MAX_AMPLITUDE;

const applyEchoShift = (points, wet, feedback, shiftSamples) =>
  points.map((point, index) => {
    const pastPoint = points[index - shiftSamples];
    const echoY = pastPoint ? pastPoint.y * feedback : ZERO_AUDIO_AMPLITUDE;

    return {
      ...point,
      y: point.y * (SIGNAL_MAX_AMPLITUDE - wet) + (point.y + echoY) * wet,
    };
  });

const EFFECT_TRANSFORMERS = Object.freeze({
  crusher: (points, settings) => {
    const isActive = settings?.bitcrusherActive ?? true;
    const wet = settings?.bitcrusherWet ?? ZERO_AUDIO_AMPLITUDE;
    if (!isActiveWetEffect(isActive, wet)) return points;

    const bits = settings?.bitcrusherBits ?? CRUSHER_DEFAULT_BITS;
    const steps = Math.max(
      CRUSHER_MIN_STEPS,
      Math.round(Math.pow(CRUSHER_RADIX_BASE, bits)),
    );

    return points.map((point) => {
      const steppedY = Math.round(point.y * steps) / steps;
      return {
        ...point,
        y: point.y * (SIGNAL_MAX_AMPLITUDE - wet) + steppedY * wet,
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
        y: point.y * (SIGNAL_MAX_AMPLITUDE - wet) + finalY * wet,
      };
    });
  },

  filter: (points, settings) => {
    const cutoffHz = settings?.filterLowpassCutoff ?? FILTER_DEFAULT_CUTOFF_HZ;
    const filterQ = settings?.filterQ ?? FILTER_DEFAULT_Q;
    if (isFilterBypassed(cutoffHz, filterQ)) return points;

    const smoothness = Math.max(
      FILTER_MIN_SMOOTHNESS,
      Math.round((FILTER_DEFAULT_CUTOFF_HZ - cutoffHz) / FILTER_SMOOTH_DIVISOR),
    );
    const qBoost = (filterQ - FILTER_DEFAULT_Q) * FILTER_Q_BOOST_FACTOR;

    return points.map((point, index) => {
      let sumY = ZERO_AUDIO_AMPLITUDE;
      let count = ZERO_AUDIO_AMPLITUDE;

      for (let offset = -smoothness; offset <= smoothness; offset++) {
        const neighbor = points[index + offset];
        if (neighbor) {
          sumY += neighbor.y;
          count++;
        }
      }

      const averagedY = sumY / count;
      const targetY =
        filterQ > FILTER_DEFAULT_Q
          ? averagedY + (point.y - averagedY) * qBoost
          : averagedY;

      return { ...point, y: targetY };
    });
  },

  filterHigh: (points) => points,

  delay: (points, settings) => {
    const isActive = settings?.delayActive ?? true;
    const wet = settings?.delayWet ?? ZERO_AUDIO_AMPLITUDE;
    if (!isActiveWetEffect(isActive, wet)) return points;

    const feedback = settings?.delayFeedback ?? DELAY_DEFAULT_FEEDBACK;
    const timeIndex = settings?.delayTime ?? DELAY_DEFAULT_TIME_INDEX;
    const shiftSamples = Math.max(
      DELAY_MIN_SHIFT_SAMPLES,
      (DELAY_MAX_TIME_INDEX - timeIndex) * DELAY_SHIFT_MULTIPLIER,
    );

    return applyEchoShift(points, wet, feedback, shiftSamples);
  },

  pingpong: (points, settings) => {
    const isActive = settings?.pingpongActive ?? true;
    const wet = settings?.pingpongWet ?? ZERO_AUDIO_AMPLITUDE;
    if (!isActiveWetEffect(isActive, wet)) return points;

    const feedback = settings?.pingpongFeedback ?? PINGPONG_DEFAULT_FEEDBACK;
    const timeIndex = settings?.pingpongTime ?? DELAY_DEFAULT_TIME_INDEX;
    const shiftSamples = Math.max(
      PINGPONG_MIN_SHIFT_SAMPLES,
      (DELAY_MAX_TIME_INDEX - timeIndex) * PINGPONG_SHIFT_MULTIPLIER,
    );

    return applyEchoShift(points, wet, feedback, shiftSamples);
  },
});

const evaluateWaveformSample = (oscillatorType, progress) => {
  if (isSineLikeWaveform(oscillatorType)) {
    return Math.sin(progress * HALF_CYCLE_RADIANS);
  }
  if (oscillatorType === WAVEFORM_SQUARE) {
    return Math.sin(progress * HALF_CYCLE_RADIANS) >= ZERO_AUDIO_AMPLITUDE
      ? SIGNAL_MAX_AMPLITUDE
      : -SIGNAL_MAX_AMPLITUDE;
  }
  if (oscillatorType === WAVEFORM_SAWTOOTH) {
    return (
      SIGNAL_MAX_AMPLITUDE -
      ((progress * SAW_CYCLE_MULTIPLIER) % SAW_WRAP_MODULO)
    );
  }
  if (oscillatorType === WAVEFORM_TRIANGLE) {
    return (
      Math.abs(
        SIGNAL_MAX_AMPLITUDE -
          ((progress * SAW_CYCLE_MULTIPLIER) % SAW_WRAP_MODULO),
      ) *
        DSP_BIPOLAR_RANGE_MULTIPLIER -
      SIGNAL_MAX_AMPLITUDE
    );
  }
  if (isNoiseLikeWaveform(oscillatorType)) {
    return sampleBipolarNoise();
  }

  return ZERO_AUDIO_AMPLITUDE;
};

const generateBaseOscillatorPoints = (
  oscillatorType,
  filterEnvOctaves,
  padding,
  renderWidth,
) => {
  const envPhaseMod =
    SIGNAL_MAX_AMPLITUDE + filterEnvOctaves * ENV_PHASE_MOD_WEIGHT;

  return Array.from({ length: WAVEFORM_PREVIEW_POINTS }, (_, index) => {
    const ratio = index / WAVEFORM_PREVIEW_POINTS;
    const x = padding + ratio * renderWidth;
    const y = evaluateWaveformSample(oscillatorType, ratio * envPhaseMod);
    return { x, y };
  });
};

const buildBlendedOscillatorPoints = (
  instrumentSettings,
  filterEnvOctaves,
  padding,
  renderWidth,
) => {
  const primaryType = instrumentSettings?.oscillatorType || WAVEFORM_SQUARE;
  const primaryPoints = generateBaseOscillatorPoints(
    primaryType,
    filterEnvOctaves,
    padding,
    renderWidth,
  );

  const basePoints = isSecondaryWaveformEnabled(instrumentSettings)
    ? (() => {
        const secondaryType = instrumentSettings?.osc2Type || WAVEFORM_SINE;
        const { primaryWeight, secondaryWeight } =
          calculateDualOscillatorWeights(true, instrumentSettings?.oscMix);
        const secondaryPoints = generateBaseOscillatorPoints(
          secondaryType,
          filterEnvOctaves,
          padding,
          renderWidth,
        );

        return primaryPoints.map((point, index) => ({
          x: point.x,
          y:
            point.y * primaryWeight +
            secondaryPoints[index].y * secondaryWeight,
        }));
      })()
    : primaryPoints;

  const noiseLevel = instrumentSettings?.noiseLevel ?? ZERO_AUDIO_AMPLITUDE;
  if (!hasAudibleNoiseLevel(noiseLevel)) {
    return basePoints;
  }

  return basePoints.map((point) => ({
    x: point.x,
    y: point.y + sampleBipolarNoise() * noiseLevel,
  }));
};

export const buildWaveformMirrorPoints = (
  instrumentSettings,
  padding,
  renderWidth,
) => {
  const filterEnvOctaves =
    instrumentSettings?.filterEnvOctaves ?? ZERO_AUDIO_AMPLITUDE;
  const initialPoints = buildBlendedOscillatorPoints(
    instrumentSettings,
    filterEnvOctaves,
    padding,
    renderWidth,
  );

  return DRUM_EFFECTS_CHAIN.reduce((currentPoints, effectKey) => {
    const transformer = EFFECT_TRANSFORMERS[effectKey];
    return transformer
      ? transformer(currentPoints, instrumentSettings)
      : currentPoints;
  }, initialPoints);
};
