import { PARAM_SMOOTHING_RAMP_SEC } from '../../../constants/audioEngineConfig';
import { nativeRampTo } from './audioGraphUtils';
import {
  createDryWetEffectWrapper,
  safelyDisconnectAudioNode,
} from './nativeEffectWrapper';
import {
  MAX_DELAY_TIME_SEC,
  DEFAULT_DELAY_FEEDBACK,
  isDelayTimeParamPresent,
  isFeedbackParamPresent,
  clampFeedbackGain,
  resolveDelayTimeSeconds,
} from './delayTimeUtils';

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
