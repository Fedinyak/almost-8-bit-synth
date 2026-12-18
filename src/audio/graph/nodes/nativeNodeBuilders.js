import {
  SIGNAL_MAX_AMPLITUDE,
  INITIAL_PANNER_CENTER_VALUE,
  AUDIO_CHAIN_LOOP_OFFSET,
} from '../../../constants/audioEngineConfig';

const isNativeNodeConnectable = (node) =>
  Boolean(node && typeof node.connect === 'function');

const hasDisconnectMethod = (node) =>
  Boolean(node && typeof node.disconnect === 'function');

const hasDisposeMethod = (node) =>
  Boolean(node && typeof node.dispose === 'function');

const resolveAudioDestination = (target) => target?.input || target;

export const createUnityGainNode = (ctx) => {
  const gainNode = ctx.createGain();
  gainNode.gain.value = SIGNAL_MAX_AMPLITUDE;
  return gainNode;
};

export const createCenterPannerNode = (ctx) => {
  const pannerNode = ctx.createStereoPanner();
  pannerNode.pan.value = INITIAL_PANNER_CENTER_VALUE;
  return pannerNode;
};

export const establishAudioConnection = (source, target) => {
  const destination = resolveAudioDestination(target);
  if (isNativeNodeConnectable(source) && destination) {
    source.connect(destination);
  }
};

export const safelyDisconnectNode = (node) => {
  if (hasDisconnectMethod(node)) {
    node.disconnect();
  }
};

export const safelyDisposeNode = (node) => {
  if (hasDisposeMethod(node)) {
    node.dispose();
  }
};

export const connectAudioChainPipeline = (nodes) => {
  const lastIndex = nodes.length - AUDIO_CHAIN_LOOP_OFFSET;

  for (let i = 0; i < lastIndex; i++) {
    establishAudioConnection(nodes[i], nodes[i + AUDIO_CHAIN_LOOP_OFFSET]);
  }
};
