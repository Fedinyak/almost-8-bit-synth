import { noteToFrequency } from './synthMath';
import {
  calculatePrimaryDetuneCents,
  calculateCombinedDetuneCents,
} from '../shared/dualOscillatorMath';
import {
  isValidVolumeNumber,
  isValidDetuneNumber,
  isCutoffParamValid,
  isValidFilterQ,
  isValidAdsrParam,
  isSynthReadyForPlayback,
  ensureAudioContextIsActive,
  calculateTimelineTimes,
  isAudioEngineContextMissing,
  shouldUpdateActiveAudioHardware,
} from './synthHardware';
import {
  createInitialSynthState,
  updateHardwareSynthVolume,
  updateHardwareFilterCutoff,
  updateHardwareHighpassCutoff,
  updateHardwareFilterQ,
  executeFilterDisconnect,
  executeVcaDisconnect,
} from './synthEngineModel';
import {
  applyInstantDetune,
  safelyStopHardwareOscillator,
} from './synthAudioGraph';
import {
  initializeNativeSynthGraph,
  setupEternalMonoOscillator,
  triggerMonoSynthVoice,
  triggerPolySynthVoice,
  updateDualOscillatorMixNodes,
} from './synthVoiceController';
import {
  SYNTH_DEFAULTS,
  isMonoSynthPreset,
  hasActiveMonoOscillator,
  canUpdateActiveMonoDetune,
  resolvePlaybackDuration,
} from './synthAdapterConfig';

const logSynthCreationWarning = (presetConfig) => {
  console.warn(
    `[🛠️ СИНТ СОЗДАН ЗАНОВО]: Фабрика сработала. Громкость пресета = ${presetConfig?.volume}`,
  );
};

const syncCopiedSecondaryEnvelope = (state, settingsSnapshot) => {
  if (!settingsSnapshot) return;

  state.osc2AttackTime = settingsSnapshot.osc2Attack ?? state.attackTime;
  state.osc2DecayTime = settingsSnapshot.osc2Decay ?? state.decayTime;
  state.osc2SustainLevel = settingsSnapshot.osc2Sustain ?? state.sustainLevel;
  state.osc2ReleaseTime = settingsSnapshot.osc2Release ?? state.releaseTime;
};

// --- ОСНОВНАЯ ФАБРИКА АДАПТЕРА СИНТЕЗАТОРА ---

export const createNativeMonoSynthAdapter = (presetConfig) => {
  logSynthCreationWarning(presetConfig);

  const state = createInitialSynthState(presetConfig, SYNTH_DEFAULTS);
  const isMonoEngine = isMonoSynthPreset(presetConfig);

  const adapter = {
    presetConfig,
    releaseTime: state.releaseTime,
    envelope: state,

    getModulationNodes() {
      return {
        nativeOsc: state.nativeOsc,
        nativeOsc2: state.nativeOsc2,
        nativeBiquad: state.nativeBiquad,
        nativeHighpassBiquad: state.nativeHighpassBiquad,
        filterEnvModParam: state.filterEnvModSource?.offset ?? null,
      };
    },

    applyOscillatorParam(paramName, value, settingsSnapshot = null) {
      if (paramName === 'oscillatorType' && state.nativeOsc) {
        state.nativeOsc.type = value;
        return;
      }

      if (paramName === 'osc1Octave' && state.nativeOsc && state.ctx) {
        applyInstantDetune(
          state.nativeOsc,
          calculatePrimaryDetuneCents(state.detuneValue, value),
          state.ctx.currentTime,
        );
        return;
      }

      if (paramName === 'osc2Type' && state.nativeOsc2) {
        state.nativeOsc2.type = value;
        return;
      }

      if (paramName === 'osc2Active' || paramName === 'oscMix') {
        if (paramName === 'osc2Active' && value === true) {
          syncCopiedSecondaryEnvelope(state, settingsSnapshot);
        }
        updateDualOscillatorMixNodes(state);
        return;
      }

      if (paramName === 'oscAdsrSync' && value === false) {
        syncCopiedSecondaryEnvelope(state, settingsSnapshot);
        return;
      }

      if (
        (paramName === 'osc2Detune' || paramName === 'osc2Octave') &&
        state.nativeOsc2 &&
        state.ctx
      ) {
        applyInstantDetune(
          state.nativeOsc2,
          calculateCombinedDetuneCents(
            state.detuneValue,
            state.osc2Detune,
            state.osc2Octave,
          ),
          state.ctx.currentTime,
        );
      }
    },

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

      if (canUpdateActiveMonoDetune(isMonoEngine, state)) {
        applyInstantDetune(
          state.nativeOsc,
          calculatePrimaryDetuneCents(val, state.osc1Octave),
          state.ctx.currentTime,
        );
        if (state.nativeOsc2) {
          applyInstantDetune(
            state.nativeOsc2,
            calculateCombinedDetuneCents(
              val,
              state.osc2Detune,
              state.osc2Octave,
            ),
            state.ctx.currentTime,
          );
        }
      }
    },

    getCutoff() {
      return state.filterCutoffValue;
    },
    setCutoff(val) {
      if (!isCutoffParamValid(val)) return;
      state.filterCutoffValue = val;

      if (shouldUpdateActiveAudioHardware(state)) {
        updateHardwareFilterCutoff(state, val);
      }
    },

    getHighpassCutoff() {
      return state.filterHighpassCutoffValue;
    },
    setHighpassCutoff(val) {
      if (!isCutoffParamValid(val)) return;
      state.filterHighpassCutoffValue = val;

      if (shouldUpdateActiveAudioHardware(state)) {
        updateHardwareHighpassCutoff(state, val);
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

    getFilterEnvOctaves() {
      return state.filterEnvOctavesValue;
    },
    setFilterEnvOctaves(val) {
      if (!isValidAdsrParam(val)) return;
      state.filterEnvOctavesValue = val;
    },

    getGlide() {
      return state.portamentoTime;
    },
    setGlide(val) {
      if (!isValidAdsrParam(val)) return;
      state.portamentoTime = val;
    },

    connectInternal(pannerNode) {
      if (isAudioEngineContextMissing(state)) {
        initializeNativeSynthGraph(state, pannerNode);

        if (isMonoEngine) {
          setupEternalMonoOscillator(state, presetConfig);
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
      const parsedDuration = resolvePlaybackDuration(duration);
      const targetFrequency = noteToFrequency(note);

      if (hasActiveMonoOscillator(isMonoEngine, state)) {
        triggerMonoSynthVoice(
          state,
          targetFrequency,
          ctxTime,
          parsedDuration,
          SYNTH_DEFAULTS,
        );
        return;
      }

      triggerPolySynthVoice(
        state,
        presetConfig,
        targetFrequency,
        ctxTime,
        parsedDuration,
        SYNTH_DEFAULTS,
      );
    },

    dispose() {
      console.warn(
        '[🗑️ DISPOSE СИНТА]: Вызван метод очистки ресурсов из памяти!',
      );
      if (hasActiveMonoOscillator(isMonoEngine, state)) {
        safelyStopHardwareOscillator(state.nativeOsc);
        safelyStopHardwareOscillator(state.nativeOsc2);
        state.nativeOsc = null;
        state.nativeOsc2 = null;
      }
      executeFilterDisconnect(state);
      executeVcaDisconnect(state);
    },
  };

  return { adapter, state };
};
