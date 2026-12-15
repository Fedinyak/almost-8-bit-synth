import { getNativeContext } from '../../context/nativeContext';

const isOutputNodeMissing = (instance) => !instance || !instance.output;

const isAudioNodeConnectable = (node) =>
  Boolean(node && typeof node.connect === 'function');

const hasDisconnectMethod = (node) =>
  Boolean(node && typeof node.disconnect === 'function');

const hasDestinationMethod = (channel) =>
  Boolean(channel && typeof channel.toDestination === 'function');

const hasAnalyserNode = (analyser) => Boolean(analyser);

const resolveChannelInput = (channel) => channel.input || channel;

const safelyDisconnectOutput = (outputNode) => {
  if (!hasDisconnectMethod(outputNode)) return;

  try {
    outputNode.disconnect();
  } catch (error) {}
};

const routeThroughMixerChannel = (ctx, outputNode, channel, analyser) => {
  outputNode.connect(resolveChannelInput(channel));

  if (hasAnalyserNode(analyser)) {
    channel.connect(analyser);
  }

  if (hasDestinationMethod(channel)) {
    channel.toDestination();
    return;
  }

  channel.connect(ctx.destination);
};

export const connectSynthToMixer = (synthInstance, channel, analyser) => {
  if (isOutputNodeMissing(synthInstance) || !isAudioNodeConnectable(channel)) {
    return;
  }

  const { output } = synthInstance;
  safelyDisconnectOutput(output);

  const ctx = getNativeContext();
  routeThroughMixerChannel(ctx, output, channel, analyser);
};
