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
  SIGNAL_MAX_AMPLITUDE,
  FILTER_MIN_FREQUENCY_HZ,
  FILTER_MAX_FREQUENCY_HZ,
  SYNTH_DEFAULT_FILTER_Q_VALUE,
  WAVEFORM_SINE,
  WAVEFORM_SQUARE,
  WAVEFORM_SAWTOOTH,
  WAVEFORM_TRIANGLE,
} from '../../../constants/audioEngineConfig';
import { SOUND_PARAMS } from '../../../constants/soundParamsConfig';
import { resolveLfoTargetLockReason } from '../../../components/synthesis/lfoTargetCatalog';
import { mapLinearSliderToLogFrequency } from '../../../utils/math/audioMathUtils';
import { nativeRampTo } from './audioGraphUtils';
import { resolveEffectiveLfoRateHz } from './lfoRateUtils';

const CONTROL_RATE_INTERVAL_MS = 33;
const FULL_CYCLE_RADIANS = Math.PI * 2;
const UNIT_PHASE_SPAN = 1;
const HALF_CYCLE_PHASE = 0.5;
const TRIANGLE_SLOPE_SCALE = 2;
const BIPOLAR_RANGE_MULTIPLIER = 2;
const QUARTER_CYCLE_OFFSET = 0.25;

