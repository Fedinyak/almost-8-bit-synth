const isMatrixMissing = (patternsMap) => !patternsMap;

const isMeasureEmpty = (patternsMap, measureIndex) =>
  !patternsMap[measureIndex];

const isStepEmpty = (measureSlot, stepIndex) => !measureSlot[stepIndex];

const resolveMeasureSlot = (patternsMap, measureIndex) => {
  if (isMeasureEmpty(patternsMap, measureIndex)) {
    patternsMap[measureIndex] = {};
  }

  return patternsMap[measureIndex];
};

const resolveStepEventContainer = (patternsMap, measureIndex, stepIndex) => {
  const measureSlot = resolveMeasureSlot(patternsMap, measureIndex);

  if (isStepEmpty(measureSlot, stepIndex)) {
    measureSlot[stepIndex] = [];
  }

  return measureSlot[stepIndex];
};

export const writeEventToMatrix = (
  patternsMap,
  measureIndex,
  stepIndex,
  eventData,
) => {
  const stepContainer = resolveStepEventContainer(
    patternsMap,
    measureIndex,
    stepIndex,
  );
  stepContainer.push(eventData);
};

export const readEventFromMatrix = (patternsMap, measureIndex, stepIndex) => {
  if (isMatrixMissing(patternsMap)) return null;

  return patternsMap[measureIndex]?.[stepIndex] || null;
};
