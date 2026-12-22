import React from 'react';
import { useDispatch } from 'react-redux';
import { updateSynthParam } from '../../store/slices/soundSettingsSlice';
import {
  EFFECT_DEVICES,
  TEXT_PARAM_DICTIONARIES,
} from '../../constants/soundParamsConfig';
import {
  LFO_DEFAULT_SYNC_STATE,
  LFO_DEFAULT_SYNC_NOTE_INDEX,
} from '../../constants/audioEngineConfig';
import { synthEnginesRegistry } from '../../audio/timeline/sync/visualizerState';
import { dispatchAtomicParameterCommand } from '../../audio/bridge/envelope/synthParameterPipeline';
import {
  getNoteSyncOptions,
  clampSyncNoteIndex,
  resolveSyncNoteLabel,
} from '../../audio/dsp/shared/lfoRateUtils';

const FREQUENCY_TARGET_PARAM = 'frequency';
const DEFAULT_ENGINE_TYPE = 'monoSynth';
const DEFAULT_NUMERIC_FALLBACK = 0;
const DEFAULT_RANGE_MAX = 1;
const MAX_LFO_MODULATION_SPAN = 0.5;
const PERCENT_MULTIPLIER = 100;
const SYNC_SLIDER_MIN_INDEX = 0;
const SYNC_SLIDER_STEP_INDEX = 1;
const LAST_ITEM_OFFSET = 1;
const NUMERIC_DECIMAL_PLACES = 3;

const hasTextDictionary = (config) =>
  Boolean(config.isTextParam && config.dictionaryKey);

const hasBypassIndicatorConfig = (config) =>
  Boolean(config.isEffect && typeof config.bypassValue === 'number');

const isFrequencyEffectParam = (config) =>
  Boolean(config.isEffect && config.targetParam === FREQUENCY_TARGET_PARAM);

const hasDeviceRateSyncKeys = (device) =>
  Boolean(device?.syncKey && device?.syncNoteKey);

const isNumericValue = (value) => typeof value === 'number';

const resolveSyncableDevice = (config) => {
  if (!isFrequencyEffectParam(config)) return null;

  const matchedDevice = Object.values(EFFECT_DEVICES).find(
    (device) =>
      device.nodeKey === config.nodeKey && hasDeviceRateSyncKeys(device),
  );

  return matchedDevice ?? null;
};

const calculateLfoCorridorBounds = (config, sliderValue, lfoDepth) => {
  const min = config.min ?? DEFAULT_NUMERIC_FALLBACK;
  const max = config.max ?? DEFAULT_RANGE_MAX;
  const range = max - min;

  const currentPercent =
    range > DEFAULT_NUMERIC_FALLBACK
      ? (sliderValue - min) / range
      : DEFAULT_NUMERIC_FALLBACK;
  const currentSpan = Math.abs(lfoDepth) * MAX_LFO_MODULATION_SPAN;

  const leftBound = Math.max(
    DEFAULT_NUMERIC_FALLBACK,
    currentPercent - currentSpan,
  );
  const rightBound = Math.min(DEFAULT_RANGE_MAX, currentPercent + currentSpan);

  return {
    left: `${leftBound * PERCENT_MULTIPLIER}%`,
    width: `${(rightBound - leftBound) * PERCENT_MULTIPLIER}%`,
  };
};

