import { getNativeContext } from '../../context/nativeContext';
import {
  buildVirtualHardwareRegistry,
  buildVirtualModulationStubs,
} from './effectsRackStubs';
import {
  createUnityGainNode,
  createCenterPannerNode,
  establishAudioConnection,
  safelyDisconnectNode,
  safelyDisposeNode,
  connectAudioChainPipeline,
} from '../nodes/nativeNodeBuilders';
import { createNativeLfoController } from '../../dsp/shared/nativeLfoEngine';
import {
  createNativeSaturatorDevice,
  createNativeDistortionDevice,
  createNativeBitcrusherDevice,
} from '../../dsp/shared/nativeWaveShaperEffects';

const isContextMissing = (ctx) => !ctx;
const hasInternalConnectMethod = (node) =>
  Boolean(node && typeof node.connectInternal === 'function');

const routeSourceToRack = (rawSynth, pannerNode) => {
  if (hasInternalConnectMethod(rawSynth)) {
    rawSynth.connectInternal(pannerNode);
    return;
  }

  establishAudioConnection(rawSynth, pannerNode);
};

const buildNativeWaveShaperDevices = (ctx, effectDevices) => {
  const devices = {};

  if (effectDevices?.saturator) {
    devices[effectDevices.saturator.nodeKey] = createNativeSaturatorDevice(
      ctx,
      effectDevices.saturator,
    );
  }

  if (effectDevices?.crusher) {
    devices[effectDevices.crusher.nodeKey] = createNativeBitcrusherDevice(
      ctx,
      effectDevices.crusher,
    );
  }

  if (effectDevices?.distortion) {
    devices[effectDevices.distortion.nodeKey] = createNativeDistortionDevice(
      ctx,
      effectDevices.distortion,
    );
  }

  return devices;
};

export const wrapInstrumentWithEffects = (
  rawSynth,
  instrumentPreset,
  effectsChain,
  effectDevices,
) => {
  const ctx = getNativeContext();
  if (isContextMissing(ctx)) return null;

  const pannerNode = createCenterPannerNode(ctx);
  const outputGainNode = createUnityGainNode(ctx);
  const nativeDevices = buildNativeWaveShaperDevices(ctx, effectDevices);

  const orderedActiveNodes = [
    pannerNode,
    nativeDevices.fxSaturator,
    nativeDevices.fxBitcrusher,
    nativeDevices.fxDistortion,
    outputGainNode,
  ].filter(Boolean);

  connectAudioChainPipeline(orderedActiveNodes);
  outputGainNode.connect(ctx.destination);
  routeSourceToRack(rawSynth, pannerNode);

  const rack = {
    instrument: rawSynth,
    ...buildVirtualHardwareRegistry(),
    ...nativeDevices,
    ...buildVirtualModulationStubs(),
    panner: pannerNode,
    output: outputGainNode,
    lfoController: null,

    dispose() {
      safelyDisposeNode(rack.lfoController);
      Object.values(nativeDevices).forEach((device) =>
        safelyDisposeNode(device),
      );
      safelyDisconnectNode(pannerNode);
      safelyDisconnectNode(outputGainNode);
      safelyDisposeNode(rawSynth);
    },
  };

  rack.lfoController = createNativeLfoController(ctx, rack);

  return rack;
};
