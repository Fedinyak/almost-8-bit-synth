import React from 'react';
import { useDispatch } from 'react-redux';
import { updateSynthParam } from '../../store/slices/soundSettingsSlice';
import {
  synthEnginesRegistry,
  drumsEngineRegistry,
} from '../../audio/timeline/sync/visualizerState';
import { dispatchAtomicParameterCommand } from '../../audio/bridge/envelope/synthParameterPipeline';
import { buildAudioParamControlViewModel } from './audioParamControlModel';

const DISABLED_ROW_OPACITY = 0.4;
const ACTIVE_ROW_OPACITY = 1;
const BYPASS_LAMP_MARGIN_LEFT = '0';
const DEFAULT_LABEL_MARGIN_LEFT = '16px';
const ACTIVE_LAMP_COLOR = '#00ff00';
const INACTIVE_LAMP_COLOR = '#555555';
const DISABLED_LABEL_COLOR = '#777777';

const resolveFxNode = (synthName, nodeKey) => {
  const instrumentInstance =
    synthEnginesRegistry.current?.[synthName] ??
    drumsEngineRegistry.current?.[synthName] ??
    null;
  return instrumentInstance?.[nodeKey] ?? null;
};

const isDefinedValue = (value) => value !== undefined;
const isDirectDictionaryIndex = (value) =>
  value !== null && value !== undefined;
const isModeToggleBlocked = (model) => !model.modeToggle || model.isDisabled;

const applyDirectDictionaryParam = (
  synthName,
  config,
  dictionary,
  sliderIndex,
) => {
  const fxNode = resolveFxNode(synthName, config.nodeKey);
  const audioValue = dictionary?.audioValues?.[sliderIndex];

  if (fxNode && isDefinedValue(audioValue)) {
    fxNode.set({ [config.targetParam]: audioValue });
  }
};

export const AudioParamControl = ({
  synthName,
  paramName,
  config,
  initialValue,
  instrumentSettings,
}) => {
  const dispatch = useDispatch();
  const model = buildAudioParamControlViewModel({
    paramName,
    config,
    initialValue,
    instrumentSettings,
  });

  const emitParamUpdate = (
    targetParamName,
    nextValue,
    settingsSnapshot = instrumentSettings,
  ) => {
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
      settingsSnapshot,
    );
  };

  const handleModeToggle = (nextSync) => {
    if (isModeToggleBlocked(model)) return;

    const transition = model.modeToggle.buildTransition(nextSync);
    const mergedSettings = {
      ...(instrumentSettings || {}),
      [transition.modeParamKey]: transition.nextSync,
      [transition.convertedParamName]: transition.convertedValue,
    };

    emitParamUpdate(
      transition.convertedParamName,
      transition.convertedValue,
      mergedSettings,
    );
    emitParamUpdate(
      transition.modeParamKey,
      transition.nextSync,
      mergedSettings,
    );

    if (isDirectDictionaryIndex(transition.directDictionaryIndex)) {
      applyDirectDictionaryParam(
        synthName,
        config,
        model.targetDictionary,
        transition.directDictionaryIndex,
      );
    }
  };

  const handleBooleanToggle = (nextValue) => {
    if (model.isDisabled || model.booleanValue === nextValue) return;

    const mergedSettings = {
      ...(instrumentSettings || {}),
      [paramName]: nextValue,
    };
    emitParamUpdate(paramName, nextValue, mergedSettings);
  };

  const handleSliderChange = (event) => {
    if (model.isDisabled) return;

    const numericIndex = Number(event.target.value);
    const nextValue = model.slider.storesDictionaryAudioValue
      ? (model.targetDictionary?.audioValues?.[numericIndex] ?? numericIndex)
      : numericIndex;

    emitParamUpdate(model.slider.targetParamName, nextValue);

    if (model.slider.usesDictionaryDirectSet) {
      applyDirectDictionaryParam(
        synthName,
        config,
        model.targetDictionary,
        numericIndex,
      );
    }
  };

  const isLampLit = model.isEffectActive && !model.isDisabled;

  return (
    <div
      className="audio-param-control-row"
      style={{
        display: 'flex',
        alignItems: 'center',
        margin: '6px 0',
        gap: '8px',
        opacity: model.isDisabled ? DISABLED_ROW_OPACITY : ACTIVE_ROW_OPACITY,
        pointerEvents: model.isDisabled ? 'none' : 'auto',
      }}
    >
      {model.hasBypassIndicator && (
        <div
          className="bypass-status-lamp"
          style={{
            width: '8px',
            height: '8px',
            backgroundColor: isLampLit
              ? ACTIVE_LAMP_COLOR
              : INACTIVE_LAMP_COLOR,
            boxShadow: isLampLit ? `0 0 6px ${ACTIVE_LAMP_COLOR}` : 'none',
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
          marginLeft: model.hasBypassIndicator
            ? BYPASS_LAMP_MARGIN_LEFT
            : DEFAULT_LABEL_MARGIN_LEFT,
          color: model.isDisabled ? DISABLED_LABEL_COLOR : 'inherit',
        }}
      >
        {config.label}:
      </label>

      {model.isBoolean ? (
        <>
          <button
            type="button"
            disabled={model.booleanValue || model.isDisabled}
            onClick={() => handleBooleanToggle(true)}
          >
            ON
          </button>
          <button
            type="button"
            disabled={!model.booleanValue || model.isDisabled}
            onClick={() => handleBooleanToggle(false)}
          >
            OFF
          </button>
        </>
      ) : (
        <>
          {model.modeToggle && (
            <>
              <button
                type="button"
                disabled={!model.modeToggle.isSyncActive || model.isDisabled}
                onClick={() => handleModeToggle(false)}
              >
                {model.modeToggle.freeLabel}
              </button>
              <button
                type="button"
                disabled={model.modeToggle.isSyncActive || model.isDisabled}
                onClick={() => handleModeToggle(true)}
              >
                {model.modeToggle.syncLabel}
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
              min={model.slider.min}
              max={model.slider.max}
              step={model.slider.step}
              value={model.slider.value}
              onChange={handleSliderChange}
              disabled={model.isDisabled}
              style={{
                width: '100%',
                margin: 0,
                position: 'relative',
                zIndex: 1,
              }}
            />

            {model.isLfoTarget && (
              <div
                className="lfo-modulation-corridor"
                style={{
                  position: 'absolute',
                  height: '4px',
                  backgroundColor: '#006600',
                  pointerEvents: 'none',
                  left: model.corridor.left,
                  width: model.corridor.width,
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
              color: model.isDisabled ? DISABLED_LABEL_COLOR : 'inherit',
            }}
          >
            {model.slider.displayValue}
          </span>
        </>
      )}
    </div>
  );
};

export default AudioParamControl;
