import {
  WET_PARAM_KEY,
  EFFECT_STARTED_STATE,
} from '../../../constants/audioEngineConfig';
import { nativeRampTo } from '../../dsp/shared/audioGraphUtils';
import {
  findParamConfig,
  getDictionaryAudioValue,
} from '../../graph/effects/effectParamRouter';

export {
  logBypassTransition,
  toggleNodeBypass,
  applyDynamicBypass,
} from '../../graph/effects/effectBypassActions';

const isMissing = (target) => !target;
const isWetParam = (param) => param === WET_PARAM_KEY;
const isPropertyDifferent = (current, target) => current !== target;
const hasBatchParamSetter = (fxNode) => typeof fxNode?.set === 'function';
const isTextParamConfig = (config) =>
  config?.isTextParam && config.dictionaryKey;

const isNodeStopped = (node) =>
  node &&
  typeof node.start === 'function' &&
  node.state !== EFFECT_STARTED_STATE;

const isAudioParamNode = (node) =>
  node &&
  (node._param ||
    node.input ||
    typeof node.cancelScheduledValues === 'function');

const updateNodeProperty = (node, key, targetValue) => {
  if (node && isPropertyDifferent(node[key], targetValue)) {
    node[key] = targetValue;
  }
};

const ensureEffectIsStarted = (fxNode) => {
  if (isNodeStopped(fxNode)) {
    try {
      fxNode.start();
    } catch (error) {}
  }
};

const updateWetParameter = (fxNode, value) => {
  if (hasBatchParamSetter(fxNode)) {
    fxNode.set({ [WET_PARAM_KEY]: value });
    return;
  }
  if (fxNode[WET_PARAM_KEY] && isAudioParamNode(fxNode[WET_PARAM_KEY])) {
    nativeRampTo(fxNode[WET_PARAM_KEY], value);
    return;
  }
  updateNodeProperty(fxNode, WET_PARAM_KEY, value);
};

const applyTextParamValue = (fxNode, targetParam, finalValue) => {
  if (hasBatchParamSetter(fxNode)) {
    fxNode.set({ [targetParam]: finalValue });
    return;
  }
  updateNodeProperty(fxNode, targetParam, finalValue);
};

export const updateEffectParam = (fxNode, targetParam, value) => {
  if (isMissing(fxNode) || !targetParam) return;

  if (isWetParam(targetParam)) {
    updateWetParameter(fxNode, value);
    return;
  }

  ensureEffectIsStarted(fxNode);

  const paramConfig = findParamConfig(fxNode, targetParam);
  const finalValue = value;

  if (isTextParamConfig(paramConfig)) {
    const textAudioValue = getDictionaryAudioValue(paramConfig, value);
    if (textAudioValue !== undefined) {
      applyTextParamValue(fxNode, targetParam, textAudioValue);
      return;
    }
  }

  const paramNode = fxNode[targetParam];
  if (paramNode === undefined) {
    if (hasBatchParamSetter(fxNode)) {
      fxNode.set({ [targetParam]: finalValue });
    }
    return;
  }

  if (isAudioParamNode(paramNode)) {
    nativeRampTo(paramNode, finalValue);
    return;
  }

  updateNodeProperty(fxNode, targetParam, finalValue);
};
