import { ZERO_AUDIO_AMPLITUDE } from '../../constants/audioEngineConfig';
import {
  WAV_EXPORT_LIMITS,
  DEFAULT_WAV_PROFILE_ID,
  resolveWavProfile,
  encodeStereoBlockToProfileBytes,
  buildWavBlobFromEncodedChunks,
} from './wavEncoder';

const WORKLET_PROCESSOR_NAME = 'gbox-master-wav-tap';
const WORKLET_MODULE_SOURCE = `
class GboxMasterWavTapProcessor extends AudioWorkletProcessor {
  process(inputs) {
    const input = inputs[0];
    if (input && input.length > 0) {
      const left = input[0];
      const right = input[1] || input[0];
      this.port.postMessage({
        left: left.slice(0),
        right: right.slice(0),
      });
    }
    return true;
  }
}
registerProcessor('${WORKLET_PROCESSOR_NAME}', GboxMasterWavTapProcessor);
`;

const WORKLET_REGISTERED_CONTEXTS = new WeakSet();
const INITIAL_INDEX = 0;
const MONO_CHANNEL_INDEX = 0;
const RIGHT_CHANNEL_INDEX = 1;
const RECORDING_PHASE_MAIN = 'main';
const RECORDING_PHASE_TAIL = 'tail';
const RECORDING_PHASE_IDLE = 'idle';

const isPresent = (target) => Boolean(target);
const isTailPhase = (phase) => phase === RECORDING_PHASE_TAIL;
const isActivePhase = (phase) => phase !== RECORDING_PHASE_IDLE;
const isBelowSilenceThreshold = (peak) =>
  peak < WAV_EXPORT_LIMITS.SILENCE_PEAK_THRESHOLD;

const ensureWorkletLoaded = async (ctx) => {
  if (WORKLET_REGISTERED_CONTEXTS.has(ctx)) return;

  const moduleBlob = new Blob([WORKLET_MODULE_SOURCE], {
    type: 'application/javascript',
  });
  const moduleUrl = URL.createObjectURL(moduleBlob);

  try {
    await ctx.audioWorklet.addModule(moduleUrl);
    WORKLET_REGISTERED_CONTEXTS.add(ctx);
  } finally {
    URL.revokeObjectURL(moduleUrl);
  }
};

const measureStereoPeak = (leftChannel, rightChannel) => {
  let maxPeak = ZERO_AUDIO_AMPLITUDE;
  const frameCount = leftChannel.length;

  for (let i = INITIAL_INDEX; i < frameCount; i++) {
    const leftAbs = Math.abs(leftChannel[i]);
    const rightAbs = Math.abs(rightChannel[i]);
    const framePeak = leftAbs > rightAbs ? leftAbs : rightAbs;
    if (framePeak > maxPeak) {
      maxPeak = framePeak;
    }
  }

  return maxPeak;
};

const applyLinearFadeOut = (leftChannel, rightChannel, fadeFrames) => {
  const count = Math.min(fadeFrames, leftChannel.length);
  const startOffset = leftChannel.length - count;

  for (let i = INITIAL_INDEX; i < count; i++) {
    const gain = 1 - i / count;
    leftChannel[startOffset + i] *= gain;
    rightChannel[startOffset + i] *= gain;
  }
};

export const resolveTailSilenceHoldSec = (maxActiveDelaySec) =>
  Math.max(
    WAV_EXPORT_LIMITS.MIN_SILENCE_HOLD_SEC,
    (maxActiveDelaySec ?? ZERO_AUDIO_AMPLITUDE) +
      WAV_EXPORT_LIMITS.DELAY_SILENCE_MARGIN_SEC,
  );

