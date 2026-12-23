import React from 'react';
import { useSelector, useDispatch } from 'react-redux';
import {
  enableLfoAutomation,
  toggleLfoAutomationEditor,
  disableLfoAutomation,
  resetLfoAutomation,
  updateLfoAutomationStep,
} from '../../store/slices/lfoAutomationSlice';
import { LFO_AUTOMATION_BUTTON_LABELS } from '../../constants/lfoAutomationConfig';
import { extractSeedValuesFromSettings } from '../../utils/math/lfoAutomationUtils';
import { getNoteSyncOptions } from '../../audio/dsp/shared/lfoRateUtils';
import { dispatchAtomicParameterCommand } from '../../audio/bridge/envelope/synthParameterPipeline';
import {
  isLaneDisabled,
  isLaneEnabled,
  isLaneEditorVisible,
  resolveActiveStepCoordinates,
  isAutomationStepActive,
  resolvePrimaryButtonLabel,
  resolveRateFieldKey,
  resolveMaxSyncIndex,
  resolveStepSliderBounds,
  resolveStepSliderValue,
  formatStepValueLabel,
} from './lfoAutomationControlModel';

const ACTIVE_STEP_ROW_STYLE = {
  backgroundColor: 'rgba(255, 214, 102, 0.28)',
  borderRadius: '4px',
};

const isLanePresent = (lane) => Boolean(lane);

export const LfoAutomationControl = ({
  synthName,
  paramKey,
  isSync,
  instrumentSettings,
  restoreParamName,
  restoreParamValue,
}) => {
  const dispatch = useDispatch();
  const lane = useSelector(
    (state) => state.lfoAutomation?.instruments?.[synthName]?.[paramKey],
  );
  const playState = useSelector((state) => state.player?.sequencerPlayState);
  const currentPlayPatternIndex = useSelector(
    (state) => state.player?.currentPlayPatternIndex,
  );
  const currentStep = useSelector((state) => state.player?.currentStep);

  if (!isLanePresent(lane)) return null;

  const maxSyncIndex = resolveMaxSyncIndex(getNoteSyncOptions());
  const bounds = resolveStepSliderBounds(paramKey, isSync, maxSyncIndex);
  const rateFieldKey = resolveRateFieldKey(isSync);
  const primaryButtonLabel = resolvePrimaryButtonLabel(lane);
  const activeCoordinates = resolveActiveStepCoordinates({
    playState,
    currentPlayPatternIndex,
    currentStep,
  });

  const handlePrimaryClick = () => {
    if (isLaneDisabled(lane)) {
      dispatch(
        enableLfoAutomation({
          instrumentName: synthName,
          paramKey,
          seedValues: extractSeedValuesFromSettings(instrumentSettings),
        }),
      );
      return;
    }

    dispatch(
      toggleLfoAutomationEditor({
        instrumentName: synthName,
        paramKey,
      }),
    );
  };

  const handleDisableClick = () => {
    dispatch(
      disableLfoAutomation({
        instrumentName: synthName,
        paramKey,
      }),
    );
    dispatchAtomicParameterCommand(
      synthName,
      restoreParamName,
      restoreParamValue,
      instrumentSettings,
    );
  };

  const handleResetClick = () => {
    dispatch(
      resetLfoAutomation({
        instrumentName: synthName,
        paramKey,
        seedValues: extractSeedValuesFromSettings(instrumentSettings),
      }),
    );
  };

  const handleStepChange = (patternIndex, stepIndex, rawValue) => {
    dispatch(
      updateLfoAutomationStep({
        instrumentName: synthName,
        paramKey,
        patternIndex,
        stepIndex,
        value: Number(rawValue),
        rateFieldKey,
      }),
    );
  };

  return (
    <div className="lfo-automation-control">
      <div className="lfo-automation-actions">
        <button type="button" onClick={handlePrimaryClick}>
          {primaryButtonLabel}
        </button>
        <button
          type="button"
          disabled={isLaneDisabled(lane)}
          onClick={handleDisableClick}
        >
          {LFO_AUTOMATION_BUTTON_LABELS.OFF}
        </button>
        {isLaneEnabled(lane) && (
          <button type="button" onClick={handleResetClick}>
            {LFO_AUTOMATION_BUTTON_LABELS.RESET}
          </button>
        )}
      </div>

      {isLaneEditorVisible(lane) && (
        <div
          className="lfo-automation-columns"
          style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}
        >
          {lane.patterns.map((patternSteps, patternIndex) => (
            <div
              key={patternIndex}
              className="lfo-automation-pattern-column"
              style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}
            >
              <span>P{patternIndex + 1}</span>
              {patternSteps.map((stepCell, stepIndex) => {
                const isActiveStep = isAutomationStepActive(
                  activeCoordinates,
                  patternIndex,
                  stepIndex,
                );

                return (
                  <div
                    key={stepIndex}
                    className={`lfo-automation-step-row${isActiveStep ? ' is-active' : ''}`}
                    style={isActiveStep ? ACTIVE_STEP_ROW_STYLE : undefined}
                  >
                    <input
                      type="range"
                      min={bounds.min}
                      max={bounds.max}
                      step={bounds.step}
                      value={resolveStepSliderValue(paramKey, isSync, stepCell)}
                      onChange={(e) =>
                        handleStepChange(
                          patternIndex,
                          stepIndex,
                          e.target.value,
                        )
                      }
                    />
                    <span>
                      {formatStepValueLabel(paramKey, isSync, stepCell)}
                    </span>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default LfoAutomationControl;
