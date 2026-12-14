import { STEP_DURATION_NOTATION } from '../../constants/constants';
import {
  calculateSecondsPerTick,
  calculateExactAudioTime,
} from './musicalTime';

const isSixteenthNoteRate = (rate) => rate === STEP_DURATION_NOTATION;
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

export const advanceRepeaterLoop = (
  repeater,
  currentSeconds,
  scheduleUntilTime,
  now,
  bpm,
) => {
  const interval = resolveRepeaterInterval(repeater, bpm);
  let nextRepeatTime = calculateNextRepeatTime(
    repeater.lastScheduledTime,
    interval,
  );

  while (isWithinScheduleWindow(nextRepeatTime, scheduleUntilTime)) {
    const exactAudioTime = calculateExactAudioTime(
      nextRepeatTime,
      currentSeconds,
      now,
    );

    repeater.callback(exactAudioTime);
    repeater.lastScheduledTime = nextRepeatTime;
    nextRepeatTime += interval;
  }
};
