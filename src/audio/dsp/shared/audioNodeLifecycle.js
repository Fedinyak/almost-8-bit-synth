import { dbToLinearGain } from '../../../utils/math/audioMathUtils';

const hasActiveAudioOutput = (gainNode, ctx) => Boolean(gainNode && ctx);

const canDisconnectOutputNode = (state) =>
  Boolean(state && state.outputNode && state.isConnectedToHardware);

const resolveVolumeGainNode = (state) =>
  state?.rackOutputNode || state?.outputNode;

export const hasDisposeMethod = (container) =>
  Boolean(container && typeof container.dispose === 'function');

export const updateHardwareVolume = (state, decibelsValue) => {
  const targetGainNode = resolveVolumeGainNode(state);
  const ctx = state?.ctx;

  if (hasActiveAudioOutput(targetGainNode, ctx)) {
    targetGainNode.gain.setValueAtTime(
      dbToLinearGain(decibelsValue),
      ctx.currentTime,
    );
  }
};

export const executeHardwareDisconnect = (state) => {
  if (canDisconnectOutputNode(state)) {
    try {
      state.outputNode.disconnect();
      state.isConnectedToHardware = false;
    } catch (e) {}
  }
};
