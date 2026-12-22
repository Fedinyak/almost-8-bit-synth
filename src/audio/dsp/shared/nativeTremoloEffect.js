import {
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

const DEFAULT_TREMOLO_FREQUENCY_HZ = 5.0;
const DEFAULT_TREMOLO_DEPTH = 0.5;
const MIN_TREMOLO_FREQUENCY_HZ = 0.1;
const HALF_AMPLITUDE_DIVISOR = 2;

const isFiniteNumber = (val) =>
  typeof val === 'number' && !Number.isNaN(val) && Number.isFinite(val);

const isDepthParamPresent = (params) => isFiniteNumber(params?.depth);

const resolveSafeFrequencyHz = (frequencyHz) =>
  Math.max(MIN_TREMOLO_FREQUENCY_HZ, frequencyHz);

const calculateTremoloLevels = (rawDepth) => {
  const halfDepth = clampNormalizedUnit(rawDepth) / HALF_AMPLITUDE_DIVISOR;
  return {
    baseGain: SIGNAL_MAX_AMPLITUDE - halfDepth,
    swingGain: halfDepth,
  };
};

const safelyStopLfoOscillator = (oscNode) => {
  try {
    oscNode.stop();
  } catch (e) {}
  safelyDisconnectAudioNode(oscNode);
};

export const createNativeTremoloDevice = (ctx, deviceConfig) => {
  const defaultParams = deviceConfig?.defaultParams ?? {};
  const defaultFrequencyHz = resolveSafeFrequencyHz(
    defaultParams.frequency ?? DEFAULT_TREMOLO_FREQUENCY_HZ,
  );
  const initialLevels = calculateTremoloLevels(
    defaultParams.depth ?? DEFAULT_TREMOLO_DEPTH,
  );
  const rateTracker = createEffectRateTracker(defaultFrequencyHz);

  const amplitudeGate = ctx.createGain();
  amplitudeGate.gain.value = initialLevels.baseGain;

  const lfoOscillator = ctx.createOscillator();
  lfoOscillator.type = LFO_DEFAULT_WAVEFORM;
  lfoOscillator.frequency.value = defaultFrequencyHz;

  const lfoDepthGain = ctx.createGain();
  lfoDepthGain.gain.value = initialLevels.swingGain;

  lfoOscillator.connect(lfoDepthGain);
  lfoDepthGain.connect(amplitudeGate.gain);
  lfoOscillator.start(ctx.currentTime);

  const applyTremoloParams = (params) => {
    if (rateTracker.applyParams(params)) {
      nativeRampTo(
        lfoOscillator.frequency,
        resolveSafeFrequencyHz(rateTracker.resolveFrequencyHz()),
        PARAM_SMOOTHING_RAMP_SEC,
      );
    }

    if (isDepthParamPresent(params)) {
      const nextLevels = calculateTremoloLevels(params.depth);
      nativeRampTo(
        amplitudeGate.gain,
        nextLevels.baseGain,
        PARAM_SMOOTHING_RAMP_SEC,
      );
      nativeRampTo(
        lfoDepthGain.gain,
        nextLevels.swingGain,
        PARAM_SMOOTHING_RAMP_SEC,
      );
    }
  };

  const cleanupTremoloNodes = () => {
    safelyStopLfoOscillator(lfoOscillator);
    safelyDisconnectAudioNode(lfoDepthGain);
  };

  return createDryWetEffectWrapper({
    ctx,
    nodeKey: deviceConfig.nodeKey,
    label: deviceConfig.label,
    effectInputNode: amplitudeGate,
    effectOutputNode: amplitudeGate,
    onParamUpdate: applyTremoloParams,
    onDispose: cleanupTremoloNodes,
  });
};
