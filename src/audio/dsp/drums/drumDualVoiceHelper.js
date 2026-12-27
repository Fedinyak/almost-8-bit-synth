import {
  resolveSecondaryEnvelope,
  calculateDrumCombinedDetune,
} from '../shared/dualOscillatorMath';
import {
  calculateTimelineTimes,
  createDrumSignalChain,
  applyGainEnvelope,
} from './drumHardware';
import { synthesisMembraneDrum } from './drumSynthesis';

const isEnablingFlag = (value) => value === true;
const isDisablingFlag = (value) => value === false;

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

export const resolvePrimaryDrumSegment = (envelopeState) => ({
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

export const triggerSecondaryDrumVoice = ({
  state,
  envelopeState,
  primarySegment,
  targetInputNode,
  time,
  secondaryLinearGain,
}) => {
  const secondarySegment = resolveSecondaryDrumSegment(
    envelopeState,
    primarySegment,
  );
  const secondaryTiming = calculateTimelineTimes(
    state.ctx,
    time,
    secondarySegment.attack,
    secondarySegment.decay,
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
