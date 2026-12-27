import {
  ZERO_AUDIO_AMPLITUDE,
  SIGNAL_MAX_AMPLITUDE,
  DSP_BIPOLAR_RANGE_MULTIPLIER,
  WAVEFORM_SINE,
  WAVEFORM_SQUARE,
  WAVEFORM_SAWTOOTH,
  WAVEFORM_TRIANGLE,
  NOISE_COLOR_WHITE,
  NOISE_COLOR_PINK,
  NOISE_COLOR_BROWN,
  DEFAULT_NOISE_COLOR,
  DEFAULT_OSC2_OCTAVE_OFFSET,
  AUDIO_DEFAULT_DETUNE,
  CENTS_PER_OCTAVE,
  EQUAL_TEMPERAMENT_RATIO_BASE,
  DRUM_DETUNE_SCALE_MULTIPLIER,
  ENGINE_TYPE_MONO_SYNTH,
  MEMBRANE_SYNTH_TYPE,
  METAL_SYNTH_TYPE,
} from '../../constants/audioEngineConfig';
import { DRUM_EFFECTS_CHAIN } from '../../constants/soundParamsConfig';
import { calculateDualOscillatorWeights } from '../../audio/dsp/shared/dualOscillatorMath';

const NOISE_SYNTH_TYPE = 'NoiseSynth';
const WAVEFORM_PREVIEW_POINTS = 200;
const PREVIEW_BASE_CYCLES = 2;
const FULL_CYCLE_RADIANS = Math.PI * 2;
const UNIT_PHASE_SPAN = 1;
const HALF_CYCLE_PHASE = 0.5;
const TRIANGLE_SLOPE_SCALE = 2;
const ENV_PHASE_MOD_WEIGHT = 0.5;
const VISUAL_FINE_DETUNE_SCALE = 3;

const PRNG_MULTIPLIER = 1664525;
const PRNG_INCREMENT = 1013904223;
const PRNG_MODULUS = 4294967296;
const PRNG_INITIAL_SEED = 1337;

const PINK_COEFFICIENTS = Object.freeze({
  B0_DECAY: 0.99886,
  B0_WHITE: 0.0555179,
  B1_DECAY: 0.99332,
  B1_WHITE: 0.0750759,
  B2_DECAY: 0.969,
  B2_WHITE: 0.153852,
  B3_DECAY: 0.8665,
  B3_WHITE: 0.3104856,
  B4_DECAY: 0.55,
  B4_WHITE: 0.5329522,
  B5_DECAY: -0.7616,
  B5_WHITE: -0.016898,
  B6_WHITE: 0.115926,
  SUM_WHITE: 0.5362,
  OUTPUT_SCALE: 0.11,
});

const BROWN_COEFFICIENTS = Object.freeze({
  INTEGRATION_WEIGHT: 0.02,
  LEAK_DIVISOR: 1.02,
  OUTPUT_SCALE: 3.5,
});

const SATURATOR_DEFAULT_ORDER = 3;
const SATURATOR_HARMONIC_GAIN = 0.25;
const CRUSHER_DEFAULT_BITS = 4;
const CRUSHER_MIN_STEPS = 2;
const CRUSHER_RADIX_BASE = 2;
const DISTORTION_DEFAULT_DRIVE = 1.5;
const DISTORTION_LIMIT_MIN = 0.1;
const DISTORTION_LIMIT_SCALE = 2;
const DISTORTION_BOOST_SCALE = 3;
const FILTER_MIN_CUTOFF_HZ = 20;
const FILTER_DEFAULT_CUTOFF_HZ = 10000;
const FILTER_BYPASS_CUTOFF_HZ = 9900;
const FILTER_HIGHPASS_BYPASS_HZ = 25;
const FILTER_HIGHPASS_DIVISOR = 250;
const FILTER_DEFAULT_Q = 1;
const FILTER_MIN_SMOOTHNESS = 1;
const FILTER_MAX_SMOOTHNESS = 48;
const FILTER_PASSES_COUNT = 2;
const FILTER_Q_BOOST_FACTOR = 0.2;

const isActiveWetEffect = (isActive, wet) =>
  isActive && wet > ZERO_AUDIO_AMPLITUDE;

