const INITIAL_QUEUE_STATE = Object.freeze({
  mode: null,
  onBoundaryCommit: null,
});

let queuedSwitch = { ...INITIAL_QUEUE_STATE };

const hasQueuedMode = (entry) => Boolean(entry.mode);
const isSameQueuedMode = (entry, mode) => entry.mode === mode;
const isCallable = (candidate) => typeof candidate === 'function';

export const getPendingProjectSwitchMode = () => queuedSwitch.mode;

export const clearPendingProjectSwitch = () => {
  queuedSwitch = { ...INITIAL_QUEUE_STATE };
};

export const toggleQueuedProjectSwitch = (mode, onBoundaryCommit) => {
  if (isSameQueuedMode(queuedSwitch, mode)) {
    clearPendingProjectSwitch();
    return null;
  }

  queuedSwitch = { mode, onBoundaryCommit };
  return mode;
};

export const flushPendingProjectSwitchAtBoundary = () => {
  if (!hasQueuedMode(queuedSwitch)) return false;

  const { mode, onBoundaryCommit } = queuedSwitch;
  clearPendingProjectSwitch();

  if (isCallable(onBoundaryCommit)) {
    onBoundaryCommit(mode);
  }

  return true;
};
