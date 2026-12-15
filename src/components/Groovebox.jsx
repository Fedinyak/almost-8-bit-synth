import React from 'react';
import { useSelector, useDispatch } from 'react-redux';
import DrumGrid from './sequencer/drums/DrumGrid';
import SynthGrid from './sequencer/synths/SynthGrid';
import WorkspaceInstrumentTabs from './ui/WorkspaceInstrumentTabs';
import { setActiveTabByIndex } from '../store/slices/playerSlice';
import { useEngineInitialization } from '../hooks/useEngineInitialization';
import PatternList from './transport/PatternList';
import SequencerControlPanel from './transport/SequencerControlPanel';

const Groovebox = () => {
  const dispatch = useDispatch();

  const currentPlayPatternIndex = useSelector(
    (state) => state.player.currentPlayPatternIndex,
  );

  const isFollowMode = useSelector((state) => state.player.isFollowMode);

  const selectedPatternIndex = useSelector(
    (state) => state.player.selectedPatternIndex,
  );

  const tabs = useSelector((state) => state.player.tabs || []);
  const activeTabIndex = useSelector((state) => state.player.activeTabIndex);

  const activeTabName = tabs[activeTabIndex];

  const activeVisualPattern = isFollowMode
    ? currentPlayPatternIndex
    : selectedPatternIndex;

  useEngineInitialization();

  return (
    <section className="sequencer">
      <h3>currentPlayPatternIndex {currentPlayPatternIndex}</h3>
      <SequencerControlPanel />
      <PatternList />

      <WorkspaceInstrumentTabs
        tabs={tabs}
        activeTabIndex={activeTabIndex}
        onTabClick={(index) => dispatch(setActiveTabByIndex(index))}
      />

      {activeTabName === 'drums' && <DrumGrid />}
      {activeTabName !== 'drums' && (
        <SynthGrid
          synthName={activeTabName}
          activeVisualPattern={activeVisualPattern}
        />
      )}
    </section>
  );
};

export default Groovebox;
