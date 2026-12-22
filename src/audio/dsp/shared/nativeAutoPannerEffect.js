import {
  INITIAL_PANNER_CENTER_VALUE,
  LFO_DEFAULT_WAVEFORM,
  PARAM_SMOOTHING_RAMP_SEC,
  SIGNAL_MAX_AMPLITUDE,
} from '../../../constants/audioEngineConfig';
import { nativeRampTo } from './audioGraphUtils';
import {
  clampNormalizedUnit,
  createDryWetEffectWrapper,
  safelyDisconnectAudioNode,
} from './nativeEffectWrapper';
import { createEffectRateTracker } from './lfoRateUtils';

const DEFAULT_PANNER_FREQUENCY_HZ = 1.0;
const DEFAULT_PANNER_DEPTH = 0.8;
const MIN_PANNER_FREQUENCY_HZ = 0.05;

const isFiniteNumber = (val) =>
  typeof val === 'number' && !Number.isNaN(val) && Number.isFinite(val);

const isDepthParamPresent = (params) => isFiniteNumber(params?.depth);

const resolveSafeFrequencyHz = (frequencyHz) =>
  Math.max(MIN_PANNER_FREQUENCY_HZ, frequencyHz);

const resolveSafePanDepth = (depth) =>
  clampNormalizedUnit(depth) * SIGNAL_MAX_AMPLITUDE;

const safelyStopLfoOscillator = (oscNode) => {
  try {
    oscNode.stop();
  } catch (e) {}
  safelyDisconnectAudioNode(oscNode);
};

export const createNativeAutoPannerDevice = (ctx, deviceConfig) => {
  const defaultParams = deviceConfig?.defaultParams ?? {};
  const defaultFrequencyHz = resolveSafeFrequencyHz(
    defaultParams.frequency ?? DEFAULT_PANNER_FREQUENCY_HZ,
  );
  const initialDepth = resolveSafePanDepth(
    defaultParams.depth ?? DEFAULT_PANNER_DEPTH,
  );
  const rateTracker = createEffectRateTracker(defaultFrequencyHz);

  const stereoPanner = ctx.createStereoPanner();
  stereoPanner.pan.value = INITIAL_PANNER_CENTER_VALUE;

  const lfoOscillator = ctx.createOscillator();
  lfoOscillator.type = LFO_DEFAULT_WAVEFORM;
  lfoOscillator.frequency.value = defaultFrequencyHz;

  const lfoDepthGain = ctx.createGain();
  lfoDepthGain.gain.value = initialDepth;

  lfoOscillator.connect(lfoDepthGain);
  lfoDepthGain.connect(stereoPanner.pan);
  lfoOscillator.start(ctx.currentTime);

  const applyAutoPannerParams = (params) => {
    if (rateTracker.applyParams(params)) {
      nativeRampTo(
        lfoOscillator.frequency,
        resolveSafeFrequencyHz(rateTracker.resolveFrequencyHz()),
        PARAM_SMOOTHING_RAMP_SEC,
      );
    }

    if (isDepthParamPresent(params)) {
      nativeRampTo(
        lfoDepthGain.gain,
        resolveSafePanDepth(params.depth),
        PARAM_SMOOTHING_RAMP_SEC,
      );
    }
  };

  const cleanupAutoPannerNodes = () => {
    safelyStopLfoOscillator(lfoOscillator);
    safelyDisconnectAudioNode(lfoDepthGain);
  };

  return createDryWetEffectWrapper({
    ctx,
    nodeKey: deviceConfig.nodeKey,
    label: deviceConfig.label,
    effectInputNode: stereoPanner,
    effectOutputNode: stereoPanner,
    onParamUpdate: applyAutoPannerParams,
    onDispose: cleanupAutoPannerNodes,
  });
};
