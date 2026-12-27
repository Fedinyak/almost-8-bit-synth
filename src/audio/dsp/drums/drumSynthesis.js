import {
  SIGNAL_MAX_AMPLITUDE,
  DSP_BIPOLAR_RANGE_MULTIPLIER,
  DSP_NOISE_BUFFER_DURATION_SEC,
  DSP_KICK_START_FREQ_HZ,
  DSP_KICK_END_FREQ_HZ,
  DSP_KICK_PITCH_DECAY_SEC,
  DSP_SNARE_FILTER_FREQ_HZ,
  DSP_SNARE_FILTER_Q_VALUE,
  DSP_HATHAT_FILTER_FREQ_HZ,
  DSP_KICK_OSCILLATOR_TYPE,
  DSP_SNARE_FILTER_TYPE,
  DSP_HIHAT_FILTER_TYPE,
  DSP_SNARE_IDENTIFIER_SUBSTRING,
  DSP_MONO_CHANNEL_COUNT,
  DSP_PRIMARY_CHANNEL_INDEX,
  AUDIO_DEFAULT_DETUNE,
  DRUM_DETUNE_SCALE_MULTIPLIER,
} from '../../../constants/audioEngineConfig';

const isSnareDrum = (drumName) =>
  drumName.toLowerCase().includes(DSP_SNARE_IDENTIFIER_SUBSTRING);

const hasDetuneParam = (audioNode) => Boolean(audioNode && audioNode.detune);

const scaleDrumDetuneCents = (detuneValue) => {
  const baseDetune = detuneValue ?? AUDIO_DEFAULT_DETUNE;
  return baseDetune * DRUM_DETUNE_SCALE_MULTIPLIER;
};

const applyNodeDetune = (audioNode, detuneValue, ctxTime) => {
  if (hasDetuneParam(audioNode)) {
    const scaledDetune = scaleDrumDetuneCents(detuneValue);
    audioNode.detune.setValueAtTime(scaledDetune, ctxTime);
  }
};

const detachSourceOnEnded = (sourceNode, targetNode) => {
  sourceNode.onended = () => {
    try {
      sourceNode.disconnect(targetNode);
    } catch (e) {}
  };
};

const generateBipolarWhiteNoiseSample = () =>
  Math.random() * DSP_BIPOLAR_RANGE_MULTIPLIER - SIGNAL_MAX_AMPLITUDE;

// Генерация нативного буфера белого шума
const createNoiseBuffer = (ctx) => {
  const bufferSize = ctx.sampleRate * DSP_NOISE_BUFFER_DURATION_SEC;
  const buffer = ctx.createBuffer(
    DSP_MONO_CHANNEL_COUNT,
    bufferSize,
    ctx.sampleRate,
  );
  const channelData = buffer.getChannelData(DSP_PRIMARY_CHANNEL_INDEX);

  for (let i = 0; i < bufferSize; i++) {
    channelData[i] = generateBipolarWhiteNoiseSample();
  }
  return buffer;
};

const configureNoiseFilter = (filter, drumName, ctxTime, detuneValue) => {
  if (isSnareDrum(drumName)) {
    filter.type = DSP_SNARE_FILTER_TYPE;
    filter.frequency.setValueAtTime(DSP_SNARE_FILTER_FREQ_HZ, ctxTime);
    filter.Q.value = DSP_SNARE_FILTER_Q_VALUE;
    applyNodeDetune(filter, detuneValue, ctxTime);
    return;
  }

  filter.type = DSP_HIHAT_FILTER_TYPE;
  filter.frequency.setValueAtTime(DSP_HATHAT_FILTER_FREQ_HZ, ctxTime);
  applyNodeDetune(filter, detuneValue, ctxTime);
};

// Низкоуровневый синтез MembraneSynth (Бочка / Кик)
export const synthesisMembraneDrum = (
  ctx,
  targetNode,
  ctxTime,
  duration,
  detuneValue = AUDIO_DEFAULT_DETUNE,
  oscillatorType = DSP_KICK_OSCILLATOR_TYPE,
) => {
  const osc = ctx.createOscillator();
  osc.type = oscillatorType || DSP_KICK_OSCILLATOR_TYPE;
  osc.frequency.setValueAtTime(DSP_KICK_START_FREQ_HZ, ctxTime);
  osc.frequency.exponentialRampToValueAtTime(
    DSP_KICK_END_FREQ_HZ,
    ctxTime + DSP_KICK_PITCH_DECAY_SEC,
  );
  applyNodeDetune(osc, detuneValue, ctxTime);
  osc.connect(targetNode);
  detachSourceOnEnded(osc, targetNode);
  osc.start(ctxTime);
  osc.stop(ctxTime + duration);
};

// Низкоуровневый синтез NoiseSynth/MetalSynth (Снейр / Хэт)
export const synthesisNoiseDrum = (
  ctx,
  targetNode,
  drumName,
  ctxTime,
  duration,
  detuneValue = AUDIO_DEFAULT_DETUNE,
) => {
  const noiseSource = ctx.createBufferSource();
  noiseSource.buffer = createNoiseBuffer(ctx);

  const filter = ctx.createBiquadFilter();
  configureNoiseFilter(filter, drumName, ctxTime, detuneValue);

  noiseSource.connect(filter);
  filter.connect(targetNode);
  noiseSource.start(ctxTime);
  noiseSource.stop(ctxTime + duration);
};
