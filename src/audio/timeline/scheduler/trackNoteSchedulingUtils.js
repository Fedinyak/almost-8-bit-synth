import { SEQUENCER_CONFIG } from '../../../constants/sequencerConfig';
import { musicalTime } from '../clock/musicalTime';

export const isTrackNotesEmpty = (notes) =>
  notes.length === SEQUENCER_CONFIG.TRACK_START_POSITION;

const resolveProjectedNoteTime = (note, track, currentTransportTime) =>
  musicalTime.calculateProjectedTime(
    note.time,
    currentTransportTime,
    track.loopEnd,
  );

export const shouldNoteBeScheduled = (
  note,
  track,
  currentTransportTime,
  endTransportTime,
) => {
  const projectedTime = resolveProjectedNoteTime(
    note,
    track,
    currentTransportTime,
  );
  return musicalTime.isNoteInSchedulingWindow(
    projectedTime,
    track.lastScheduledTime,
    endTransportTime,
  );
};

export const triggerAudioEvent = (
  note,
  track,
  onStepAction,
  currentTransportTime,
  currentContextTime,
) => {
  const projectedTime = resolveProjectedNoteTime(
    note,
    track,
    currentTransportTime,
  );
  const exactAudioTime = musicalTime.calculateExactAudioTime(
    projectedTime,
    currentTransportTime,
    currentContextTime,
  );

  onStepAction(exactAudioTime, note.data);
};

export const commitLastScheduledTime = (track, endTransportTime) => {
  track.lastScheduledTime = endTransportTime;
};
