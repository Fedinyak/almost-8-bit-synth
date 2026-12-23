import {
  LFO_DEFAULT_ACTIVE_STATE,
  LFO_DEFAULT_RATE_HZ,
  LFO_DEFAULT_DEPTH_MULTIPLIER,
  LFO_DEFAULT_WAVEFORM,
  LFO_DEFAULT_TARGET_PARAM,
  LFO_MODULATION_SPAN_RATIO,
  LFO_VOLUME_MAX_GAIN_OFFSET,
  LFO_SMOOTHING_CUTOFF_HZ,
  LFO_MIN_SAFE_Q_FLOOR,
  FILTER_TYPE_LOWPASS,
  FILTER_Q_RESONANCE_MULTIPLIER,
  DRUM_DETUNE_SCALE_MULTIPLIER,
  PARAM_SMOOTHING_RAMP_SEC,
  ZERO_AUDIO_AMPLITUDE,
  FILTER_MIN_FREQUENCY_HZ,
  FILTER_MAX_FREQUENCY_HZ,
  SYNTH_DEFAULT_FILTER_Q_VALUE,
} from '../../../constants/audioEngineConfig';
import { SOUND_PARAMS } from '../../../constants/soundParamsConfig';
import { mapLinearSliderToLogFrequency } from '../../../utils/math/audioMathUtils';
import { nativeRampTo } from './audioGraphUtils';
import { resolveEffectiveLfoRateHz } from './lfoRateUtils';

const isPresent = (target) => Boolean(target);

const isTargetChanged = (currentTarget, nextTarget) =>
  currentTarget !== nextTarget;

const isLfoInactive = (isActive, depth) =>
  !isActive || depth === ZERO_AUDIO_AMPLITUDE;

const isNegativeMultiplier = (multiplier) => multiplier < ZERO_AUDIO_AMPLITUDE;

const isLowpassTarget = (targetKey) => targetKey === 'filterLowpassCutoff';
const isHighpassTarget = (targetKey) => targetKey === 'filterHighpassCutoff';
const isFilterQTarget = (targetKey) => targetKey === 'filterQ';
const isFilterEnvOctavesTarget = (targetKey) =>
  targetKey === 'filterEnvOctaves';
const isDetuneTarget = (targetKey) => targetKey === 'detune';
const isPanTarget = (targetKey) => targetKey === 'pan';
const isVolumeTarget = (targetKey) => targetKey === 'volume';

const isDrumInstrument = (instrument) =>
  Boolean(instrument && typeof instrument.drumName === 'string');

const hasModulationNodesGetter = (instrument) =>
  typeof instrument?.getModulationNodes === 'function';

const resolveModulationNodes = (rack) => {
  const instrument = rack?.instrument;
  return hasModulationNodesGetter(instrument)
    ? instrument.getModulationNodes()
    : null;
};

const resolveDestinationAudioParam = (rack, targetKey) => {
  const nodes = resolveModulationNodes(rack);

  if (isPanTarget(targetKey)) {
    return rack?.panner?.pan ?? null;
  }

  if (isVolumeTarget(targetKey)) {
    return rack?.output?.gain ?? null;
  }

  if (isLowpassTarget(targetKey)) {
    return nodes?.nativeBiquad?.frequency ?? null;
  }

  if (isHighpassTarget(targetKey)) {
    return nodes?.nativeHighpassBiquad?.frequency ?? null;
  }

  if (isFilterQTarget(targetKey)) {
    return nodes?.nativeBiquad?.Q ?? null;
  }

  if (isFilterEnvOctavesTarget(targetKey)) {
    return nodes?.filterEnvModParam ?? null;
  }

  if (isDetuneTarget(targetKey)) {
    return nodes?.nativeOsc?.detune ?? null;
  }

  return null;
};

const calculateLogFilterModulationDepth = (
  targetKey,
  settings,
  depthMultiplier,
) => {
  const paramConfig = SOUND_PARAMS[targetKey];
  const minSlider = paramConfig?.min ?? FILTER_MIN_FREQUENCY_HZ;
  const maxSlider = paramConfig?.max ?? FILTER_MAX_FREQUENCY_HZ;
  const sliderSpan = maxSlider - minSlider;

  const baseSliderValue =
    settings?.[targetKey] ?? paramConfig?.default ?? minSlider;
  const halfSwing =
    sliderSpan * LFO_MODULATION_SPAN_RATIO * Math.abs(depthMultiplier);

  const upperSlider = Math.min(maxSlider, baseSliderValue + halfSwing);
  const lowerSlider = Math.max(minSlider, baseSliderValue - halfSwing);

  const baseHz = mapLinearSliderToLogFrequency(baseSliderValue);
  const upperHz = mapLinearSliderToLogFrequency(upperSlider);
  const lowerHz = mapLinearSliderToLogFrequency(lowerSlider);
  const rawHalfHzSwing = (upperHz - lowerHz) * LFO_MODULATION_SPAN_RATIO;
  const maxDownwardHeadroomHz = Math.max(
    ZERO_AUDIO_AMPLITUDE,
    baseHz - FILTER_MIN_FREQUENCY_HZ,
  );
  const safeHzSwing = Math.min(rawHalfHzSwing, maxDownwardHeadroomHz);

  return isNegativeMultiplier(depthMultiplier) ? -safeHzSwing : safeHzSwing;
};

