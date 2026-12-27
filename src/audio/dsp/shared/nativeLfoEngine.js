import {
  LFO_DEFAULT_ACTIVE_STATE,
  LFO_DEFAULT_RATE_HZ,
  LFO_DEFAULT_DEPTH_MULTIPLIER,
  LFO_DEFAULT_WAVEFORM,
  LFO_DEFAULT_TARGET_PARAM,
  LFO_SMOOTHING_CUTOFF_HZ,
  FILTER_TYPE_LOWPASS,
  PARAM_SMOOTHING_RAMP_SEC,
  ZERO_AUDIO_AMPLITUDE,
} from '../../../constants/audioEngineConfig';
import { SOUND_PARAMS } from '../../../constants/soundParamsConfig';
import { resolveLfoTargetLockReason } from '../../../components/synthesis/lfoTargetCatalog';
import { nativeRampTo } from './audioGraphUtils';
import { resolveEffectiveLfoRateHz } from './lfoRateUtils';
import {
  isDelayTimeModulationTarget,
  calculateModulationGain,
  evaluateLfoWaveform,
  resolveDelayTargetStep,
  resolveStandardControlStep,
} from './lfoModulationMath';
import {
  isDrumRackInstrument,
  resolveDestinationAudioParam,
  applyControlRateTargetValue,
} from './lfoTargetBinding';

const CONTROL_RATE_INTERVAL_MS = 33;

const isPresent = (target) => Boolean(target);
const isMissing = (target) => target === null || target === undefined;
const isDifferentValue = (currentValue, nextValue) =>
  currentValue !== nextValue;
const isLfoInactive = (isActive, depth) =>
  !isActive || depth === ZERO_AUDIO_AMPLITUDE;
const isSameControlStep = (lastKey, nextKey, lastDedupKey, nextDedupKey) =>
  lastKey === nextKey && lastDedupKey === nextDedupKey;
const isSwitchingControlTarget = (lastKey, nextKey) =>
  Boolean(lastKey) && lastKey !== nextKey;

const resolveNextControlStep = (targetKey, paramConfig, settings, timeSec) => {
  const waveform = settings.lfoWaveform ?? LFO_DEFAULT_WAVEFORM;
  const rateHz = resolveEffectiveLfoRateHz(settings);
  const lfoSample = evaluateLfoWaveform(waveform, timeSec, rateHz);

  return isDelayTimeModulationTarget(targetKey)
    ? resolveDelayTargetStep(targetKey, paramConfig, settings, lfoSample)
    : resolveStandardControlStep(targetKey, paramConfig, settings, lfoSample);
};

const resolveRestoredControlPayload = (
  targetKey,
  paramConfig,
  settingsSnapshot,
) => {
  if (isDelayTimeModulationTarget(targetKey) && isPresent(paramConfig)) {
    const zeroSwingSettings = {
      ...settingsSnapshot,
      lfoDepth: ZERO_AUDIO_AMPLITUDE,
    };
    const baseStep = resolveDelayTargetStep(
      targetKey,
      paramConfig,
      zeroSwingSettings,
      ZERO_AUDIO_AMPLITUDE,
    );
    return baseStep ? baseStep.payload : null;
  }

  return (
    settingsSnapshot?.[targetKey] ??
    paramConfig?.default ??
    ZERO_AUDIO_AMPLITUDE
  );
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

const createLfoAudioNodes = (ctx) => {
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

  return { lfoOsc, lfoSmoother, lfoDepthGain };
};

export const createNativeLfoController = (ctx, rack) => {
  const { lfoOsc, lfoSmoother, lfoDepthGain } = createLfoAudioNodes(ctx);
  const isDrum = isDrumRackInstrument(rack);

  let connectedTargetKey = null;
  let connectedAudioParam = null;
  let latestSettings = null;
  let controlTimerId = null;
  let lastControlTargetKey = null;
  let lastControlDedupKey = null;

  const stopControlRateTimer = () => {
    if (!isMissing(controlTimerId)) {
      clearInterval(controlTimerId);
      controlTimerId = null;
    }
  };

  const resetControlTracking = () => {
    lastControlTargetKey = null;
    lastControlDedupKey = null;
  };

  const restorePreviousControlTarget = (settingsSnapshot) => {
    if (!isPresent(lastControlTargetKey) || isMissing(lastControlDedupKey)) {
      resetControlTracking();
      return;
    }

    const previousKey = lastControlTargetKey;
    const previousConfig = SOUND_PARAMS[previousKey];
    resetControlTracking();

    const restoredPayload = resolveRestoredControlPayload(
      previousKey,
      previousConfig,
      settingsSnapshot,
    );
    if (!isMissing(restoredPayload)) {
      applyControlRateTargetValue(
        rack,
        previousKey,
        restoredPayload,
        settingsSnapshot,
      );
    }
  };

  const stepControlRateModulation = () => {
    if (!isPresent(latestSettings)) return;

    const targetKey = latestSettings.lfoTarget ?? LFO_DEFAULT_TARGET_PARAM;
    const paramConfig = SOUND_PARAMS[targetKey];
    if (!isPresent(paramConfig)) return;

    const nextStep = resolveNextControlStep(
      targetKey,
      paramConfig,
      latestSettings,
      ctx.currentTime,
    );
    if (!isPresent(nextStep)) return;

    if (
      isSameControlStep(
        lastControlTargetKey,
        targetKey,
        lastControlDedupKey,
        nextStep.dedupKey,
      )
    ) {
      return;
    }

    lastControlTargetKey = targetKey;
    lastControlDedupKey = nextStep.dedupKey;
    applyControlRateTargetValue(
      rack,
      targetKey,
      nextStep.payload,
      latestSettings,
    );
  };

  const reconnectTargetIfNeeded = (targetKey) => {
    const nextAudioParam = resolveDestinationAudioParam(rack, targetKey);
    const isSameConnection =
      !isDifferentValue(connectedTargetKey, targetKey) &&
      connectedAudioParam === nextAudioParam;

    if (isSameConnection) {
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

      if (isDifferentValue(lfoOsc.type, waveform)) {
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
        isLfoInactive(isActive, depth) || isPresent(lockReason);
      const shouldSilenceAudioGain = isPausedOrOff || !isPresent(audioParam);

      const targetGain = shouldSilenceAudioGain
        ? ZERO_AUDIO_AMPLITUDE
        : calculateModulationGain({
            targetKey,
            settings,
            depthMultiplier: depth,
            isDrum,
          });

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

      if (isSwitchingControlTarget(lastControlTargetKey, targetKey)) {
        restorePreviousControlTarget(settings);
      }

      stepControlRateModulation();
      if (isMissing(controlTimerId)) {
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
