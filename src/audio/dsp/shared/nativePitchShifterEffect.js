import {
  EQUAL_TEMPERAMENT_RATIO_BASE,
  PARAM_SMOOTHING_RAMP_SEC,
  SEMITONES_PER_OCTAVE,
  SIGNAL_MAX_AMPLITUDE,
  WAVEFORM_SAWTOOTH,
  ZERO_AUDIO_AMPLITUDE,
} from '../../../constants/audioEngineConfig';
import { nativeRampTo } from './audioGraphUtils';
import {
  createDryWetEffectWrapper,
  safelyDisconnectAudioNode,
} from './nativeEffectWrapper';

const DEFAULT_PITCH_SEMITONES = 0;
const MIN_PITCH_SEMITONES = -12;
const MAX_PITCH_SEMITONES = 12;
const GRAIN_WINDOW_SEC = 0.05;
const MAX_PITCH_DELAY_SEC = 0.2;
const HALF_WINDOW_DIVISOR = 2;
const WINDOW_BUFFER_SAMPLES = 512;

const isFiniteNumber = (val) =>
  typeof val === 'number' && !Number.isNaN(val) && Number.isFinite(val);

const isPitchParamPresent = (params) => isFiniteNumber(params?.pitch);

const clampSemitones = (semitones) =>
  Math.min(MAX_PITCH_SEMITONES, Math.max(MIN_PITCH_SEMITONES, semitones));

const calculateModulationParams = (semitones) => {
  const safeSemitones = clampSemitones(semitones);
  const ratio = Math.pow(
    EQUAL_TEMPERAMENT_RATIO_BASE,
    safeSemitones / SEMITONES_PER_OCTAVE,
  );
  const deltaRatio = SIGNAL_MAX_AMPLITUDE - ratio;
  const sweepRateHz = Math.abs(deltaRatio) / GRAIN_WINDOW_SEC;
  const signedDepth =
    deltaRatio >= ZERO_AUDIO_AMPLITUDE
      ? GRAIN_WINDOW_SEC / HALF_WINDOW_DIVISOR
      : -GRAIN_WINDOW_SEC / HALF_WINDOW_DIVISOR;

  return { sweepRateHz, signedDepth };
};

const createHannWindowBuffer = (ctx, phaseOffset) => {
  const buffer = ctx.createBuffer(1, WINDOW_BUFFER_SAMPLES, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  for (let i = 0; i < WINDOW_BUFFER_SAMPLES; i++) {
    const phase =
      (i / WINDOW_BUFFER_SAMPLES + phaseOffset) % SIGNAL_MAX_AMPLITUDE;
    data[i] = Math.sin(Math.PI * phase);
  }

  return buffer;
};

const safelyStopSourceNode = (node) => {
  try {
    node.stop();
  } catch (e) {}
  safelyDisconnectAudioNode(node);
};

export const createNativePitchShifterDevice = (ctx, deviceConfig) => {
  const defaultParams = deviceConfig?.defaultParams ?? {};
  const initialMod = calculateModulationParams(
    defaultParams.pitch ?? DEFAULT_PITCH_SEMITONES,
  );
  const baseDelaySec = GRAIN_WINDOW_SEC / HALF_WINDOW_DIVISOR;

  const wetInputNode = ctx.createGain();
  const wetOutputNode = ctx.createGain();

  const delayA = ctx.createDelay(MAX_PITCH_DELAY_SEC);
  const delayB = ctx.createDelay(MAX_PITCH_DELAY_SEC);
  delayA.delayTime.value = baseDelaySec;
  delayB.delayTime.value = baseDelaySec;

  const windowGainA = ctx.createGain();
  const windowGainB = ctx.createGain();
  windowGainA.gain.value = ZERO_AUDIO_AMPLITUDE;
  windowGainB.gain.value = ZERO_AUDIO_AMPLITUDE;

  const modOsc = ctx.createOscillator();
  modOsc.type = WAVEFORM_SAWTOOTH;
  modOsc.frequency.value = initialMod.sweepRateHz;

  const modDepthA = ctx.createGain();
  const modDepthB = ctx.createGain();
  modDepthA.gain.value = initialMod.signedDepth;
  modDepthB.gain.value = -initialMod.signedDepth;

  const windowSourceA = ctx.createBufferSource();
  windowSourceA.buffer = createHannWindowBuffer(ctx, 0);
  windowSourceA.loop = true;

  const windowSourceB = ctx.createBufferSource();
  windowSourceB.buffer = createHannWindowBuffer(ctx, 1 / HALF_WINDOW_DIVISOR);
  windowSourceB.loop = true;

  modOsc.connect(modDepthA);
  modOsc.connect(modDepthB);
  modDepthA.connect(delayA.delayTime);
  modDepthB.connect(delayB.delayTime);

  windowSourceA.connect(windowGainA.gain);
  windowSourceB.connect(windowGainB.gain);

  wetInputNode.connect(delayA);
  wetInputNode.connect(delayB);
  delayA.connect(windowGainA);
  delayB.connect(windowGainB);
  windowGainA.connect(wetOutputNode);
  windowGainB.connect(wetOutputNode);

  modOsc.start(ctx.currentTime);
  windowSourceA.start(ctx.currentTime);
  windowSourceB.start(ctx.currentTime);

  const applyPitchShifterParams = (params) => {
    if (!isPitchParamPresent(params)) return;

    const nextMod = calculateModulationParams(params.pitch);
    nativeRampTo(
      modOsc.frequency,
      nextMod.sweepRateHz,
      PARAM_SMOOTHING_RAMP_SEC,
    );
    nativeRampTo(modDepthA.gain, nextMod.signedDepth, PARAM_SMOOTHING_RAMP_SEC);
    nativeRampTo(
      modDepthB.gain,
      -nextMod.signedDepth,
      PARAM_SMOOTHING_RAMP_SEC,
    );
  };

  const cleanupPitchShifterNodes = () => {
    safelyStopSourceNode(modOsc);
    safelyStopSourceNode(windowSourceA);
    safelyStopSourceNode(windowSourceB);
    safelyDisconnectAudioNode(modDepthA);
    safelyDisconnectAudioNode(modDepthB);
    safelyDisconnectAudioNode(delayA);
    safelyDisconnectAudioNode(delayB);
    safelyDisconnectAudioNode(windowGainA);
    safelyDisconnectAudioNode(windowGainB);
  };

  return createDryWetEffectWrapper({
    ctx,
    nodeKey: deviceConfig.nodeKey,
    label: deviceConfig.label,
    effectInputNode: wetInputNode,
    effectOutputNode: wetOutputNode,
    onParamUpdate: applyPitchShifterParams,
    onDispose: cleanupPitchShifterNodes,
  });
};
