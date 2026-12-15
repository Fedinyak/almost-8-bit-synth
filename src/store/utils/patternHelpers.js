import {
  EMPTY_SYNTH_PATTERN_TEMPLATE,
  EMPTY_DRUM_TRACK_TEMPLATE,
} from '../../constants/sequencerConfig';
import { DRUM_STEP_OFF } from '../../constants/defaultPatternsConfig';

const EMPTY_LIST_LENGTH = 0;

const deepClone = (data) => JSON.parse(JSON.stringify(data));

const isDrumStepActive = (step) => step !== DRUM_STEP_OFF;
const isSynthNotePresent = (step) => step.note !== null;
const isDrumTrackEdited = (track) => track.some(isDrumStepActive);

export const hasItems = (list) => list.length > EMPTY_LIST_LENGTH;

export const isPatternDirty = (synthData, drumsPatterns, index) => {
  const hasDrums = Object.values(drumsPatterns[index]).some(isDrumTrackEdited);
  const hasSynths = Object.values(synthData).some((synth) =>
    synth.patterns[index].some(isSynthNotePresent),
  );

  return hasDrums || hasSynths;
};

export const createEmptyPattern = (synthKeys, drumKitList) => {
  const synths = Object.fromEntries(
    synthKeys.map((key) => [key, deepClone(EMPTY_SYNTH_PATTERN_TEMPLATE)]),
  );

  const drums = Object.fromEntries(
    drumKitList.map((drum) => [drum, [...EMPTY_DRUM_TRACK_TEMPLATE]]),
  );

  return { synths, drums };
};

export const clonePatternAt = (synthData, drumsPatterns, index) => {
  const synths = Object.fromEntries(
    Object.entries(synthData).map(([key, synth]) => [
      key,
      deepClone(synth.patterns[index]),
    ]),
  );

  return {
    synths,
    drums: deepClone(drumsPatterns[index]),
  };
};
