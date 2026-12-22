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
import { createNativeChorusDevice } from '../../dsp/shared/nativeChorusEffect';
import { createNativeDelayDevice } from '../../dsp/shared/nativeDelayEffect';
import { createNativePingPongDevice } from '../../dsp/shared/nativePingPongEffect';
import { createNativeReverbDevice } from '../../dsp/shared/nativeReverbEffect';
import { createNativeAutoPannerDevice } from '../../dsp/shared/nativeAutoPannerEffect';
import { createNativePhaserDevice } from '../../dsp/shared/nativePhaserEffect';
import { createNativeTremoloDevice } from '../../dsp/shared/nativeTremoloEffect';
import { createNativeFreqShifterDevice } from '../../dsp/shared/nativeFreqShifterEffect';
import { createNativePitchShifterDevice } from '../../dsp/shared/nativePitchShifterEffect';

const NATIVE_DEVICE_FACTORIES = Object.freeze({
  saturator: createNativeSaturatorDevice,
  crusher: createNativeBitcrusherDevice,
  distortion: createNativeDistortionDevice,
  chorus: createNativeChorusDevice,
  delay: createNativeDelayDevice,
  pingpong: createNativePingPongDevice,
  reverb: createNativeReverbDevice,
  panner: createNativeAutoPannerDevice,
  phaser: createNativePhaserDevice,
  tremolo: createNativeTremoloDevice,
  freqShifter: createNativeFreqShifterDevice,
  pitchShifter: createNativePitchShifterDevice,
});

const EMPTY_EFFECTS_CHAIN = Object.freeze([]);
const EMPTY_EFFECT_DEVICES = Object.freeze({});

const isContextMissing = (ctx) => !ctx;

const hasInternalConnectMethod = (node) =>
  Boolean(node && typeof node.connectInternal === 'function');

const hasDeviceFactory = (deviceKey) =>
  Boolean(NATIVE_DEVICE_FACTORIES[deviceKey]);

const routeSourceToRack = (rawSynth, pannerNode) => {
  if (hasInternalConnectMethod(rawSynth)) {
    rawSynth.connectInternal(pannerNode);
    return;
  }

  establishAudioConnection(rawSynth, pannerNode);
};

const buildNativeEffectDevices = (ctx, effectDevices) => {
  const devicesMap = effectDevices ?? EMPTY_EFFECT_DEVICES;
  const nativeDevices = {};

  Object.entries(NATIVE_DEVICE_FACTORIES).forEach(([deviceKey, createFn]) => {
    const deviceConfig = devicesMap[deviceKey];
    if (deviceConfig?.nodeKey) {
      nativeDevices[deviceConfig.nodeKey] = createFn(ctx, deviceConfig);
    }
  });

  return nativeDevices;
};

const resolveOrderedChainNodes = (
  pannerNode,
  outputGainNode,
  effectsChain,
  effectDevices,
  nativeDevices,
) => {
  const chainKeys = Array.isArray(effectsChain)
    ? effectsChain
    : EMPTY_EFFECTS_CHAIN;
  const devicesMap = effectDevices ?? EMPTY_EFFECT_DEVICES;

  const activeEffectNodes = chainKeys
    .filter((deviceKey) => hasDeviceFactory(deviceKey))
    .map((deviceKey) => devicesMap[deviceKey]?.nodeKey)
    .map((nodeKey) => (nodeKey ? nativeDevices[nodeKey] : null))
    .filter(Boolean);

  return [pannerNode, ...activeEffectNodes, outputGainNode];
};

const disposeRackResources = (
  lfoController,
  nativeDevices,
  pannerNode,
  outputGainNode,
  rawSynth,
) => {
  safelyDisposeNode(lfoController);
  Object.values(nativeDevices).forEach((device) => safelyDisposeNode(device));
  safelyDisconnectNode(pannerNode);
  safelyDisconnectNode(outputGainNode);
  safelyDisposeNode(rawSynth);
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
  const nativeDevices = buildNativeEffectDevices(ctx, effectDevices);

  const orderedActiveNodes = resolveOrderedChainNodes(
    pannerNode,
    outputGainNode,
    effectsChain,
    effectDevices,
    nativeDevices,
  );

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
      disposeRackResources(
        rack.lfoController,
        nativeDevices,
        pannerNode,
        outputGainNode,
        rawSynth,
      );
    },
  };

  rack.lfoController = createNativeLfoController(ctx, rack);

  return rack;
};
