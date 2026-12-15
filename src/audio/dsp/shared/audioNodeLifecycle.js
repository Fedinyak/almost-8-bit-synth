import { dbToLinearGain } from '../../../utils/math/audioMathUtils';

const hasActiveAudioOutput = (outputNode, ctx) => Boolean(outputNode && ctx);

const canDisconnectOutputNode = (state) =>
  Boolean(state && state.outputNode && state.isConnectedToHardware);

export const hasDisposeMethod = (container) =>
  Boolean(container && typeof container.dispose === 'function');

export const updateHardwareVolume = ({ outputNode, ctx }, decibelsValue) => {
  if (hasActiveAudioOutput(outputNode, ctx)) {
    outputNode.gain.setValueAtTime(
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
