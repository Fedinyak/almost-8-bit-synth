import { backupAndDropPatternData } from '../../store/patternsSlice';
import {
  clearPendingPattern,
  setCurrentPlayPatternIndex,
  setCurrentStep,
  decrementPatternCountSync,
  clearPendingDeleteLastPattern,
} from '../../store/playerSlice';
import { STEPS_IN_MEASURE } from '../../constants/constants';
import { SEQUENCER_CONFIG } from '../../constants/sequencerConfig';
import { scheduleFrame } from './draw';
import {
  isLastStepOfPattern,
  hasPendingPattern,
  shouldDeleteLastPattern,
} from './hardwareStatePredicates';

export {
  isTrackNotesEmpty,
  shouldNoteBeScheduled,
  triggerAudioEvent,
  commitLastScheduledTime,
} from './trackNoteSchedulingUtils';

export {
  isLastStepOfPattern,
  hasPendingPattern,
  isHardwareStateUnchanged,
} from './hardwareStatePredicates';

const calculateGlobalStep = (patternIndex, stepInPattern) =>
  patternIndex * STEPS_IN_MEASURE + stepInPattern;

const calculateLastPatternIndex = (patternCountRef) => {
  const totalPatterns =
    patternCountRef.current || SEQUENCER_CONFIG.MIN_PATTERN_COUNT;
  return totalPatterns - SEQUENCER_CONFIG.LAST_PATTERN_INDEX_OFFSET;
};

const scheduleLastPatternDeletion = (time, patternCountRef, dispatch) => {
  const lastIndex = calculateLastPatternIndex(patternCountRef);

  scheduleFrame(time, () => {
    dispatch(backupAndDropPatternData(lastIndex));
    dispatch(decrementPatternCountSync());
    dispatch(clearPendingDeleteLastPattern());
  });
};

const schedulePendingPatternJump = (time, pendingPattern, dispatch) => {
  const targetStartStep = calculateGlobalStep(
    pendingPattern,
    SEQUENCER_CONFIG.TRACK_START_POSITION,
  );

  scheduleFrame(time, () => {
    dispatch(setCurrentPlayPatternIndex(pendingPattern));
    dispatch(setCurrentStep(targetStartStep));
    dispatch(clearPendingPattern());
  });
};

const scheduleRegularStepSync = (
  time,
  targetPatternIndex,
  stepInPattern,
  dispatch,
) => {
  const targetGlobalStep = calculateGlobalStep(
    targetPatternIndex,
    stepInPattern,
  );

  scheduleFrame(time, () => {
    dispatch(setCurrentStep(targetGlobalStep));
    dispatch(setCurrentPlayPatternIndex(targetPatternIndex));
  });
};

const executeLastStepActions = ({
  time,
  pendingPatternRef,
  pendingDeleteLastRef,
  patternCountRef,
  dispatch,
  nextPlayPatternIndexRef,
}) => {
  if (shouldDeleteLastPattern(pendingDeleteLastRef)) {
    scheduleLastPatternDeletion(time, patternCountRef, dispatch);
  }

  const pendingPattern = pendingPatternRef.current;
  if (hasPendingPattern(pendingPattern)) {
    nextPlayPatternIndexRef.current = pendingPattern;
    schedulePendingPatternJump(time, pendingPattern, dispatch);
    return true;
  }

  return false;
};

export const handleStepSync = (
  time,
  stepInPattern,
  currentHardwarePattern,
  pendingPatternRef,
  dispatch,
  pendingDeleteLastRef,
  patternCountRef,
) => {
  const nextPlayPatternIndexRef = { current: currentHardwarePattern };

  if (isLastStepOfPattern(stepInPattern)) {
    const isInterruptedByPending = executeLastStepActions({
      time,
      pendingPatternRef,
      pendingDeleteLastRef,
      patternCountRef,
      dispatch,
      nextPlayPatternIndexRef,
    });

    if (isInterruptedByPending) return;
  }

  scheduleRegularStepSync(
    time,
    nextPlayPatternIndexRef.current,
    stepInPattern,
    dispatch,
  );
};
