import {
  SIGNAL_MAX_AMPLITUDE,
  ZERO_AUDIO_AMPLITUDE,
  BYPASS_WET_VALUE,
  PARAM_SMOOTHING_RAMP_SEC,
} from '../../../constants/audioEngineConfig';
import { nativeRampTo } from './audioGraphUtils';

const isPresent = (target) => Boolean(target);
const isNumberValue = (val) => typeof val === 'number' && !Number.isNaN(val);
const isWetParamPresent = (params) => isNumberValue(params?.wet);
const hasCleanupCallback = (cleanupFn) => typeof cleanupFn === 'function';

export const clampNormalizedUnit = (value) =>
  Math.min(SIGNAL_MAX_AMPLITUDE, Math.max(ZERO_AUDIO_AMPLITUDE, value));

export const safelyDisconnectAudioNode = (node) => {
  if (!isPresent(node)) return;
  try {
    node.disconnect();
  } catch (e) {}
};

export const createDryWetEffectWrapper = ({
  ctx,
  nodeKey,
  label,
  effectInputNode,
  effectOutputNode = effectInputNode,
  onParamUpdate,
  onDispose,
}) => {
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

  inputNode.connect(effectInputNode);
  effectOutputNode.connect(wetGain);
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
      if (hasCleanupCallback(onDispose)) {
        onDispose();
      }
      safelyDisconnectAudioNode(inputNode);
      safelyDisconnectAudioNode(dryGain);
      safelyDisconnectAudioNode(effectInputNode);
      if (effectOutputNode !== effectInputNode) {
        safelyDisconnectAudioNode(effectOutputNode);
      }
      safelyDisconnectAudioNode(wetGain);
      safelyDisconnectAudioNode(outputNode);
    },
  };
};
