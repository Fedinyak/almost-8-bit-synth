import { STEP_DURATION_NOTATION } from '../../../constants/constants';
import { TIME_FALLBACK_SECONDS_VALUE } from '../../../constants/audioEngineConfig';
import {
  calculateSecondsPerTick,
  calculateExactAudioTime,
} from '../clock/timeMathCore';

const isSixteenthNoteRate = (rate) => rate === STEP_DURATION_NOTATION;
const isInvalidInterval = (interval) =>
  !interval || interval <= TIME_FALLBACK_SECONDS_VALUE;
const isTimeBehindOrEqual = (candidateTime, referenceTime) =>
  candidateTime <= referenceTime;
const isWithinScheduleWindow = (nextTime, windowEndTime) =>
  nextTime <= windowEndTime;

const resolveRepeaterInterval = (repeater, bpm) =>
  isSixteenthNoteRate(repeater.rate)
    ? calculateSecondsPerTick(bpm)
    : repeater.interval;

const calculateNextRepeatTime = (lastScheduledTime, interval) => {
  const baseNextTime = Math.ceil(lastScheduledTime / interval) * interval;

  return isTimeBehindOrEqual(baseNextTime, lastScheduledTime)
    ? baseNextTime + interval
    : baseNextTime;
};

const triggerRepeaterStep = (repeater, targetTime, currentSeconds, now) => {
  const exactAudioTime = calculateExactAudioTime(
    targetTime,
    currentSeconds,
    now,
  );

  repeater.callback(exactAudioTime);
  repeater.lastScheduledTime = targetTime;
};

export const advanceRepeaterLoop = (
  repeater,
  currentSeconds,
  scheduleUntilTime,
  now,
  bpm,
) => {
  const interval = resolveRepeaterInterval(repeater, bpm);
  if (isInvalidInterval(interval)) return;

  let nextRepeatTime = calculateNextRepeatTime(
    repeater.lastScheduledTime,
    interval,
  );

  while (isWithinScheduleWindow(nextRepeatTime, scheduleUntilTime)) {
    triggerRepeaterStep(repeater, nextRepeatTime, currentSeconds, now);
    nextRepeatTime += interval;
  }
};
