import React from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { updateSynthParam } from '../../store/slices/soundSettingsSlice';
import { convertLfoRateAutomationMode } from '../../store/slices/lfoAutomationSlice';
import { SOUND_PARAMS } from '../../constants/soundParamsConfig';
import {
  SUPPORTED_LFO_TARGETS,
  LFO_DEFAULT_ACTIVE_STATE,
  LFO_DEFAULT_RATE_HZ,
  LFO_DEFAULT_SYNC_STATE,
  LFO_DEFAULT_SYNC_NOTE_INDEX,
  LFO_DEFAULT_DEPTH_MULTIPLIER,
  LFO_DEFAULT_WAVEFORM,
  LFO_DEFAULT_TARGET_PARAM,
  LFO_PARAM_KEYS,
} from '../../constants/audioEngineConfig';
import { LFO_AUTOMATION_PARAM_KEYS } from '../../constants/lfoAutomationConfig';
import { dispatchAtomicParameterCommand } from '../../audio/bridge/envelope/synthParameterPipeline';
import {
  getNoteSyncOptions,
  clampSyncNoteIndex,
  resolveSyncNoteLabel,
  resolveEffectiveLfoRateHz,
  convertSyncNoteToRateHz,
  findNearestSyncNoteIndex,
} from '../../audio/dsp/shared/lfoRateUtils';
import { LfoOscilloscope } from '../visualizers/LfoOscilloscope';
import { LfoAutomationControl } from './LfoAutomationControl';

const RATE_SLIDER_MIN_HZ = 0.1;
const RATE_SLIDER_MAX_HZ = 20.0;
const RATE_SLIDER_STEP_HZ = 0.1;
const SYNC_SLIDER_MIN_INDEX = 0;
const SYNC_SLIDER_STEP_INDEX = 1;
const LAST_ITEM_OFFSET = 1;
const PERCENT_MULTIPLIER = 100;
const RATE_DECIMAL_PLACES = 1;

const isTargetAvailableForEngine = (paramKey, paramConfig, engineType) => {
  if (!SUPPORTED_LFO_TARGETS.includes(paramKey)) {
    return false;
  }

  if (
    paramConfig.supportedEngines &&
    !paramConfig.supportedEngines.includes(engineType)
  ) {
    return false;
  }

  return true;
};

