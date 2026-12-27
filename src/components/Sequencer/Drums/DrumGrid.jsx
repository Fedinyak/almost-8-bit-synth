import React from 'react';
import { useSelector, useDispatch } from 'react-redux';
import StepIndicator from '../StepIndicator';
import DrumCell from './DrumCell';
import DrumChannelPanel from './DrumChannelPanel';
import { setActiveSoundControlDrumTabIndex } from '../../../store/slices/playerSlice';

const DrumGridComponent = () => {
  const dispatch = useDispatch();

  const drumKit = useSelector((state) => state.patterns.drumKitList);
  const isFollowMode = useSelector((state) => state.player.isFollowMode);

  const currentPlayPattern = useSelector(
    (state) => state.player.currentPlayPatternIndex,
  );
  const selectedPatternIndex = useSelector(
    (state) => state.player.selectedPatternIndex,
  );

  const activeVisualPattern = isFollowMode
    ? currentPlayPattern
    : selectedPatternIndex;

  const sequencerStep = useSelector((state) => state.player.sequencerStep);
  const steps = Array.from({ length: sequencerStep }, (_, i) => i);

  const soundSettings = useSelector(
    (state) => state.soundSettings?.synths || {},
  );

  const activeDrumIndex = useSelector(
    (state) => state.player.activeSoundControlDrumTabIndex,
  );

  const activeDrumName = drumKit[activeDrumIndex];
  const activeDrumSettings = activeDrumName
    ? soundSettings[activeDrumName]
    : {};

  return (
    <section className="sequencer">
      <h3>isFollowMode {`${isFollowMode}`}</h3>

      <div className="sequencer-cells">
        {steps.map((stepIndex) => (
          <div className="sequencer-cells-row" key={`${stepIndex}-drum-step`}>
            <StepIndicator
              key={`${stepIndex}-step-drum`}
              stepIndex={stepIndex}
            />

            {drumKit.map((drumName) => (
              <DrumCell
                key={`${drumName}-${stepIndex}`}
                drumName={drumName}
                stepIndex={stepIndex}
                activeVisualPattern={activeVisualPattern}
              />
            ))}
            <br />
          </div>
        ))}
      </div>

      <div className="drum-mixer-panel">
        <h4>DRUM CONTROLS:</h4>

        <div
          className="drum-tab-selectors"
          style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}
        >
          {drumKit.map((drumName, index) => (
            <button
              key={`${drumName}-tab-btn`}
              disabled={activeDrumIndex === index}
              onClick={() => dispatch(setActiveSoundControlDrumTabIndex(index))}
            >
              {drumName.toUpperCase()}
            </button>
          ))}
        </div>

        {activeDrumName && (
          <DrumChannelPanel
            drumName={activeDrumName}
            drumSettings={activeDrumSettings}
          />
        )}
      </div>
    </section>
  );
};

export const DrumGrid = React.memo(DrumGridComponent, () => true);

export default DrumGrid;
