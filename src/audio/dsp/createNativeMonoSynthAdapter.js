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
} from '../bridge/synthEnvelopeGuards';

// Импортируем наш выделенный низкоуровневый модуль манипуляций графа
import {
  applyInstantDetune,
  safelyStopHardwareOscillator,
  buildMonoOscillatorTrack,
} from './synthAudioGraph';

// --- САМОДОКУМЕНТИРОВАННЫЕ СЕМАНТИЧЕСКИЕ ПРЕДИКАТЫ ---
const isHardwareActive = (isInitialized, osc) => !!(isInitialized && osc);

const shouldUpdateMonoOscillatorDetune = (isMonoEngine, state) =>
  !!(isMonoEngine && isHardwareActive(state.isInitialized, state.nativeOsc));

const canTerminateMonoOscillator = (isMonoEngine, state) =>
  !!(isMonoEngine && isOscillatorActive(state.nativeOsc));

// --- ДЕКЛАРАТИВНЫЕ СТРОИТЕЛИ ВНУТРЕННЕГО ТРАКТА ---
const initializeNativeGraph = (state, pannerNode) => {
  state.ctx = extractNativeAudioContext(pannerNode);
  const nativeGraph = assembleNativeSynthGraph(state, pannerNode);
  state.outputNode = nativeGraph.outputNode;
  state.nativeBiquad = nativeGraph.nativeBiquad;
  state.isInitialized = true;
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

        if (isMonoEngine) {
          state.nativeOsc = buildMonoOscillatorTrack(
            state,
            presetConfig,
            applyOscillatorParameters,
          );
          console.log(
            '   └─> [🎯 ВЕЧНЫЙ МОНОФОНИЧЕСКИЙ ОСЦИЛЛЯТОР ИНИЦИАЛИЗИРОВАН]',
          );
        }

        console.log('   └─> [🎯 ВНУТРЕННЯЯ НАТИВНАЯ ИНИЦИАЛИЗАЦИЯ ЗАВЕРШЕНА]');
      }

      state.isConnectedToHardware = true;
      return state;
    },

    triggerAttackRelease(note, duration, time) {
      if (!isSynthReadyForPlayback(state.isInitialized, state.ctx)) return;
      ensureAudioContextIsActive(state.ctx);

      const ctxTime = calculateTimelineTimes(state.ctx, time);
      const parsedDuration = hasValidDuration(duration)
        ? duration
        : DEFAULT_PLAYBACK_DURATION_SEC;

      const targetFrequency = noteToFrequency(note);

      if (isMonoEngine && isOscillatorActive(state.nativeOsc)) {
        // Направляем автоматизацию ADSR на выделенный узел огибающей ноты
        const targetGainNode = state.envelopeNode || state.outputNode;
        executeMonoVoiceTrigger(
          state,
          targetFrequency,
          ctxTime,
          parsedDuration,
          SYNTH_HARDWARE_DEFAULTS,
          targetGainNode, // Передаем выделенный провод огибающей
        );
      } else {
        executePolyVoiceTrigger(
          state,
          targetFrequency,
          ctxTime,
          parsedDuration,
          presetConfig,
          SYNTH_HARDWARE_DEFAULTS,
        );
      }
    },

    dispose() {
      console.warn(
        '[🗑️ DISPOSE СИНТА]: Вызван метод очистки ресурсов из памяти!',
      );
      if (canTerminateMonoOscillator(isMonoEngine, state)) {
        safelyStopHardwareOscillator(state.nativeOsc);
        state.nativeOsc = null;
      }
      executeFilterDisconnect(state);
    },
  };

  return { adapter, state };
};
