import {
  AUDIO_DEFAULT_ATTACK,
  AUDIO_DEFAULT_DECAY,
  AUDIO_DEFAULT_RELEASE,
  DEFAULT_OSC2_ACTIVE,
  DEFAULT_OSC2_WAVEFORM,
  DEFAULT_OSC_MIX_RATIO,
  DEFAULT_OSC2_OCTAVE_OFFSET,
  DEFAULT_OSC2_DETUNE_CENTS,
} from '../../../constants/audioEngineConfig';
import {
  calculateDualOscillatorWeights,
  resolveSecondaryEnvelope,
  calculateDrumPrimaryDetune,
  calculateDrumCombinedDetune,
} from '../shared/dualOscillatorMath';
import {
  createInitialDrumState,
  isValidVolumeNumber,
  isValidDetuneNumber,
  isValidCutoffNumber,
  isValidFilterQNumber,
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
  updateHardwareDrumCutoff,
  updateHardwareDrumHighpassCutoff,
  updateHardwareDrumFilterQ,
  assembleNativeDrumGraph,
  dispatchDrumSynthesis,
} from './drumEngineModel';
import { synthesisMembraneDrum } from './drumSynthesis';

const hasOutputNode = (state) => Boolean(state && state.outputNode);

const resolveDrumInputNode = (state) => state.nativeBiquad || state.outputNode;

const createDrumEnvelopeState = (presetConfig) => {
  const initialWaveform = presetConfig?.oscillatorType ?? DEFAULT_OSC2_WAVEFORM;
  const initialAttack = presetConfig?.attack ?? AUDIO_DEFAULT_ATTACK;
  const initialDecay = presetConfig?.decay ?? AUDIO_DEFAULT_DECAY;
  const initialRelease = presetConfig?.release ?? AUDIO_DEFAULT_RELEASE;

  const envelopeState = {
    oscillatorType: initialWaveform,
    osc1Octave: presetConfig?.osc1Octave ?? DEFAULT_OSC2_OCTAVE_OFFSET,
    attack: initialAttack,
    decay: initialDecay,
    release: initialRelease,
    attackTime: initialAttack,
    decayTime: initialDecay,
    releaseTime: initialRelease,
    osc2Active: Boolean(presetConfig?.osc2Active ?? DEFAULT_OSC2_ACTIVE),
    osc2Type: presetConfig?.osc2Type ?? initialWaveform,
    oscMix: presetConfig?.oscMix ?? DEFAULT_OSC_MIX_RATIO,
    osc2Octave: presetConfig?.osc2Octave ?? DEFAULT_OSC2_OCTAVE_OFFSET,
    osc2Detune: presetConfig?.osc2Detune ?? DEFAULT_OSC2_DETUNE_CENTS,
    oscAdsrSync: Boolean(presetConfig?.oscAdsrSync ?? false),
    osc2AttackTime: presetConfig?.osc2Attack ?? initialAttack,
    osc2DecayTime: presetConfig?.osc2Decay ?? initialDecay,
    osc2ReleaseTime: presetConfig?.osc2Release ?? initialRelease,
    set(params) {
      Object.assign(envelopeState, params);
    },
  };

  return envelopeState;
};

const syncDrumCopiedSecondaryEnvelope = (envelopeState, settingsSnapshot) => {
  if (!settingsSnapshot) return;

  envelopeState.osc2AttackTime =
    settingsSnapshot.osc2Attack ??
    envelopeState.attackTime ??
    envelopeState.attack;
  envelopeState.osc2DecayTime =
    settingsSnapshot.osc2Decay ??
    envelopeState.decayTime ??
    envelopeState.decay;
  envelopeState.osc2ReleaseTime =
    settingsSnapshot.osc2Release ??
    envelopeState.releaseTime ??
    envelopeState.release;
};

const resolvePrimaryDrumSegment = (envelopeState) => ({
  attack: envelopeState.attackTime ?? envelopeState.attack,
  decay: envelopeState.decayTime ?? envelopeState.decay,
});

const resolveSecondaryDrumSegment = (envelopeState, primarySegment) =>
  resolveSecondaryEnvelope({
    oscAdsrSync: Boolean(envelopeState.oscAdsrSync),
    primaryEnvelope: primarySegment,
    secondaryEnvelope: {
      attack: envelopeState.osc2AttackTime ?? primarySegment.attack,
      decay: envelopeState.osc2DecayTime ?? primarySegment.decay,
    },
  });

