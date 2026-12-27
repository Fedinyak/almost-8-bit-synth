import {
  PARAM_GROUP_ENVELOPE,
  PARAM_GROUP_OSC2,
  OSC2_ACTIVE_PARAM_KEY,
  OSC2_ENVELOPE_PARAM_KEYS,
} from '../../constants/audioEngineConfig';
import {
  SOUND_PARAMS,
  EFFECT_DEVICES,
} from '../../constants/soundParamsConfig';

const FILTER_GROUP_KEY = 'filter';
const EFFECT_SYNC_GROUP_KEY = 'effectSync';
const DEFAULT_ENGINE_TYPE = 'monoSynth';
const DELAY_TIME_PARAM_KEYS = Object.freeze(['delayTime', 'pingpongTime']);

const GROUP_LABELS = Object.freeze({
  OSC1: 'OSC 1',
  OSC2: 'OSC 2',
  FILTER: 'FILTER',
  FX: 'FX',
});

const LOCK_REASONS = Object.freeze({
  ENGINE: 'ENGINE',
  OSC2_OFF: 'OSC 2 OFF',
  ADSR_SYNCED: 'ADSR SYNCED',
  FX_OFF: 'FX OFF',
});

const EFFECT_DEVICE_BY_NODE_KEY = Object.freeze(
  Object.values(EFFECT_DEVICES).reduce((acc, device) => {
    if (device?.nodeKey && !acc[device.nodeKey]) {
      acc[device.nodeKey] = device;
    }
    return acc;
  }, {}),
);

const isBooleanParam = (config) => Boolean(config?.isBooleanParam);
const isTextParam = (config) => Boolean(config?.isTextParam);
const isEffectSyncParam = (config) => config?.group === EFFECT_SYNC_GROUP_KEY;
const isDelayTimeParam = (paramKey) => DELAY_TIME_PARAM_KEYS.includes(paramKey);
const hasNumericBounds = (config) =>
  typeof config?.min === 'number' && typeof config?.max === 'number';

export const isModulatableLfoParam = (paramKey, paramConfig) => {
  if (!paramKey || !paramConfig) return false;
  if (isBooleanParam(paramConfig) || isEffectSyncParam(paramConfig)) {
    return false;
  }
  if (isTextParam(paramConfig) && !isDelayTimeParam(paramKey)) {
    return false;
  }
  return hasNumericBounds(paramConfig);
};

const resolveTargetGroupLabel = (config) => {
  if (config.group === PARAM_GROUP_ENVELOPE) return GROUP_LABELS.OSC1;
  if (config.group === PARAM_GROUP_OSC2) return GROUP_LABELS.OSC2;
  if (config.group === FILTER_GROUP_KEY) return GROUP_LABELS.FILTER;
  return GROUP_LABELS.FX;
};

const resolveTargetDisplayLabel = (paramKey, config) => {
  const baseLabel = config.label || paramKey;

  if (config.group === PARAM_GROUP_ENVELOPE) {
    return `${GROUP_LABELS.OSC1} — ${baseLabel}`;
  }
  if (config.group === PARAM_GROUP_OSC2) {
    return `${GROUP_LABELS.OSC2} — ${baseLabel}`;
  }
  if (config.group === FILTER_GROUP_KEY) {
    return `${GROUP_LABELS.FILTER} — ${baseLabel}`;
  }

  const device = EFFECT_DEVICE_BY_NODE_KEY[config.nodeKey];
  const prefix =
    device?.label || config.group?.toUpperCase() || GROUP_LABELS.FX;
  return `${prefix} — ${baseLabel}`;
};

export const resolveLfoTargetLockReason = (
  paramKey,
  paramConfig,
  instrumentSettings,
) => {
  if (!paramConfig) return LOCK_REASONS.ENGINE;

  const engineType = instrumentSettings?.engineType || DEFAULT_ENGINE_TYPE;
  if (
    Array.isArray(paramConfig.supportedEngines) &&
    !paramConfig.supportedEngines.includes(engineType)
  ) {
    return LOCK_REASONS.ENGINE;
  }

  if (
    paramConfig.group === PARAM_GROUP_OSC2 &&
    paramKey !== OSC2_ACTIVE_PARAM_KEY &&
    !instrumentSettings?.osc2Active
  ) {
    return LOCK_REASONS.OSC2_OFF;
  }

  if (
    Boolean(instrumentSettings?.oscAdsrSync) &&
    OSC2_ENVELOPE_PARAM_KEYS.includes(paramKey)
  ) {
    return LOCK_REASONS.ADSR_SYNCED;
  }

  if (paramConfig.isEffect && paramConfig.nodeKey) {
    const device = EFFECT_DEVICE_BY_NODE_KEY[paramConfig.nodeKey];
    if (device?.activeKey && instrumentSettings?.[device.activeKey] === false) {
      return LOCK_REASONS.FX_OFF;
    }
  }

  return null;
};

export const buildGroupedLfoTargets = (instrumentSettings) => {
  const groupOrder = [
    GROUP_LABELS.OSC1,
    GROUP_LABELS.OSC2,
    GROUP_LABELS.FILTER,
    GROUP_LABELS.FX,
  ];
  const buckets = Object.fromEntries(groupOrder.map((label) => [label, []]));

  Object.entries(SOUND_PARAMS).forEach(([paramKey, paramConfig]) => {
    if (!isModulatableLfoParam(paramKey, paramConfig)) return;

    const groupLabel = resolveTargetGroupLabel(paramConfig);
    const lockReason = resolveLfoTargetLockReason(
      paramKey,
      paramConfig,
      instrumentSettings,
    );
    const baseLabel = resolveTargetDisplayLabel(paramKey, paramConfig);

    buckets[groupLabel].push({
      key: paramKey,
      label: lockReason ? `${baseLabel} (${lockReason})` : baseLabel,
      isDisabled: Boolean(lockReason),
      lockReason,
    });
  });

  return groupOrder
    .map((groupLabel) => ({
      groupLabel,
      options: buckets[groupLabel],
    }))
    .filter((group) => group.options.length > 0);
};
