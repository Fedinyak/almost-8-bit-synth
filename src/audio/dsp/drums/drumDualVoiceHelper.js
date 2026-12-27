import {
  ZERO_AUDIO_AMPLITUDE,
  AUDIO_DEFAULT_CUTOFF,
  DEFAULT_NOISE_LEVEL,
  DEFAULT_NOISE_COLOR,
  MEMBRANE_SYNTH_TYPE,
} from '../../../constants/audioEngineConfig';
import {
  resolveSecondaryEnvelope,
  calculateDrumCombinedDetune,
} from '../shared/dualOscillatorMath';
import {
  createColoredNoiseBuffer,
  resolveRandomNoiseOffset,
} from '../shared/noiseBufferGenerator';
import {
  calculateTimelineTimes,
  createDrumSignalChain,
  applyGainEnvelope,
} from './drumHardware';
import { synthesisMembraneDrum } from './drumSynthesis';

const NOISE_FILTER_TYPE = 'lowpass';

const isEnablingFlag = (value) => value === true;
const isDisablingFlag = (value) => value === false;
const isMembraneDrumType = (typeString) => typeString === MEMBRANE_SYNTH_TYPE;
const hasActiveDrumNoiseLevel = (noiseLevel) =>
  typeof noiseLevel === 'number' && noiseLevel > ZERO_AUDIO_AMPLITUDE;

const resolveDrumReleaseDuration = (typeString, releaseValue) =>
  isMembraneDrumType(typeString)
    ? (releaseValue ?? ZERO_AUDIO_AMPLITUDE)
    : ZERO_AUDIO_AMPLITUDE;

const detachDrumSourceOnEnded = (sourceNode, targetNode) => {
  sourceNode.onended = () => {
    try {
      sourceNode.disconnect(targetNode);
    } catch (e) {}
  };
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

const DRUM_OSCILLATOR_PARAM_HANDLERS = Object.freeze({
  osc2Active: (envelopeState, value, settingsSnapshot) => {
    if (isEnablingFlag(value)) {
      syncDrumCopiedSecondaryEnvelope(envelopeState, settingsSnapshot);
    }
  },
  oscAdsrSync: (envelopeState, value, settingsSnapshot) => {
    if (isDisablingFlag(value)) {
      syncDrumCopiedSecondaryEnvelope(envelopeState, settingsSnapshot);
    }
  },
});

export const applyDrumOscillatorParamAction = (
  envelopeState,
  paramName,
  value,
  settingsSnapshot = null,
) => {
  const handler = DRUM_OSCILLATOR_PARAM_HANDLERS[paramName];
  if (!handler) return;

  handler(envelopeState, value, settingsSnapshot);
};

export const resolvePrimaryDrumSegment = (
  envelopeState,
  typeString = MEMBRANE_SYNTH_TYPE,
) => {
  const attack = envelopeState.attackTime ?? envelopeState.attack;
  const decay = envelopeState.decayTime ?? envelopeState.decay;
  const release = resolveDrumReleaseDuration(
    typeString,
    envelopeState.releaseTime ?? envelopeState.release,
  );

  return {
    attack,
    decay,
    release,
    tailDuration: decay + release,
  };
};

const resolveSecondaryDrumSegment = (
  envelopeState,
  primarySegment,
  typeString,
) => {
  const resolved = resolveSecondaryEnvelope({
    oscAdsrSync: Boolean(envelopeState.oscAdsrSync),
    primaryEnvelope: primarySegment,
    secondaryEnvelope: {
      attack: envelopeState.osc2AttackTime ?? primarySegment.attack,
      decay: envelopeState.osc2DecayTime ?? primarySegment.decay,
      release: envelopeState.osc2ReleaseTime ?? primarySegment.release,
    },
  });
  const release = resolveDrumReleaseDuration(typeString, resolved.release);

  return {
    attack: resolved.attack,
    decay: resolved.decay,
    release,
    tailDuration: resolved.decay + release,
  };
};

export const triggerDrumNoiseLayer = ({
  state,
  envelopeState,
  primarySegment,
  targetInputNode,
  time,
  baseLinearGain,
}) => {
  const noiseLevel = envelopeState.noiseLevel ?? DEFAULT_NOISE_LEVEL;
  if (!hasActiveDrumNoiseLevel(noiseLevel)) {
    state.lastNoiseGainParam = null;
    return;
  }

  const noiseTiming = calculateTimelineTimes(
    state.ctx,
    time,
    primarySegment.attack,
    primarySegment.tailDuration,
  );
  const noiseGain = createDrumSignalChain(
    state.ctx,
    targetInputNode,
    state.lastNoiseGainParam,
    noiseTiming.ctxTime,
  );

  state.lastNoiseGainParam = noiseGain.gain;

  applyGainEnvelope(
    noiseGain.gain,
    noiseTiming.ctxTime,
    primarySegment.attack,
    noiseTiming.totalDrumDuration,
    baseLinearGain * noiseLevel,
    primarySegment.decay,
  );

  const noiseFilter = state.ctx.createBiquadFilter();
  noiseFilter.type = NOISE_FILTER_TYPE;
  noiseFilter.frequency.setValueAtTime(
    envelopeState.noiseTone ?? AUDIO_DEFAULT_CUTOFF,
    noiseTiming.ctxTime,
  );

  const noiseBuffer = createColoredNoiseBuffer(
    state.ctx,
    envelopeState.noiseColor ?? DEFAULT_NOISE_COLOR,
  );
  const noiseSource = state.ctx.createBufferSource();
  noiseSource.buffer = noiseBuffer;
  noiseSource.loop = true;

  noiseSource.connect(noiseFilter);
  noiseFilter.connect(noiseGain);
  detachDrumSourceOnEnded(noiseFilter, noiseGain);
  noiseSource.start(noiseTiming.ctxTime, resolveRandomNoiseOffset(noiseBuffer));
  noiseSource.stop(noiseTiming.ctxTime + noiseTiming.totalDrumDuration);
};

export const triggerSecondaryDrumVoice = ({
  state,
  typeString = MEMBRANE_SYNTH_TYPE,
  envelopeState,
  primarySegment,
  targetInputNode,
  time,
  secondaryLinearGain,
}) => {
  const secondarySegment = resolveSecondaryDrumSegment(
    envelopeState,
    primarySegment,
    typeString,
  );
  const secondaryTiming = calculateTimelineTimes(
    state.ctx,
    time,
    secondarySegment.attack,
    secondarySegment.tailDuration,
  );
  const secondaryGain = createDrumSignalChain(
    state.ctx,
    targetInputNode,
    state.lastSecondaryGainParam,
    secondaryTiming.ctxTime,
  );

  state.lastSecondaryGainParam = secondaryGain.gain;

  applyGainEnvelope(
    secondaryGain.gain,
    secondaryTiming.ctxTime,
    secondarySegment.attack,
    secondaryTiming.totalDrumDuration,
    secondaryLinearGain,
    secondarySegment.decay,
  );

  synthesisMembraneDrum(
    state.ctx,
    secondaryGain,
    secondaryTiming.ctxTime,
    secondaryTiming.totalDrumDuration,
    calculateDrumCombinedDetune(
      state.detuneValue,
      envelopeState.osc2Detune,
      envelopeState.osc2Octave,
    ),
    envelopeState.osc2Type,
  );
};
