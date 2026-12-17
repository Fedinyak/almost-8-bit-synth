import {
  AUDIO_DEFAULT_ATTACK,
  AUDIO_DEFAULT_DECAY,
  AUDIO_DEFAULT_RELEASE,
} from '../../../constants/audioEngineConfig';
import {
  createInitialDrumState,
  isValidVolumeNumber,
  isValidDetuneNumber,
  shouldUpdateActiveAudioHardware,
  isAudioEngineContextMissing,
  extractNativeAudioContext,
  dbToLinearGain,
  isDrumReadyForPlayback,
  ensureAudioContextIsActive,
  calculateTimelineTimes,
  createDrumSignalChain,
  applyGainEnvelope,
} from './drumHardware';
import {
  updateHardwareDrumVolume,
  dispatchDrumSynthesis,
} from './drumEngineModel';

const hasOutputNode = (state) => Boolean(state && state.outputNode);

const createDrumEnvelopeState = (presetConfig) => {
  const envelopeState = {
    attack: presetConfig?.attack ?? AUDIO_DEFAULT_ATTACK,
    decay: presetConfig?.decay ?? AUDIO_DEFAULT_DECAY,
    release: presetConfig?.release ?? AUDIO_DEFAULT_RELEASE,
    set(params) {
      Object.assign(envelopeState, params);
    },
  };

  return envelopeState;
};

const initializeDrumOutputGraph = (state, pannerNode) => {
  state.ctx = extractNativeAudioContext(pannerNode);
  state.outputNode = state.ctx.createGain();
  state.outputNode.gain.value = dbToLinearGain(state.volumeValue);
  state.isInitialized = true;
};

/**
 * Изолированная фабрика низкоуровневого движка синтеза звука барабана
 */
export const createNativeDrumAdapter = (drumName, typeString, presetConfig) => {
  const state = createInitialDrumState(presetConfig);
  const envelope = createDrumEnvelopeState(presetConfig);

  const adapter = {
    drumName,
    typeString,
    presetConfig,
    envelope,

    getVolume() {
      return state.volumeValue;
    },

    setVolume(val) {
      if (!isValidVolumeNumber(val)) return;
      state.volumeValue = val;

      if (shouldUpdateActiveAudioHardware(state)) {
        updateHardwareDrumVolume(state, val);
      }
    },

    getDetune() {
      return state.detuneValue;
    },

    setDetune(val) {
      if (!isValidDetuneNumber(val)) return;
      state.detuneValue = val;
    },

    connectInternal(pannerNode) {
      if (isAudioEngineContextMissing(state)) {
        initializeDrumOutputGraph(state, pannerNode);
      }

      if (hasOutputNode(state)) {
        state.outputNode.connect(pannerNode);
      }

      state.isConnectedToHardware = true;
      return state;
    },

    triggerAttackRelease(noteOrDuration, duration, time) {
      const { isInitialized, ctx, outputNode, lastGainParam, detuneValue } =
        state;

      if (!isDrumReadyForPlayback(isInitialized, ctx)) return;
      ensureAudioContextIsActive(ctx);

      const { attack, decay } = adapter.envelope;

      const { ctxTime, totalDrumDuration } = calculateTimelineTimes(
        ctx,
        time,
        attack,
        decay,
      );
      const drumGain = createDrumSignalChain(
        ctx,
        outputNode,
        lastGainParam,
        ctxTime,
      );

      state.lastGainParam = drumGain.gain;

      applyGainEnvelope(
        drumGain.gain,
        ctxTime,
        attack,
        totalDrumDuration,
        dbToLinearGain(state.volumeValue),
      );

      dispatchDrumSynthesis(
        typeString,
        ctx,
        drumGain,
        drumName,
        ctxTime,
        totalDrumDuration,
        detuneValue,
      );
    },
  };

  return { adapter, state };
};
