import {
  SIGNAL_MAX_AMPLITUDE,
  ZERO_AUDIO_AMPLITUDE,
  EQUAL_TEMPERAMENT_RATIO_BASE,
} from '../../../constants/audioEngineConfig';
import { createDryWetEffectWrapper } from './nativeEffectWrapper';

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
const SYMMETRIC_INDEX_OFFSET = 1;

const isNumberValue = (val) => typeof val === 'number' && !Number.isNaN(val);
const isOrderParamPresent = (params) => isNumberValue(params?.order);
const isDistortionParamPresent = (params) => isNumberValue(params?.distortion);
const isBitsParamPresent = (params) => isNumberValue(params?.bits);

const normalizeCurveIndexToSample = (index, totalSamples) =>
  (index * EQUAL_TEMPERAMENT_RATIO_BASE) /
    (totalSamples - SYMMETRIC_INDEX_OFFSET) -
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

export const createNativeSaturatorDevice = (ctx, deviceConfig) => {
  const shaper = ctx.createWaveShaper();
  shaper.oversample = OVERSAMPLE_4X_MODE;
  shaper.curve = generateSaturatorCurve(
    deviceConfig?.defaultParams?.order ?? DEFAULT_SATURATOR_ORDER,
  );

  return createDryWetEffectWrapper({
    ctx,
    nodeKey: deviceConfig.nodeKey,
    label: deviceConfig.label,
    effectInputNode: shaper,
    onParamUpdate: (params) => {
      if (isOrderParamPresent(params)) {
        shaper.curve = generateSaturatorCurve(params.order);
      }
    },
  });
};

export const createNativeDistortionDevice = (ctx, deviceConfig) => {
  const shaper = ctx.createWaveShaper();
  shaper.oversample = OVERSAMPLE_4X_MODE;
  shaper.curve = generateDistortionCurve(
    deviceConfig?.defaultParams?.distortion ?? DEFAULT_DISTORTION_DRIVE,
  );

  return createDryWetEffectWrapper({
    ctx,
    nodeKey: deviceConfig.nodeKey,
    label: deviceConfig.label,
    effectInputNode: shaper,
    onParamUpdate: (params) => {
      if (isDistortionParamPresent(params)) {
        shaper.curve = generateDistortionCurve(params.distortion);
      }
    },
  });
};

export const createNativeBitcrusherDevice = (ctx, deviceConfig) => {
  const shaper = ctx.createWaveShaper();
  shaper.oversample = OVERSAMPLE_NONE_MODE;
  shaper.curve = generateBitcrusherCurve(
    deviceConfig?.defaultParams?.bits ?? DEFAULT_BITCRUSHER_BITS,
  );

  return createDryWetEffectWrapper({
    ctx,
    nodeKey: deviceConfig.nodeKey,
    label: deviceConfig.label,
    effectInputNode: shaper,
    onParamUpdate: (params) => {
      if (isBitsParamPresent(params)) {
        shaper.curve = generateBitcrusherCurve(params.bits);
      }
    },
  });
};
