import { WET_PARAM_KEY } from '../../../constants/audioEngineConfig';
import { SOUND_PARAMS } from '../../../constants/soundParamsConfig';

const hasHardwareNodeKey = (config) => Boolean(config && config.nodeKey);
const hasCustomLabel = (config) => Boolean(config && config.label);
const isWetEffectParam = (config) =>
  Boolean(config && config.isEffect && config.targetParam === WET_PARAM_KEY);

export const buildCacheKey = (nodeKey, targetParam) =>
  `${nodeKey}_${targetParam}`;

const buildParamCaches = (soundParams) =>
  Object.entries(soundParams).reduce(
    (acc, [paramName, config]) => {
      if (hasHardwareNodeKey(config)) {
        const primaryKey = buildCacheKey(config.nodeKey, config.targetParam);
        acc.paramConfigCache[primaryKey] = config;

        if (hasCustomLabel(config)) {
          const alternativeKey = buildCacheKey(
            config.label,
            config.targetParam,
          );
          acc.paramConfigCache[alternativeKey] = config;
        }
      }

      if (isWetEffectParam(config)) {
        acc.wetParamCache[config.nodeKey] = paramName;
      }

      return acc;
    },
    { paramConfigCache: {}, wetParamCache: {} },
  );

export const { paramConfigCache, wetParamCache } =
  buildParamCaches(SOUND_PARAMS);
