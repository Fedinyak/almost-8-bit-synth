import React from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  setBpm,
  setIsLoopingFalse,
  setIsLoopingTrue,
  setSequencerPlayState,
} from '../../store/slices/playerSlice';
import { getNativeContext } from '../../audio/context/nativeContext';
import { getMasterBusNode } from '../../audio/graph/mixer/nativeAudioChannel';
import { scheduler } from '../../audio/timeline/scheduler/scheduler';
import { WavExportPanel } from './WavExportPanel';

const FIRST_PATTERN_INDEX = 0;

const SequencerControlPanel = ({ masterSourceNode = null }) => {
  const dispatch = useDispatch();
  const playbackStatus = useSelector((state) => state.player.playbackStatus);
  const currentPlayPatternIndex = useSelector(
    (state) => state.player.currentPlayPatternIndex,
  );
  const sequencerPlayState = useSelector(
    (state) => state.player.sequencerPlayState,
  );

  const isLoopingActiveInMachine =
    playbackStatus === 'LOOPING_ACTIVE' || playbackStatus === 'LOOP_CHANGING';

  const audioContext = getNativeContext();
  const resolvedMasterNode =
    masterSourceNode ?? getMasterBusNode(audioContext) ?? null;

  const handleStart = async () => {
    const activeContext = getNativeContext();
    if (activeContext && activeContext.state === 'suspended') {
      activeContext.resume().catch((err) => {
        console.error('Failed to resume Native AudioContext:', err);
      });
    }

    if (sequencerPlayState === 'stop') {
      scheduler.updateState('start', currentPlayPatternIndex);
    }

    dispatch(setSequencerPlayState('start'));
  };

  const handleExportPlaybackStart = (
    targetDispatch,
    startPatternIndex = FIRST_PATTERN_INDEX,
  ) => {
    targetDispatch(setIsLoopingFalse());
    scheduler.updateState('stop', startPatternIndex);
    scheduler.updateState('start', startPatternIndex);
    targetDispatch(setSequencerPlayState('start'));
  };

  const handleExportPlaybackStop = (targetDispatch) => {
    targetDispatch(setSequencerPlayState('stop'));
  };

  return (
    <div>
      <WavExportPanel
        audioContext={audioContext}
        masterSourceNode={resolvedMasterNode}
        onStartPlayback={handleExportPlaybackStart}
        onStopNoteTriggers={handleExportPlaybackStop}
      />

      <button onClick={handleStart}>start</button>
      <button onClick={() => dispatch(setSequencerPlayState('stop'))}>
        stop
      </button>
      <button onClick={() => dispatch(setSequencerPlayState('pause'))}>
        pause
      </button>

      {!isLoopingActiveInMachine ? (
        <button onClick={() => dispatch(setIsLoopingTrue())}>
          Start Loop (status: false)
        </button>
      ) : (
        <button onClick={() => dispatch(setIsLoopingFalse())}>
          Stop Loop (status: true)
        </button>
      )}

      <button onClick={() => dispatch(setBpm(100))}>100</button>
      <button onClick={() => dispatch(setBpm(200))}>200</button>
    </div>
  );
};

export default SequencerControlPanel;
