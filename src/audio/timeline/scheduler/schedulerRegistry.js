import { STEP_DURATION_NOTATION } from '../../../constants/constants';

const activeTracks = new Set();
const drawingCallbacks = new Map();

const isTrackMissing = (track) => !track;
const isLoopEntryInvalid = (id, callback) =>
  !id || typeof callback !== 'function';

const createDrawingLoopEntry = (callback, intervalInSeconds) => ({
  callback,
  interval: intervalInSeconds,
  rate: STEP_DURATION_NOTATION,
});

export const schedulerRegistry = {
  getActiveTracks() {
    return activeTracks;
  },
  registerTrack(track) {
    if (isTrackMissing(track)) return;
    activeTracks.add(track);
  },
  unregisterTrack(track) {
    activeTracks.delete(track);
  },
  registerDrawingLoop(id, callback, intervalInSeconds) {
    if (isLoopEntryInvalid(id, callback)) return;
    drawingCallbacks.set(
      id,
      createDrawingLoopEntry(callback, intervalInSeconds),
    );
  },
  unregisterDrawingLoop(id) {
    drawingCallbacks.delete(id);
  },
  getDrawingCallbacks() {
    return drawingCallbacks;
  },
  clearAll() {
    activeTracks.clear();
    drawingCallbacks.clear();
  },
};
