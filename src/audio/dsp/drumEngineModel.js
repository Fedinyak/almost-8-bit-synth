import { MEMBRANE_SYNTH_TYPE } from '../../constants/audioEngineConfig';
import { dbToLinearGain } from './drumHardware';
import { synthesisMembraneDrum, synthesisNoiseDrum } from './drumSynthesis';

const hasActiveAudioOutput = (outputNode, ctx) => Boolean(outputNode && ctx);

const canDisconnectOutputNode = (state) =>
  Boolean(state && state.outputNode && state.isConnectedToHardware);

const isMembraneSynth = (typeString) => typeString === MEMBRANE_SYNTH_TYPE;

export const hasDisposeMethod = (container) =>
  Boolean(container && typeof container.dispose === 'function');

export const updateHardwareDrumVolume = (
  { outputNode, ctx },
  decibelsValue,
) => {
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

export const dispatchDrumSynthesis = (
  typeString,
  ctx,
  drumGain,
  drumName,
  ctxTime,
  totalDrumDuration,
) => {
  if (isMembraneSynth(typeString)) {
    synthesisMembraneDrum(ctx, drumGain, ctxTime, totalDrumDuration);
    return;
  }

  synthesisNoiseDrum(ctx, drumGain, drumName, ctxTime, totalDrumDuration);
};