const calculateSafeFilterQModulation = (settings, depthMultiplier) => {
  const paramConfig = SOUND_PARAMS.filterQ;
  const baseQSlider =
    settings?.filterQ ?? paramConfig?.default ?? SYNTH_DEFAULT_FILTER_Q_VALUE;
  const activeScaledQ = baseQSlider * FILTER_Q_RESONANCE_MULTIPLIER;

  const fullRange =
    (paramConfig?.max ?? FILTER_MIN_FREQUENCY_HZ) -
    (paramConfig?.min ?? LFO_MIN_SAFE_Q_FLOOR);
  const requestedSwing =
    fullRange *
    LFO_MODULATION_SPAN_RATIO *
    Math.abs(depthMultiplier) *
    FILTER_Q_RESONANCE_MULTIPLIER;

  const maxSafeSwing = Math.max(
    ZERO_AUDIO_AMPLITUDE,
    activeScaledQ - LFO_MIN_SAFE_Q_FLOOR,
  );
  const clampedSwing = Math.min(requestedSwing, maxSafeSwing);

  return isNegativeMultiplier(depthMultiplier) ? -clampedSwing : clampedSwing;
};

const calculateModulationGain = (
  rack,
  targetKey,
  settings,
  depthMultiplier,
) => {
  const paramConfig = SOUND_PARAMS[targetKey];
  if (!isPresent(paramConfig)) return ZERO_AUDIO_AMPLITUDE;

  if (isLowpassTarget(targetKey) || isHighpassTarget(targetKey)) {
    return calculateLogFilterModulationDepth(
      targetKey,
      settings,
      depthMultiplier,
    );
  }

  if (isFilterQTarget(targetKey)) {
    return calculateSafeFilterQModulation(settings, depthMultiplier);
  }

  if (isVolumeTarget(targetKey)) {
    return LFO_VOLUME_MAX_GAIN_OFFSET * depthMultiplier;
  }

  const fullRange =
    (paramConfig.max ?? ZERO_AUDIO_AMPLITUDE) -
    (paramConfig.min ?? ZERO_AUDIO_AMPLITUDE);
  const rawAmplitude = fullRange * LFO_MODULATION_SPAN_RATIO * depthMultiplier;

  if (isDetuneTarget(targetKey) && isDrumInstrument(rack?.instrument)) {
    return rawAmplitude * DRUM_DETUNE_SCALE_MULTIPLIER;
  }

  return rawAmplitude;
};

const safelyDisconnectAudioNode = (node) => {
  try {
    node.disconnect();
  } catch (e) {}
};

const safelyStopOscillatorNode = (oscNode) => {
  try {
    oscNode.stop();
    oscNode.disconnect();
  } catch (e) {}
};

export const createNativeLfoController = (ctx, rack) => {
  const lfoOsc = ctx.createOscillator();
  lfoOsc.type = LFO_DEFAULT_WAVEFORM;
  lfoOsc.frequency.value = LFO_DEFAULT_RATE_HZ;

  const lfoSmoother = ctx.createBiquadFilter();
  lfoSmoother.type = FILTER_TYPE_LOWPASS;
  lfoSmoother.frequency.value = LFO_SMOOTHING_CUTOFF_HZ;

  const lfoDepthGain = ctx.createGain();
  lfoDepthGain.gain.value = ZERO_AUDIO_AMPLITUDE;

  lfoOsc.connect(lfoSmoother);
  lfoSmoother.connect(lfoDepthGain);
  lfoOsc.start(ctx.currentTime);

  let connectedTargetKey = null;
  let connectedAudioParam = null;

  const reconnectTargetIfNeeded = (targetKey) => {
    const nextAudioParam = resolveDestinationAudioParam(rack, targetKey);

    if (
      !isTargetChanged(connectedTargetKey, targetKey) &&
      connectedAudioParam === nextAudioParam
    ) {
      return;
    }

    safelyDisconnectAudioNode(lfoDepthGain);
    connectedTargetKey = targetKey;
    connectedAudioParam = nextAudioParam;

    if (isPresent(nextAudioParam)) {
      lfoDepthGain.connect(nextAudioParam);
    }
  };

  return {
    applySettings(settings, scheduleTime = null) {
      if (!isPresent(settings)) return;

      const isActive = settings.lfoActive ?? LFO_DEFAULT_ACTIVE_STATE;
      const effectiveRateHz = resolveEffectiveLfoRateHz(settings);
      const depth = settings.lfoDepth ?? LFO_DEFAULT_DEPTH_MULTIPLIER;
      const waveform = settings.lfoWaveform ?? LFO_DEFAULT_WAVEFORM;
      const targetKey = settings.lfoTarget ?? LFO_DEFAULT_TARGET_PARAM;

      if (lfoOsc.type !== waveform) {
        lfoOsc.type = waveform;
      }

      nativeRampTo(
        lfoOsc.frequency,
        effectiveRateHz,
        PARAM_SMOOTHING_RAMP_SEC,
        scheduleTime,
      );
      reconnectTargetIfNeeded(targetKey);

      const targetGain = isLfoInactive(isActive, depth)
        ? ZERO_AUDIO_AMPLITUDE
        : calculateModulationGain(rack, targetKey, settings, depth);

      nativeRampTo(
        lfoDepthGain.gain,
        targetGain,
        PARAM_SMOOTHING_RAMP_SEC,
        scheduleTime,
      );
    },

    dispose() {
      safelyDisconnectAudioNode(lfoDepthGain);
      safelyDisconnectAudioNode(lfoSmoother);
      safelyStopOscillatorNode(lfoOsc);
    },
  };
};
