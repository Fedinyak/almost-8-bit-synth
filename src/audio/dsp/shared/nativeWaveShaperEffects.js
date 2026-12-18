import {
  SIGNAL_MAX_AMPLITUDE,
  ZERO_AUDIO_AMPLITUDE,
  BYPASS_WET_VALUE,
  PARAM_SMOOTHING_RAMP_SEC,
  EQUAL_TEMPERAMENT_RATIO_BASE,
} from '../../../constants/audioEngineConfig';
import { nativeRampTo } from './audioGraphUtils';

const WAVESHAPER_CURVE_SAMPLES = 4096;
const OVERSAMPLE_4X_MODE = '4x';
const OVERSAMPLE_NONE_MODE = 'none';

const DEFAULT_SATURATOR_ORDER = 3;
const DEFAULT_DISTORTION_DRIVE = 1.2;
const DEFAULT_BITCRUSHER_BITS = 4;
const MIN_BITCRUSHER_BITS = 1;
const MAX_BITCRUSHER_BITS = 8;
const DISTORTION_CURVE_INTENSITY = 25;
const SATURATOR_DRIVE_MULTIPLIER = 2.5;
const BITCRUSHER_STEP_OFFSET = 1;

const isPresent = (target) => Boolean(target);
const isNumberValue = (val) => typeof val === 'number' && !Number.isNaN(val);
const isWetParamPresent = (params) => isNumberValue(params?.wet);
const isOrderParamPresent = (params) => isNumberValue(params?.order);
const isDistortionParamPresent = (params) => isNumberValue(params?.distortion);
const isBitsParamPresent = (params) => isNumberValue(params?.bits);

const clampNormalizedUnit = (value) =>
  Math.min(SIGNAL_MAX_AMPLITUDE, Math.max(ZERO_AUDIO_AMPLITUDE, value));

const normalizeCurveIndexToSample = (index, totalSamples) =>
  (index * EQUAL_TEMPERAMENT_RATIO_BASE) / (totalSamples - 1) -
  SIGNAL_MAX_AMPLITUDE;

const generateSaturatorCurve = (order = DEFAULT_SATURATOR_ORDER) => {
  const curve = new Float32Array(WAVESHAPER_CURVE_SAMPLES);
  const drive = Math.max(
    SIGNAL_MAX_AMPLITUDE,
    order * SATURATOR_DRIVE_MULTIPLIER,
  );
  const normalizer = Math.tanh(drive);

  for (let i = 0; i < WAVESHAPER_CURVE_SAMPLES; i++) {
    const x = normalizeCurveIndexToSample(i, WAVESHAPER_CURVE_SAMPLES);
    curve[i] = Math.tanh(x * drive) / normalizer;
  }

  return curve;
};

const generateDistortionCurve = (driveAmount = DEFAULT_DISTORTION_DRIVE) => {
  const curve = new Float32Array(WAVESHAPER_CURVE_SAMPLES);
  const k = Math.max(
    ZERO_AUDIO_AMPLITUDE,
    driveAmount * DISTORTION_CURVE_INTENSITY,
  );

  if (k === ZERO_AUDIO_AMPLITUDE) {
    for (let i = 0; i < WAVESHAPER_CURVE_SAMPLES; i++) {
      curve[i] = normalizeCurveIndexToSample(i, WAVESHAPER_CURVE_SAMPLES);
    }
    return curve;
  }

  const normalizer = Math.atan(k);

  for (let i = 0; i < WAVESHAPER_CURVE_SAMPLES; i++) {
    const x = normalizeCurveIndexToSample(i, WAVESHAPER_CURVE_SAMPLES);
    curve[i] = Math.atan(x * k) / normalizer;
  }

  return curve;
};

const generateBitcrusherCurve = (bits = DEFAULT_BITCRUSHER_BITS) => {
  const curve = new Float32Array(WAVESHAPER_CURVE_SAMPLES);
  const clampedBits = Math.min(
    MAX_BITCRUSHER_BITS,
    Math.max(MIN_BITCRUSHER_BITS, Math.round(bits)),
  );
  const steps =
    Math.pow(EQUAL_TEMPERAMENT_RATIO_BASE, clampedBits) -
    BITCRUSHER_STEP_OFFSET;

  for (let i = 0; i < WAVESHAPER_CURVE_SAMPLES; i++) {
    const x = normalizeCurveIndexToSample(i, WAVESHAPER_CURVE_SAMPLES);
    curve[i] = Math.round(x * steps) / steps;
  }

  return curve;
};

