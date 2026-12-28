import {
  SCHEDULER_LOOKAHEAD_WINDOW_SEC,
  TIME_FALLBACK_SECONDS_VALUE,
} from '../../../constants/audioEngineConfig';
import { SEQUENCER_CONFIG } from '../../../constants/sequencerConfig';
import { transport } from '../clock/transport';
import { getNativeContext } from '../../context/nativeContext';
import { schedulerPlayhead } from '../sync/schedulerPlayhead';
import { getStepsPerPattern } from '../../../utils/math/audioMathUtils';
import {
  dispatchAudioStepToTracks,
  dispatchVisualStepToInterface,
} from './stepEventDispatcher';
import { flushPendingProjectSwitchAtBoundary } from './projectSwitchQueue';

let nextStepAudioTime = TIME_FALLBACK_SECONDS_VALUE;

const isContextMissing = (ctx) => !ctx;
const isTransportStopped = () => !transport.isPlaying;
const isAudioClockAhead = (scheduledTime, currentTime) =>
  scheduledTime < currentTime;
const isTimeWithinPlanningWindow = (time, scheduleUntilTime) =>
  time < scheduleUntilTime;
const isPatternStartBoundary = (step) =>
  step === SEQUENCER_CONFIG.TRACK_START_POSITION;

const getCurrentAudioTime = (ctx) => ctx.currentTime;
const calculateScheduleWindowEnd = (ctx) =>
  getCurrentAudioTime(ctx) + SCHEDULER_LOOKAHEAD_WINDOW_SEC;
const calculateStepDuration = () =>
  transport.getSecondsPerMeasure() / getStepsPerPattern();

const readPlayheadCoordinates = () => schedulerPlayhead.getCoordinates();
const advancePlayheadPosition = () => schedulerPlayhead.advance();

const scheduleSingleStep = (exactAudioTime, currentAudioTime) => {
  const safeAudioTime = Math.max(exactAudioTime, currentAudioTime);
  const { currentStep, currentPattern } = readPlayheadCoordinates();

  dispatchAudioStepToTracks(safeAudioTime, currentStep, currentPattern);
  dispatchVisualStepToInterface(exactAudioTime, currentStep, currentPattern);
  advancePlayheadPosition();

  const { currentStep: nextStep } = readPlayheadCoordinates();
  if (isPatternStartBoundary(nextStep)) {
    flushPendingProjectSwitchAtBoundary();
  }
};

export const processHybridScheduling = (scheduleUntilAudioTime) => {
  const ctx = getNativeContext();
  if (isContextMissing(ctx)) return;

  const currentAudioTime = getCurrentAudioTime(ctx);
  const secondsPerStep = calculateStepDuration();

  if (isAudioClockAhead(nextStepAudioTime, currentAudioTime)) {
    nextStepAudioTime = currentAudioTime + secondsPerStep;
  }

  while (
    isTimeWithinPlanningWindow(nextStepAudioTime, scheduleUntilAudioTime)
  ) {
    scheduleSingleStep(nextStepAudioTime, currentAudioTime);
    nextStepAudioTime += secondsPerStep;
  }
};

export const executeSchedulerTick = () => {
  if (isTransportStopped()) return;

  const ctx = getNativeContext();
  if (isContextMissing(ctx)) return;

  processHybridScheduling(calculateScheduleWindowEnd(ctx));
};

export const syncNextStepAudioTime = (secondsPerStep) => {
  const ctx = getNativeContext();
  nextStepAudioTime = isContextMissing(ctx)
    ? TIME_FALLBACK_SECONDS_VALUE
    : getCurrentAudioTime(ctx) + secondsPerStep;
};
