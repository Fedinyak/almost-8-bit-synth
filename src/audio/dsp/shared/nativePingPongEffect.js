import {
  PARAM_SMOOTHING_RAMP_SEC,
  SIGNAL_MAX_AMPLITUDE,
} from '../../../constants/audioEngineConfig';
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

const LEFT_PAN_POSITION = -SIGNAL_MAX_AMPLITUDE;
const RIGHT_PAN_POSITION = SIGNAL_MAX_AMPLITUDE;

const createHardPannedNode = (ctx, panPosition) => {
  const panner = ctx.createStereoPanner();
  panner.pan.value = panPosition;
  return panner;
};

export const createNativePingPongDevice = (ctx, deviceConfig) => {
  const defaultParams = deviceConfig?.defaultParams ?? {};
  const timeTracker = createDelayTimeTracker(defaultParams.delayTime);
  const initialDelaySec = timeTracker.resolveSeconds();
  const initialFeedback = clampFeedbackGain(
    defaultParams.feedback ?? DEFAULT_DELAY_FEEDBACK,
  );

  const wetInputNode = ctx.createGain();
  const wetOutputNode = ctx.createGain();

  const leftDelay = ctx.createDelay(MAX_DELAY_TIME_SEC);
  const rightDelay = ctx.createDelay(MAX_DELAY_TIME_SEC);
  leftDelay.delayTime.value = initialDelaySec;
  rightDelay.delayTime.value = initialDelaySec;

  const leftPanner = createHardPannedNode(ctx, LEFT_PAN_POSITION);
  const rightPanner = createHardPannedNode(ctx, RIGHT_PAN_POSITION);

  const feedbackGain = ctx.createGain();
  feedbackGain.gain.value = initialFeedback;

  wetInputNode.connect(leftDelay);
  leftDelay.connect(leftPanner);
  leftPanner.connect(wetOutputNode);

  leftDelay.connect(rightDelay);
  rightDelay.connect(rightPanner);
  rightPanner.connect(wetOutputNode);

  rightDelay.connect(feedbackGain);
  feedbackGain.connect(leftDelay);

  const applyPingPongParams = (params) => {
    if (timeTracker.applyParams(params)) {
      const nextDelaySec = timeTracker.resolveSeconds();
      nativeRampTo(leftDelay.delayTime, nextDelaySec, PARAM_SMOOTHING_RAMP_SEC);
      nativeRampTo(
        rightDelay.delayTime,
        nextDelaySec,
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

  const cleanupPingPongNodes = () => {
    safelyDisconnectAudioNode(feedbackGain);
    safelyDisconnectAudioNode(leftDelay);
    safelyDisconnectAudioNode(rightDelay);
    safelyDisconnectAudioNode(leftPanner);
    safelyDisconnectAudioNode(rightPanner);
  };

  return createDryWetEffectWrapper({
    ctx,
    nodeKey: deviceConfig.nodeKey,
    label: deviceConfig.label,
    effectInputNode: wetInputNode,
    effectOutputNode: wetOutputNode,
    onParamUpdate: applyPingPongParams,
    onDispose: cleanupPingPongNodes,
  });
};
