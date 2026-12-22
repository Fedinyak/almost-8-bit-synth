import {
  SIGNAL_MAX_AMPLITUDE,
  ZERO_AUDIO_AMPLITUDE,
  BYPASS_WET_VALUE,
  PARAM_SMOOTHING_RAMP_SEC,
} from '../../../constants/audioEngineConfig';
import { nativeRampTo } from './audioGraphUtils';

const MILLISECONDS_PER_SECOND = 1000;
const DISCONNECT_SAFETY_MARGIN_MS = 20;
const BYPASS_DISCONNECT_DELAY_MS =
  Math.ceil(PARAM_SMOOTHING_RAMP_SEC * MILLISECONDS_PER_SECOND) +
  DISCONNECT_SAFETY_MARGIN_MS;

const isPresent = (target) => Boolean(target);
const isNumberValue = (val) => typeof val === 'number' && !Number.isNaN(val);
const isWetParamPresent = (params) => isNumberValue(params?.wet);
const hasCleanupCallback = (cleanupFn) => typeof cleanupFn === 'function';
const hasActiveTimer = (timerId) => timerId !== null;
const isDifferentOutputNode = (effectInputNode, effectOutputNode) =>
  effectOutputNode !== effectInputNode;

export const clampNormalizedUnit = (value) =>
  Math.min(SIGNAL_MAX_AMPLITUDE, Math.max(ZERO_AUDIO_AMPLITUDE, value));

export const safelyDisconnectAudioNode = (node) => {
  if (!isPresent(node)) return;
  try {
    node.disconnect();
  } catch (e) {}
};

const safelyDisconnectEdge = (sourceNode, targetNode) => {
  if (!isPresent(sourceNode) || !isPresent(targetNode)) return;
  try {
    sourceNode.disconnect(targetNode);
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
  let isWetBranchConnected = false;
  let pendingDisconnectTimerId = null;

  dryGain.gain.value = SIGNAL_MAX_AMPLITUDE;
  wetGain.gain.value = ZERO_AUDIO_AMPLITUDE;

  inputNode.connect(dryGain);
  dryGain.connect(outputNode);
  wetGain.connect(outputNode);

  const cancelPendingDisconnect = () => {
    if (!hasActiveTimer(pendingDisconnectTimerId)) return;
    clearTimeout(pendingDisconnectTimerId);
    pendingDisconnectTimerId = null;
  };

  const connectWetBranch = () => {
    cancelPendingDisconnect();
    if (isWetBranchConnected) return;

    inputNode.connect(effectInputNode);
    effectOutputNode.connect(wetGain);
    isWetBranchConnected = true;
  };

  const disconnectWetBranchImmediately = () => {
    cancelPendingDisconnect();
    if (!isWetBranchConnected) return;

    safelyDisconnectEdge(inputNode, effectInputNode);
    safelyDisconnectEdge(effectOutputNode, wetGain);
    isWetBranchConnected = false;
  };

  const scheduleWetBranchDisconnect = () => {
    cancelPendingDisconnect();
    if (!isWetBranchConnected) return;

    pendingDisconnectTimerId = setTimeout(() => {
      pendingDisconnectTimerId = null;
      if (isBypassed) {
        disconnectWetBranchImmediately();
      }
    }, BYPASS_DISCONNECT_DELAY_MS);
  };

  const syncDryWetMix = () => {
    if (isBypassed) {
      nativeRampTo(wetGain.gain, BYPASS_WET_VALUE, PARAM_SMOOTHING_RAMP_SEC);
      nativeRampTo(
        dryGain.gain,
        SIGNAL_MAX_AMPLITUDE,
        PARAM_SMOOTHING_RAMP_SEC,
      );
      scheduleWetBranchDisconnect();
      return;
    }

    connectWetBranch();
    const effectiveDry = SIGNAL_MAX_AMPLITUDE - currentWet;
    nativeRampTo(wetGain.gain, currentWet, PARAM_SMOOTHING_RAMP_SEC);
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
      disconnectWetBranchImmediately();
      if (hasCleanupCallback(onDispose)) {
        onDispose();
      }
      safelyDisconnectAudioNode(inputNode);
      safelyDisconnectAudioNode(dryGain);
      safelyDisconnectAudioNode(effectInputNode);
      if (isDifferentOutputNode(effectInputNode, effectOutputNode)) {
        safelyDisconnectAudioNode(effectOutputNode);
      }
      safelyDisconnectAudioNode(wetGain);
      safelyDisconnectAudioNode(outputNode);
    },
  };
};
