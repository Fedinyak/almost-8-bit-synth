import { PlaybackTrack } from '../playhead/playbackTrack';
import { scheduler } from '../scheduler/scheduler';
import {
  playSynthNote,
  processDrumPlaybackHit,
} from '../../bridge/core/audioEngineTriggers';

const isTrackAlreadyCreated = (track) => Boolean(track);
const hasActiveEngine = (engine) => Boolean(engine);

const bindTrackLifecycleToScheduler = (track) => {
  scheduler.registerTrack(track);

  const originalDispose = track.dispose;
  track.dispose = () => {
    scheduler.unregisterTrack(track);
    originalDispose();
  };
};

const createManagedPlaybackTrack = (onTriggerCallback) => {
  const track = PlaybackTrack(onTriggerCallback);
  bindTrackLifecycleToScheduler(track);
  return track;
};

export const setupSynthPlayback = (synthName, enginesRef, tracksRef) => {
  if (isTrackAlreadyCreated(tracksRef[synthName])) return;

  tracksRef[synthName] = createManagedPlaybackTrack((time, noteData) => {
    const engine = enginesRef[synthName];
    if (hasActiveEngine(engine)) {
      playSynthNote(engine, time, noteData);
    }
  });
};

export const setupDrumsPlayback = (
  drumsEngineRef,
  drumsTrackRef,
  drumNoteMap,
  release,
) => {
  if (isTrackAlreadyCreated(drumsTrackRef.current)) return;

  drumsTrackRef.current = createManagedPlaybackTrack((time, noteData) => {
    const engine = drumsEngineRef.current;
    if (hasActiveEngine(engine)) {
      processDrumPlaybackHit(time, noteData, engine, drumNoteMap, release);
    }
  });
};
