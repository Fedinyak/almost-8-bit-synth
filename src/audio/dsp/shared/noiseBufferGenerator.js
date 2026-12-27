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
  PINK_NOISE_COEFFICIENTS,
  BROWN_NOISE_COEFFICIENTS,
} from '../../../constants/audioEngineConfig';

const CONTEXT_NOISE_BUFFER_CACHE = new WeakMap();

const isSupportedNoiseColor = (filler) => typeof filler === 'function';
const hasCachedBucket = (bucket) => Boolean(bucket);
const hasCachedBuffer = (buffer) => Boolean(buffer);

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
    channelData[i] = clampBipolarSample(
      rawPink * PINK_NOISE_COEFFICIENTS.OUTPUT_SCALE,
    );
  }
};

const fillBrownNoiseChannel = (channelData) => {
  let lastOutput = ZERO_AUDIO_AMPLITUDE;

  for (let i = 0; i < channelData.length; i++) {
    const white = generateWhiteSample();
    lastOutput =
      (lastOutput + BROWN_NOISE_COEFFICIENTS.INTEGRATION_WEIGHT * white) /
      BROWN_NOISE_COEFFICIENTS.LEAK_DIVISOR;
    channelData[i] = clampBipolarSample(
      lastOutput * BROWN_NOISE_COEFFICIENTS.OUTPUT_SCALE,
    );
  }
};

const NOISE_CHANNEL_FILLERS = Object.freeze({
  [NOISE_COLOR_WHITE]: fillWhiteNoiseChannel,
  [NOISE_COLOR_PINK]: fillPinkNoiseChannel,
  [NOISE_COLOR_BROWN]: fillBrownNoiseChannel,
});

const resolveNormalizedNoiseColor = (noiseColor) =>
  isSupportedNoiseColor(NOISE_CHANNEL_FILLERS[noiseColor])
    ? noiseColor
    : NOISE_COLOR_WHITE;

const resolveContextCacheBucket = (ctx) => {
  const existingBucket = CONTEXT_NOISE_BUFFER_CACHE.get(ctx);
  if (hasCachedBucket(existingBucket)) {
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

  if (hasCachedBuffer(cachedBuffer)) {
    return cachedBuffer;
  }

  const generatedBuffer = buildNoiseBuffer(ctx, colorKey);
  contextBucket[colorKey] = generatedBuffer;
  return generatedBuffer;
};

export const resolveRandomNoiseOffset = (buffer) =>
  Math.random() * (buffer?.duration ?? DSP_NOISE_BUFFER_DURATION_SEC);
