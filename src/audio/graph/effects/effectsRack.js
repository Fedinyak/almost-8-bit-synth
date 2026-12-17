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

  connectAudioChainPipeline([pannerNode, outputGainNode]);
  outputGainNode.connect(ctx.destination);
  routeSourceToRack(rawSynth, pannerNode);

  const rack = {
    instrument: rawSynth,
    ...buildVirtualHardwareRegistry(),
    ...buildVirtualModulationStubs(),
    panner: pannerNode,
    output: outputGainNode,
    lfoController: null,

    dispose() {
      safelyDisposeNode(rack.lfoController);
      safelyDisconnectNode(pannerNode);
      safelyDisconnectNode(outputGainNode);
      safelyDisposeNode(rawSynth);
    },
  };

  rack.lfoController = createNativeLfoController(ctx, rack);

  return rack;
};