const isLowpassBypassed = (cutoffHz, filterQ) =>
  cutoffHz >= FILTER_BYPASS_CUTOFF_HZ && filterQ <= FILTER_DEFAULT_Q;

const isHighpassBypassed = (cutoffHz) => cutoffHz <= FILTER_HIGHPASS_BYPASS_HZ;

const isSineLikeWaveform = (oscillatorType) =>
  oscillatorType === WAVEFORM_SINE || oscillatorType === MEMBRANE_SYNTH_TYPE;

const isNoiseLikeWaveform = (oscillatorType) =>
  oscillatorType === NOISE_SYNTH_TYPE || oscillatorType === METAL_SYNTH_TYPE;

const isMonoSynthEngine = (instrumentSettings) =>
  (instrumentSettings?.engineType || ENGINE_TYPE_MONO_SYNTH) ===
  ENGINE_TYPE_MONO_SYNTH;

const isSecondaryWaveformEnabled = (instrumentSettings) =>
  Boolean(instrumentSettings?.osc2Active);

const hasAudibleNoiseLevel = (noiseLevel) => noiseLevel > ZERO_AUDIO_AMPLITUDE;

const clampBipolar = (sample) =>
  Math.min(SIGNAL_MAX_AMPLITUDE, Math.max(-SIGNAL_MAX_AMPLITUDE, sample));

const wrapUnitPhase = (phase) =>
  ((phase % UNIT_PHASE_SPAN) + UNIT_PHASE_SPAN) % UNIT_PHASE_SPAN;

const wrapPointIndex = (index, totalCount) =>
  ((index % totalCount) + totalCount) % totalCount;

const calculateNormalizedLogCutoff = (cutoffHz) => {
  const clampedCutoff = Math.min(
    FILTER_DEFAULT_CUTOFF_HZ,
    Math.max(FILTER_MIN_CUTOFF_HZ, cutoffHz),
  );
  const logMin = Math.log(FILTER_MIN_CUTOFF_HZ);
  const logMax = Math.log(FILTER_DEFAULT_CUTOFF_HZ);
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

  for (let pass = 0; pass < passes; pass++) {
    currentPoints = currentPoints.map((point, index) => ({
      x: point.x,
      y: calculateCircularAverageY(currentPoints, index, radius),
    }));
  }

  return currentPoints;
};

const createDeterministicWhiteSamples = (sampleCount) => {
  let seed = PRNG_INITIAL_SEED;

  return Array.from({ length: sampleCount }, () => {
    seed = (seed * PRNG_MULTIPLIER + PRNG_INCREMENT) % PRNG_MODULUS;
    const normalized = seed / PRNG_MODULUS;
    return normalized * DSP_BIPOLAR_RANGE_MULTIPLIER - SIGNAL_MAX_AMPLITUDE;
  });
};

const buildPinkNoiseSamples = (whiteSamples) => {
  let b0 = ZERO_AUDIO_AMPLITUDE;
  let b1 = ZERO_AUDIO_AMPLITUDE;
  let b2 = ZERO_AUDIO_AMPLITUDE;
  let b3 = ZERO_AUDIO_AMPLITUDE;
  let b4 = ZERO_AUDIO_AMPLITUDE;
  let b5 = ZERO_AUDIO_AMPLITUDE;
  let b6 = ZERO_AUDIO_AMPLITUDE;

  return whiteSamples.map((white) => {
    b0 = PINK_COEFFICIENTS.B0_DECAY * b0 + white * PINK_COEFFICIENTS.B0_WHITE;
    b1 = PINK_COEFFICIENTS.B1_DECAY * b1 + white * PINK_COEFFICIENTS.B1_WHITE;
    b2 = PINK_COEFFICIENTS.B2_DECAY * b2 + white * PINK_COEFFICIENTS.B2_WHITE;
    b3 = PINK_COEFFICIENTS.B3_DECAY * b3 + white * PINK_COEFFICIENTS.B3_WHITE;
    b4 = PINK_COEFFICIENTS.B4_DECAY * b4 + white * PINK_COEFFICIENTS.B4_WHITE;
    b5 = PINK_COEFFICIENTS.B5_DECAY * b5 + white * PINK_COEFFICIENTS.B5_WHITE;
    const rawPink =
      b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * PINK_COEFFICIENTS.SUM_WHITE;
    b6 = white * PINK_COEFFICIENTS.B6_WHITE;
    return clampBipolar(rawPink * PINK_COEFFICIENTS.OUTPUT_SCALE);
  });
};

