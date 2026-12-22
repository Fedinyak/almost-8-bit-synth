import {
  FILTER_TYPE_LOWPASS,
  FILTER_TYPE_HIGHPASS,
  FILTER_Q_RESONANCE_MULTIPLIER,
  PARAM_SMOOTHING_RAMP_SEC,
} from '../../../constants/audioEngineConfig';
import { mapLinearSliderToLogFrequency } from '../../../utils/math/audioMathUtils';
import { nativeRampTo } from './audioGraphUtils';

const isAudioNodePresent = (node) => Boolean(node);

const hasActiveFilterNode = (filterNode, ctx) => Boolean(filterNode && ctx);

const readFilterFrequencyParam = (filterNode) => filterNode.frequency;

const readFilterResonanceParam = (filterNode) => filterNode.Q;

const smoothAudioParamValue = (audioParam, value) => {
  nativeRampTo(audioParam, value, PARAM_SMOOTHING_RAMP_SEC);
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
  readFilterFrequencyParam(filterNode).value =
    mapLinearSliderToLogFrequency(sliderCutoffHz);
  readFilterResonanceParam(filterNode).value = scaledQValue;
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
  if (!hasActiveFilterNode(filterNode, ctx)) return;

  const logFrequency = mapLinearSliderToLogFrequency(sliderCutoffHz);
  smoothAudioParamValue(readFilterFrequencyParam(filterNode), logFrequency);
};

export const updateDualBiquadResonanceQ = (
  lowpassNode,
  highpassNode,
  ctx,
  rawQValue,
) => {
  if (!hasActiveFilterNode(lowpassNode, ctx)) return;

  const scaledQ = scaleFilterResonanceQ(rawQValue);
  smoothAudioParamValue(readFilterResonanceParam(lowpassNode), scaledQ);

  if (isAudioNodePresent(highpassNode)) {
    smoothAudioParamValue(readFilterResonanceParam(highpassNode), scaledQ);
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