export const AudioParamControl = ({
  synthName,
  paramName,
  config,
  initialValue,
  instrumentSettings,
}) => {
  const dispatch = useDispatch();

  const sliderValue =
    initialValue ?? config.defaultValue ?? DEFAULT_NUMERIC_FALLBACK;

  const targetDictionary = hasTextDictionary(config)
    ? TEXT_PARAM_DICTIONARIES[config.dictionaryKey]
    : null;

  const syncableDevice = resolveSyncableDevice(config);
  const supportsRateSync = Boolean(syncableDevice);
  const isRateSyncEnabled = supportsRateSync
    ? Boolean(
        instrumentSettings?.[syncableDevice.syncKey] ?? LFO_DEFAULT_SYNC_STATE,
      )
    : false;
  const currentSyncNoteIndex = supportsRateSync
    ? clampSyncNoteIndex(
        instrumentSettings?.[syncableDevice.syncNoteKey] ??
          LFO_DEFAULT_SYNC_NOTE_INDEX,
      )
    : LFO_DEFAULT_SYNC_NOTE_INDEX;
  const noteOptions = getNoteSyncOptions();
  const maxSyncIndex = Math.max(
    SYNC_SLIDER_MIN_INDEX,
    noteOptions.length - LAST_ITEM_OFFSET,
  );

  const hasBypassIndicator = hasBypassIndicatorConfig(config);
  const isEffectActive = hasBypassIndicator
    ? sliderValue !== config.bypassValue
    : false;

  const currentEngineType =
    instrumentSettings?.engineType || DEFAULT_ENGINE_TYPE;
  const isParamDisabled = config.supportedEngines
    ? !config.supportedEngines.includes(currentEngineType)
    : false;

  const isLfoActive = instrumentSettings?.lfoActive ?? false;
  const lfoTarget = instrumentSettings?.lfoTarget ?? '';
  const lfoDepth = instrumentSettings?.lfoDepth ?? DEFAULT_NUMERIC_FALLBACK;

  const isTargetOfCurrentLfo =
    isLfoActive &&
    lfoTarget === paramName &&
    !isParamDisabled &&
    !isRateSyncEnabled;

  const corridor = isTargetOfCurrentLfo
    ? calculateLfoCorridorBounds(config, sliderValue, lfoDepth)
    : { left: '0%', width: '0%' };

  const emitParamUpdate = (targetParamName, nextValue) => {
    dispatch(
      updateSynthParam({
        synthName,
        paramName: targetParamName,
        value: nextValue,
      }),
    );
    dispatchAtomicParameterCommand(
      synthName,
      targetParamName,
      nextValue,
      instrumentSettings,
    );
  };

  const handleChange = (e) => {
    if (isParamDisabled) return;
    const newValue = Number(e.target.value);

    if (isRateSyncEnabled) {
      emitParamUpdate(syncableDevice.syncNoteKey, newValue);
      return;
    }

    emitParamUpdate(paramName, newValue);

    if (targetDictionary) {
      const synthInstance = synthEnginesRegistry.current?.[synthName] ?? null;
      const fxNode = synthInstance?.[config.nodeKey] ?? null;
      const audioStringValue = targetDictionary.audioValues[newValue];

      if (fxNode && audioStringValue !== undefined) {
        fxNode.set({
          [config.targetParam]: audioStringValue,
        });
      }
    }
  };

  const formattedDisplayValue = isRateSyncEnabled
    ? resolveSyncNoteLabel(currentSyncNoteIndex)
    : targetDictionary
      ? (targetDictionary.options[sliderValue] ?? 'error')
      : isNumericValue(sliderValue)
        ? sliderValue.toFixed(NUMERIC_DECIMAL_PLACES)
        : '0.000';

  return (
    <div
      className="audio-param-control-row"
      style={{
        display: 'flex',
        alignItems: 'center',
        margin: '6px 0',
        gap: '8px',
        opacity: isParamDisabled ? 0.4 : 1,
        pointerEvents: isParamDisabled ? 'none' : 'auto',
      }}
    >
      {hasBypassIndicator && (
        <div
          className="bypass-status-lamp"
          style={{
            width: '8px',
            height: '8px',
            backgroundColor:
              isEffectActive && !isParamDisabled ? '#00ff00' : '#555555',
            boxShadow:
              isEffectActive && !isParamDisabled ? '0 0 6px #00ff00' : 'none',
            flexShrink: 0,
          }}
        />
      )}

      <label
        className="param-control-label"
        style={{
          display: 'inline-block',
          width: '150px',
          fontSize: '12px',
          marginLeft: hasBypassIndicator ? '0' : '16px',
          color: isParamDisabled ? '#777777' : 'inherit',
        }}
      >
        {config.label}:
      </label>

      {supportsRateSync && (
        <>
          <button
            type="button"
            disabled={!isRateSyncEnabled || isParamDisabled}
            onClick={() => emitParamUpdate(syncableDevice.syncKey, false)}
          >
            HZ
          </button>
          <button
            type="button"
            disabled={isRateSyncEnabled || isParamDisabled}
            onClick={() => emitParamUpdate(syncableDevice.syncKey, true)}
          >
            SYNC
          </button>
        </>
      )}

      <div
        className="param-slider-wrapper"
        style={{
          position: 'relative',
          display: 'inline-flex',
          alignItems: 'center',
          width: '150px',
          height: '20px',
        }}
      >
        <input
          type="range"
          min={isRateSyncEnabled ? SYNC_SLIDER_MIN_INDEX : config.min}
          max={isRateSyncEnabled ? maxSyncIndex : config.max}
          step={isRateSyncEnabled ? SYNC_SLIDER_STEP_INDEX : config.step}
          value={isRateSyncEnabled ? currentSyncNoteIndex : sliderValue}
          onChange={handleChange}
          disabled={isParamDisabled}
          style={{
            width: '100%',
            margin: 0,
            position: 'relative',
            zIndex: 1,
          }}
        />

        {isTargetOfCurrentLfo && (
          <div
            className="lfo-modulation-corridor"
            style={{
              position: 'absolute',
              height: '4px',
              backgroundColor: '#006600',
              pointerEvents: 'none',
              left: corridor.left,
              width: corridor.width,
              zIndex: 2,
            }}
          />
        )}
      </div>

      <span
        className="param-value-display"
        style={{
          marginLeft: '8px',
          fontFamily: 'monospace',
          color: isParamDisabled ? '#777777' : 'inherit',
        }}
      >
        {formattedDisplayValue}
      </span>
    </div>
  );
};

export default AudioParamControl;