export const createMasterWavRecorder = async ({
  ctx,
  sourceNode,
  profileId = DEFAULT_WAV_PROFILE_ID,
  maxActiveDelaySec = ZERO_AUDIO_AMPLITUDE,
  projectSnapshot = null,
  onTailStop,
}) => {
  await ensureWorkletLoaded(ctx);

  const profile = resolveWavProfile(profileId);
  const tapNode = new AudioWorkletNode(ctx, WORKLET_PROCESSOR_NAME, {
    numberOfInputs: 1,
    numberOfOutputs: 1,
    outputChannelCount: [WAV_EXPORT_LIMITS.STEREO_CHANNELS],
  });
  const silentSink = ctx.createGain();
  silentSink.gain.value = ZERO_AUDIO_AMPLITUDE;

  sourceNode.connect(tapNode);
  tapNode.connect(silentSink);
  silentSink.connect(ctx.destination);

  const encodedChunks = [];
  const silenceHoldSec = resolveTailSilenceHoldSec(maxActiveDelaySec);
  let phase = RECORDING_PHASE_MAIN;
  let tailElapsedSec = ZERO_AUDIO_AMPLITUDE;
  let silenceElapsedSec = ZERO_AUDIO_AMPLITUDE;
  let lastLeftBlock = null;
  let lastRightBlock = null;
  let isFinalized = false;

  const disconnectTap = () => {
    try {
      sourceNode.disconnect(tapNode);
    } catch (e) {}
    try {
      tapNode.disconnect();
      silentSink.disconnect();
    } catch (e) {}
    tapNode.port.onmessage = null;
  };

  const finalizeRecording = () => {
    if (isFinalized) return null;
    isFinalized = true;
    phase = RECORDING_PHASE_IDLE;
    disconnectTap();

    if (isPresent(lastLeftBlock) && isPresent(lastRightBlock)) {
      const fadeFrames = Math.max(
        1,
        Math.round(ctx.sampleRate * WAV_EXPORT_LIMITS.END_FADE_OUT_SEC),
      );
      applyLinearFadeOut(lastLeftBlock, lastRightBlock, fadeFrames);
      encodedChunks[encodedChunks.length - 1] = encodeStereoBlockToProfileBytes(
        lastLeftBlock,
        lastRightBlock,
        profile,
      );
    }

    const wavBlob = buildWavBlobFromEncodedChunks({
      encodedChunks,
      sampleRate: ctx.sampleRate,
      profileId: profile.id,
      projectSnapshot,
    });

    encodedChunks.length = INITIAL_INDEX;
    lastLeftBlock = null;
    lastRightBlock = null;

    return wavBlob;
  };

  tapNode.port.onmessage = (event) => {
    if (!isActivePhase(phase)) return;

    const left = event.data?.[MONO_CHANNEL_INDEX] ?? event.data?.left;
    const right = event.data?.[RIGHT_CHANNEL_INDEX] ?? event.data?.right;
    if (!isPresent(left) || !isPresent(right)) return;

    lastLeftBlock = left;
    lastRightBlock = right;
    encodedChunks.push(encodeStereoBlockToProfileBytes(left, right, profile));

    if (!isTailPhase(phase)) return;

    const blockDurationSec = left.length / ctx.sampleRate;
    const peak = measureStereoPeak(left, right);
    tailElapsedSec += blockDurationSec;
    silenceElapsedSec = isBelowSilenceThreshold(peak)
      ? silenceElapsedSec + blockDurationSec
      : ZERO_AUDIO_AMPLITUDE;

    const reachedSilenceEnd = silenceElapsedSec >= silenceHoldSec;
    const reachedTailLimit =
      tailElapsedSec >= WAV_EXPORT_LIMITS.MAX_TAIL_DURATION_SEC;

    if (reachedSilenceEnd || reachedTailLimit) {
      const finishedBlob = finalizeRecording();
      if (finishedBlob && typeof onTailStop === 'function') {
        onTailStop(finishedBlob);
      }
    }
  };

  return {
    enterTailPhase() {
      if (phase !== RECORDING_PHASE_MAIN) return;
      phase = RECORDING_PHASE_TAIL;
      tailElapsedSec = ZERO_AUDIO_AMPLITUDE;
      silenceElapsedSec = ZERO_AUDIO_AMPLITUDE;
    },

    stopNow() {
      return finalizeRecording();
    },
  };
};
