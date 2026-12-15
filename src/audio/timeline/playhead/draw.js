import { SIGNAL_MAX_AMPLITUDE } from '../../../constants/audioEngineConfig';
import { getNativeContext } from '../../context/nativeContext';
import { drumLevels } from '../sync/visualizerState';

export { startDrawingLoop, stopDrawingLoop } from './visualLoopRegistry';

const EMPTY_QUEUE_SIZE = 0;

const drawingQueue = new Set();
let isAnimationLoopActive = false;

const isQueueEmpty = (queue) => queue.size === EMPTY_QUEUE_SIZE;
const isTaskReadyToExecute = (currentTime, scheduledTime) =>
  currentTime >= scheduledTime;
const isAnimationLoopInactive = () => !isAnimationLoopActive;

const getCurrentAudioTime = () => getNativeContext().currentTime;

const executeReadyTask = (task, currentTime) => {
  if (isTaskReadyToExecute(currentTime, task.time)) {
    task.callback();
    drawingQueue.delete(task);
  }
};

const runVisualSyncLoop = () => {
  if (isQueueEmpty(drawingQueue)) {
    isAnimationLoopActive = false;
    return;
  }

  const now = getCurrentAudioTime();
  drawingQueue.forEach((task) => executeReadyTask(task, now));

  requestAnimationFrame(runVisualSyncLoop);
};

const ensureAnimationLoopStarted = () => {
  if (isAnimationLoopInactive()) {
    isAnimationLoopActive = true;
    requestAnimationFrame(runVisualSyncLoop);
  }
};

export const draw = {
  schedule(time, drawFunction) {
    drawingQueue.add({ time, callback: drawFunction });
    ensureAnimationLoopStarted();
  },

  clear() {
    drawingQueue.clear();
    isAnimationLoopActive = false;
  },
};

export const scheduleFrame = (time, drawFunction) => {
  draw.schedule(time, drawFunction);
};

export const triggerDrumVisualLevel = (drumIndex, time) => {
  draw.schedule(time, () => {
    drumLevels[drumIndex] = SIGNAL_MAX_AMPLITUDE;
  });
};
