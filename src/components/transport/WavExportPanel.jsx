import React, { useState, useEffect, useRef } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import {
  DEFAULT_WAV_PROFILE_ID,
  WAV_EXPORT_LIMITS,
  getWavProfileOptions,
} from '../../audio/export/wavEncoder';
import { createMasterWavRecorder } from '../../audio/export/masterWavRecorder';
import { getNativeContext } from '../../audio/context/nativeContext';
import { getMasterBusNode } from '../../audio/graph/mixer/nativeAudioChannel';
import { SEQUENCER_CONFIG } from '../../constants/sequencerConfig';
import {
  EXPORT_STATUS,
  isActiveRecordingStatus,
  hasExportablePatterns,
  resolveTotalPatternCount,
  formatExportClockDuration,
  resolveMaxActiveDelaySeconds,
  buildWavExportMetrics,
  triggerWavFileDownload,
} from './wavExportModel';

const FALLBACK_SAMPLE_RATE_HZ = 48000;
const MILLISECONDS_PER_SECOND = 1000;
const SIZE_DECIMAL_PLACES = 1;
const REPEATS_STEP = 1;
const SUSPENDED_CONTEXT_STATE = 'suspended';

const PROFILE_OPTIONS = getWavProfileOptions();

const hasValue = (target) => target !== null && target !== undefined;
const isCallable = (candidate) => typeof candidate === 'function';
const isSuspendedContext = (ctx) => ctx.state === SUSPENDED_CONTEXT_STATE;

