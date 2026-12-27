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

const isPresent = (value) => Boolean(value);
const isBooleanParam = (config) => Boolean(config?.isBooleanParam);
const isTextParam = (config) => Boolean(config?.isTextParam);
const isEffectSyncParam = (config) => config?.group === EFFECT_SYNC_GROUP_KEY;
const isDelayTimeParam = (paramKey) => DELAY_TIME_PARAM_KEYS.includes(paramKey);
const isLockedTextParam = (paramKey, config) =>
  isTextParam(config) && !isDelayTimeParam(paramKey);
const hasNumericBounds = (config) =>
  typeof config?.min === 'number' && typeof config?.max === 'number';

const resolveInstrumentEngine = (instrumentSettings) =>
  instrumentSettings?.engineType || DEFAULT_ENGINE_TYPE;

const isUnsupportedEngine = (paramConfig, instrumentSettings) =>
  Array.isArray(paramConfig.supportedEngines) &&
  !paramConfig.supportedEngines.includes(
    resolveInstrumentEngine(instrumentSettings),
  );

const isLockedSecondaryControl = (paramKey, paramConfig, instrumentSettings) =>
  paramConfig.group === PARAM_GROUP_OSC2 &&
  paramKey !== OSC2_ACTIVE_PARAM_KEY &&
  !instrumentSettings?.osc2Active;

const isSyncedSecondaryEnvelope = (paramKey, instrumentSettings) =>
  Boolean(instrumentSettings?.oscAdsrSync) &&
  OSC2_ENVELOPE_PARAM_KEYS.includes(paramKey);

const resolveEffectDevice = (nodeKey) =>
  nodeKey ? EFFECT_DEVICE_BY_NODE_KEY[nodeKey] : null;

const isBypassedEffectParam = (paramConfig, instrumentSettings) => {
  if (!paramConfig.isEffect) return false;
  const device = resolveEffectDevice(paramConfig.nodeKey);
  return Boolean(
    device?.activeKey && instrumentSettings?.[device.activeKey] === false,
  );
};

export const isModulatableLfoParam = (paramKey, paramConfig) => {
  if (!isPresent(paramKey) || !isPresent(paramConfig)) return false;
  if (isBooleanParam(paramConfig) || isEffectSyncParam(paramConfig)) {
    return false;
  }
  if (isLockedTextParam(paramKey, paramConfig)) return false;
  return hasNumericBounds(paramConfig);
};

const GROUP_LABEL_BY_KEY = Object.freeze({
  [PARAM_GROUP_ENVELOPE]: GROUP_LABELS.OSC1,
  [PARAM_GROUP_OSC2]: GROUP_LABELS.OSC2,
  [FILTER_GROUP_KEY]: GROUP_LABELS.FILTER,
});

const resolveTargetGroupLabel = (config) =>
  GROUP_LABEL_BY_KEY[config.group] ?? GROUP_LABELS.FX;

const resolveEffectPrefix = (config) => {
  const device = resolveEffectDevice(config.nodeKey);
  return device?.label || config.group?.toUpperCase() || GROUP_LABELS.FX;
};

const resolveTargetDisplayLabel = (paramKey, config) => {
  const baseLabel = config.label || paramKey;
  const directGroupLabel = GROUP_LABEL_BY_KEY[config.group];
  const prefix = directGroupLabel ?? resolveEffectPrefix(config);

  return `${prefix} — ${baseLabel}`;
};

export const resolveLfoTargetLockReason = (
  paramKey,
  paramConfig,
  instrumentSettings,
) => {
  if (!isPresent(paramConfig)) return LOCK_REASONS.ENGINE;
  if (isUnsupportedEngine(paramConfig, instrumentSettings)) {
    return LOCK_REASONS.ENGINE;
  }
  if (isLockedSecondaryControl(paramKey, paramConfig, instrumentSettings)) {
    return LOCK_REASONS.OSC2_OFF;
  }
  if (isSyncedSecondaryEnvelope(paramKey, instrumentSettings)) {
    return LOCK_REASONS.ADSR_SYNCED;
  }
  if (isBypassedEffectParam(paramConfig, instrumentSettings)) {
    return LOCK_REASONS.FX_OFF;
  }

  return null;
};

const formatOptionLabel = (baseLabel, lockReason) =>
  isPresent(lockReason) ? `${baseLabel} (${lockReason})` : baseLabel;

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
      label: formatOptionLabel(baseLabel, lockReason),
      isDisabled: isPresent(lockReason),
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
