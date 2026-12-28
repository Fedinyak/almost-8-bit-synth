import { calculateWavExportSummary } from '../../audio/export/wavEncoder';
import { resolveDelayTimeSeconds } from '../../audio/dsp/shared/delayTimeUtils';
import { SECONDS_IN_MINUTE, STEPS_PER_BEAT } from '../../constants/constants';
import { ZERO_AUDIO_AMPLITUDE } from '../../constants/audioEngineConfig';

const EMPTY_PATTERN_COUNT = 0;
const MIN_DURATION_DISPLAY_SEC = 0;
const SECONDS_PAD_LENGTH = 2;
const DELAY_ACTIVE_KEY = 'delayActive';
const PINGPONG_ACTIVE_KEY = 'pingpongActive';

export const EXPORT_STATUS = Object.freeze({
  IDLE: 'idle',
  MAIN: 'main',
  TAIL: 'tail',
  READY: 'ready',
});

const isNonEmptyList = (candidate) =>
  Array.isArray(candidate) && candidate.length > EMPTY_PATTERN_COUNT;

const isEffectActive = (settings, activeKey) => settings?.[activeKey] !== false;

const isFreeTimeMode = (syncFlag) => syncFlag === false;

export const isActiveRecordingStatus = (status) =>
  status === EXPORT_STATUS.MAIN || status === EXPORT_STATUS.TAIL;

export const hasExportablePatterns = (patternCount) =>
  patternCount > EMPTY_PATTERN_COUNT;

export const resolveTotalPatternCount = (patternsState) => {
  const drumPatterns = patternsState?.drumsData?.patterns;
  if (isNonEmptyList(drumPatterns)) {
    return drumPatterns.length;
  }

  const synthEntries = Object.values(patternsState?.synthData ?? {});
  const matchedEntry = synthEntries.find((entry) =>
    isNonEmptyList(entry?.patterns),
  );

  return matchedEntry ? matchedEntry.patterns.length : EMPTY_PATTERN_COUNT;
};

export const formatExportClockDuration = (seconds) => {
  const safeSeconds = Math.max(MIN_DURATION_DISPLAY_SEC, Math.round(seconds));
  const minutes = Math.floor(safeSeconds / SECONDS_IN_MINUTE);
  const remainder = safeSeconds % SECONDS_IN_MINUTE;

  return `${minutes}:${String(remainder).padStart(SECONDS_PAD_LENGTH, '0')}`;
};

const readSingleDelaySeconds = (
  settings,
  activeKey,
  syncFlag,
  freeVal,
  syncVal,
) => {
  if (!isEffectActive(settings, activeKey)) {
    return ZERO_AUDIO_AMPLITUDE;
  }

  const delayInput = isFreeTimeMode(syncFlag) ? freeVal : syncVal;
  return resolveDelayTimeSeconds(delayInput);
};

export const resolveMaxActiveDelaySeconds = (synthsMap) =>
  Object.values(synthsMap ?? {}).reduce((maxDelaySec, settings) => {
    const delaySec = readSingleDelaySeconds(
      settings,
      DELAY_ACTIVE_KEY,
      settings?.delaySync,
      settings?.delayTimeFree,
      settings?.delayTime,
    );
    const pingPongSec = readSingleDelaySeconds(
      settings,
      PINGPONG_ACTIVE_KEY,
      settings?.pingpongSync,
      settings?.pingpongTimeFree,
      settings?.pingpongTime,
    );

    return Math.max(maxDelaySec, delaySec, pingPongSec);
  }, ZERO_AUDIO_AMPLITUDE);

export const buildWavExportMetrics = ({
  bpm,
  sequencerStep,
  patternCount,
  repeats,
  sampleRate,
  profileId,
}) => {
  const secondsPerStep = SECONDS_IN_MINUTE / bpm / STEPS_PER_BEAT;
  const fullChainDurationSec = sequencerStep * secondsPerStep * patternCount;
  const summary = calculateWavExportSummary({
    loopDurationSec: fullChainDurationSec,
    repeats,
    sampleRate,
    profileId,
  });
  const totalPatternsPlayed = summary.clampedRepeats * patternCount;
  const totalSteps = totalPatternsPlayed * sequencerStep;

  return {
    ...summary,
    totalPatternsPlayed,
    totalSteps,
  };
};

export const triggerWavFileDownload = (downloadUrl, fileName) => {
  const link = document.createElement('a');
  link.href = downloadUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};
