import { PARAM_SMOOTHING_RAMP_SEC } from '../../../constants/audioEngineConfig';
import { nativeRampTo } from './audioGraphUtils';
import {
  createDryWetEffectWrapper,
  safelyDisconnectAudioNode,
} from './nativeEffectWrapper';
import {
  MAX_DELAY_TIME_SEC,
  DEFAULT_DELAY_FEEDBACK,
  isFeedbackParamPresent,
  clampFeedbackGain,
  createDelayTimeTracker,
} from './delayTimeUtils';

export const createNativeDelayDevice = (ctx, deviceConfig) => {
  const defaultParams = deviceConfig?.defaultParams ?? {};
  const timeTracker = createDelayTimeTracker(defaultParams.delayTime);
  const initialFeedback = clampFeedbackGain(
    defaultParams.feedback ?? DEFAULT_DELAY_FEEDBACK,
  );

  const delayNode = ctx.createDelay(MAX_DELAY_TIME_SEC);
  delayNode.delayTime.value = timeTracker.resolveSeconds();

  const feedbackGain = ctx.createGain();
  feedbackGain.gain.value = initialFeedback;

  delayNode.connect(feedbackGain);
  feedbackGain.connect(delayNode);

  const applyDelayParams = (params) => {
    if (timeTracker.applyParams(params)) {
      nativeRampTo(
        delayNode.delayTime,
        timeTracker.resolveSeconds(),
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
