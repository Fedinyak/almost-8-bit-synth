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
  PINK_NOISE_COEFFICIENTS,
  BROWN_NOISE_COEFFICIENTS,
} from '../../constants/audioEngineConfig';
import { calculateDualOscillatorWeights } from '../../audio/dsp/shared/dualOscillatorMath';
import { applyWaveformPreviewEffects } from './waveformMirrorEffects';

const NOISE_SYNTH_TYPE = 'NoiseSynth';
const WAVEFORM_PREVIEW_POINTS = 200;
const PREVIEW_BASE_CYCLES = 2;
const FULL_CYCLE_RADIANS = Math.PI * EQUAL_TEMPERAMENT_RATIO_BASE;
const UNIT_PHASE_SPAN = SIGNAL_MAX_AMPLITUDE;
const HALF_CYCLE_PHASE = 0.5;
const TRIANGLE_SLOPE_SCALE = DSP_BIPOLAR_RANGE_MULTIPLIER;
const ENV_PHASE_MOD_WEIGHT = HALF_CYCLE_PHASE;
const VISUAL_FINE_DETUNE_SCALE = 3;

const PRNG_MULTIPLIER = 1664525;
const PRNG_INCREMENT = 1013904223;
const PRNG_MODULUS = 4294967296;
const PRNG_INITIAL_SEED = 1337;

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

const isFirstHalfCycle = (cyclePhase) => cyclePhase < HALF_CYCLE_PHASE;

const clampBipolar = (sample) =>
  Math.min(SIGNAL_MAX_AMPLITUDE, Math.max(-SIGNAL_MAX_AMPLITUDE, sample));

const wrapUnitPhase = (phase) =>
  ((phase % UNIT_PHASE_SPAN) + UNIT_PHASE_SPAN) % UNIT_PHASE_SPAN;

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
    b0 =
      PINK_NOISE_COEFFICIENTS.B0_DECAY * b0 +
      white * PINK_NOISE_COEFFICIENTS.B0_WHITE;
    b1 =
      PINK_NOISE_COEFFICIENTS.B1_DECAY * b1 +
      white * PINK_NOISE_COEFFICIENTS.B1_WHITE;
    b2 =
      PINK_NOISE_COEFFICIENTS.B2_DECAY * b2 +
      white * PINK_NOISE_COEFFICIENTS.B2_WHITE;
    b3 =
      PINK_NOISE_COEFFICIENTS.B3_DECAY * b3 +
      white * PINK_NOISE_COEFFICIENTS.B3_WHITE;
    b4 =
      PINK_NOISE_COEFFICIENTS.B4_DECAY * b4 +
      white * PINK_NOISE_COEFFICIENTS.B4_WHITE;
    b5 =
      PINK_NOISE_COEFFICIENTS.B5_DECAY * b5 +
      white * PINK_NOISE_COEFFICIENTS.B5_WHITE;
    const rawPink =
      b0 +
      b1 +
      b2 +
      b3 +
      b4 +
      b5 +
      b6 +
      white * PINK_NOISE_COEFFICIENTS.SUM_WHITE;
    b6 = white * PINK_NOISE_COEFFICIENTS.B6_WHITE;

    return clampBipolar(rawPink * PINK_NOISE_COEFFICIENTS.OUTPUT_SCALE);
  });
};

const buildBrownNoiseSamples = (whiteSamples) => {
  let lastOutput = ZERO_AUDIO_AMPLITUDE;

  return whiteSamples.map((white) => {
    lastOutput =
      (lastOutput + BROWN_NOISE_COEFFICIENTS.INTEGRATION_WEIGHT * white) /
      BROWN_NOISE_COEFFICIENTS.LEAK_DIVISOR;

    return clampBipolar(lastOutput * BROWN_NOISE_COEFFICIENTS.OUTPUT_SCALE);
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

const evaluateTriangleSample = (cyclePhase) => {
  const risingRamp = isFirstHalfCycle(cyclePhase)
    ? cyclePhase * TRIANGLE_SLOPE_SCALE
    : (UNIT_PHASE_SPAN - cyclePhase) * TRIANGLE_SLOPE_SCALE;

  return risingRamp * DSP_BIPOLAR_RANGE_MULTIPLIER - SIGNAL_MAX_AMPLITUDE;
};

const evaluateWaveformSample = (oscillatorType, phase, pointIndex) => {
  const cyclePhase = wrapUnitPhase(phase);

  if (isSineLikeWaveform(oscillatorType)) {
    return Math.sin(cyclePhase * FULL_CYCLE_RADIANS);
  }
  if (oscillatorType === WAVEFORM_SQUARE) {
    return isFirstHalfCycle(cyclePhase)
      ? SIGNAL_MAX_AMPLITUDE
      : -SIGNAL_MAX_AMPLITUDE;
  }
  if (oscillatorType === WAVEFORM_SAWTOOTH) {
    return cyclePhase * DSP_BIPOLAR_RANGE_MULTIPLIER - SIGNAL_MAX_AMPLITUDE;
  }
  if (oscillatorType === WAVEFORM_TRIANGLE) {
    return evaluateTriangleSample(cyclePhase);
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

const blendSecondaryOscillator = (
  primaryPoints,
  instrumentSettings,
  filterEnvOctaves,
  padding,
  renderWidth,
  isMonoSynth,
  baseDetune,
) => {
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
  const { primaryWeight, secondaryWeight } = calculateDualOscillatorWeights(
    true,
    instrumentSettings?.oscMix,
  );
  const secondaryPoints = generateBaseOscillatorPoints(
    secondaryType,
    secondaryMultiplier,
    filterEnvOctaves,
    padding,
    renderWidth,
  );

  return primaryPoints.map((point, index) => ({
    x: point.x,
    y: point.y * primaryWeight + secondaryPoints[index].y * secondaryWeight,
  }));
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
    ? blendSecondaryOscillator(
        primaryPoints,
        instrumentSettings,
        filterEnvOctaves,
        padding,
        renderWidth,
        isMonoSynth,
        baseDetune,
      )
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

  return applyWaveformPreviewEffects(initialPoints, instrumentSettings);
};
