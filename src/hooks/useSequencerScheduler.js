import { useEffect, useRef } from 'react';
import { useDispatch } from 'react-redux';
import { updateHardwarePatternBounds } from '../audio/timeline/scheduler';
import { writeRefValue, useSyncedRef } from './refUtils';
import { useSequencerPlayerState } from './useSequencerPlayerState';
import { useHardwareLoopCache } from './useHardwareLoopCache';
import { syncHardwareLoopIfChanged } from './hardwareLoopSync';
import {
  isPlaybackInactive,
  bindSequencerDrawingLoop,
} from './sequencerDrawingBinder';

export const useSequencerScheduler = () => {
  const dispatch = useDispatch();
  const {
    pendingPatternIndex,
    isLooping,
    pendingDeleteLast,
    currentPlayPatternIndex,
    patternCount,
    sequencerPlayState,
    selectedPatternIndex,
  } = useSequencerPlayerState();

  const pendingPatternRef = useSyncedRef(pendingPatternIndex);
  const pendingDeleteLastRef = useSyncedRef(pendingDeleteLast);
  const patternCountRef = useRef(patternCount);
  const hardwareCache = useHardwareLoopCache();

  useEffect(() => {
    syncHardwareLoopIfChanged(hardwareCache, {
      isLooping,
      currentPlayPatternIndex,
      selectedPatternIndex,
      pendingPatternIndex,
    });
  }, [
    isLooping,
    selectedPatternIndex,
    currentPlayPatternIndex,
    pendingPatternIndex,
    hardwareCache,
  ]);

  useEffect(() => {
    updateHardwarePatternBounds(patternCount);
    writeRefValue(patternCountRef, patternCount);
  }, [patternCount]);

  useEffect(() => {
    if (isPlaybackInactive(sequencerPlayState)) return;

    return bindSequencerDrawingLoop({
      dispatch,
      pendingPatternRef,
      pendingDeleteLastRef,
      patternCountRef,
    });
  }, [sequencerPlayState, dispatch]);
};
