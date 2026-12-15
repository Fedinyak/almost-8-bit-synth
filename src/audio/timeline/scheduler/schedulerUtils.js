import { SEQUENCER_CONFIG } from '../../../constants/sequencerConfig';
import {
  isLastStepOfPattern,
  hasPendingPattern,
  shouldDeleteLastPattern,
} from '../sync/hardwareStatePredicates';
import {
  scheduleLastPatternDeletion,
  schedulePendingPatternJump,
  scheduleRegularStepSync,
} from '../playhead/reduxFrameDispatcher';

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
} from '../sync/hardwareStatePredicates';

const readRefValue = (ref, fallbackValue = null) =>
  ref?.current ?? fallbackValue;

const calculateLastPatternIndex = (patternCountRef) => {
  const totalPatterns = readRefValue(
    patternCountRef,
    SEQUENCER_CONFIG.MIN_PATTERN_COUNT,
  );
  return totalPatterns - SEQUENCER_CONFIG.LAST_PATTERN_INDEX_OFFSET;
};

const executeLastStepActions = ({
  time,
  pendingPatternRef,
  pendingDeleteLastRef,
  patternCountRef,
  dispatch,
}) => {
  if (shouldDeleteLastPattern(pendingDeleteLastRef)) {
    const lastIndex = calculateLastPatternIndex(patternCountRef);
    scheduleLastPatternDeletion(time, lastIndex, dispatch);
  }

  const pendingPattern = readRefValue(pendingPatternRef);
  if (hasPendingPattern(pendingPattern)) {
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
  if (isLastStepOfPattern(stepInPattern)) {
    const isInterruptedByPending = executeLastStepActions({
      time,
      pendingPatternRef,
      pendingDeleteLastRef,
      patternCountRef,
      dispatch,
    });

    if (isInterruptedByPending) return;
  }

  scheduleRegularStepSync(
    time,
    currentHardwarePattern,
    stepInPattern,
    dispatch,
  );
};