export const WavExportPanel = ({
  audioContext = null,
  masterSourceNode = null,
  onStartPlayback = null,
  onStopNoteTriggers = null,
  onRecordingStateChange = null,
}) => {
  const dispatch = useDispatch();
  const bpm = useSelector(
    (state) => state.player?.bpm ?? SEQUENCER_CONFIG.DEFAULT_BPM,
  );
  const sequencerStep = useSelector(
    (state) => state.player?.sequencerStep ?? SEQUENCER_CONFIG.SEQUENCER_STEP,
  );
  const patternsState = useSelector((state) => state.patterns);
  const soundSettingsState = useSelector((state) => state.soundSettings);
  const lfoAutomationState = useSelector((state) => state.lfoAutomation);

  const [isExpanded, setIsExpanded] = useState(false);
  const [profileId, setProfileId] = useState(DEFAULT_WAV_PROFILE_ID);
  const [repeats, setRepeats] = useState(WAV_EXPORT_LIMITS.MIN_REPEATS);
  const [status, setStatus] = useState(EXPORT_STATUS.IDLE);
  const [downloadUrl, setDownloadUrl] = useState(null);
  const [downloadName, setDownloadName] = useState('gbox-all-patterns.wav');
  const [errorMessage, setErrorMessage] = useState(null);

  const recorderRef = useRef(null);
  const mainTimerRef = useRef(null);
  const activeUrlRef = useRef(null);

  const recording = isActiveRecordingStatus(status);
  const patternCount = resolveTotalPatternCount(patternsState);
  const canExport = hasExportablePatterns(patternCount);
  const liveContext = audioContext ?? getNativeContext();
  const sampleRate = liveContext?.sampleRate ?? FALLBACK_SAMPLE_RATE_HZ;
  const metrics = buildWavExportMetrics({
    bpm,
    sequencerStep,
    patternCount,
    repeats,
    sampleRate,
    profileId,
  });

  useEffect(() => {
    if (isCallable(onRecordingStateChange)) {
      onRecordingStateChange(recording);
    }
  }, [recording, onRecordingStateChange]);

  useEffect(() => {
    return () => {
      if (isCallable(onRecordingStateChange)) {
        onRecordingStateChange(false);
      }
    };
  }, [onRecordingStateChange]);

  const revokeDownloadUrl = () => {
    if (hasValue(activeUrlRef.current)) {
      URL.revokeObjectURL(activeUrlRef.current);
      activeUrlRef.current = null;
    }
  };

  const clearMainTimer = () => {
    if (hasValue(mainTimerRef.current)) {
      clearTimeout(mainTimerRef.current);
      mainTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearMainTimer();
      recorderRef.current?.stopNow();
      recorderRef.current = null;
      revokeDownloadUrl();
    };
  }, []);

  const finalizeReadyBlob = (blob) => {
    clearMainTimer();
    recorderRef.current = null;
    if (!hasValue(blob)) {
      setStatus(EXPORT_STATUS.IDLE);
      return;
    }

    revokeDownloadUrl();
    const nextUrl = URL.createObjectURL(blob);
    const nextName = `gbox-${patternCount}pat-x${metrics.clampedRepeats}-${metrics.profile.id}.wav`;

    activeUrlRef.current = nextUrl;
    setDownloadUrl(nextUrl);
    setDownloadName(nextName);
    setStatus(EXPORT_STATUS.READY);
    triggerWavFileDownload(nextUrl, nextName);
  };

  const handleStartExport = async () => {
    if (!canExport) return;

    const activeContext = getNativeContext() ?? audioContext;
    const activeMasterBus = masterSourceNode ?? getMasterBusNode(activeContext);

    if (!hasValue(activeContext) || !hasValue(activeMasterBus)) {
      setErrorMessage('START AUDIO ENGINE FIRST');
      return;
    }

    setErrorMessage(null);
    revokeDownloadUrl();
    setDownloadUrl(null);

    if (isSuspendedContext(activeContext)) {
      await activeContext.resume();
    }

    const recorder = await createMasterWavRecorder({
      ctx: activeContext,
      sourceNode: activeMasterBus,
      profileId,
      maxActiveDelaySec: resolveMaxActiveDelaySeconds(
        soundSettingsState?.synths,
      ),
      projectSnapshot: {
        bpm,
        selectedPatternIndex: SEQUENCER_CONFIG.INITIAL_PATTERN_INDEX,
        patternCount,
        patterns: patternsState,
        soundSettings: soundSettingsState,
        lfoAutomation: lfoAutomationState,
      },
      onTailStop: finalizeReadyBlob,
    });

    recorderRef.current = recorder;
    setStatus(EXPORT_STATUS.MAIN);

    if (isCallable(onStartPlayback)) {
      onStartPlayback(dispatch, SEQUENCER_CONFIG.INITIAL_PATTERN_INDEX);
    }

    const mainDurationMs = Math.round(
      metrics.mainDurationSec * MILLISECONDS_PER_SECOND,
    );
    mainTimerRef.current = setTimeout(() => {
      mainTimerRef.current = null;
      if (isCallable(onStopNoteTriggers)) {
        onStopNoteTriggers(dispatch);
      }
      setStatus(EXPORT_STATUS.TAIL);
      recorder.enterTailPhase();
    }, mainDurationMs);
  };

  const handleStopNow = () => {
    clearMainTimer();
    if (isCallable(onStopNoteTriggers)) {
      onStopNoteTriggers(dispatch);
    }
    finalizeReadyBlob(recorderRef.current?.stopNow() ?? null);
  };

  if (!isExpanded) {
    return (
      <div className="wav-export-panel">
        <button type="button" onClick={() => setIsExpanded(true)}>
          EXPORT WAV
        </button>
      </div>
    );
  }

  const stopLabel =
    status === EXPORT_STATUS.TAIL ? 'FINISH TAIL NOW' : 'STOP EXPORT';

  return (
    <div className="wav-export-panel">
      <div>
        <label>WAV QUALITY:</label>
        <select
          value={profileId}
          disabled={recording}
          onChange={(e) => setProfileId(e.target.value)}
        >
          {PROFILE_OPTIONS.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
              {option.isHeavyOnMobile ? ' (HEAVY)' : ''}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label>FULL SET REPEATS ({patternCount} PATTERNS):</label>
        <input
          type="range"
          min={WAV_EXPORT_LIMITS.MIN_REPEATS}
          max={metrics.maxRepeats}
          step={REPEATS_STEP}
          value={metrics.clampedRepeats}
          disabled={recording || !canExport}
          onChange={(e) => setRepeats(Number(e.target.value))}
        />
        <span>
          {metrics.clampedRepeats} / {metrics.maxRepeats} (
          {metrics.totalPatternsPlayed} patterns · {metrics.totalSteps} steps)
        </span>
      </div>

      <div>
        <span>
          TIME: {formatExportClockDuration(metrics.mainDurationSec)} + tail (up
          to {metrics.maxTailDurationSec}s) · SIZE: ~
          {metrics.estimatedMainMegabytes.toFixed(SIZE_DECIMAL_PLACES)}–
          {metrics.estimatedMaxMegabytes.toFixed(SIZE_DECIMAL_PLACES)} MB
        </span>
      </div>

      <div>
        {!recording ? (
          <button
            type="button"
            disabled={!canExport}
            onClick={handleStartExport}
          >
            EXPORT WAV
          </button>
        ) : (
          <button type="button" onClick={handleStopNow}>
            {stopLabel}
          </button>
        )}

        {hasValue(downloadUrl) && !recording && (
          <button
            type="button"
            onClick={() => triggerWavFileDownload(downloadUrl, downloadName)}
          >
            DOWNLOAD WAV
          </button>
        )}

        <button
          type="button"
          disabled={recording}
          onClick={() => setIsExpanded(false)}
        >
          HIDE EXPORT SETTINGS
        </button>
      </div>

      {hasValue(errorMessage) && <div>{errorMessage}</div>}
    </div>
  );
};

export default WavExportPanel;
