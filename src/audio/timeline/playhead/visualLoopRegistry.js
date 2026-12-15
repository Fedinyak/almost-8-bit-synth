import { scheduler } from '../scheduler/scheduler';

const ID_RADIX = 36;
const ID_SUBSTRING_START = 2;
const ID_SUBSTRING_END = 9;

const formatRandomFraction = (fraction) =>
  fraction.toString(ID_RADIX).substring(ID_SUBSTRING_START, ID_SUBSTRING_END);

const createUniqueLoopId = () => formatRandomFraction(Math.random());

export const startDrawingLoop = (callback, rate) => {
  const loopId = createUniqueLoopId();
  scheduler.registerDrawingLoop(loopId, callback, rate);
  return loopId;
};

export const stopDrawingLoop = (loopId) => {
  scheduler.unregisterDrawingLoop(loopId);
};
