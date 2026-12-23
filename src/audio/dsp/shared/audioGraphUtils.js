import {
  BYPASS_WET_VALUE,
  PARAM_SMOOTHING_RAMP_SEC,
  MINIMUM_AUDIO_CHAIN_NODES,
  AUDIO_CHAIN_LOOP_OFFSET,
  PARAM_EXPONENTIAL_TIME_CONSTANT_SEC,
} from '../../../constants/audioEngineConfig';
import { getNativeContext } from '../../context/nativeContext';

const isNodePresent = (node) => Boolean(node);
const isNodeMissing = (node) => !node;
const isNativeAudioParam = (param) => param !== null;
const isNumericScheduleTime = (value) => typeof value === 'number';

const hasSetValueAtTime = (candidate) =>
  Boolean(candidate && typeof candidate.setValueAtTime === 'function');

const hasConnectMethod = (node) =>
  Boolean(node && typeof node.connect === 'function');

const hasDestinationMethod = (node) =>
  Boolean(node && typeof node.toDestination === 'function');

const hasBatchSetter = (node) =>
  Boolean(node && typeof node.set === 'function');

const hasWetProperty = (node) => Boolean(node && node.wet !== undefined);

const isValidAudioChain = (nodes) =>
  Array.isArray(nodes) && nodes.length >= MINIMUM_AUDIO_CHAIN_NODES;

const hasPropertyValueChanged = (paramNode, targetValue) =>
  paramNode.value !== targetValue;

const extractNativeAudioParam = (paramNode) => {
  if (isNodeMissing(paramNode)) return null;

  const candidate = paramNode._param || paramNode.input || paramNode;
  return hasSetValueAtTime(candidate) ? candidate : null;
};

const resolveAnchorAudioTime = (now, scheduleTime) =>
  isNumericScheduleTime(scheduleTime) ? Math.max(now, scheduleTime) : now;

const scheduleExponentialRamp = (nativeParam, targetValue, anchorTime) => {
  nativeParam.cancelScheduledValues(anchorTime);
  nativeParam.setTargetAtTime(
    targetValue,
    anchorTime,
    PARAM_EXPONENTIAL_TIME_CONSTANT_SEC,
  );
};

const safelyMutatePrimitiveValue = (paramNode, targetValue) => {
  try {
    if (hasPropertyValueChanged(paramNode, targetValue)) {
      paramNode.value = targetValue;
    }
  } catch (error) {
    try {
      paramNode.value = targetValue;
    } catch (fallbackError) {
      paramNode = targetValue;
    }
  }
};

const linkAdjacentNodes = (nodes) => {
  const limit = nodes.length - AUDIO_CHAIN_LOOP_OFFSET;

  for (let i = 0; i < limit; i++) {
    if (hasConnectMethod(nodes[i])) {
      nodes[i].connect(nodes[i + 1]);
    }
  }
};

const routeToMainOutput = (lastNode) => {
  if (hasDestinationMethod(lastNode)) {
    lastNode.toDestination();
  }
};

export const connectAudioChain = (nodes) => {
  if (!isValidAudioChain(nodes)) return;

  linkAdjacentNodes(nodes);
  routeToMainOutput(nodes[nodes.length - AUDIO_CHAIN_LOOP_OFFSET]);
};

export const resetEffectMix = (node) => {
  if (hasBatchSetter(node)) {
    node.set({ wet: BYPASS_WET_VALUE });
    return;
  }

  if (hasWetProperty(node)) {
    node.wet = BYPASS_WET_VALUE;
  }
};

export const bypassAudioNode = (node) => {
  if (isNodePresent(node)) {
    node.bypassed = true;
  }
};

export const createSleeperNode = (EffectClass, constructorParams) => {
  const node = new EffectClass(constructorParams);
  resetEffectMix(node);
  bypassAudioNode(node);
  return node;
};

export const nativeRampTo = (
  paramNode,
  targetValue,
  duration = PARAM_SMOOTHING_RAMP_SEC,
  scheduleTime = null,
) => {
  if (isNodeMissing(paramNode)) return;

  const nativeParam = extractNativeAudioParam(paramNode);
  const now = getNativeContext().currentTime;
  const anchorTime = resolveAnchorAudioTime(now, scheduleTime);

  if (isNativeAudioParam(nativeParam)) {
    scheduleExponentialRamp(nativeParam, targetValue, anchorTime);
    return;
  }

  safelyMutatePrimitiveValue(paramNode, targetValue);
};
