import {
  EPSILON_GAIN_FLOOR,
  DECLICK_SAFETY_GAP_SEC,
  ENVELOPE_STATE_KEYS,
} from '../../../constants/audioEngineConfig';

const hasCustomEnvelopeSettings = (state) => Boolean(state);

const getEnvelopeValue = (state, key, defaultValue) =>
  hasCustomEnvelopeSettings(state)
    ? (state[key] ?? defaultValue)
    : defaultValue;

export const calculateSafeGain = (targetGain) =>
  Math.max(EPSILON_GAIN_FLOOR, targetGain);

export const calculateSustainGain = (safeTargetGain, sustainMultiplier) =>
  Math.max(EPSILON_GAIN_FLOOR, safeTargetGain * sustainMultiplier);

export const getEnvelopeConfig = (state, defaults) => ({
  attack: getEnvelopeValue(
    state,
    ENVELOPE_STATE_KEYS.ATTACK,
    defaults.DEFAULT_ATTACK_RAMP_TIME_SEC,
  ),
  decay: getEnvelopeValue(
    state,
    ENVELOPE_STATE_KEYS.DECAY,
    defaults.DEFAULT_DECAY_RAMP_TIME_SEC,
  ),
  sustainMultiplier: getEnvelopeValue(
    state,
    ENVELOPE_STATE_KEYS.SUSTAIN,
    defaults.DEFAULT_SUSTAIN_GAIN_MULTIPLIER,
  ),
  release: getEnvelopeValue(
    state,
    ENVELOPE_STATE_KEYS.RELEASE,
    defaults.DEFAULT_RELEASE_RAMP_TIME_SEC,
  ),
});

export const calculateAdsrTimeline = (ctxTime, durationSeconds, config) => {
  const newAttackStartTime = ctxTime + DECLICK_SAFETY_GAP_SEC;
  const attackEndTime = newAttackStartTime + config.attack;
  const decayEndTime = attackEndTime + config.decay;
  const noteReleaseTime = ctxTime + durationSeconds;
  const releaseStartTime = Math.max(noteReleaseTime, decayEndTime);
  const releaseEndTime = releaseStartTime + config.release;

  return {
    newAttackStartTime,
    attackEndTime,
    decayEndTime,
    releaseStartTime,
    releaseEndTime,
  };
};
