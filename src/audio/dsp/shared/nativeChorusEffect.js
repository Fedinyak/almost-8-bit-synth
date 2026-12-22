import {
  LFO_DEFAULT_WAVEFORM,
  PARAM_SMOOTHING_RAMP_SEC,
} from '../../../constants/audioEngineConfig';
import { nativeRampTo } from './audioGraphUtils';
import {
  clampNormalizedUnit,
  createDryWetEffectWrapper,
  safelyDisconnectAudioNode,
} from './nativeEffectWrapper';
import { createEffectRateTracker } from './lfoRateUtils';

const MILLISECONDS_PER_SECOND = 1000;
const DEFAULT_CHORUS_FREQUENCY_HZ = 1.5;
const DEFAULT_CHORUS_DELAY_MS = 3.5;
const DEFAULT_CHORUS_DEPTH = 0.7;
const MAX_CHORUS_MODULATION_SWING_SEC = 0.0025;
const MAX_CHORUS_DELAY_TIME_SEC = 0.05;
const MIN_CHORUS_FREQUENCY_HZ = 0.05;

const isNumberValue = (val) => typeof val === 'number' && !Number.isNaN(val);
const isDepthParamPresent = (params) => isNumberValue(params?.depth);

const millisecondsToSeconds = (delayMs) => delayMs / MILLISECONDS_PER_SECOND;

const calculateModulationDepthSeconds = (normalizedDepth) =>
  clampNormalizedUnit(normalizedDepth) * MAX_CHORUS_MODULATION_SWING_SEC;

const resolveSafeFrequencyHz = (frequencyHz) =>
  Math.max(MIN_CHORUS_FREQUENCY_HZ, frequencyHz);

const safelyStopLfoOscillator = (oscNode) => {
  try {
    oscNode.stop();
  } catch (e) {}
  safelyDisconnectAudioNode(oscNode);
};

export const createNativeChorusDevice = (ctx, deviceConfig) => {
  const defaultParams = deviceConfig?.defaultParams ?? {};
  const initialDelaySec = millisecondsToSeconds(
    defaultParams.delayTime ?? DEFAULT_CHORUS_DELAY_MS,
  );
  const defaultFrequencyHz = resolveSafeFrequencyHz(
    defaultParams.frequency ?? DEFAULT_CHORUS_FREQUENCY_HZ,
  );
  const initialDepthSec = calculateModulationDepthSeconds(
    defaultParams.depth ?? DEFAULT_CHORUS_DEPTH,
  );
  const rateTracker = createEffectRateTracker(defaultFrequencyHz);

  const delayNode = ctx.createDelay(MAX_CHORUS_DELAY_TIME_SEC);
  delayNode.delayTime.value = initialDelaySec;

  const lfoOscillator = ctx.createOscillator();
  lfoOscillator.type = LFO_DEFAULT_WAVEFORM;
  lfoOscillator.frequency.value = defaultFrequencyHz;

  const lfoDepthGain = ctx.createGain();
  lfoDepthGain.gain.value = initialDepthSec;

  lfoOscillator.connect(lfoDepthGain);
  lfoDepthGain.connect(delayNode.delayTime);
  lfoOscillator.start(ctx.currentTime);

  const applyChorusParams = (params) => {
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
        calculateModulationDepthSeconds(params.depth),
        PARAM_SMOOTHING_RAMP_SEC,
      );
    }
  };

  const cleanupChorusNodes = () => {
    safelyStopLfoOscillator(lfoOscillator);
    safelyDisconnectAudioNode(lfoDepthGain);
  };

  return createDryWetEffectWrapper({
    ctx,
    nodeKey: deviceConfig.nodeKey,
    label: deviceConfig.label,
    effectInputNode: delayNode,
    onParamUpdate: applyChorusParams,
    onDispose: cleanupChorusNodes,
  });
};
