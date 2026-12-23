import React from 'react';
import { useSelector, useDispatch } from 'react-redux';
import {
  enableLfoAutomation,
  toggleLfoAutomationEditor,
  disableLfoAutomation,
  resetLfoAutomation,
  updateLfoAutomationStep,
} from '../../store/slices/lfoAutomationSlice';
import {
  LFO_AUTOMATION_PARAM_KEYS,
  LFO_AUTOMATION_BUTTON_LABELS,
  LFO_AUTOMATION_RATE_FIELD_KEYS,
  LFO_AUTOMATION_DEFAULTS,
  LFO_AUTOMATION_LIMITS,
} from '../../constants/lfoAutomationConfig';
import { extractSeedValuesFromSettings } from '../../utils/math/lfoAutomationUtils';
import {
  getNoteSyncOptions,
  clampSyncNoteIndex,
  resolveSyncNoteLabel,
} from '../../audio/dsp/shared/lfoRateUtils';
import { dispatchAtomicParameterCommand } from '../../audio/bridge/envelope/synthParameterPipeline';

const isLanePresent = (lane) => Boolean(lane);
const isLaneEnabled = (lane) => Boolean(lane.enabled);
const isLaneDisabled = (lane) => !lane.enabled;
const isLaneEditorVisible = (lane) => Boolean(lane.enabled && lane.isEditing);
const isRateParam = (paramKey) => paramKey === LFO_AUTOMATION_PARAM_KEYS.RATE;

const resolvePrimaryButtonLabel = (lane) => {
  if (isLaneDisabled(lane)) {
    return LFO_AUTOMATION_BUTTON_LABELS.ON;
  }

  return isLaneEditorVisible(lane)
    ? LFO_AUTOMATION_BUTTON_LABELS.HIDE
    : LFO_AUTOMATION_BUTTON_LABELS.EDIT;
};

const formatStepValueLabel = (paramKey, isSync, stepCell) => {
  if (isRateParam(paramKey)) {
    if (isSync) {
      return resolveSyncNoteLabel(
        stepCell?.[LFO_AUTOMATION_RATE_FIELD_KEYS.SYNC_NOTE],
      );
    }

    const hzValue =
      stepCell?.[LFO_AUTOMATION_RATE_FIELD_KEYS.HZ] ??
      LFO_AUTOMATION_DEFAULTS.RATE_HZ;
    return `${hzValue.toFixed(LFO_AUTOMATION_LIMITS.RATE_DECIMALS)} Hz`;
  }

  const depthValue = stepCell ?? LFO_AUTOMATION_DEFAULTS.DEPTH;
  return `${Math.round(depthValue * LFO_AUTOMATION_LIMITS.PERCENT_MULTIPLIER)}%`;
};

const resolveStepSliderBounds = (paramKey, isSync, maxSyncIndex) => {
  if (isRateParam(paramKey)) {
    return {
      min: isSync
        ? LFO_AUTOMATION_LIMITS.SYNC_MIN_INDEX
        : LFO_AUTOMATION_LIMITS.RATE_MIN_HZ,
      max: isSync ? maxSyncIndex : LFO_AUTOMATION_LIMITS.RATE_MAX_HZ,
      step: isSync
        ? LFO_AUTOMATION_LIMITS.SYNC_STEP_INDEX
        : LFO_AUTOMATION_LIMITS.RATE_STEP_HZ,
    };
  }

  return {
    min: LFO_AUTOMATION_LIMITS.DEPTH_MIN,
    max: LFO_AUTOMATION_LIMITS.DEPTH_MAX,
    step: LFO_AUTOMATION_LIMITS.DEPTH_STEP,
  };
};

const resolveStepSliderValue = (paramKey, isSync, stepCell) => {
  if (isRateParam(paramKey)) {
    if (isSync) {
      return clampSyncNoteIndex(
        stepCell?.[LFO_AUTOMATION_RATE_FIELD_KEYS.SYNC_NOTE],
      );
    }

    return (
      stepCell?.[LFO_AUTOMATION_RATE_FIELD_KEYS.HZ] ??
      LFO_AUTOMATION_DEFAULTS.RATE_HZ
    );
  }

  return stepCell ?? LFO_AUTOMATION_DEFAULTS.DEPTH;
};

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

  if (!isLanePresent(lane)) return null;

  const noteOptions = getNoteSyncOptions();
  const maxSyncIndex = Math.max(
    LFO_AUTOMATION_LIMITS.SYNC_MIN_INDEX,
    noteOptions.length - LFO_AUTOMATION_LIMITS.LAST_INDEX_OFFSET,
  );
  const bounds = resolveStepSliderBounds(paramKey, isSync, maxSyncIndex);
  const rateFieldKey = isSync
    ? LFO_AUTOMATION_RATE_FIELD_KEYS.SYNC_NOTE
    : LFO_AUTOMATION_RATE_FIELD_KEYS.HZ;
  const primaryButtonLabel = resolvePrimaryButtonLabel(lane);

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
              {patternSteps.map((stepCell, stepIndex) => (
                <div key={stepIndex} className="lfo-automation-step-row">
                  <input
                    type="range"
                    min={bounds.min}
                    max={bounds.max}
                    step={bounds.step}
                    value={resolveStepSliderValue(paramKey, isSync, stepCell)}
                    onChange={(e) =>
                      handleStepChange(patternIndex, stepIndex, e.target.value)
                    }
                  />
                  <span>
                    {formatStepValueLabel(paramKey, isSync, stepCell)}
                  </span>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default LfoAutomationControl;