export const LfoModulationPanel = ({ synthName }) => {
  const dispatch = useDispatch();

  const instrumentSettings = useSelector(
    (state) => state.soundSettings?.synths?.[synthName],
  );

  if (!instrumentSettings) return null;

  const isActive = instrumentSettings.lfoActive ?? LFO_DEFAULT_ACTIVE_STATE;
  const currentRate = instrumentSettings.lfoRate ?? LFO_DEFAULT_RATE_HZ;
  const isSync = instrumentSettings.lfoSync ?? LFO_DEFAULT_SYNC_STATE;
  const currentSyncNote = clampSyncNoteIndex(
    instrumentSettings.lfoSyncNote ?? LFO_DEFAULT_SYNC_NOTE_INDEX,
  );
  const currentDepth =
    instrumentSettings.lfoDepth ?? LFO_DEFAULT_DEPTH_MULTIPLIER;
  const currentWaveform =
    instrumentSettings.lfoWaveform ?? LFO_DEFAULT_WAVEFORM;
  const currentTarget =
    instrumentSettings.lfoTarget ?? LFO_DEFAULT_TARGET_PARAM;
  const currentEngineType = instrumentSettings.engineType || 'monoSynth';

  const noteOptions = getNoteSyncOptions();
  const maxSyncIndex = Math.max(
    SYNC_SLIDER_MIN_INDEX,
    noteOptions.length - LAST_ITEM_OFFSET,
  );
  const effectiveRateHz = resolveEffectiveLfoRateHz(instrumentSettings);
  const rateDisplayLabel = isSync
    ? resolveSyncNoteLabel(currentSyncNote)
    : `${currentRate.toFixed(RATE_DECIMAL_PLACES)} Hz`;

  const availableTargets = Object.entries(SOUND_PARAMS)
    .filter(([paramKey, paramConfig]) =>
      isTargetAvailableForEngine(paramKey, paramConfig, currentEngineType),
    )
    .map(([paramKey, paramConfig]) => ({
      key: paramKey,
      label: paramConfig.label || paramKey,
    }));

  const handleParamChange = (paramName, value) => {
    dispatch(updateSynthParam({ synthName, paramName, value }));
    dispatchAtomicParameterCommand(
      synthName,
      paramName,
      value,
      instrumentSettings,
    );
  };

  const handleRateModeSwitch = (nextSync) => {
    if (isSync === nextSync) return;

    const convertedParamName = nextSync
      ? LFO_PARAM_KEYS.SYNC_NOTE
      : LFO_PARAM_KEYS.RATE;
    const convertedValue = nextSync
      ? findNearestSyncNoteIndex(currentRate)
      : convertSyncNoteToRateHz(
          currentSyncNote,
          RATE_SLIDER_MIN_HZ,
          RATE_SLIDER_MAX_HZ,
          RATE_SLIDER_STEP_HZ,
        );

    const mergedSettings = {
      ...instrumentSettings,
      [LFO_PARAM_KEYS.SYNC]: nextSync,
      [convertedParamName]: convertedValue,
    };

    dispatch(
      updateSynthParam({
        synthName,
        paramName: convertedParamName,
        value: convertedValue,
      }),
    );
    dispatch(
      updateSynthParam({
        synthName,
        paramName: LFO_PARAM_KEYS.SYNC,
        value: nextSync,
      }),
    );
    dispatch(
      convertLfoRateAutomationMode({
        instrumentName: synthName,
        targetSync: nextSync,
      }),
    );
    dispatchAtomicParameterCommand(
      synthName,
      LFO_PARAM_KEYS.SYNC,
      nextSync,
      mergedSettings,
    );
  };

  return (
    <div className="lfo-modulator-panel">
      <div>
        <div>LFO VISUALIZER:</div>
        <LfoOscilloscope
          isActive={isActive}
          depth={currentDepth}
          waveform={currentWaveform}
          rate={effectiveRateHz}
        />
      </div>

      <div>
        <button
          type="button"
          disabled={isActive}
          onClick={() => handleParamChange(LFO_PARAM_KEYS.ACTIVE, true)}
        >
          ON
        </button>
        <button
          type="button"
          disabled={!isActive}
          onClick={() => handleParamChange(LFO_PARAM_KEYS.ACTIVE, false)}
        >
          OFF
        </button>
      </div>

      <div>
        <label>SHAPE:</label>
        <select
          value={currentWaveform}
          onChange={(e) =>
            handleParamChange(LFO_PARAM_KEYS.WAVEFORM, e.target.value)
          }
        >
          <option value="sine">SINE</option>
          <option value="square">SQUARE</option>
          <option value="sawtooth">SAW</option>
          <option value="triangle">TRI</option>
        </select>
      </div>

      <div>
        <label>RATE:</label>
        <button
          type="button"
          disabled={!isSync}
          onClick={() => handleRateModeSwitch(false)}
        >
          HZ
        </button>
        <button
          type="button"
          disabled={isSync}
          onClick={() => handleRateModeSwitch(true)}
        >
          SYNC
        </button>
        <input
          type="range"
          min={isSync ? SYNC_SLIDER_MIN_INDEX : RATE_SLIDER_MIN_HZ}
          max={isSync ? maxSyncIndex : RATE_SLIDER_MAX_HZ}
          step={isSync ? SYNC_SLIDER_STEP_INDEX : RATE_SLIDER_STEP_HZ}
          value={isSync ? currentSyncNote : currentRate}
          onChange={(e) =>
            handleParamChange(
              isSync ? LFO_PARAM_KEYS.SYNC_NOTE : LFO_PARAM_KEYS.RATE,
              Number(e.target.value),
            )
          }
        />
        <span>{rateDisplayLabel}</span>
        <LfoAutomationControl
          synthName={synthName}
          paramKey={LFO_AUTOMATION_PARAM_KEYS.RATE}
          isSync={isSync}
          instrumentSettings={instrumentSettings}
          restoreParamName={
            isSync ? LFO_PARAM_KEYS.SYNC_NOTE : LFO_PARAM_KEYS.RATE
          }
          restoreParamValue={isSync ? currentSyncNote : currentRate}
        />
      </div>

      <div>
        <label>DEPTH:</label>
        <input
          type="range"
          min="-1.0"
          max="1.0"
          step="0.05"
          value={currentDepth}
          onChange={(e) =>
            handleParamChange(LFO_PARAM_KEYS.DEPTH, Number(e.target.value))
          }
        />
        <span>{Math.round(currentDepth * PERCENT_MULTIPLIER)}%</span>
        <LfoAutomationControl
          synthName={synthName}
          paramKey={LFO_AUTOMATION_PARAM_KEYS.DEPTH}
          isSync={isSync}
          instrumentSettings={instrumentSettings}
          restoreParamName={LFO_PARAM_KEYS.DEPTH}
          restoreParamValue={currentDepth}
        />
      </div>

      <div>
        <label>TARGET:</label>
        <select
          value={currentTarget}
          onChange={(e) =>
            handleParamChange(LFO_PARAM_KEYS.TARGET, e.target.value)
          }
        >
          {availableTargets.map((target) => (
            <option key={target.key} value={target.key}>
              {target.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
};

export default LfoModulationPanel;
