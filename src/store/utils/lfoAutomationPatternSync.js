import { LFO_AUTOMATION_LIMITS } from '../../constants/lfoAutomationConfig';
import {
  createPatternSteps,
  clonePatternSlice,
  excludePatternAt,
} from '../../utils/math/lfoAutomationUtils';

const hasBufferedSnapshots = (buffer) =>
  buffer.length > LFO_AUTOMATION_LIMITS.EMPTY_LENGTH;

export const appendAutomationPattern = (state) => {
  const hasSaved = hasBufferedSnapshots(state.deletedPatternsBuffer);
  const restored = hasSaved
    ? state.deletedPatternsBuffer.at(LFO_AUTOMATION_LIMITS.LAST_ELEMENT_OFFSET)
    : null;

  if (hasSaved) {
    state.deletedPatternsBuffer = state.deletedPatternsBuffer.slice(
      LFO_AUTOMATION_LIMITS.ARRAY_START_INDEX,
      LFO_AUTOMATION_LIMITS.LAST_ELEMENT_OFFSET,
    );
  }

  Object.entries(state.instruments).forEach(([name, track]) => {
    Object.entries(track).forEach(([paramKey, lane]) => {
      const nextSteps = restored
        ? restored[name][paramKey]
        : createPatternSteps(paramKey);
      lane.patterns = [...lane.patterns, nextSteps];
    });
  });
};

export const duplicateAutomationPattern = (state, targetIndex) => {
  const snapshot = clonePatternSlice(state.instruments, targetIndex);

  Object.entries(state.instruments).forEach(([name, track]) => {
    Object.entries(track).forEach(([paramKey, lane]) => {
      const duplicatedSteps =
        snapshot?.[name]?.[paramKey] ?? createPatternSteps(paramKey);
      lane.patterns = [...lane.patterns, duplicatedSteps];
    });
  });
};

export const archiveAndDropAutomationPattern = (state, targetIndex) => {
  const snapshot = clonePatternSlice(state.instruments, targetIndex);
  state.deletedPatternsBuffer = [...state.deletedPatternsBuffer, snapshot];

  Object.values(state.instruments).forEach((track) => {
    Object.values(track).forEach((lane) => {
      lane.patterns = excludePatternAt(lane.patterns, targetIndex);
    });
  });
};