const buildBrownNoiseSamples = (whiteSamples) => {
  let lastOutput = ZERO_AUDIO_AMPLITUDE;

  return whiteSamples.map((white) => {
    lastOutput =
      (lastOutput + BROWN_COEFFICIENTS.INTEGRATION_WEIGHT * white) /
      BROWN_COEFFICIENTS.LEAK_DIVISOR;
    return clampBipolar(lastOutput * BROWN_COEFFICIENTS.OUTPUT_SCALE);
  });
};

const STATIC_WHITE_SAMPLES = createDeterministicWhiteSamples(
  WAVEFORM_PREVIEW_POINTS,
);

const COLORED_PREVIEW_NOISE_TABLES = Object.freeze({
  [NOISE_COLOR_WHITE]: STATIC_WHITE_SAMPLES,
  [NOISE_COLOR_PINK]: buildPinkNoiseSamples(STATIC_WHITE_SAMPLES),
  [NOISE_COLOR_BROWN]: buildBrownNoiseSamples(STATIC_WHITE_SAMPLES),
});

const resolvePreviewNoiseSamples = (noiseColor) =>
  COLORED_PREVIEW_NOISE_TABLES[noiseColor] ?? STATIC_WHITE_SAMPLES;

const calculateFrequencyMultiplier = (octaveOffset, fineCents, isMonoSynth) => {
  const scaledCents = isMonoSynth
    ? fineCents * VISUAL_FINE_DETUNE_SCALE
    : fineCents * DRUM_DETUNE_SCALE_MULTIPLIER;
  const octaveRatio = Math.pow(EQUAL_TEMPERAMENT_RATIO_BASE, octaveOffset);
  const detuneRatio = Math.pow(
    EQUAL_TEMPERAMENT_RATIO_BASE,
    scaledCents / CENTS_PER_OCTAVE,
  );
  return octaveRatio * detuneRatio;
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
        y: point.y * (SIGNAL_MAX_AMPLITUDE - wet) + saturatedY * wet,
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
    const qBoost = (filterQ - FILTER_DEFAULT_Q) * FILTER_Q_BOOST_FACTOR;

    return points.map((point, index) => {
      const averagedY = smoothedPoints[index].y;
      const resonantY =
        filterQ > FILTER_DEFAULT_Q
          ? averagedY + (point.y - averagedY) * qBoost
          : averagedY;
      return {
        ...point,
        y:
          point.y * normalizedCutoff +
          resonantY * (SIGNAL_MAX_AMPLITUDE - normalizedCutoff),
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
          (FILTER_DEFAULT_CUTOFF_HZ - cutoffHz) / FILTER_HIGHPASS_DIVISOR,
        ),
      ),
    );
    const blendRatio = Math.min(
      SIGNAL_MAX_AMPLITUDE,
      cutoffHz / FILTER_DEFAULT_CUTOFF_HZ,
    );
    return points.map((point, index) => {
      const lowComponent = calculateCircularAverageY(points, index, lowRadius);
      const highComponent = point.y - lowComponent;
      return {
        ...point,
        y:
          point.y * (SIGNAL_MAX_AMPLITUDE - blendRatio) +
          highComponent * blendRatio,
      };
    });
  },
});
const evaluateWaveformSample = (oscillatorType, phase, pointIndex) => {
  const cyclePhase = wrapUnitPhase(phase);
  if (isSineLikeWaveform(oscillatorType)) {
    return Math.sin(cyclePhase * FULL_CYCLE_RADIANS);
  }
  if (oscillatorType === WAVEFORM_SQUARE) {
    return cyclePhase < HALF_CYCLE_PHASE
      ? SIGNAL_MAX_AMPLITUDE
      : -SIGNAL_MAX_AMPLITUDE;
  }
  if (oscillatorType === WAVEFORM_SAWTOOTH) {
    return cyclePhase * DSP_BIPOLAR_RANGE_MULTIPLIER - SIGNAL_MAX_AMPLITUDE;
  }
  if (oscillatorType === WAVEFORM_TRIANGLE) {
    const risingRamp =
      cyclePhase < HALF_CYCLE_PHASE
        ? cyclePhase * TRIANGLE_SLOPE_SCALE
        : (UNIT_PHASE_SPAN - cyclePhase) * TRIANGLE_SLOPE_SCALE;
    return risingRamp * DSP_BIPOLAR_RANGE_MULTIPLIER - SIGNAL_MAX_AMPLITUDE;
  }
  if (isNoiseLikeWaveform(oscillatorType)) {
    return STATIC_WHITE_SAMPLES[pointIndex];
  }
  return ZERO_AUDIO_AMPLITUDE;
};
const generateBaseOscillatorPoints = (
  oscillatorType,
  frequencyMultiplier,
  filterEnvOctaves,
  padding,
  renderWidth,
) => {
  const envPhaseMod =
    SIGNAL_MAX_AMPLITUDE + filterEnvOctaves * ENV_PHASE_MOD_WEIGHT;
  const totalCycles = PREVIEW_BASE_CYCLES * frequencyMultiplier * envPhaseMod;
  return Array.from({ length: WAVEFORM_PREVIEW_POINTS }, (_, index) => {
    const ratio = index / WAVEFORM_PREVIEW_POINTS;
    const x = padding + ratio * renderWidth;
    const y = evaluateWaveformSample(
      oscillatorType,
      ratio * totalCycles,
      index,
    );
    return { x, y };
  });
};
const buildBlendedOscillatorPoints = (
  instrumentSettings,
  filterEnvOctaves,
  padding,
  renderWidth,
) => {
  const isMonoSynth = isMonoSynthEngine(instrumentSettings);
  const baseDetune = instrumentSettings?.detune ?? AUDIO_DEFAULT_DETUNE;
  const primaryOctave =
    instrumentSettings?.osc1Octave ?? DEFAULT_OSC2_OCTAVE_OFFSET;
  const primaryMultiplier = calculateFrequencyMultiplier(
    primaryOctave,
    baseDetune,
    isMonoSynth,
  );
  const primaryType = instrumentSettings?.oscillatorType || WAVEFORM_SQUARE;
  const primaryPoints = generateBaseOscillatorPoints(
    primaryType,
    primaryMultiplier,
    filterEnvOctaves,
    padding,
    renderWidth,
  );
  const basePoints = isSecondaryWaveformEnabled(instrumentSettings)
    ? (() => {
        const secondaryType = instrumentSettings?.osc2Type || WAVEFORM_SINE;
        const secondaryOctave =
          instrumentSettings?.osc2Octave ?? DEFAULT_OSC2_OCTAVE_OFFSET;
        const secondaryDetune =
          baseDetune + (instrumentSettings?.osc2Detune ?? AUDIO_DEFAULT_DETUNE);
        const secondaryMultiplier = calculateFrequencyMultiplier(
          secondaryOctave,
          secondaryDetune,
          isMonoSynth,
        );
        const { primaryWeight, secondaryWeight } =
          calculateDualOscillatorWeights(true, instrumentSettings?.oscMix);
        const secondaryPoints = generateBaseOscillatorPoints(
          secondaryType,
          secondaryMultiplier,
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
  const noiseSamples = resolvePreviewNoiseSamples(
    instrumentSettings?.noiseColor ?? DEFAULT_NOISE_COLOR,
  );
  return basePoints.map((point, index) => ({
    x: point.x,
    y: point.y + noiseSamples[index] * noiseLevel,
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
  const transformedPoints = DRUM_EFFECTS_CHAIN.reduce(
    (currentPoints, effectKey) => {
      const transformer = EFFECT_TRANSFORMERS[effectKey];
      return transformer
        ? transformer(currentPoints, instrumentSettings)
        : currentPoints;
    },
    initialPoints,
  );
  return transformedPoints.map((point) => ({
    x: point.x,
    y: clampBipolar(point.y),
  }));
};
