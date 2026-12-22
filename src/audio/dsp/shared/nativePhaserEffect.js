import {
  EQUAL_TEMPERAMENT_RATIO_BASE,
  FILTER_MAX_FREQUENCY_HZ,
  FILTER_MIN_FREQUENCY_HZ,
  LFO_DEFAULT_WAVEFORM,
  PARAM_SMOOTHING_RAMP_SEC,
} from '../../../constants/audioEngineConfig';
import { nativeRampTo } from './audioGraphUtils';
import {
  createDryWetEffectWrapper,
  safelyDisconnectAudioNode,
} from './nativeEffectWrapper';
import { createEffectRateTracker } from './lfoRateUtils';

const ALLPASS_FILTER_TYPE = 'allpass';
const PHASER_STAGE_COUNT = 4;
const PHASER_STAGE_Q_VALUE = 1.0;
const DEFAULT_PHASER_FREQUENCY_HZ = 0.5;
const DEFAULT_PHASER_OCTAVES = 3;
const DEFAULT_PHASER_BASE_FREQUENCY_HZ = 350;
const MIN_PHASER_FREQUENCY_HZ = 0.05;
const HALF_SPAN_DIVISOR = 2;

const isFiniteNumber = (val) =>
  typeof val === 'number' && !Number.isNaN(val) && Number.isFinite(val);

const isOctavesParamPresent = (params) => isFiniteNumber(params?.octaves);
const isBaseFrequencyParamPresent = (params) =>
  isFiniteNumber(params?.baseFrequency);

const resolveSafeFrequencyHz = (frequencyHz) =>
  Math.max(MIN_PHASER_FREQUENCY_HZ, frequencyHz);

const clampSweepFrequencyHz = (frequencyHz) =>
  Math.min(
    FILTER_MAX_FREQUENCY_HZ,
    Math.max(FILTER_MIN_FREQUENCY_HZ, frequencyHz),
  );

const calculateSweepDepthHz = (baseFrequencyHz, octaves) => {
  const safeBase = clampSweepFrequencyHz(baseFrequencyHz);
  const peakFrequency = clampSweepFrequencyHz(
    safeBase * Math.pow(EQUAL_TEMPERAMENT_RATIO_BASE, Math.max(0, octaves)),
  );
  return (peakFrequency - safeBase) / HALF_SPAN_DIVISOR;
};

const createAllpassStageChain = (ctx, baseFrequencyHz) => {
  const stages = [];

  for (let i = 0; i < PHASER_STAGE_COUNT; i++) {
    const stageFilter = ctx.createBiquadFilter();
    stageFilter.type = ALLPASS_FILTER_TYPE;
    stageFilter.frequency.value = baseFrequencyHz;
    stageFilter.Q.value = PHASER_STAGE_Q_VALUE;
    stages.push(stageFilter);
  }

  for (let i = 0; i < stages.length - 1; i++) {
    stages[i].connect(stages[i + 1]);
  }

  return stages;
};

const safelyStopLfoOscillator = (oscNode) => {
  try {
    oscNode.stop();
  } catch (e) {}
  safelyDisconnectAudioNode(oscNode);
};

export const createNativePhaserDevice = (ctx, deviceConfig) => {
  const defaultParams = deviceConfig?.defaultParams ?? {};
  let currentBaseFrequencyHz = clampSweepFrequencyHz(
    defaultParams.baseFrequency ?? DEFAULT_PHASER_BASE_FREQUENCY_HZ,
  );
  let currentOctaves = defaultParams.octaves ?? DEFAULT_PHASER_OCTAVES;
  const defaultFrequencyHz = resolveSafeFrequencyHz(
    defaultParams.frequency ?? DEFAULT_PHASER_FREQUENCY_HZ,
  );
  const rateTracker = createEffectRateTracker(defaultFrequencyHz);

  const stages = createAllpassStageChain(ctx, currentBaseFrequencyHz);
  const firstStage = stages[0];
  const lastStage = stages[stages.length - 1];

  const lfoOscillator = ctx.createOscillator();
  lfoOscillator.type = LFO_DEFAULT_WAVEFORM;
  lfoOscillator.frequency.value = defaultFrequencyHz;

  const lfoDepthGain = ctx.createGain();
  lfoDepthGain.gain.value = calculateSweepDepthHz(
    currentBaseFrequencyHz,
    currentOctaves,
  );

  lfoOscillator.connect(lfoDepthGain);
  stages.forEach((stageFilter) => {
    lfoDepthGain.connect(stageFilter.frequency);
  });
  lfoOscillator.start(ctx.currentTime);

  const syncStageSweepRange = () => {
    stages.forEach((stageFilter) => {
      nativeRampTo(
        stageFilter.frequency,
        currentBaseFrequencyHz,
        PARAM_SMOOTHING_RAMP_SEC,
      );
    });
    nativeRampTo(
      lfoDepthGain.gain,
      calculateSweepDepthHz(currentBaseFrequencyHz, currentOctaves),
      PARAM_SMOOTHING_RAMP_SEC,
    );
  };

  const applyPhaserParams = (params) => {
    if (rateTracker.applyParams(params)) {
      nativeRampTo(
        lfoOscillator.frequency,
        resolveSafeFrequencyHz(rateTracker.resolveFrequencyHz()),
        PARAM_SMOOTHING_RAMP_SEC,
      );
    }

    const shouldUpdateSweep =
      isBaseFrequencyParamPresent(params) || isOctavesParamPresent(params);

    if (isBaseFrequencyParamPresent(params)) {
      currentBaseFrequencyHz = clampSweepFrequencyHz(params.baseFrequency);
    }

    if (isOctavesParamPresent(params)) {
      currentOctaves = params.octaves;
    }

    if (shouldUpdateSweep) {
      syncStageSweepRange();
    }
  };

  const cleanupPhaserNodes = () => {
    safelyStopLfoOscillator(lfoOscillator);
    safelyDisconnectAudioNode(lfoDepthGain);
    stages.forEach((stageFilter) => safelyDisconnectAudioNode(stageFilter));
  };

  return createDryWetEffectWrapper({
    ctx,
    nodeKey: deviceConfig.nodeKey,
    label: deviceConfig.label,
    effectInputNode: firstStage,
    effectOutputNode: lastStage,
    onParamUpdate: applyPhaserParams,
    onDispose: cleanupPhaserNodes,
  });
};
