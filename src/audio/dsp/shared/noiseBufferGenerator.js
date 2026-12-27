import {
  SIGNAL_MAX_AMPLITUDE,
  ZERO_AUDIO_AMPLITUDE,
  DSP_BIPOLAR_RANGE_MULTIPLIER,
  DSP_NOISE_BUFFER_DURATION_SEC,
  DSP_MONO_CHANNEL_COUNT,
  DSP_PRIMARY_CHANNEL_INDEX,
  NOISE_COLOR_WHITE,
  NOISE_COLOR_PINK,
  NOISE_COLOR_BROWN,
} from '../../../constants/audioEngineConfig';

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

const CONTEXT_NOISE_BUFFER_CACHE = new WeakMap();

const generateWhiteSample = () =>
  Math.random() * DSP_BIPOLAR_RANGE_MULTIPLIER - SIGNAL_MAX_AMPLITUDE;

const clampBipolarSample = (sample) =>
  Math.min(SIGNAL_MAX_AMPLITUDE, Math.max(-SIGNAL_MAX_AMPLITUDE, sample));

const fillWhiteNoiseChannel = (channelData) => {
  for (let i = 0; i < channelData.length; i++) {
    channelData[i] = generateWhiteSample();
  }
};

const fillPinkNoiseChannel = (channelData) => {
  let b0 = ZERO_AUDIO_AMPLITUDE;
  let b1 = ZERO_AUDIO_AMPLITUDE;
  let b2 = ZERO_AUDIO_AMPLITUDE;
  let b3 = ZERO_AUDIO_AMPLITUDE;
  let b4 = ZERO_AUDIO_AMPLITUDE;
  let b5 = ZERO_AUDIO_AMPLITUDE;
  let b6 = ZERO_AUDIO_AMPLITUDE;

  for (let i = 0; i < channelData.length; i++) {
    const white = generateWhiteSample();
    b0 = PINK_COEFFICIENTS.B0_DECAY * b0 + white * PINK_COEFFICIENTS.B0_WHITE;
    b1 = PINK_COEFFICIENTS.B1_DECAY * b1 + white * PINK_COEFFICIENTS.B1_WHITE;
    b2 = PINK_COEFFICIENTS.B2_DECAY * b2 + white * PINK_COEFFICIENTS.B2_WHITE;
    b3 = PINK_COEFFICIENTS.B3_DECAY * b3 + white * PINK_COEFFICIENTS.B3_WHITE;
    b4 = PINK_COEFFICIENTS.B4_DECAY * b4 + white * PINK_COEFFICIENTS.B4_WHITE;
    b5 = PINK_COEFFICIENTS.B5_DECAY * b5 + white * PINK_COEFFICIENTS.B5_WHITE;
    const rawPink =
      b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * PINK_COEFFICIENTS.SUM_WHITE;
    b6 = white * PINK_COEFFICIENTS.B6_WHITE;
    channelData[i] = clampBipolarSample(
      rawPink * PINK_COEFFICIENTS.OUTPUT_SCALE,
    );
  }
};

const fillBrownNoiseChannel = (channelData) => {
  let lastOutput = ZERO_AUDIO_AMPLITUDE;

  for (let i = 0; i < channelData.length; i++) {
    const white = generateWhiteSample();
    lastOutput =
      (lastOutput + BROWN_COEFFICIENTS.INTEGRATION_WEIGHT * white) /
      BROWN_COEFFICIENTS.LEAK_DIVISOR;
    channelData[i] = clampBipolarSample(
      lastOutput * BROWN_COEFFICIENTS.OUTPUT_SCALE,
    );
  }
};

const NOISE_CHANNEL_FILLERS = Object.freeze({
  [NOISE_COLOR_WHITE]: fillWhiteNoiseChannel,
  [NOISE_COLOR_PINK]: fillPinkNoiseChannel,
  [NOISE_COLOR_BROWN]: fillBrownNoiseChannel,
});

const resolveNormalizedNoiseColor = (noiseColor) =>
  NOISE_CHANNEL_FILLERS[noiseColor] ? noiseColor : NOISE_COLOR_WHITE;

const resolveContextCacheBucket = (ctx) => {
  const existingBucket = CONTEXT_NOISE_BUFFER_CACHE.get(ctx);
  if (existingBucket) {
    return existingBucket;
  }

  const nextBucket = {};
  CONTEXT_NOISE_BUFFER_CACHE.set(ctx, nextBucket);
  return nextBucket;
};

const buildNoiseBuffer = (ctx, colorKey) => {
  const bufferSize = Math.floor(ctx.sampleRate * DSP_NOISE_BUFFER_DURATION_SEC);
  const buffer = ctx.createBuffer(
    DSP_MONO_CHANNEL_COUNT,
    bufferSize,
    ctx.sampleRate,
  );
  const channelData = buffer.getChannelData(DSP_PRIMARY_CHANNEL_INDEX);
  const fillChannel = NOISE_CHANNEL_FILLERS[colorKey];

  fillChannel(channelData);
  return buffer;
};

export const createColoredNoiseBuffer = (
  ctx,
  noiseColor = NOISE_COLOR_WHITE,
) => {
  const colorKey = resolveNormalizedNoiseColor(noiseColor);
  const contextBucket = resolveContextCacheBucket(ctx);
  const cachedBuffer = contextBucket[colorKey];

  if (cachedBuffer) {
    return cachedBuffer;
  }

  const generatedBuffer = buildNoiseBuffer(ctx, colorKey);
  contextBucket[colorKey] = generatedBuffer;
  return generatedBuffer;
};

export const resolveRandomNoiseOffset = (buffer) =>
  Math.random() * (buffer?.duration ?? DSP_NOISE_BUFFER_DURATION_SEC);
