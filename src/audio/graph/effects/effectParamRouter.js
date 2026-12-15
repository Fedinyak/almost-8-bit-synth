import { TEXT_PARAM_DICTIONARIES } from '../../../constants/soundParamsConfig';
import {
  buildCacheKey,
  paramConfigCache,
  wetParamCache,
} from './paramCacheBuilder';

export { applyEffectSettings } from '../../bridge/modulation/effectSettingsApplier';

const isNodeIdentifierMissing = (nodeKey) => !nodeKey;
const extractNodeIdentifier = (fxNode) => fxNode?.name || fxNode?.label;

export const findParamConfig = (fxNode, targetParam) => {
  const nodeKey = extractNodeIdentifier(fxNode);
  if (isNodeIdentifierMissing(nodeKey)) return null;

  const cacheKey = buildCacheKey(nodeKey, targetParam);
  return paramConfigCache[cacheKey] || null;
};

export const getDictionaryAudioValue = (config, textValue) =>
  TEXT_PARAM_DICTIONARIES[config?.dictionaryKey]?.audioValues?.[textValue];

export const findMainWetParamName = (nodeKey) => wetParamCache[nodeKey];
