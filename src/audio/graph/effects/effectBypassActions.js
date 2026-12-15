import { SOUND_PARAMS } from '../../../constants/soundParamsConfig';
import { applyEffectSettings } from './effectParamRouter';
import { isPropertyDifferent, updateNodeProperty } from '../nodes/nodePropertyUtils';

const DEFAULT_PARAM_VALUE = 0;
const BYPASS_PROPERTY_KEY = 'bypassed';
const SUPPORTED_PARAM_TYPES = new Set(['number', 'string']);

const EFFECT_PARAMS_LIST = Object.entries(SOUND_PARAMS).filter(
  ([_, paramConfig]) => paramConfig.isEffect && paramConfig.nodeKey,
);

const hasEffectNode = (fxNode) => Boolean(fxNode);
const isSupportedParamValue = (value) =>
  SUPPORTED_PARAM_TYPES.has(typeof value);
const isBypassStateUnchanged = (shouldBypass, isCurrentlyBypassed) =>
  !isPropertyDifferent(shouldBypass, isCurrentlyBypassed);

const formatBypassTransitionMessage = (label, synthName, shouldBypass) =>
  shouldBypass
    ? `[⚡ BYPASS ON]: Эффект "${label}" для ${synthName} усыплен. ЦП отдыхает.`
    : `[🔊 BYPASS OFF]: Эффект "${label}" для ${synthName} проснулся.`;

const resolveLiveParamValue = (settings, paramName, paramConfig) =>
  settings[paramName] ?? paramConfig.default ?? DEFAULT_PARAM_VALUE;

export const logBypassTransition = (
  label,
  synthName,
  shouldBypass,
  isCurrentlyBypassed,
) => {
  if (isBypassStateUnchanged(shouldBypass, isCurrentlyBypassed)) return;

  console.log(formatBypassTransitionMessage(label, synthName, shouldBypass));
};

export const toggleNodeBypass = (fxNode, shouldBypass, label, synthName) => {
  logBypassTransition(label, synthName, shouldBypass, fxNode.bypassed);
  updateNodeProperty(fxNode, BYPASS_PROPERTY_KEY, shouldBypass);
};

export const applyDynamicBypass = (synthName, synthInstance, settings) => {
  for (const [paramName, paramConfig] of EFFECT_PARAMS_LIST) {
    const fxNode = synthInstance[paramConfig.nodeKey];
    const liveValue = resolveLiveParamValue(settings, paramName, paramConfig);

    if (hasEffectNode(fxNode) && isSupportedParamValue(liveValue)) {
      applyEffectSettings(fxNode, liveValue, paramConfig, synthName, settings);
    }
  }
};
