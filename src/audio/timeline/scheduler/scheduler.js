import {
  PLAYBACK_STATES,
  SCHEDULER_TICK_INTERVAL_MS,
} from '../../../constants/audioEngineConfig';
import { SEQUENCER_CONFIG } from '../../../constants/sequencerConfig';
import { draw } from '../playhead/draw';
import { schedulerRegistry } from './schedulerRegistry';
import { schedulerTimer } from './schedulerTimer';
import { executeSchedulerTick } from './schedulerCore';
import { resetHardwareCounters } from '../playhead/hardwarePlayheadActions';

export {
  resetHardwareCounters,
  updateHardwarePatternBounds,
  updateHardwareLoopState,
  getHardwareLoopState,
} from '../playhead/hardwarePlayheadActions';

const isStartPlaybackState = (state) => state === PLAYBACK_STATES.START;
const isSchedulerRunning = () => schedulerTimer.isRunning();
const isSchedulerStopped = () => !schedulerTimer.isRunning();

export const scheduler = {
  getActiveTracks() {
    return schedulerRegistry.getActiveTracks();
  },
  registerTrack(track) {
    schedulerRegistry.registerTrack(track);
  },
  unregisterTrack(track) {
    schedulerRegistry.unregisterTrack(track);
  },

  registerDrawingLoop(id, callback, intervalInSeconds) {
    schedulerRegistry.registerDrawingLoop(id, callback, intervalInSeconds);
  },
  unregisterDrawingLoop(id) {
    schedulerRegistry.unregisterDrawingLoop(id);
  },

  resetDrawingTimeline() {
    draw.clear();
    resetHardwareCounters();
  },

  startLoop(startingPattern = SEQUENCER_CONFIG.INITIAL_PATTERN_INDEX) {
    if (isSchedulerRunning()) return;

    resetHardwareCounters(startingPattern);
    schedulerTimer.start(executeSchedulerTick, SCHEDULER_TICK_INTERVAL_MS);
  },

  stopLoop() {
    if (isSchedulerStopped()) return;

    schedulerTimer.stop();
    scheduler.resetDrawingTimeline();
  },

  updateState(state, startingPattern = SEQUENCER_CONFIG.INITIAL_PATTERN_INDEX) {
    if (isStartPlaybackState(state)) {
      scheduler.startLoop(startingPattern);
      return;
    }

    scheduler.stopLoop();
  },

  jumpToTimeline() {
    scheduler.resetDrawingTimeline();
  },
};
