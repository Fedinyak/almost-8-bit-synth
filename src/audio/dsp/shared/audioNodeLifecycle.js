import { PARAM_SMOOTHING_RAMP_SEC } from '../../../constants/audioEngineConfig';
import { dbToLinearGain } from '../../../utils/math/audioMathUtils';
import { nativeRampTo } from './audioGraphUtils';

const hasActiveAudioOutput = (gainNode, ctx) => Boolean(gainNode && ctx);

const hasDisposeFunction = (container) =>
  typeof container?.dispose === 'function';

const canDisconnectOutputNode = (state) =>
  Boolean(state?.outputNode && state?.isConnectedToHardware);

const resolveVolumeGainNode = (state) =>
  state?.rackOutputNode || state?.outputNode;

const readGainAudioParam = (gainNode) => gainNode.gain;

export const hasDisposeMethod = (container) =>
  Boolean(container && hasDisposeFunction(container));

export const updateHardwareVolume = (state, decibelsValue) => {
  const targetGainNode = resolveVolumeGainNode(state);
  const audioContext = state?.ctx;

  if (!hasActiveAudioOutput(targetGainNode, audioContext)) return;

  const targetGainParam = readGainAudioParam(targetGainNode);
  const targetLinearGain = dbToLinearGain(decibelsValue);
  nativeRampTo(targetGainParam, targetLinearGain, PARAM_SMOOTHING_RAMP_SEC);
};

export const executeHardwareDisconnect = (state) => {
  if (!canDisconnectOutputNode(state)) return;

  try {
    state.outputNode.disconnect();
    state.isConnectedToHardware = false;
  } catch (e) {}
};