const initializeDrumOutputGraph = (state, pannerNode) => {
  state.ctx = extractNativeAudioContext(pannerNode);

  const nativeGraph = assembleNativeDrumGraph(state);
  state.nativeBiquad = nativeGraph.nativeBiquad;
  state.nativeHighpassBiquad = nativeGraph.nativeHighpassBiquad;
  state.outputNode = nativeGraph.outputNode;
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

    getModulationNodes() {
      return {
        nativeBiquad: state.nativeBiquad,
        nativeHighpassBiquad: state.nativeHighpassBiquad,
      };
    },

    applyOscillatorParam(paramName, value, settingsSnapshot = null) {
      if (paramName === 'osc2Active' && value === true) {
        syncDrumCopiedSecondaryEnvelope(envelope, settingsSnapshot);
        return;
      }

      if (paramName === 'oscAdsrSync' && value === false) {
        syncDrumCopiedSecondaryEnvelope(envelope, settingsSnapshot);
      }
    },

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

    getCutoff() {
      return state.filterCutoffValue;
    },

    setCutoff(val) {
      if (!isValidCutoffNumber(val)) return;
      state.filterCutoffValue = val;

      if (shouldUpdateActiveAudioHardware(state)) {
        updateHardwareDrumCutoff(state, val);
      }
    },

    getHighpassCutoff() {
      return state.filterHighpassCutoffValue;
    },

    setHighpassCutoff(val) {
      if (!isValidCutoffNumber(val)) return;
      state.filterHighpassCutoffValue = val;

      if (shouldUpdateActiveAudioHardware(state)) {
        updateHardwareDrumHighpassCutoff(state, val);
      }
    },

    getFilterQ() {
      return state.filterQValue;
    },

    setFilterQ(val) {
      if (!isValidFilterQNumber(val)) return;
      state.filterQValue = val;

      if (shouldUpdateActiveAudioHardware(state)) {
        updateHardwareDrumFilterQ(state, val);
      }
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
      const {
        isInitialized,
        ctx,
        lastGainParam,
        lastSecondaryGainParam,
        detuneValue,
      } = state;

      if (!isDrumReadyForPlayback(isInitialized, ctx)) return;
      ensureAudioContextIsActive(ctx);

      const primarySegment = resolvePrimaryDrumSegment(adapter.envelope);
      const isOsc2Active = Boolean(adapter.envelope.osc2Active);
      const { primaryWeight, secondaryWeight } = calculateDualOscillatorWeights(
        isOsc2Active,
        adapter.envelope.oscMix,
      );
      const baseLinearGain = dbToLinearGain(state.volumeValue);

      const { ctxTime, totalDrumDuration } = calculateTimelineTimes(
        ctx,
        time,
        primarySegment.attack,
        primarySegment.decay,
      );
      const targetInputNode = resolveDrumInputNode(state);
      const drumGain = createDrumSignalChain(
        ctx,
        targetInputNode,
        lastGainParam,
        ctxTime,
      );

      state.lastGainParam = drumGain.gain;

      applyGainEnvelope(
        drumGain.gain,
        ctxTime,
        primarySegment.attack,
        totalDrumDuration,
        baseLinearGain * primaryWeight,
      );

      dispatchDrumSynthesis(
        typeString,
        ctx,
        drumGain,
        drumName,
        ctxTime,
        totalDrumDuration,
        calculateDrumPrimaryDetune(detuneValue, adapter.envelope.osc1Octave),
        adapter.envelope.oscillatorType,
      );

      if (!isOsc2Active) {
        state.lastSecondaryGainParam = null;
        return;
      }

      const secondarySegment = resolveSecondaryDrumSegment(
        adapter.envelope,
        primarySegment,
      );
      const secondaryTiming = calculateTimelineTimes(
        ctx,
        time,
        secondarySegment.attack,
        secondarySegment.decay,
      );
      const secondaryGain = createDrumSignalChain(
        ctx,
        targetInputNode,
        lastSecondaryGainParam,
        secondaryTiming.ctxTime,
      );

      state.lastSecondaryGainParam = secondaryGain.gain;

      applyGainEnvelope(
        secondaryGain.gain,
        secondaryTiming.ctxTime,
        secondarySegment.attack,
        secondaryTiming.totalDrumDuration,
        baseLinearGain * secondaryWeight,
      );

      synthesisMembraneDrum(
        ctx,
        secondaryGain,
        secondaryTiming.ctxTime,
        secondaryTiming.totalDrumDuration,
        calculateDrumCombinedDetune(
          detuneValue,
          adapter.envelope.osc2Detune,
          adapter.envelope.osc2Octave,
        ),
        adapter.envelope.osc2Type,
      );
    },
  };

  return { adapter, state };
};
