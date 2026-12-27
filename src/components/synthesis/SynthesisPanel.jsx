import React, { useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import SoundParamGroup from './SoundParamGroup';
import { updateSynthParam } from '../../store/slices/soundSettingsSlice';
import {
  PARAM_GROUP_ENVELOPE,
  PARAM_GROUP_OSC2,
} from '../../constants/audioEngineConfig';
import {
  SOUND_PARAM_GROUPS,
  UI_EFFECTS_LIST,
  EFFECT_DEVICES,
} from '../../constants/soundParamsConfig';
import { WaveformMirror } from '../visualizers/WaveformMirror';
import { EnvelopeMirror } from '../visualizers/EnvelopeMirror';
import LfoModulationPanel from './LfoModulationPanel';

const DEFAULT_ACTIVE_GROUP = PARAM_GROUP_ENVELOPE;
const DEFAULT_ACTIVE_FX_TAB = 'crusher';
const EFFECT_GROUP_NAME = 'effects';
const DUAL_OSC_GROUP_KEYS = Object.freeze([
  PARAM_GROUP_ENVELOPE,
  PARAM_GROUP_OSC2,
]);

const isEffectActiveInSettings = (synthSettings, activeKey) =>
  synthSettings[activeKey] !== false;

const isDualOscGroup = (group) => DUAL_OSC_GROUP_KEYS.includes(group.key);

export const SoundEnginePanel = ({ synthName }) => {
  const dispatch = useDispatch();

  const synthSettings = useSelector(
    (state) => state.soundSettings?.synths?.[synthName],
  );

  const [activeGroup, setActiveGroup] = useState(DEFAULT_ACTIVE_GROUP);
  const [activeFxTab, setActiveFxTab] = useState(DEFAULT_ACTIVE_FX_TAB);

  if (!synthSettings) return null;

  return (
    <div
      style={{ padding: '8px', border: '1px solid #444', marginBottom: '10px' }}
      onChange={(e) => {
        const groupDiv = e.target.closest('.sound-param-group-container');
        if (groupDiv?.dataset?.group) {
          setActiveGroup(groupDiv.dataset.group);
        }
      }}
    >
      <div
        style={{ display: 'flex', alignItems: 'center', marginBottom: '12px' }}
      >
        <div>
          <strong>{synthName.toUpperCase()} CONTROLS:</strong>
        </div>

        <WaveformMirror
          synthName={synthName}
          activeParamGroup={activeGroup}
          instrumentSettings={synthSettings}
        />

        <EnvelopeMirror
          synthName={synthName}
          instrumentSettings={synthSettings}
        />
      </div>

      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '16px' }}>
        {SOUND_PARAM_GROUPS.filter(isDualOscGroup).map((group) => (
          <div
            key={group.key}
            className="sound-param-group-container"
            data-group={group.key}
          >
            <SoundParamGroup
              groupKey={group.key}
              title={group.label}
              className={`group-${group.key}`}
              synthName={synthName}
              instrumentSettings={synthSettings}
            />
          </div>
        ))}
      </div>

      {SOUND_PARAM_GROUPS.filter((group) => !isDualOscGroup(group)).map(
        (group) => (
          <div
            key={group.key}
            className="sound-param-group-container"
            data-group={group.key}
          >
            <SoundParamGroup
              groupKey={group.key}
              title={group.label}
              className={`group-${group.key}`}
              synthName={synthName}
              instrumentSettings={synthSettings}
            />
          </div>
        ),
      )}

      <div style={{ marginTop: '16px' }}>
        <h6>EFFECTS RACK:</h6>

        <div style={{ display: 'flex', gap: '16px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {UI_EFFECTS_LIST.map((deviceKey) => {
              const device = EFFECT_DEVICES[deviceKey];
              const isTabSelected = activeFxTab === device.groupKey;
              const isEffectOn = isEffectActiveInSettings(
                synthSettings,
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
                          synthName,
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
                          synthName,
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
            className="sound-param-group-container"
            data-group={EFFECT_GROUP_NAME}
          >
            <SoundParamGroup
              groupKey={activeFxTab}
              title={`${activeFxTab.toUpperCase()}:`}
              className={`group-fx-${activeFxTab}`}
              synthName={synthName}
              instrumentSettings={synthSettings}
            />
          </div>
          <LfoModulationPanel synthName={synthName} />
        </div>
      </div>
    </div>
  );
};

export default SoundEnginePanel;
