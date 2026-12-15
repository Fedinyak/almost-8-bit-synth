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

  return {
    instrument: rawSynth,
    ...buildVirtualHardwareRegistry(),
    ...buildVirtualModulationStubs(),
    panner: pannerNode,
    output: outputGainNode,

    dispose() {
      safelyDisconnectNode(pannerNode);
      safelyDisconnectNode(outputGainNode);
      safelyDisposeNode(rawSynth);
    },
  };
};