const ENVELOPE_FIELD_TARGETS = Object.freeze({
  attack: ['attack', 'attackTime'],
  decay: ['decay', 'decayTime'],
  sustain: ['sustain', 'sustainLevel'],
  release: ['release', 'releaseTime'],
  osc2Attack: ['osc2AttackTime'],
  osc2Decay: ['osc2DecayTime'],
  osc2Sustain: ['osc2SustainLevel'],
  osc2Release: ['osc2ReleaseTime'],
  synthGlide: ['portamentoTime'],
  osc1Octave: ['osc1Octave'],
  osc2Octave: ['osc2Octave'],
  oscMix: ['oscMix'],
  osc2Detune: ['osc2Detune'],
});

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
const isSecondaryDetuneTarget = (targetKey) => targetKey === 'osc2Detune';
const isNoiseLevelTarget = (targetKey) => targetKey === 'noiseLevel';
const isNoiseToneTarget = (targetKey) => targetKey === 'noiseTone';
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

  if (isSecondaryDetuneTarget(targetKey)) {
    return nodes?.nativeOsc2?.detune ?? null;
  }

  if (isNoiseLevelTarget(targetKey)) {
    return nodes?.noiseLevelGain?.gain ?? null;
  }

  if (isNoiseToneTarget(targetKey)) {
    return nodes?.noiseFilter?.frequency ?? null;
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

  if (
    isLowpassTarget(targetKey) ||
    isHighpassTarget(targetKey) ||
    isNoiseToneTarget(targetKey)
  ) {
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

  if (
    (isDetuneTarget(targetKey) || isSecondaryDetuneTarget(targetKey)) &&
    isDrumInstrument(rack?.instrument)
  ) {
    return rawAmplitude * DRUM_DETUNE_SCALE_MULTIPLIER;
  }

  return rawAmplitude;
};

const evaluateLfoWaveform = (waveform, timeSec, rateHz) => {
  const rawPhase = timeSec * rateHz;
  const cyclePhase =
    ((rawPhase % UNIT_PHASE_SPAN) + UNIT_PHASE_SPAN) % UNIT_PHASE_SPAN;

  if (waveform === WAVEFORM_SQUARE) {
    return cyclePhase < HALF_CYCLE_PHASE
      ? SIGNAL_MAX_AMPLITUDE
      : -SIGNAL_MAX_AMPLITUDE;
  }
  if (waveform === WAVEFORM_SAWTOOTH) {
    return cyclePhase * BIPOLAR_RANGE_MULTIPLIER - SIGNAL_MAX_AMPLITUDE;
  }
  if (waveform === WAVEFORM_TRIANGLE) {
    const shifted =
      (((cyclePhase + QUARTER_CYCLE_OFFSET) % UNIT_PHASE_SPAN) +
        UNIT_PHASE_SPAN) %
      UNIT_PHASE_SPAN;
    const ramp =
      shifted < HALF_CYCLE_PHASE
        ? shifted * TRIANGLE_SLOPE_SCALE
        : (UNIT_PHASE_SPAN - shifted) * TRIANGLE_SLOPE_SCALE;
    return ramp * BIPOLAR_RANGE_MULTIPLIER - SIGNAL_MAX_AMPLITUDE;
  }

  return Math.sin(cyclePhase * FULL_CYCLE_RADIANS);
};

const quantizeToParamStep = (rawValue, paramConfig) => {
  const min = paramConfig.min ?? ZERO_AUDIO_AMPLITUDE;
  const max = paramConfig.max ?? SIGNAL_MAX_AMPLITUDE;
  const clamped = Math.min(max, Math.max(min, rawValue));
  const step = paramConfig.step;

  if (typeof step !== 'number' || step <= ZERO_AUDIO_AMPLITUDE) {
    return clamped;
  }

  const snapped = min + Math.round((clamped - min) / step) * step;
  const bounded = Math.min(max, Math.max(min, snapped));
  return Number(bounded.toFixed(6));
};

const applyEnvelopeFieldsUpdate = (instrument, targetKey, value) => {
  const targetFields = ENVELOPE_FIELD_TARGETS[targetKey];
  const envelope = instrument?.envelope;
  if (!targetFields || !envelope) return;

  targetFields.forEach((fieldName) => {
    if (fieldName in envelope) {
      envelope[fieldName] = value;
    }
  });
};

const applyControlRateTargetValue = (rack, targetKey, value, settings) => {
  const paramConfig = SOUND_PARAMS[targetKey];
  if (!paramConfig) return;

  if (paramConfig.isEffect && paramConfig.nodeKey && paramConfig.targetParam) {
    const fxNode = rack?.[paramConfig.nodeKey];
    if (fxNode && typeof fxNode.set === 'function') {
      fxNode.set({ [paramConfig.targetParam]: value });
    }
    return;
  }

  const instrument = rack?.instrument;
  applyEnvelopeFieldsUpdate(instrument, targetKey, value);

  if (typeof instrument?.applyOscillatorParam === 'function') {
    instrument.applyOscillatorParam(targetKey, value, {
      ...settings,
      [targetKey]: value,
    });
  }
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
  let latestSettings = null;
  let controlTimerId = null;
  let lastControlTargetKey = null;
  let lastControlAppliedValue = null;
  const stopControlRateTimer = () => {
    if (controlTimerId !== null) {
      clearInterval(controlTimerId);
      controlTimerId = null;
    }
  };
  const restorePreviousControlTarget = (settingsSnapshot) => {
    if (!lastControlTargetKey || lastControlAppliedValue === null) {
      lastControlTargetKey = null;
      lastControlAppliedValue = null;
      return;
    }
    const prevKey = lastControlTargetKey;
    const prevConfig = SOUND_PARAMS[prevKey];
    const baseValue =
      settingsSnapshot?.[prevKey] ??
      prevConfig?.default ??
      ZERO_AUDIO_AMPLITUDE;
    lastControlTargetKey = null;
    lastControlAppliedValue = null;
    applyControlRateTargetValue(rack, prevKey, baseValue, settingsSnapshot);
  };
  const stepControlRateModulation = () => {
    if (!latestSettings) return;
    const targetKey = latestSettings.lfoTarget ?? LFO_DEFAULT_TARGET_PARAM;
    const paramConfig = SOUND_PARAMS[targetKey];
    if (!paramConfig) return;
    const min = paramConfig.min ?? ZERO_AUDIO_AMPLITUDE;
    const max = paramConfig.max ?? SIGNAL_MAX_AMPLITUDE;
    const baseValue = latestSettings[targetKey] ?? paramConfig.default ?? min;
    const depth = latestSettings.lfoDepth ?? LFO_DEFAULT_DEPTH_MULTIPLIER;
    const waveform = latestSettings.lfoWaveform ?? LFO_DEFAULT_WAVEFORM;
    const rateHz = resolveEffectiveLfoRateHz(latestSettings);
    const lfoSample = evaluateLfoWaveform(waveform, ctx.currentTime, rateHz);
    const swing = (max - min) * LFO_MODULATION_SPAN_RATIO * depth;
    const nextValue = quantizeToParamStep(
      baseValue + lfoSample * swing,
      paramConfig,
    );
    if (
      lastControlTargetKey === targetKey &&
      lastControlAppliedValue === nextValue
    ) {
      return;
    }
    lastControlTargetKey = targetKey;
    lastControlAppliedValue = nextValue;
    applyControlRateTargetValue(rack, targetKey, nextValue, latestSettings);
  };
  const reconnectTargetIfNeeded = (targetKey) => {
    const nextAudioParam = resolveDestinationAudioParam(rack, targetKey);
    if (
      !isTargetChanged(connectedTargetKey, targetKey) &&
      connectedAudioParam === nextAudioParam
    ) {
      return nextAudioParam;
    }
    safelyDisconnectAudioNode(lfoDepthGain);
    connectedTargetKey = targetKey;
    connectedAudioParam = nextAudioParam;
    if (isPresent(nextAudioParam)) {
      lfoDepthGain.connect(nextAudioParam);
    }
    return nextAudioParam;
  };
  return {
    applySettings(settings, scheduleTime = null) {
      if (!isPresent(settings)) return;
      latestSettings = settings;
      const isActive = settings.lfoActive ?? LFO_DEFAULT_ACTIVE_STATE;
      const effectiveRateHz = resolveEffectiveLfoRateHz(settings);
      const depth = settings.lfoDepth ?? LFO_DEFAULT_DEPTH_MULTIPLIER;
      const waveform = settings.lfoWaveform ?? LFO_DEFAULT_WAVEFORM;
      const targetKey = settings.lfoTarget ?? LFO_DEFAULT_TARGET_PARAM;
      const lockReason = resolveLfoTargetLockReason(
        targetKey,
        SOUND_PARAMS[targetKey],
        settings,
      );
      if (lfoOsc.type !== waveform) {
        lfoOsc.type = waveform;
      }
      nativeRampTo(
        lfoOsc.frequency,
        effectiveRateHz,
        PARAM_SMOOTHING_RAMP_SEC,
        scheduleTime,
      );
      const audioParam = reconnectTargetIfNeeded(targetKey);
      const isPausedOrOff =
        isLfoInactive(isActive, depth) || Boolean(lockReason);
      const targetGain =
        isPausedOrOff || !isPresent(audioParam)
          ? ZERO_AUDIO_AMPLITUDE
          : calculateModulationGain(rack, targetKey, settings, depth);
      nativeRampTo(
        lfoDepthGain.gain,
        targetGain,
        PARAM_SMOOTHING_RAMP_SEC,
        scheduleTime,
      );
      if (isPresent(audioParam) || isPausedOrOff) {
        stopControlRateTimer();
        restorePreviousControlTarget(settings);
        return;
      }
      if (lastControlTargetKey && lastControlTargetKey !== targetKey) {
        restorePreviousControlTarget(settings);
      }
      stepControlRateModulation();
      if (controlTimerId === null) {
        controlTimerId = setInterval(
          stepControlRateModulation,
          CONTROL_RATE_INTERVAL_MS,
        );
      }
    },
    dispose() {
      stopControlRateTimer();
      safelyDisconnectAudioNode(lfoDepthGain);
      safelyDisconnectAudioNode(lfoSmoother);
      safelyStopOscillatorNode(lfoOsc);
    },
  };
};
