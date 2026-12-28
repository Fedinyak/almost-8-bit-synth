import React from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { incrementPatternCount } from '../../store/slices/playerSlice';
import {
  addPatternData,
  duplicatePatternData,
} from '../../store/slices/patternsSlice';
import { executeRemoveLastPatternRequest } from '../../audio/bridge/core/audioPlaybackActions';
import { SEQUENCER_CONFIG } from '../../constants/sequencerConfig';

const isNumericIndex = (value) =>
  typeof value === 'number' && !Number.isNaN(value);

const resolveSourcePatternIndex = (
  selectedPatternIndex,
  currentPlayPatternIndex,
) => {
  if (isNumericIndex(selectedPatternIndex)) {
    return selectedPatternIndex;
  }
  if (isNumericIndex(currentPlayPatternIndex)) {
    return currentPlayPatternIndex;
  }
  return SEQUENCER_CONFIG.INITIAL_PATTERN_INDEX;
};

export const PatternControls = () => {
  const dispatch = useDispatch();
  const selectedPatternIndex = useSelector(
    (state) => state.player.selectedPatternIndex,
  );
  const currentPlayPatternIndex = useSelector(
    (state) => state.player.currentPlayPatternIndex,
  );
  const patternMaxCount = useSelector(
    (state) =>
      state.player.patternMaxCount ?? SEQUENCER_CONFIG.PATTERN_MAX_COUNT,
  );
  const totalPatterns = useSelector(
    (state) => state.patterns.drumsData.patterns.length,
  );

  const isMaxReached = totalPatterns >= patternMaxCount;

  const handleAddPattern = () => {
    dispatch(addPatternData());
    dispatch(incrementPatternCount());
  };

  const handleDuplicatePattern = () => {
    if (isMaxReached) return;
    const sourceIndex = resolveSourcePatternIndex(
      selectedPatternIndex,
      currentPlayPatternIndex,
    );
    dispatch(duplicatePatternData(sourceIndex));
    dispatch(incrementPatternCount());
  };

  const handleRemoveLastPattern = () => {
    dispatch(executeRemoveLastPatternRequest());
  };

  return (
    <div
      className="pattern-controls"
      style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}
    >
      <button onClick={handleAddPattern} className="add-pattern-global-btn">
        + Add pattern
      </button>
      <button
        onClick={handleDuplicatePattern}
        disabled={isMaxReached}
        className="duplicate-pattern-global-btn"
      >
        Duplicate pattern
      </button>
      <button
        onClick={handleRemoveLastPattern}
        className="remove-pattern-global-btn"
      >
        - Delete pattern
      </button>
    </div>
  );
};
