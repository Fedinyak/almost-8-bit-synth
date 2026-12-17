import { DSP_SILENT_INITIAL_FREQUENCY_HZ } from '../../../constants/audioEngineConfig';
import { extractNativeAudioContext, getOscillatorType } from './synthHardware';
import { assembleNativeSynthGraph } from './synthEngineModel';
import {
  applyOscillatorParameters,
  applyEnvelopeAutomations,
  applyFilterEnvelopeAutomations,
} from './synthSynthesis';
import { applyPitchSmoothingRamp } from './synthAudioGraph';

const UNITY_ENVELOPE_DECIBELS = 0;

export const initializeNativeSynthGraph = (state, pannerNode) => {
  state.ctx = extractNativeAudioContext(pannerNode);

  const nativeGraph = assembleNativeSynthGraph(state, pannerNode);
  state.vcaNode = nativeGraph.vcaNode;
  state.outputNode = nativeGraph.outputNode;
  state.nativeBiquad = nativeGraph.nativeBiquad;
  state.nativeHighpassBiquad = nativeGraph.nativeHighpassBiquad;
  state.filterEnvModSource = nativeGraph.filterEnvModSource;
  state.filterEnvModAnalyser = nativeGraph.filterEnvModAnalyser;
  state.filterEnvModBuffer = nativeGraph.filterEnvModBuffer;
  state.isInitialized = true;
};

export const setupEternalMonoOscillator = (state, presetConfig) => {
  const osc = state.ctx.createOscillator();
  applyOscillatorParameters(
    osc,
    getOscillatorType(presetConfig),
    DSP_SILENT_INITIAL_FREQUENCY_HZ, // Стартуем в тишину, частота прилетит на первом тике
    state.detuneValue,
    state.nativeBiquad,
  );
  osc.start(state.ctx.currentTime);
  state.nativeOsc = osc; // Фиксируем вечную ноду в стейте чипа
  console.log('   └─> [🎯 ВЕЧНЫЙ МОНОФОНИЧЕСКИЙ ОСЦИЛЛЯТОР ИНИЦИАЛИЗИРОВАН]');
};

export const triggerMonoSynthVoice = (
  state,
  targetFrequency,
  ctxTime,
  parsedDuration,
  synthDefaults,
) => {
  // СТРАТЕГИЯ А: Жесткое нативное моно (Note Stealing / Phase Restart)
  // АНТИ-СЛЭП ЧАСТОТЫ (Pitch De-clicking): Полностью убран ступенчатый setValueAtTime для частоты.
  // Заставляем частоту вечного осциллятора плавно перетечь к новой ноте за ультра-короткий
  // интервал в 2 миллисекунды (0.002s) или за время портаменто, если оно включено.
  applyPitchSmoothingRamp(
    state.nativeOsc,
    targetFrequency,
    ctxTime,
    state.portamentoTime,
  );

  // Запускаем огибающую среза фильтра (если ENV MOD > 0 или модулируется через LFO)
  applyFilterEnvelopeAutomations(
    state.nativeBiquad,
    ctxTime,
    parsedDuration,
    state,
    synthDefaults,
  );

  // Передаем пинок экспоненциальной огибающей громкости, которая сработает синхронно
  applyEnvelopeAutomations(
    state.vcaNode.gain,
    ctxTime,
    parsedDuration,
    UNITY_ENVELOPE_DECIBELS,
    state,
    synthDefaults,
  );
};

export const triggerPolySynthVoice = (
  state,
  presetConfig,
  targetFrequency,
  ctxTime,
  parsedDuration,
  synthDefaults,
) => {
  // СТРАТЕГИЯ Б: Полифонический сэмплерный триггер для перкуссии (Барабанов)
  const osc = state.ctx.createOscillator();

  applyOscillatorParameters(
    osc,
    getOscillatorType(presetConfig),
    targetFrequency,
    state.detuneValue,
    state.nativeBiquad,
  );

  applyEnvelopeAutomations(
    state.vcaNode.gain,
    ctxTime,
    parsedDuration,
    UNITY_ENVELOPE_DECIBELS,
    state,
    synthDefaults,
  );

  const releaseStartTime = ctxTime + parsedDuration;
  osc.start(ctxTime);
  osc.stop(releaseStartTime + state.releaseTime);
};
