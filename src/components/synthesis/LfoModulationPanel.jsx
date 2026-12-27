import React from 'react';
import { LFO_PARAM_KEYS } from '../../constants/audioEngineConfig';
import {
  LFO_AUTOMATION_PARAM_KEYS,
  LFO_AUTOMATION_LIMITS,
} from '../../constants/lfoAutomationConfig';
import { useLfoPanelControls } from '../../hooks/useLfoPanelControls';
import { LfoOscilloscope } from '../visualizers/LfoOscilloscope';
import { LfoAutomationControl } from './LfoAutomationControl';

const WAVEFORM_OPTIONS = [
  { value: 'sine', label: 'SINE' },
  { value: 'square', label: 'SQUARE' },
  { value: 'sawtooth', label: 'SAW' },
  { value: 'triangle', label: 'TRI' },
];

export const LfoModulationPanel = ({ synthName }) => {
  const panel = useLfoPanelControls(synthName);
  if (!panel) return null;

  const rateMin = panel.isSync
    ? LFO_AUTOMATION_LIMITS.SYNC_MIN_INDEX
    : LFO_AUTOMATION_LIMITS.RATE_MIN_HZ;
  const rateMax = panel.isSync
    ? panel.maxSyncIndex
    : LFO_AUTOMATION_LIMITS.RATE_MAX_HZ;
  const rateStep = panel.isSync
    ? LFO_AUTOMATION_LIMITS.SYNC_STEP_INDEX
    : LFO_AUTOMATION_LIMITS.RATE_STEP_HZ;
  const depthPercent = Math.round(
    panel.shownDepth * LFO_AUTOMATION_LIMITS.PERCENT_MULTIPLIER,
  );

  return (
    <div className="lfo-modulator-panel">
      <div>
        <div>LFO VISUALIZER:</div>
        <LfoOscilloscope
          isActive={panel.isActive}
          depth={panel.shownDepth}
          waveform={panel.currentWaveform}
          rate={panel.effectiveRateHz}
        />
      </div>

      <div>
        <button
          type="button"
          disabled={panel.isActive}
          onClick={() => panel.handleParamChange(LFO_PARAM_KEYS.ACTIVE, true)}
        >
          ON
        </button>
        <button
          type="button"
          disabled={!panel.isActive}
          onClick={() => panel.handleParamChange(LFO_PARAM_KEYS.ACTIVE, false)}
        >
          OFF
        </button>
      </div>

      <div>
        <label>SHAPE:</label>
        <select
          value={panel.currentWaveform}
          onChange={(e) =>
            panel.handleParamChange(LFO_PARAM_KEYS.WAVEFORM, e.target.value)
          }
        >
          {WAVEFORM_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label>RATE:</label>
        <button
          type="button"
          disabled={!panel.isSync}
          onClick={() => panel.handleRateModeSwitch(false)}
        >
          HZ
        </button>
        <button
          type="button"
          disabled={panel.isSync}
          onClick={() => panel.handleRateModeSwitch(true)}
        >
          SYNC
        </button>
        <input
          type="range"
          min={rateMin}
          max={rateMax}
          step={rateStep}
          value={panel.activeRateValue}
          onPointerDown={() =>
            panel.handleSliderHoldStart(
              LFO_AUTOMATION_PARAM_KEYS.RATE,
              panel.activeRateParamKey,
              panel.activeRateValue,
              panel.isRateAutomated,
            )
          }
          onChange={(e) =>
            panel.handleAutomatedSliderInput(
              LFO_AUTOMATION_PARAM_KEYS.RATE,
              panel.activeRateParamKey,
              Number(e.target.value),
              panel.isRateAutomated,
            )
          }
        />
        <span>{panel.rateDisplayLabel}</span>
        <LfoAutomationControl
          synthName={synthName}
          paramKey={LFO_AUTOMATION_PARAM_KEYS.RATE}
          isSync={panel.isSync}
          instrumentSettings={panel.instrumentSettings}
          restoreParamName={panel.activeRateParamKey}
          restoreParamValue={
            panel.isSync ? panel.currentSyncNote : panel.currentRate
          }
        />
      </div>

      <div>
        <label>DEPTH:</label>
        <input
          type="range"
          min={LFO_AUTOMATION_LIMITS.DEPTH_MIN}
          max={LFO_AUTOMATION_LIMITS.DEPTH_MAX}
          step={LFO_AUTOMATION_LIMITS.DEPTH_STEP}
          value={panel.shownDepth}
          onPointerDown={() =>
            panel.handleSliderHoldStart(
              LFO_AUTOMATION_PARAM_KEYS.DEPTH,
              LFO_PARAM_KEYS.DEPTH,
              panel.shownDepth,
              panel.isDepthAutomated,
            )
          }
          onChange={(e) =>
            panel.handleAutomatedSliderInput(
              LFO_AUTOMATION_PARAM_KEYS.DEPTH,
              LFO_PARAM_KEYS.DEPTH,
              Number(e.target.value),
              panel.isDepthAutomated,
            )
          }
        />
        <span>{depthPercent}%</span>
        <LfoAutomationControl
          synthName={synthName}
          paramKey={LFO_AUTOMATION_PARAM_KEYS.DEPTH}
          isSync={panel.isSync}
          instrumentSettings={panel.instrumentSettings}
          restoreParamName={LFO_PARAM_KEYS.DEPTH}
          restoreParamValue={panel.currentDepth}
        />
      </div>

      <div>
        <label>TARGET:</label>
        <select
          value={panel.currentTarget}
          onChange={(e) =>
            panel.handleParamChange(LFO_PARAM_KEYS.TARGET, e.target.value)
          }
        >
          {panel.targetGroups.map((group) => (
            <optgroup key={group.groupLabel} label={group.groupLabel}>
              {group.options.map((target) => (
                <option
                  key={target.key}
                  value={target.key}
                  disabled={target.isDisabled}
                >
                  {target.label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        {panel.selectedTargetLockReason && (
          <span> PAUSED: {panel.selectedTargetLockReason}</span>
        )}
      </div>
    </div>
  );
};

export default LfoModulationPanel;
