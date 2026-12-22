import {
  SIGNAL_MAX_AMPLITUDE,
  DSP_BIPOLAR_RANGE_MULTIPLIER,
} from '../../../constants/audioEngineConfig';
import {
  clampNormalizedUnit,
  createDryWetEffectWrapper,
} from './nativeEffectWrapper';

const STEREO_CHANNEL_COUNT = 2;
const DEFAULT_ROOM_SIZE = 0.7;
const ROOM_SIZE_QUANTIZATION_STEPS = 20;
const MIN_IMPULSE_DURATION_SEC = 0.35;
const MAX_IMPULSE_DURATION_SEC = 3.2;
const MIN_DECAY_EXPONENT = 1.6;
const MAX_DECAY_EXPONENT = 4.2;
const MIN_SAMPLE_COUNT = 1;

const impulseBufferCache = new Map();

const isFiniteNumber = (val) =>
  typeof val === 'number' && !Number.isNaN(val) && Number.isFinite(val);

const isRoomSizeParamPresent = (params) => isFiniteNumber(params?.roomSize);

const quantizeRoomSize = (roomSize) => {
  const clamped = clampNormalizedUnit(roomSize);
  return (
    Math.round(clamped * ROOM_SIZE_QUANTIZATION_STEPS) /
    ROOM_SIZE_QUANTIZATION_STEPS
  );
};

const buildImpulseCacheKey = (sampleRate, quantizedRoomSize) =>
  `${sampleRate}_${quantizedRoomSize}`;

const calculateImpulseDurationSec = (roomSize) =>
  MIN_IMPULSE_DURATION_SEC +
  roomSize * (MAX_IMPULSE_DURATION_SEC - MIN_IMPULSE_DURATION_SEC);

const calculateDecayExponent = (roomSize) =>
  MAX_DECAY_EXPONENT - roomSize * (MAX_DECAY_EXPONENT - MIN_DECAY_EXPONENT);

const generateBipolarNoiseSample = () =>
  Math.random() * DSP_BIPOLAR_RANGE_MULTIPLIER - SIGNAL_MAX_AMPLITUDE;

const fillStereoImpulseChannel = (channelData, totalSamples, decayExponent) => {
  for (let i = 0; i < totalSamples; i++) {
    const remainingRatio = SIGNAL_MAX_AMPLITUDE - i / totalSamples;
    const envelope = Math.pow(remainingRatio, decayExponent);
    channelData[i] = generateBipolarNoiseSample() * envelope;
  }
};

const getOrCreateImpulseBuffer = (ctx, roomSize) => {
  const quantizedRoomSize = quantizeRoomSize(roomSize);
  const cacheKey = buildImpulseCacheKey(ctx.sampleRate, quantizedRoomSize);
  const cachedBuffer = impulseBufferCache.get(cacheKey);

  if (cachedBuffer) {
    return cachedBuffer;
  }

  const durationSec = calculateImpulseDurationSec(quantizedRoomSize);
  const decayExponent = calculateDecayExponent(quantizedRoomSize);
  const totalSamples = Math.max(
    MIN_SAMPLE_COUNT,
    Math.floor(ctx.sampleRate * durationSec),
  );
  const impulseBuffer = ctx.createBuffer(
    STEREO_CHANNEL_COUNT,
    totalSamples,
    ctx.sampleRate,
  );

  for (let channel = 0; channel < STEREO_CHANNEL_COUNT; channel++) {
    fillStereoImpulseChannel(
      impulseBuffer.getChannelData(channel),
      totalSamples,
      decayExponent,
    );
  }

  impulseBufferCache.set(cacheKey, impulseBuffer);
  return impulseBuffer;
};

export const createNativeReverbDevice = (ctx, deviceConfig) => {
  const defaultParams = deviceConfig?.defaultParams ?? {};
  let activeRoomSize = quantizeRoomSize(
    defaultParams.roomSize ?? DEFAULT_ROOM_SIZE,
  );

  const convolverNode = ctx.createConvolver();
  convolverNode.normalize = true;
  convolverNode.buffer = getOrCreateImpulseBuffer(ctx, activeRoomSize);

  const applyReverbParams = (params) => {
    if (!isRoomSizeParamPresent(params)) return;

    const nextRoomSize = quantizeRoomSize(params.roomSize);
    if (nextRoomSize === activeRoomSize) return;

    activeRoomSize = nextRoomSize;
    convolverNode.buffer = getOrCreateImpulseBuffer(ctx, activeRoomSize);
  };

  const cleanupReverbNodes = () => {
    convolverNode.buffer = null;
  };

  return createDryWetEffectWrapper({
    ctx,
    nodeKey: deviceConfig.nodeKey,
    label: deviceConfig.label,
    effectInputNode: convolverNode,
    effectOutputNode: convolverNode,
    onParamUpdate: applyReverbParams,
    onDispose: cleanupReverbNodes,
  });
};
