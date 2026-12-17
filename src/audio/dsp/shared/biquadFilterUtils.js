import {
  FILTER_TYPE_LOWPASS,
  FILTER_TYPE_HIGHPASS,
  FILTER_Q_RESONANCE_MULTIPLIER,
} from '../../../constants/audioEngineConfig';
import { mapLinearSliderToLogFrequency } from '../../../utils/math/audioMathUtils';

const isAudioNodePresent = (node) => Boolean(node);

const hasActiveFilterNode = (filterNode, ctx) => Boolean(filterNode && ctx);

const scheduleAudioParamValue = (audioParam, value, time) => {
  audioParam.cancelScheduledValues(time);
  audioParam.setValueAtTime(value, time);
};

export const scaleFilterResonanceQ = (qValue) =>
  qValue * FILTER_Q_RESONANCE_MULTIPLIER;

export const createConfiguredBiquadFilter = (
  ctx,
  filterType,
  sliderCutoffHz,
  scaledQValue,
) => {
  const filterNode = ctx.createBiquadFilter();
  filterNode.type = filterType;
  filterNode.frequency.value = mapLinearSliderToLogFrequency(sliderCutoffHz);
  filterNode.Q.value = scaledQValue;
  return filterNode;
};

export const buildDualBiquadFilterChain = (
  ctx,
  lowpassCutoffHz,
  highpassCutoffHz,
  rawQValue,
) => {
  const scaledQ = scaleFilterResonanceQ(rawQValue);

  const nativeBiquad = createConfiguredBiquadFilter(
    ctx,
    FILTER_TYPE_LOWPASS,
    lowpassCutoffHz,
    scaledQ,
  );

  const nativeHighpassBiquad = createConfiguredBiquadFilter(
    ctx,
    FILTER_TYPE_HIGHPASS,
    highpassCutoffHz,
    scaledQ,
  );

  nativeBiquad.connect(nativeHighpassBiquad);

  return { nativeBiquad, nativeHighpassBiquad };
};

export const updateBiquadFilterFrequency = (
  filterNode,
  ctx,
  sliderCutoffHz,
) => {
  if (hasActiveFilterNode(filterNode, ctx)) {
    const logFrequency = mapLinearSliderToLogFrequency(sliderCutoffHz);
    scheduleAudioParamValue(
      filterNode.frequency,
      logFrequency,
      ctx.currentTime,
    );
  }
};

export const updateDualBiquadResonanceQ = (
  lowpassNode,
  highpassNode,
  ctx,
  rawQValue,
) => {
  if (!hasActiveFilterNode(lowpassNode, ctx)) return;

  const scaledQ = scaleFilterResonanceQ(rawQValue);
  const currentTime = ctx.currentTime;

  scheduleAudioParamValue(lowpassNode.Q, scaledQ, currentTime);

  if (isAudioNodePresent(highpassNode)) {
    scheduleAudioParamValue(highpassNode.Q, scaledQ, currentTime);
  }
};

export const safelyDisconnectFilterNode = (filterNode) => {
  if (!isAudioNodePresent(filterNode)) return;
  try {
    filterNode.disconnect();
  } catch (e) {}
};

export const disconnectDualBiquadChain = (lowpassNode, highpassNode) => {
  safelyDisconnectFilterNode(lowpassNode);
  safelyDisconnectFilterNode(highpassNode);
};
