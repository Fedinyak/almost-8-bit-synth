import {
  SECONDS_IN_MINUTE,
  STEPS_PER_BEAT,
} from '../../../constants/constants';
import {
  PARAM_SMOOTHING_RAMP_SEC,
  ZERO_AUDIO_AMPLITUDE,
} from '../../../constants/audioEngineConfig';
import { getCurrentEngineBpm } from '../../bridge/core/audioEngineCore';
import { nativeRampTo } from './audioGraphUtils';
import {
  createDryWetEffectWrapper,
  safelyDisconnectAudioNode,
} from './nativeEffectWrapper';

const NOTE_NOTATION_SUFFIX = 'n';
const FALLBACK_BPM = 120;
const MIN_DELAY_TIME_SEC = 0.001;
const MAX_DELAY_TIME_SEC = 2.0;
const DEFAULT_DELAY_TIME_SEC = 0.25;
const DEFAULT_DELAY_FEEDBACK = 0.25;
const MAX_SAFE_FEEDBACK = 0.95;
const DECIMAL_RADIX = 10;

const isFiniteNumber = (val) =>
  typeof val === 'number' && !Number.isNaN(val) && Number.isFinite(val);

const isNoteNotationString = (val) =>
  typeof val === 'string' && val.endsWith(NOTE_NOTATION_SUFFIX);

const isDelayTimeParamPresent = (params) =>
  isFiniteNumber(params?.delayTime) || isNoteNotationString(params?.delayTime);

const isFeedbackParamPresent = (params) => isFiniteNumber(params?.feedback);

const clampDelaySeconds = (seconds) =>
  Math.min(MAX_DELAY_TIME_SEC, Math.max(MIN_DELAY_TIME_SEC, seconds));

const clampFeedbackGain = (feedback) =>
  Math.min(MAX_SAFE_FEEDBACK, Math.max(ZERO_AUDIO_AMPLITUDE, feedback));

const resolveActiveBpm = () => {
  const currentBpm = getCurrentEngineBpm();
  return isFiniteNumber(currentBpm) && currentBpm > ZERO_AUDIO_AMPLITUDE
    ? currentBpm
    : FALLBACK_BPM;
};

const convertNoteNotationToSeconds = (notation) => {
  const rawDenominator = notation.slice(0, -NOTE_NOTATION_SUFFIX.length);
  const denominator = Number.parseInt(rawDenominator, DECIMAL_RADIX);

  if (!isFiniteNumber(denominator) || denominator <= ZERO_AUDIO_AMPLITUDE) {
    return DEFAULT_DELAY_TIME_SEC;
  }

  const secondsPerBeat = SECONDS_IN_MINUTE / resolveActiveBpm();
  const beatsPerNote = STEPS_PER_BEAT / denominator;

  return secondsPerBeat * beatsPerNote;
};

const resolveDelayTimeSeconds = (rawDelayTime) => {
  if (isFiniteNumber(rawDelayTime)) {
    return clampDelaySeconds(rawDelayTime);
  }

  if (isNoteNotationString(rawDelayTime)) {
    return clampDelaySeconds(convertNoteNotationToSeconds(rawDelayTime));
  }

  return DEFAULT_DELAY_TIME_SEC;
};

export const createNativeDelayDevice = (ctx, deviceConfig) => {
  const defaultParams = deviceConfig?.defaultParams ?? {};
  const initialDelaySec = resolveDelayTimeSeconds(defaultParams.delayTime);
  const initialFeedback = clampFeedbackGain(
    defaultParams.feedback ?? DEFAULT_DELAY_FEEDBACK,
  );

  const delayNode = ctx.createDelay(MAX_DELAY_TIME_SEC);
  delayNode.delayTime.value = initialDelaySec;

  const feedbackGain = ctx.createGain();
  feedbackGain.gain.value = initialFeedback;

  delayNode.connect(feedbackGain);
  feedbackGain.connect(delayNode);

  const applyDelayParams = (params) => {
    if (isDelayTimeParamPresent(params)) {
      nativeRampTo(
        delayNode.delayTime,
        resolveDelayTimeSeconds(params.delayTime),
        PARAM_SMOOTHING_RAMP_SEC,
      );
    }

    if (isFeedbackParamPresent(params)) {
      nativeRampTo(
        feedbackGain.gain,
        clampFeedbackGain(params.feedback),
        PARAM_SMOOTHING_RAMP_SEC,
      );
    }
  };

  const cleanupDelayNodes = () => {
    safelyDisconnectAudioNode(feedbackGain);
    safelyDisconnectAudioNode(delayNode);
  };

  return createDryWetEffectWrapper({
    ctx,
    nodeKey: deviceConfig.nodeKey,
    label: deviceConfig.label,
    effectInputNode: delayNode,
    effectOutputNode: delayNode,
    onParamUpdate: applyDelayParams,
    onDispose: cleanupDelayNodes,
  });
};
