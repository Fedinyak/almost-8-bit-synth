import { INFRA_DRUM_PHASE_OFFSET } from '../../../constants/audioEngineConfig';
import {
  calculateMeasureIndex,
  calculateStepIndexInMeasure,
} from '../../../utils/math/audioMathUtils';

const isMeasureSlotMissing = (patternsMap, measureIndex) =>
  !patternsMap[measureIndex];

const isStepSlotMissing = (measureSlot, stepIndex) => !measureSlot[stepIndex];

const resolveStepEventsList = (patternsMap, measureIndex, stepIndex) => {
  if (isMeasureSlotMissing(patternsMap, measureIndex)) {
    patternsMap[measureIndex] = {};
  }

  const measureSlot = patternsMap[measureIndex];

  if (isStepSlotMissing(measureSlot, stepIndex)) {
    measureSlot[stepIndex] = [];
  }

  return measureSlot[stepIndex];
};

export const calculateAbsoluteStepTick = (
  measureIndex,
  stepsPerPattern,
  stepIndex,
) => measureIndex * stepsPerPattern + stepIndex;

export const calculateDrumPhaseOffset = (drumIndex) =>
  drumIndex * INFRA_DRUM_PHASE_OFFSET;

export const appendNoteToTimeline = (
  patternsMap,
  absoluteTick,
  noteData,
  phaseOffset,
) => {
  const measureIndex = calculateMeasureIndex(absoluteTick);
  const stepIndexInMeasure = calculateStepIndexInMeasure(absoluteTick);
  const stepEventsList = resolveStepEventsList(
    patternsMap,
    measureIndex,
    stepIndexInMeasure,
  );

  stepEventsList.push({ data: noteData, phaseOffset });
};
