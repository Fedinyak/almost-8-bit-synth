import {
  EMPTY_SYNTH_PATTERN_TEMPLATE,
  EMPTY_DRUM_TRACK_TEMPLATE,
} from '../constants/sequencerConfig';
import {
  DEFAULT_SYNTH_NOTE_DURATION,
  DRUM_STEP_OFF,
  DRUM_STEP_ON,
} from '../constants/defaultPatternsConfig';

const EMPTY_BUFFER_LENGTH = 0;
const SINGLE_PATTERN_DELETE_COUNT = 1;

const deepCloneData = (data) => JSON.parse(JSON.stringify(data));

const isDrumStepActive = (step) => step !== DRUM_STEP_OFF;
const isDrumStepOn = (step) => step === DRUM_STEP_ON;
const isSynthNoteAssigned = (step) => step.note !== null;
const isDrumTrackEdited = (trackSteps) => trackSteps.some(isDrumStepActive);

export const hasDeletedPatternsInBuffer = (buffer) =>
  buffer.length > EMPTY_BUFFER_LENGTH;

const isDrumPatternEdited = (drumPattern) =>
  Object.values(drumPattern).some(isDrumTrackEdited);

const isSynthPatternEdited = (synthPatterns, index) =>
  synthPatterns[index].some(isSynthNoteAssigned);

const checkIfPatternHasData = (state, index) => {
  const hasDrums = isDrumPatternEdited(state.drumsData.patterns[index]);
  const hasSynths = Object.keys(state.synthData).some((synthKey) =>
    isSynthPatternEdited(state.synthData[synthKey].patterns, index),
  );

  return hasDrums || hasSynths;
};

const cloneEmptySynthPattern = () =>
  deepCloneData(EMPTY_SYNTH_PATTERN_TEMPLATE);

const generateCleanDrumPattern = (drumKitList) => {
  const cleanDrums = {};
  drumKitList.forEach((drumName) => {
    cleanDrums[drumName] = [...EMPTY_DRUM_TRACK_TEMPLATE];
  });
  return cleanDrums;
};

const createSynthsBackup = (state, targetIndex) => {
  const backup = {};

  Object.keys(state.synthData).forEach((synthKey) => {
    const currentPattern = state.synthData[synthKey].patterns[targetIndex];
    backup[synthKey] = deepCloneData(currentPattern);
  });

  return backup;
};

const savePatternToTrashBuffer = (state, targetIndex) => {
  const currentDrumPattern = state.drumsData.patterns[targetIndex];

  state.deletedPatternsBuffer.push({
    synths: createSynthsBackup(state, targetIndex),
    drums: deepCloneData(currentDrumPattern),
  });
};

const forceSplicePatternData = (state, targetIndex) => {
  Object.keys(state.synthData).forEach((synthKey) => {
    state.synthData[synthKey].patterns.splice(
      targetIndex,
      SINGLE_PATTERN_DELETE_COUNT,
    );
  });
  state.drumsData.patterns.splice(targetIndex, SINGLE_PATTERN_DELETE_COUNT);
};

export const updateSynthNoteStep = (
  state,
  { instrument, step, note, patternIndex },
) => {
  const targetStep = state.synthData[instrument].patterns[patternIndex][step];
  targetStep.note = note;
  targetStep.duration = DEFAULT_SYNTH_NOTE_DURATION;
};

export const toggleDrumTrackStep = (
  state,
  { drumName, stepIndex, patternIndex },
) => {
  const drumTrack = state.drumsData.patterns[patternIndex][drumName];
  drumTrack[stepIndex] = isDrumStepOn(drumTrack[stepIndex])
    ? DRUM_STEP_OFF
    : DRUM_STEP_ON;
};

export const pushPatternToAllInstruments = (state, sourceData = null) => {
  Object.keys(state.synthData).forEach((synthKey) => {
    const pattern = sourceData
      ? sourceData.synths[synthKey]
      : cloneEmptySynthPattern();
    state.synthData[synthKey].patterns.push(pattern);
  });

  const drums = sourceData
    ? sourceData.drums
    : generateCleanDrumPattern(state.drumKitList);
  state.drumsData.patterns.push(drums);
};

export const backupAndDropPatternFromAllInstruments = (state, targetIndex) => {
  if (checkIfPatternHasData(state, targetIndex)) {
    savePatternToTrashBuffer(state, targetIndex);
  }

  forceSplicePatternData(state, targetIndex);
};
