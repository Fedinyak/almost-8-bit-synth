import { getStepsPerPattern } from '../../../utils/math/audioMathUtils';
import {
  calculateAbsoluteStepTick,
  calculateDrumPhaseOffset,
  appendNoteToTimeline,
} from './audioTrackTimeline';

const ACTIVE_HIT_MARKER = 1;
const INITIAL_LOOP_INDEX = 0;

const isStepActive = (hitValue) => hitValue === ACTIVE_HIT_MARKER;
const hasValidNoteName = (note) => Boolean(note);
const isGridInvalid = (grid) => !Array.isArray(grid);

export const processSingleDrumTrackSteps = (
  patternsMap,
  trackSteps,
  measureIndex,
  drumIndex,
  note,
) => {
  const stepsPerPattern = getStepsPerPattern();
  const phaseOffset = calculateDrumPhaseOffset(drumIndex);
  const totalSteps = trackSteps.length;

  for (
    let stepIndex = INITIAL_LOOP_INDEX;
    stepIndex < totalSteps;
    stepIndex++
  ) {
    if (isStepActive(trackSteps[stepIndex])) {
      const absoluteTick = calculateAbsoluteStepTick(
        measureIndex,
        stepsPerPattern,
        stepIndex,
      );
      appendNoteToTimeline(
        patternsMap,
        absoluteTick,
        { note, drumIndex },
        phaseOffset,
      );
    }
  }
};

export const processMeasureDrumsGroup = (
  patternsMap,
  drumsInMeasure,
  measureIndex,
  drumNoteMap,
) => {
  const drumNames = Object.keys(drumsInMeasure);
  const totalDrums = drumNames.length;

  for (
    let drumIndex = INITIAL_LOOP_INDEX;
    drumIndex < totalDrums;
    drumIndex++
  ) {
    const drumName = drumNames[drumIndex];
    const trackSteps = drumsInMeasure[drumName];
    const note = drumNoteMap[drumName];

    if (!hasValidNoteName(note) || isGridInvalid(trackSteps)) continue;

    processSingleDrumTrackSteps(
      patternsMap,
      trackSteps,
      measureIndex,
      drumIndex,
      note,
    );
  }
};
