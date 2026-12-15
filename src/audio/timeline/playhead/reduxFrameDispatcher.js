import { backupAndDropPatternData } from '../../../store/slices/patternsSlice';
import {
  clearPendingPattern,
  setCurrentPlayPatternIndex,
  setCurrentStep,
  decrementPatternCountSync,
  clearPendingDeleteLastPattern,
} from '../../../store/slices/playerSlice';
import { STEPS_IN_MEASURE } from '../../../constants/constants';
import { SEQUENCER_CONFIG } from '../../../constants/sequencerConfig';
import { scheduleFrame } from './draw';

const calculateGlobalStep = (patternIndex, stepInPattern) =>
  patternIndex * STEPS_IN_MEASURE + stepInPattern;

const scheduleReduxActions = (time, dispatch, actions) => {
  scheduleFrame(time, () => {
    actions.forEach((action) => dispatch(action));
  });
};

export const scheduleLastPatternDeletion = (
  time,
  lastPatternIndex,
  dispatch,
) => {
  scheduleReduxActions(time, dispatch, [
    backupAndDropPatternData(lastPatternIndex),
    decrementPatternCountSync(),
    clearPendingDeleteLastPattern(),
  ]);
};

export const schedulePendingPatternJump = (time, pendingPattern, dispatch) => {
  const targetStartStep = calculateGlobalStep(
    pendingPattern,
    SEQUENCER_CONFIG.TRACK_START_POSITION,
  );

  scheduleReduxActions(time, dispatch, [
    setCurrentPlayPatternIndex(pendingPattern),
    setCurrentStep(targetStartStep),
    clearPendingPattern(),
  ]);
};

export const scheduleRegularStepSync = (
  time,
  targetPatternIndex,
  stepInPattern,
  dispatch,
) => {
  const targetGlobalStep = calculateGlobalStep(
    targetPatternIndex,
    stepInPattern,
  );

  scheduleReduxActions(time, dispatch, [
    setCurrentStep(targetGlobalStep),
    setCurrentPlayPatternIndex(targetPatternIndex),
  ]);
};
