import { noteToFrequency } from './synthMath';
import {
  isValidVolumeNumber,
  isValidDetuneNumber,
  isValidFilterQ,
  extractNativeAudioContext,
  isSynthReadyForPlayback,
  ensureAudioContextIsActive,
  calculateTimelineTimes,
  isAudioEngineContextMissing,
  shouldUpdateActiveAudioHardware,
  DEFAULT_PLAYBACK_DURATION_SEC,
  SYNTH_HARDWARE_DEFAULTS,
} from './synthHardware';
import {
  createInitialSynthState,
  updateHardwareSynthVolume,
  updateHardwareFilterQ,
  executeFilterDisconnect,
  assembleNativeSynthGraph,
} from './synthEngineModel';
import {
  applyOscillatorParameters,
  executeMonoVoiceTrigger,
  executePolyVoiceTrigger,
} from './synthSynthesis';
import {
  isMonoSynthEngine,
  isOscillatorActive,
  hasValidDuration,
} from '../bridge/envelope/synthEnvelopeGuards';

// Импортируем наш выделенный низкоуровневый модуль манипуляций графа
import {
  applyInstantDetune,
  safelyStopHardwareOscillator,
  buildMonoOscillatorTrack,
} from './synthAudioGraph';

// --- САМОДОКУМЕНТИРОВАННЫЕ СЕМАНТИЧЕСКИЕ ПРЕДИКАТЫ ---
const isHardwareActive = (isInitialized, osc) => Boolean(isInitialized && osc);

const shouldUpdateMonoOscillatorDetune = (isMonoEngine, state) =>
  Boolean(
    isMonoEngine && isHardwareActive(state.isInitialized, state.nativeOsc),
  );

const hasActiveMonoOscillator = (isMonoEngine, state) =>
  Boolean(isMonoEngine && isOscillatorActive(state.nativeOsc));

// --- СЕЛЕКТОРЫ И ЧИСТЫЕ ВЫЧИСЛЕНИЯ ---
const resolvePlaybackDuration = (duration) =>
  hasValidDuration(duration) ? duration : DEFAULT_PLAYBACK_DURATION_SEC;

const resolveEnvelopeTargetNode = (state) =>
  state.envelopeNode || state.outputNode;

// --- ДЕКЛАРАТИВНЫЕ СТРОИТЕЛИ ВНУТРЕННЕГО ТРАКТА ---
const initializeNativeGraph = (state, pannerNode) => {
  state.ctx = extractNativeAudioContext(pannerNode);
  const nativeGraph = assembleNativeSynthGraph(state, pannerNode);
  state.outputNode = nativeGraph.outputNode;
  state.nativeBiquad = nativeGraph.nativeBiquad;
  state.isInitialized = true;
};

const setupMonoOscillatorIfRequired = (state, presetConfig, isMonoEngine) => {
  if (!isMonoEngine) return;

  state.nativeOsc = buildMonoOscillatorTrack(
    state,
    presetConfig,
    applyOscillatorParameters,
  );
  console.log('   └─> [🎯 ВЕЧНЫЙ МОНОФОНИЧЕСКИЙ ОСЦИЛЛЯТОР ИНИЦИАЛИЗИРОВАН]');
};

// --- ОСНОВНАЯ ФАБРИКА СИНТ-АДАПТЕРA ---

export const createNativeMonoSynthAdapter = (presetConfig) => {
  console.warn(
    `[🛠️ СИНТ СОЗДАН ЗАНОВО]: Фабрика сработала. Громкость пресета = ${presetConfig?.volume}`,
  );

  const state = createInitialSynthState(presetConfig, SYNTH_HARDWARE_DEFAULTS);
  const isMonoEngine = isMonoSynthEngine(presetConfig?.engineType);

  const adapter = {
    presetConfig,
    releaseTime: state.releaseTime,
    envelope: state,

    getVolume() {
      return state.volumeValue;
    },
    setVolume(val) {
      if (!isValidVolumeNumber(val)) return;
      state.volumeValue = val;

      if (shouldUpdateActiveAudioHardware(state)) {
        updateHardwareSynthVolume(state, val);
      }
    },

    getDetune() {
      return state.detuneValue;
    },
    setDetune(val) {
      if (!isValidDetuneNumber(val)) return;
      state.detuneValue = val;

      if (shouldUpdateMonoOscillatorDetune(isMonoEngine, state)) {
        applyInstantDetune(state.nativeOsc, val, state.ctx.currentTime);
      }
    },

    getFilterQ() {
      return state.filterQValue;
    },
    setFilterQ(val) {
      if (!isValidFilterQ(val)) return;
      state.filterQValue = val;

      if (shouldUpdateActiveAudioHardware(state)) {
        updateHardwareFilterQ(state, val);
      }
    },

    connectInternal(pannerNode) {
      if (isAudioEngineContextMissing(state)) {
        initializeNativeGraph(state, pannerNode);
        setupMonoOscillatorIfRequired(state, presetConfig, isMonoEngine);
        console.log('   └─> [🎯 ВНУТРЕННЯЯ НАТИВНАЯ ИНИЦИАЛИЗАЦИЯ ЗАВЕРШЕНА]');
      }

      state.isConnectedToHardware = true;
      return state;
    },

    triggerAttackRelease(note, duration, time) {
      if (!isSynthReadyForPlayback(state.isInitialized, state.ctx)) return;
      ensureAudioContextIsActive(state.ctx);

      const ctxTime = calculateTimelineTimes(state.ctx, time);
      const parsedDuration = resolvePlaybackDuration(duration);
      const targetFrequency = noteToFrequency(note);

      if (hasActiveMonoOscillator(isMonoEngine, state)) {
        // Направляем автоматизацию ADSR на выделенный узел огибающей ноты
        const targetGainNode = resolveEnvelopeTargetNode(state);
        executeMonoVoiceTrigger(
          state,
          targetFrequency,
          ctxTime,
          parsedDuration,
          SYNTH_HARDWARE_DEFAULTS,
          targetGainNode, // Передаем выделенный провод огибающей
        );
        return;
      }

      executePolyVoiceTrigger(
        state,
        targetFrequency,
        ctxTime,
        parsedDuration,
        presetConfig,
        SYNTH_HARDWARE_DEFAULTS,
      );
    },

    dispose() {
      console.warn(
        '[🗑️ DISPOSE СИНТА]: Вызван метод очистки ресурсов из памяти!',
      );
      if (hasActiveMonoOscillator(isMonoEngine, state)) {
        safelyStopHardwareOscillator(state.nativeOsc);
        state.nativeOsc = null;
      }
      executeFilterDisconnect(state);
    },
  };

  return { adapter, state };
};
