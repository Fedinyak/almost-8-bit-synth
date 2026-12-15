import { REDUX_DISPATCH_THROTTLE_MS } from '../../constants/constants';

const activeTimers = new Map();
const lastPendingValues = new Map();

const hasActiveTimer = (key) => activeTimers.has(key);

const hasDefinedValue = (value) => value !== undefined;

const stopTimerForKey = (key) => {
  const currentTimer = activeTimers.get(key);
  if (currentTimer) {
    clearInterval(currentTimer);
  }
  activeTimers.delete(key);
};

const flushPendingValueForKey = (key, actionDispatcher) => {
  const pendingValue = lastPendingValues.get(key);
  if (!hasDefinedValue(pendingValue)) {
    return false;
  }

  actionDispatcher(pendingValue);
  lastPendingValues.delete(key);
  return true;
};

const createIntervalTickHandler = (key, actionDispatcher) => () => {
  const wasDispatched = flushPendingValueForKey(key, actionDispatcher);
  if (!wasDispatched) {
    stopTimerForKey(key);
  }
};

export const throttleReduxDispatch = (
  key,
  actionDispatcher,
  value,
  delayMs = REDUX_DISPATCH_THROTTLE_MS,
) => {
  lastPendingValues.set(key, value);

  if (hasActiveTimer(key)) {
    return;
  }

  actionDispatcher(value);

  const timerId = setInterval(
    createIntervalTickHandler(key, actionDispatcher),
    delayMs,
  );

  activeTimers.set(key, timerId);
};

export const flushReduxDispatch = (key, actionDispatcher) => {
  stopTimerForKey(key);
  flushPendingValueForKey(key, actionDispatcher);
};