const safelyDisconnectAudioNode = (node) => {
  if (!isPresent(node)) return;
  try {
    node.disconnect();
  } catch (e) {}
};

const createDryWetWrapper = (
  ctx,
  nodeKey,
  label,
  shaperNode,
  onParamUpdate,
) => {
  const inputNode = ctx.createGain();
  const outputNode = ctx.createGain();
  const dryGain = ctx.createGain();
  const wetGain = ctx.createGain();

  let currentWet = BYPASS_WET_VALUE;
  let isBypassed = true;

  dryGain.gain.value = SIGNAL_MAX_AMPLITUDE;
  wetGain.gain.value = ZERO_AUDIO_AMPLITUDE;

  inputNode.connect(dryGain);
  dryGain.connect(outputNode);

  inputNode.connect(shaperNode);
  shaperNode.connect(wetGain);
  wetGain.connect(outputNode);

  const syncDryWetMix = () => {
    const effectiveWet = isBypassed ? BYPASS_WET_VALUE : currentWet;
    const effectiveDry = SIGNAL_MAX_AMPLITUDE - effectiveWet;

    nativeRampTo(wetGain.gain, effectiveWet, PARAM_SMOOTHING_RAMP_SEC);
    nativeRampTo(dryGain.gain, effectiveDry, PARAM_SMOOTHING_RAMP_SEC);
  };

  return {
    name: nodeKey,
    label,
    input: inputNode,
    output: outputNode,

    get wet() {
      return currentWet;
    },
    set wet(val) {
      if (isNumberValue(val)) {
        currentWet = clampNormalizedUnit(val);
        syncDryWetMix();
      }
    },

    get bypassed() {
      return isBypassed;
    },
    set bypassed(val) {
      const nextBypass = Boolean(val);
      if (isBypassed !== nextBypass) {
        isBypassed = nextBypass;
        syncDryWetMix();
      }
    },

    set(params) {
      if (!isPresent(params)) return this;

      if (isWetParamPresent(params)) {
        currentWet = clampNormalizedUnit(params.wet);
        syncDryWetMix();
      }

      onParamUpdate(params);
      return this;
    },

    connect(destination) {
      const target = destination?.input || destination;
      if (isPresent(target)) {
        outputNode.connect(target);
      }
      return destination;
    },

    disconnect() {
      safelyDisconnectAudioNode(outputNode);
    },

    dispose() {
      safelyDisconnectAudioNode(inputNode);
      safelyDisconnectAudioNode(dryGain);
      safelyDisconnectAudioNode(shaperNode);
      safelyDisconnectAudioNode(wetGain);
      safelyDisconnectAudioNode(outputNode);
    },
  };
};

export const createNativeSaturatorDevice = (ctx, deviceConfig) => {
  const shaper = ctx.createWaveShaper();
  shaper.oversample = OVERSAMPLE_4X_MODE;
  shaper.curve = generateSaturatorCurve(
    deviceConfig?.defaultParams?.order ?? DEFAULT_SATURATOR_ORDER,
  );

  return createDryWetWrapper(
    ctx,
    deviceConfig.nodeKey,
    deviceConfig.label,
    shaper,
    (params) => {
      if (isOrderParamPresent(params)) {
        shaper.curve = generateSaturatorCurve(params.order);
      }
    },
  );
};

export const createNativeDistortionDevice = (ctx, deviceConfig) => {
  const shaper = ctx.createWaveShaper();
  shaper.oversample = OVERSAMPLE_4X_MODE;
  shaper.curve = generateDistortionCurve(
    deviceConfig?.defaultParams?.distortion ?? DEFAULT_DISTORTION_DRIVE,
  );

  return createDryWetWrapper(
    ctx,
    deviceConfig.nodeKey,
    deviceConfig.label,
    shaper,
    (params) => {
      if (isDistortionParamPresent(params)) {
        shaper.curve = generateDistortionCurve(params.distortion);
      }
    },
  );
};

export const createNativeBitcrusherDevice = (ctx, deviceConfig) => {
  const shaper = ctx.createWaveShaper();
  shaper.oversample = OVERSAMPLE_NONE_MODE;
  shaper.curve = generateBitcrusherCurve(
    deviceConfig?.defaultParams?.bits ?? DEFAULT_BITCRUSHER_BITS,
  );

  return createDryWetWrapper(
    ctx,
    deviceConfig.nodeKey,
    deviceConfig.label,
    shaper,
    (params) => {
      if (isBitsParamPresent(params)) {
        shaper.curve = generateBitcrusherCurve(params.bits);
      }
    },
  );
};
