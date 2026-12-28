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
import {
  PROJECT_PRESET_MODES,
  DEFAULT_MASTER_GAIN,
} from '../../store/utils/projectPresetBuilder';
import { executeRemoveLastPatternRequest } from '../../audio/bridge/core/audioPlaybackActions';
import { schedulerPlayhead } from '../../audio/timeline/sync/schedulerPlayhead';
import {
  toggleQueuedProjectSwitch,
  clearPendingProjectSwitch,
} from '../../audio/timeline/scheduler/projectSwitchQueue';
import { getNativeContext } from '../../audio/context/nativeContext';
import { getMasterBusNode } from '../../audio/graph/mixer/nativeAudioChannel';
import { INITIAL_DRUMS_DATA } from '../../constants/defaultPatternsConfig';
import { SEQUENCER_CONFIG } from '../../constants/sequencerConfig';
import { PLAYBACK_STATES } from '../../constants/audioEngineConfig';
import { BenchmarkToggleButton } from '../../debug/benchmark/BenchmarkToggleButton';
import { FrameLoadMonitor } from '../../debug/benchmark/FrameLoadMonitor';

const EMPTY_PROJECT_PATTERN_COUNT = 1;

const isNumericIndex = (value) =>
  typeof value === 'number' && !Number.isNaN(value);

const isSequencerPlaying = (playState) => playState === PLAYBACK_STATES.START;
const isEmptyProjectMode = (mode) => mode === PROJECT_PRESET_MODES.EMPTY;
const isSnapshotObject = (entry) => Boolean(entry && typeof entry === 'object');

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

const resolveEntryModeId = (entry) =>
  isSnapshotObject(entry) ? entry.modeId : entry;

const applyMasterGain = (targetGain = DEFAULT_MASTER_GAIN) => {
  const ctx = getNativeContext();
  const masterBus = getMasterBusNode(ctx);
  if (!ctx || !masterBus) return;

  masterBus.gain.setValueAtTime(targetGain, ctx.currentTime);
};

const resolveDemoButtonLabel = (activeMode, pendingMode) => {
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

  useEffect(
    () => () => {
      clearPendingProjectSwitch();
      applyMasterGain(DEFAULT_MASTER_GAIN);
    },
    [],
  );

  const commitProjectEntry = (entry) => {
    const modeId = resolveEntryModeId(entry);
    const nextPatternCount = isSnapshotObject(entry)
      ? entry.patternCount
      : resolvePatternCountForMode(entry);
    const nextMasterGain = isSnapshotObject(entry)
      ? (entry.masterGain ?? DEFAULT_MASTER_GAIN)
      : DEFAULT_MASTER_GAIN;

    applyMasterGain(nextMasterGain);
    schedulerPlayhead.setMaxPatterns(nextPatternCount);
    schedulerPlayhead.reset(SEQUENCER_CONFIG.INITIAL_PATTERN_INDEX);

    dispatch(replaceProjectPatterns(entry));
    dispatch(
      replaceProjectSoundSettings(
        isSnapshotObject(entry) ? entry.synthsSettings : entry,
      ),
    );
    dispatch(resetPatternBoundsForProject(nextPatternCount));

    setActiveProjectMode(modeId);
    setPendingProjectMode(null);
  };

  const triggerProjectEntrySwitch = (entry) => {
    if (!isSequencerPlaying(playState)) {
      clearPendingProjectSwitch();
      commitProjectEntry(entry);
      return;
    }

    const nextPending = toggleQueuedProjectSwitch(entry, commitProjectEntry);
    setPendingProjectMode(resolveEntryModeId(nextPending));
  };

  const handleToggleDemoProject = () => {
    const targetMode = isEmptyProjectMode(activeProjectMode)
      ? PROJECT_PRESET_MODES.DEMO
      : PROJECT_PRESET_MODES.EMPTY;
    triggerProjectEntrySwitch(targetMode);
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

  return (
    <div
      className="pattern-controls"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        marginBottom: '12px',
      }}
    >
      <div style={{ display: 'flex', gap: '8px' }}>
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

      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
        <button
          onClick={handleToggleDemoProject}
          className="toggle-demo-project-btn"
        >
          {resolveDemoButtonLabel(activeProjectMode, pendingProjectMode)}
        </button>
        <BenchmarkToggleButton
          activeMode={activeProjectMode}
          pendingMode={pendingProjectMode}
          onRequestSnapshot={triggerProjectEntrySwitch}
          onRequestExit={() =>
            triggerProjectEntrySwitch(PROJECT_PRESET_MODES.EMPTY)
          }
        />
      </div>

      <div>
        <FrameLoadMonitor />
      </div>
    </div>
  );
};
