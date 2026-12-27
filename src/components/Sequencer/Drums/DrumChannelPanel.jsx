import React, { useState } from 'react';
import { useDispatch } from 'react-redux';
import { updateSynthParam } from '../../../store/slices/soundSettingsSlice';
import {
  PARAM_GROUP_ENVELOPE,
  PARAM_GROUP_OSC2,
} from '../../../constants/audioEngineConfig';
import {
  SOUND_PARAM_GROUPS,
  DRUM_TYPE_MAP,
  UI_EFFECTS_LIST,
  EFFECT_DEVICES,
} from '../../../constants/soundParamsConfig';
import SoundParamGroup from '../../synthesis/SoundParamGroup';
import { WaveformMirror } from '../../visualizers/WaveformMirror';
import { EnvelopeMirror } from '../../visualizers/EnvelopeMirror';
import { LfoModulationPanel } from '../../synthesis/LfoModulationPanel';

const MEMBRANE_ENGINE_TYPE = 'membraneSynth';
const DEFAULT_DRUM_TYPE_LABEL = 'Synth';
const DEFAULT_ACTIVE_GROUP = 'filter';
const DEFAULT_ACTIVE_FX_TAB = 'crusher';
const EFFECT_GROUP_NAME = 'effects';
const DUAL_OSC_GROUP_KEYS = Object.freeze([
  PARAM_GROUP_ENVELOPE,
  PARAM_GROUP_OSC2,
]);

const isDualOscGroup = (group) => DUAL_OSC_GROUP_KEYS.includes(group.key);
const isStackedGroup = (group) => !isDualOscGroup(group);
const isMembraneDrumSettings = (drumSettings) =>
  drumSettings?.engineType === MEMBRANE_ENGINE_TYPE;
const isEffectEnabled = (drumSettings, activeKey) =>
  drumSettings[activeKey] !== false;

const resolveDrumPreviewSettings = (drumSettings, drumTypeName) =>
  isMembraneDrumSettings(drumSettings)
    ? drumSettings
    : {
        ...drumSettings,
        oscillatorType: drumTypeName,
      };

export const DrumChannelPanel = ({ drumName, drumSettings }) => {
  const dispatch = useDispatch();
  const [activeGroup, setActiveGroup] = useState(DEFAULT_ACTIVE_GROUP);
  const [activeFxTab, setActiveFxTab] = useState(DEFAULT_ACTIVE_FX_TAB);

  const drumTypeName = DRUM_TYPE_MAP[drumName] || DEFAULT_DRUM_TYPE_LABEL;
  const drumPreviewSettings = resolveDrumPreviewSettings(
    drumSettings,
    drumTypeName,
  );

  const handleGroupChange = (event) => {
    const groupDiv = event.target.closest('.drum-param-group-container');
    if (groupDiv?.dataset?.group) {
      setActiveGroup(groupDiv.dataset.group);
    }
  };

  return (
    <div key={`${drumName}-channel-active`} onChange={handleGroupChange}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          marginBottom: '12px',
        }}
      >
        <h5 style={{ margin: 0 }}>
          {drumName.toUpperCase()} CHANNEL ({drumTypeName}):
        </h5>

        <WaveformMirror
          synthName={drumName}
          activeParamGroup={activeGroup}
          instrumentSettings={drumPreviewSettings}
        />

        <EnvelopeMirror
          synthName={drumName}
          instrumentSettings={drumSettings}
        />
      </div>

      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '16px' }}>
        {SOUND_PARAM_GROUPS.filter(isDualOscGroup).map((group) => (
          <div
            key={`${drumName}-${group.key}`}
            className="drum-param-group-container"
            data-group={group.key}
          >
            <SoundParamGroup
              groupKey={group.key}
              title={group.label}
              className={`drum-group-${group.key}`}
              synthName={drumName}
              instrumentSettings={drumSettings}
            />
          </div>
        ))}
      </div>

      {SOUND_PARAM_GROUPS.filter(isStackedGroup).map((group) => (
        <div
          key={`${drumName}-${group.key}`}
          className="drum-param-group-container"
          data-group={group.key}
        >
          <SoundParamGroup
            groupKey={group.key}
            title={group.label}
            className={`drum-group-${group.key}`}
            synthName={drumName}
            instrumentSettings={drumSettings}
          />
        </div>
      ))}

      <div style={{ marginTop: '16px' }}>
        <h6>EFFECTS RACK:</h6>

        <div style={{ display: 'flex', gap: '16px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {UI_EFFECTS_LIST.map((deviceKey) => {
              const device = EFFECT_DEVICES[deviceKey];
              const isTabSelected = activeFxTab === device.groupKey;
              const isEffectOn = isEffectEnabled(
                drumSettings,
                device.activeKey,
              );

              return (
                <div
                  key={deviceKey}
                  style={{ display: 'flex', alignItems: 'center', gap: '4px' }}
                >
                  <button
                    type="button"
                    disabled={isTabSelected}
                    onClick={() => setActiveFxTab(device.groupKey)}
                    style={{ minWidth: '110px', textAlign: 'left' }}
                  >
                    {device.label}
                  </button>

                  <button
                    type="button"
                    disabled={isEffectOn}
                    onClick={() =>
                      dispatch(
                        updateSynthParam({
                          synthName: drumName,
                          paramName: device.activeKey,
                          value: true,
                        }),
                      )
                    }
                    style={{
                      backgroundColor: isEffectOn ? 'red' : 'transparent',
                      color: isEffectOn ? 'white' : 'inherit',
                    }}
                  >
                    ON
                  </button>

                  <button
                    type="button"
                    disabled={!isEffectOn}
                    onClick={() =>
                      dispatch(
                        updateSynthParam({
                          synthName: drumName,
                          paramName: device.activeKey,
                          value: false,
                        }),
                      )
                    }
                  >
                    OFF
                  </button>
                </div>
              );
            })}
          </div>

          <div
            className="drum-param-group-container"
            data-group={EFFECT_GROUP_NAME}
          >
            <SoundParamGroup
              groupKey={activeFxTab}
              title={`${activeFxTab.toUpperCase()}:`}
              className={`drum-group-fx-${activeFxTab}`}
              synthName={drumName}
              instrumentSettings={drumSettings}
            />
          </div>
        </div>
      </div>

      <LfoModulationPanel synthName={drumName} />
    </div>
  );
};

export default DrumChannelPanel;
