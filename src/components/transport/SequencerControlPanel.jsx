import React, { useState, useEffect, useRef } from 'react';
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
import { SEQUENCER_CONFIG } from '../../constants/sequencerConfig';
import { WavExportPanel } from './WavExportPanel';

const INITIAL_TIMESTAMP_MS = 0;

const hasTimer = (timerId) => timerId !== null;
const hasPendingBpm = (bpmValue) => bpmValue !== null;
const isThrottleWindowOpen = (elapsedMs) =>
  elapsedMs >= SEQUENCER_CONFIG.BPM_THROTTLE_MS;

const SequencerControlPanel = ({ masterSourceNode = null }) => {
  const dispatch = useDispatch();
  const storeBpm = useSelector((state) => state.player.bpm);
  const playbackStatus = useSelector((state) => state.player.playbackStatus);
  const currentPlayPatternIndex = useSelector(
    (state) => state.player.currentPlayPatternIndex,
  );
  const sequencerPlayState = useSelector(
    (state) => state.player.sequencerPlayState,
  );

  const [dragBpm, setDragBpm] = useState(null);
  const [isWavRecording, setIsWavRecording] = useState(false);

  const lastDispatchTimeRef = useRef(INITIAL_TIMESTAMP_MS);
  const pendingBpmRef = useRef(null);
  const throttleTimerRef = useRef(null);

  const clearThrottleTimer = () => {
    if (hasTimer(throttleTimerRef.current)) {
      clearTimeout(throttleTimerRef.current);
      throttleTimerRef.current = null;
    }
  };

  const commitBpmValue = (nextBpm) => {
    lastDispatchTimeRef.current = performance.now();
    pendingBpmRef.current = null;
    dispatch(setBpm(nextBpm));
  };

  const flushPendingBpm = () => {
    clearThrottleTimer();
    if (hasPendingBpm(pendingBpmRef.current)) {
      commitBpmValue(pendingBpmRef.current);
    }
    setDragBpm(null);
  };

  useEffect(() => {
    return () => {
      clearThrottleTimer();
      pendingBpmRef.current = null;
    };
  }, []);

  const displayBpm = dragBpm ?? storeBpm;
  const isLoopingActiveInMachine =
    playbackStatus === 'LOOPING_ACTIVE' || playbackStatus === 'LOOP_CHANGING';

  const audioContext = getNativeContext();
  const resolvedMasterNode =
    masterSourceNode ?? getMasterBusNode(audioContext) ?? null;

  const handleStart = async () => {
    flushPendingBpm();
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
    startPatternIndex = SEQUENCER_CONFIG.INITIAL_PATTERN_INDEX,
  ) => {
    flushPendingBpm();
    targetDispatch(setIsLoopingFalse());
    scheduler.updateState('stop', startPatternIndex);
    scheduler.updateState('start', startPatternIndex);
    targetDispatch(setSequencerPlayState('start'));
  };

  const handleExportPlaybackStop = (targetDispatch) => {
    targetDispatch(setSequencerPlayState('stop'));
  };

  const handleBpmInputChange = (event) => {
    const nextBpm = Number(event.target.value);
    setDragBpm(nextBpm);

    const elapsedMs = performance.now() - lastDispatchTimeRef.current;
    if (isThrottleWindowOpen(elapsedMs)) {
      clearThrottleTimer();
      commitBpmValue(nextBpm);
      return;
    }

    pendingBpmRef.current = nextBpm;
    if (!hasTimer(throttleTimerRef.current)) {
      const remainingMs = SEQUENCER_CONFIG.BPM_THROTTLE_MS - elapsedMs;
      throttleTimerRef.current = setTimeout(() => {
        throttleTimerRef.current = null;
        if (hasPendingBpm(pendingBpmRef.current)) {
          commitBpmValue(pendingBpmRef.current);
        }
      }, remainingMs);
    }
  };

  return (
    <div>
      <WavExportPanel
        audioContext={audioContext}
        masterSourceNode={resolvedMasterNode}
        onStartPlayback={handleExportPlaybackStart}
        onStopNoteTriggers={handleExportPlaybackStop}
        onRecordingStateChange={setIsWavRecording}
      />

      <div>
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
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span>BPM: {displayBpm}</span>
          <input
            type="range"
            min={SEQUENCER_CONFIG.MIN_BPM}
            max={SEQUENCER_CONFIG.MAX_BPM}
            step={SEQUENCER_CONFIG.BPM_STEP}
            value={displayBpm}
            disabled={isWavRecording}
            onChange={handleBpmInputChange}
            onPointerUp={flushPendingBpm}
            onMouseUp={flushPendingBpm}
            onTouchEnd={flushPendingBpm}
            onBlur={flushPendingBpm}
          />
        </label>
      </div>
    </div>
  );
};

export default SequencerControlPanel;
