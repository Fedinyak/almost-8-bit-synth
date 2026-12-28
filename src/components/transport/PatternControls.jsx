import React, { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  incrementPatternCount,
  resetPatternBoundsForProject,
} from '../../store/slices/playerSlice';
import {
  addPatternData,
  duplicatePatternData,
  replaceProjectPatterns,
} from '../../store/slices/patternsSlice';
import { replaceProjectSoundSettings } from '../../store/slices/soundSettingsSlice';
import { PROJECT_PRESET_MODES } from '../../store/utils/projectPresetBuilder';
import { executeRemoveLastPatternRequest } from '../../audio/bridge/core/audioPlaybackActions';
import { schedulerPlayhead } from '../../audio/timeline/sync/schedulerPlayhead';
import {
  toggleQueuedProjectSwitch,
  clearPendingProjectSwitch,
} from '../../audio/timeline/scheduler/projectSwitchQueue';
import { INITIAL_DRUMS_DATA } from '../../constants/defaultPatternsConfig';
import { SEQUENCER_CONFIG } from '../../constants/sequencerConfig';
import { PLAYBACK_STATES } from '../../constants/audioEngineConfig';

const EMPTY_PROJECT_PATTERN_COUNT = 1;

const isNumericIndex = (value) =>
  typeof value === 'number' && !Number.isNaN(value);

const isSequencerPlaying = (playState) => playState === PLAYBACK_STATES.START;

const isEmptyProjectMode = (mode) => mode === PROJECT_PRESET_MODES.EMPTY;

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

const resolvePatternCountForMode = (mode) =>
  isEmptyProjectMode(mode)
    ? EMPTY_PROJECT_PATTERN_COUNT
    : INITIAL_DRUMS_DATA.patterns.length;

const resolvePresetButtonLabel = (activeMode, pendingMode) => {
  if (pendingMode === PROJECT_PRESET_MODES.EMPTY) {
    return 'Queued: Empty (cancel)';
  }
  if (pendingMode === PROJECT_PRESET_MODES.DEMO) {
    return 'Queued: Demo (cancel)';
  }
  return isEmptyProjectMode(activeMode) ? 'Load demo song' : 'Delete demo song';
};

export const PatternControls = () => {
  const dispatch = useDispatch();
  const [activeProjectMode, setActiveProjectMode] = useState(
    PROJECT_PRESET_MODES.DEMO,
  );
  const [pendingProjectMode, setPendingProjectMode] = useState(null);

  const playState = useSelector((state) => state.player.sequencerPlayState);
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

  useEffect(() => () => clearPendingProjectSwitch(), []);

  const commitProjectPresetMode = (mode) => {
    const nextPatternCount = resolvePatternCountForMode(mode);
    schedulerPlayhead.setMaxPatterns(nextPatternCount);
    schedulerPlayhead.reset(SEQUENCER_CONFIG.INITIAL_PATTERN_INDEX);

    dispatch(replaceProjectPatterns(mode));
    dispatch(replaceProjectSoundSettings(mode));
    dispatch(resetPatternBoundsForProject(nextPatternCount));

    setActiveProjectMode(mode);
    setPendingProjectMode(null);
  };

  const handleToggleDemoProject = () => {
    const targetMode = isEmptyProjectMode(activeProjectMode)
      ? PROJECT_PRESET_MODES.DEMO
      : PROJECT_PRESET_MODES.EMPTY;

    if (!isSequencerPlaying(playState)) {
      clearPendingProjectSwitch();
      commitProjectPresetMode(targetMode);
      return;
    }

    const nextPending = toggleQueuedProjectSwitch(
      targetMode,
      commitProjectPresetMode,
    );
    setPendingProjectMode(nextPending);
  };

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

  const presetButtonLabel = resolvePresetButtonLabel(
    activeProjectMode,
    pendingProjectMode,
  );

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
      <button
        onClick={handleToggleDemoProject}
        className="toggle-demo-project-btn"
      >
        {presetButtonLabel}
      </button>
    </div>
  );
};
