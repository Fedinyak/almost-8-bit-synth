import {
  dbToLinearGain,
  extractNativeAudioContext,
  ensureAudioContextIsActive,
} from '../../../utils/math/audioMathUtils';
import { defineProxyValueProperty } from '../../../utils/system/audioFacadeMetaprogramming';
import {
  DRUM_ABSOLUTE_MIN_RAMP_TIME_SEC,
  AUDIO_DEFAULT_VOLUME,
  AUDIO_DEFAULT_DETUNE,
  AUDIO_DEFAULT_CUTOFF,
  AUDIO_DEFAULT_HIGHPASS_CUTOFF,
  SYNTH_DEFAULT_FILTER_Q_VALUE,
  ZERO_AUDIO_AMPLITUDE,
} from '../../../constants/audioEngineConfig';

export {
  ZERO_AUDIO_AMPLITUDE,
  dbToLinearGain,
  extractNativeAudioContext,
  ensureAudioContextIsActive,
};

const VOLUME_PROXY_PROPERTY_KEY = 'volume';
const VOLUME_GETTER_METHOD_NAME = 'getVolume';
const VOLUME_SETTER_METHOD_NAME = 'setVolume';
const DRUM_DECAY_KNEE_GAIN_RATIO = 0.35;

export const isValidVolumeNumber = (val) =>
  typeof val === 'number' && !Number.isNaN(val);

export const isValidDetuneNumber = (val) =>
  typeof val === 'number' && !Number.isNaN(val);

export const isValidCutoffNumber = (val) =>
  typeof val === 'number' && !Number.isNaN(val) && val > ZERO_AUDIO_AMPLITUDE;

export const isValidFilterQNumber = (val) =>
  typeof val === 'number' && !Number.isNaN(val);

export const isNodeMissing = (node) => !node;

const isFutureContextTime = (requestedTime, now) =>
  typeof requestedTime === 'number' && requestedTime >= now;

const hasConnectMethod = (node) =>
  Boolean(node && typeof node.connect === 'function');

const hasTwoStageDecayKnee = (decayDuration, totalDuration, attack) =>
  typeof decayDuration === 'number' &&
  decayDuration > ZERO_AUDIO_AMPLITUDE &&
  attack + decayDuration < totalDuration;

const resolveNativeAudioDestination = (toneNode) => {
  const target = toneNode.input || toneNode;
  return target._gainNode || target._node || target.input || target;
};

const resolveInitialVolume = (presetConfig) =>
  isValidVolumeNumber(presetConfig?.volume)
    ? presetConfig.volume
    : AUDIO_DEFAULT_VOLUME;

const resolveInitialDetune = (presetConfig) =>
  isValidDetuneNumber(presetConfig?.detune)
    ? presetConfig.detune
    : AUDIO_DEFAULT_DETUNE;

const resolveInitialCutoff = (presetConfig) =>
  isValidCutoffNumber(presetConfig?.filterLowpassCutoff)
    ? presetConfig.filterLowpassCutoff
    : AUDIO_DEFAULT_CUTOFF;

const resolveInitialHighpassCutoff = (presetConfig) =>
  isValidCutoffNumber(presetConfig?.filterHighpassCutoff)
    ? presetConfig.filterHighpassCutoff
    : AUDIO_DEFAULT_HIGHPASS_CUTOFF;

const resolveInitialFilterQ = (presetConfig) =>
  isValidFilterQNumber(presetConfig?.filterQ)
    ? presetConfig.filterQ
    : SYNTH_DEFAULT_FILTER_Q_VALUE;

export const createInitialDrumState = (presetConfig) => ({
  volumeValue: resolveInitialVolume(presetConfig),
  detuneValue: resolveInitialDetune(presetConfig),
  filterCutoffValue: resolveInitialCutoff(presetConfig),
  filterHighpassCutoffValue: resolveInitialHighpassCutoff(presetConfig),
  filterQValue: resolveInitialFilterQ(presetConfig),
  lastGainParam: null,
  isInitialized: false,
  isConnectedToHardware: false,
  ctx: null,
  nativeBiquad: null,
  nativeHighpassBiquad: null,
  outputNode: null,
});

export const safelyCancelGainRamp = (lastGainParam, ctxTime) => {
  if (isNodeMissing(lastGainParam)) return;
  try {
    lastGainParam.cancelScheduledValues(ctxTime);
    lastGainParam.setValueAtTime(lastGainParam.value, ctxTime);
    lastGainParam.linearRampToValueAtTime(
      ZERO_AUDIO_AMPLITUDE,
      ctxTime + DRUM_ABSOLUTE_MIN_RAMP_TIME_SEC,
    );
  } catch (err) {}
};

export const routeAudioNodes = (outputNode, toneNode) => {
  const nativeDestination = resolveNativeAudioDestination(toneNode);

  try {
    outputNode.connect(nativeDestination);
  } catch (e) {
    if (hasConnectMethod(toneNode)) {
      try {
        outputNode.connect(toneNode);
      } catch (err) {}
    }
  }
};

export const applyVolumePropertyCompatibility = (adapter) => {
  defineProxyValueProperty(
    adapter,
    VOLUME_PROXY_PROPERTY_KEY,
    adapter,
    VOLUME_GETTER_METHOD_NAME,
    VOLUME_SETTER_METHOD_NAME,
  );
};

const clampPlaybackTimeToCurrentContext = (now, requestedTime) =>
  isFutureContextTime(requestedTime, now) ? requestedTime : now;

export const calculateTimelineTimes = (ctx, requestedTime, attack, decay) => {
  const now = ctx.currentTime;
  const ctxTime = clampPlaybackTimeToCurrentContext(now, requestedTime);
  const totalDrumDuration = attack + decay;

  return { ctxTime, totalDrumDuration };
};

const assembleGainSignalChain = (drumGain, targetInputNode) => {
  drumGain.connect(targetInputNode);
};

export const createDrumSignalChain = (
  ctx,
  targetInputNode,
  lastGainParam,
  ctxTime,
) => {
  safelyCancelGainRamp(lastGainParam, ctxTime);

  const drumGain = ctx.createGain();
  assembleGainSignalChain(drumGain, targetInputNode);

  return drumGain;
};

export const applyGainEnvelope = (
  gainParam,
  ctxTime,
  attack,
  totalDuration,
  targetGain,
  decayDuration = null,
) => {
  gainParam.setValueAtTime(ZERO_AUDIO_AMPLITUDE, ctxTime);
  gainParam.linearRampToValueAtTime(targetGain, ctxTime + attack);

  if (hasTwoStageDecayKnee(decayDuration, totalDuration, attack)) {
    gainParam.linearRampToValueAtTime(
      targetGain * DRUM_DECAY_KNEE_GAIN_RATIO,
      ctxTime + attack + decayDuration,
    );
  }

  gainParam.linearRampToValueAtTime(
    ZERO_AUDIO_AMPLITUDE,
    ctxTime + totalDuration,
  );
};

export const isDrumReadyForPlayback = (isInitialized, ctx) =>
  Boolean(isInitialized && ctx);

export const shouldUpdateActiveAudioHardware = (state) =>
  Boolean(state.isInitialized && state.outputNode && state.ctx);

export const isAudioEngineContextMissing = (state) => !state.isInitialized;

export const canDisconnectFromHardware = (state) =>
  Boolean(state.isConnectedToHardware && state.outputNode);
