import { EFFECT_DEVICES } from '../../constants/soundParamsConfig';
import {
  getNoteSyncOptions,
  convertSyncNoteToRateHz,
  findNearestSyncNoteIndex,
} from '../../audio/dsp/shared/lfoRateUtils';
import {
  convertDelayNotationToFreeSeconds,
  findNearestDelayNoteIndex,
} from '../../audio/dsp/shared/delayTimeUtils';

const FREQUENCY_TARGET_PARAM = 'frequency';
const DELAY_TIME_TARGET_PARAM = 'delayTime';
const MODE_LABEL_HZ = 'HZ';
const MODE_LABEL_SEC = 'SEC';
const MODE_LABEL_SYNC = 'SYNC';
const SYNC_SLIDER_MIN_INDEX = 0;
const LAST_ITEM_OFFSET = 1;

const isFrequencyEffectParam = (config) =>
  Boolean(config.isEffect && config.targetParam === FREQUENCY_TARGET_PARAM);

const isDelayTimeEffectParam = (config) =>
  Boolean(config.isEffect && config.targetParam === DELAY_TIME_TARGET_PARAM);

const hasDeviceRateSyncKeys = (device) =>
  Boolean(device?.syncKey && device?.syncNoteKey);

const hasDeviceTimeSyncKeys = (device) =>
  Boolean(device?.timeSyncKey && device?.freeTimeKey);

const findDeviceByPredicate = (config, predicate) => {
  const devices = Object.values(EFFECT_DEVICES);
  return (
    devices.find(
      (device) => device.nodeKey === config.nodeKey && predicate(device),
    ) ?? null
  );
};

export const resolveRateSyncDevice = (config) =>
  isFrequencyEffectParam(config)
    ? findDeviceByPredicate(config, hasDeviceRateSyncKeys)
    : null;

export const resolveTimeSyncDevice = (config) =>
  isDelayTimeEffectParam(config)
    ? findDeviceByPredicate(config, hasDeviceTimeSyncKeys)
    : null;

export const resolveMaxSyncNoteIndex = () => {
  const options = getNoteSyncOptions();
  return Math.max(SYNC_SLIDER_MIN_INDEX, options.length - LAST_ITEM_OFFSET);
};

const buildRateModeTransition = ({
  paramName,
  config,
  rateDevice,
  sliderValue,
  syncNoteIndex,
  nextSync,
}) => {
  const convertedParamName = nextSync ? rateDevice.syncNoteKey : paramName;
  const convertedValue = nextSync
    ? findNearestSyncNoteIndex(sliderValue)
    : convertSyncNoteToRateHz(
        syncNoteIndex,
        config.min,
        config.max,
        config.step,
      );

  return {
    modeParamKey: rateDevice.syncKey,
    nextSync,
    convertedParamName,
    convertedValue,
    directDictionaryIndex: null,
  };
};

const buildTimeModeTransition = ({
  paramName,
  timeDevice,
  targetDictionary,
  sliderValue,
  freeDelaySec,
  nextSync,
}) => {
  const audioValues = targetDictionary?.audioValues ?? [];

  if (nextSync) {
    const nearestIndex = findNearestDelayNoteIndex(freeDelaySec, audioValues);
    return {
      modeParamKey: timeDevice.timeSyncKey,
      nextSync,
      convertedParamName: paramName,
      convertedValue: nearestIndex,
      directDictionaryIndex: nearestIndex,
    };
  }

  const currentNotation = audioValues[sliderValue];
  const convertedSeconds = convertDelayNotationToFreeSeconds(currentNotation);

  return {
    modeParamKey: timeDevice.timeSyncKey,
    nextSync,
    convertedParamName: timeDevice.freeTimeKey,
    convertedValue: convertedSeconds,
    directDictionaryIndex: null,
  };
};

export const resolveModeToggle = ({
  paramName,
  config,
  rateDevice,
  timeDevice,
  targetDictionary,
  sliderValue,
  syncNoteIndex,
  freeDelaySec,
  isRateSync,
  isTimeSync,
}) => {
  if (rateDevice) {
    return {
      paramKey: rateDevice.syncKey,
      freeLabel: MODE_LABEL_HZ,
      syncLabel: MODE_LABEL_SYNC,
      isSyncActive: isRateSync,
      buildTransition: (nextSync) =>
        buildRateModeTransition({
          paramName,
          config,
          rateDevice,
          sliderValue,
          syncNoteIndex,
          nextSync,
        }),
    };
  }

  if (timeDevice) {
    return {
      paramKey: timeDevice.timeSyncKey,
      freeLabel: MODE_LABEL_SEC,
      syncLabel: MODE_LABEL_SYNC,
      isSyncActive: isTimeSync,
      buildTransition: (nextSync) =>
        buildTimeModeTransition({
          paramName,
          timeDevice,
          targetDictionary,
          sliderValue,
          freeDelaySec,
          nextSync,
        }),
    };
  }

  return null;
};
