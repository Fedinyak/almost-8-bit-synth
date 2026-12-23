import { draw } from '../playhead/draw';
import { schedulerRegistry } from './schedulerRegistry';
import { dispatchLfoAutomationStep } from './lfoAutomationDispatcher';

const canProcessAudioStep = (track) =>
  Boolean(track && typeof track.processAudioStep === 'function');

const hasRepeaterCallback = (repeater) =>
  Boolean(repeater && typeof repeater.callback === 'function');

const getActiveAudioTracks = () => schedulerRegistry.getActiveTracks();
const getVisualRepeaters = () => schedulerRegistry.getDrawingCallbacks();

const notifyAudioTrack = (track, safeAudioTime, step, pattern) => {
  if (canProcessAudioStep(track)) {
    track.processAudioStep(safeAudioTime, step, pattern);
  }
};

const notifyVisualRepeater = (repeater, exactAudioTime, step, pattern) => {
  if (hasRepeaterCallback(repeater)) {
    repeater.callback(exactAudioTime, step, pattern);
  }
};

const notifyAllVisualRepeaters = (exactAudioTime, step, pattern) => {
  getVisualRepeaters().forEach((repeater) =>
    notifyVisualRepeater(repeater, exactAudioTime, step, pattern),
  );
};

export const dispatchAudioStepToTracks = (safeAudioTime, step, pattern) => {
  dispatchLfoAutomationStep(safeAudioTime, step, pattern);
  getActiveAudioTracks().forEach((track) =>
    notifyAudioTrack(track, safeAudioTime, step, pattern),
  );
};

export const dispatchVisualStepToInterface = (
  exactAudioTime,
  step,
  pattern,
) => {
  draw.schedule(exactAudioTime, () =>
    notifyAllVisualRepeaters(exactAudioTime, step, pattern),
  );
};
