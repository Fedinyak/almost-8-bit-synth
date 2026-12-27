import {
  ZERO_AUDIO_AMPLITUDE,
  SIGNAL_MAX_AMPLITUDE,
  AUDIO_DEFAULT_DETUNE,
  DEFAULT_OSC_MIX_RATIO,
  DEFAULT_OSC2_OCTAVE_OFFSET,
  CENTS_PER_OCTAVE,
  DRUM_OCTAVE_DETUNE_UNIT,
  EQUAL_POWER_QUARTER_TURN_RAD,
} from '../../../constants/audioEngineConfig';

const isNumericMix = (value) => typeof value === 'number';

const clampMixRatio = (mixValue) => {
  const numericMix = isNumericMix(mixValue) ? mixValue : DEFAULT_OSC_MIX_RATIO;
  return Math.min(
    SIGNAL_MAX_AMPLITUDE,
    Math.max(ZERO_AUDIO_AMPLITUDE, numericMix),
  );
};

const calculateDetuneWithOctave = (
  baseDetune,
  fineDetune,
  octaveOffset,
  octaveUnit,
) =>
  (baseDetune ?? AUDIO_DEFAULT_DETUNE) +
  (fineDetune ?? AUDIO_DEFAULT_DETUNE) +
  (octaveOffset ?? DEFAULT_OSC2_OCTAVE_OFFSET) * octaveUnit;

export const calculateDualOscillatorWeights = (osc2Active, oscMix) => {
  if (!osc2Active) {
    return {
      primaryWeight: SIGNAL_MAX_AMPLITUDE,
      secondaryWeight: ZERO_AUDIO_AMPLITUDE,
    };
  }

  const normalizedMix = clampMixRatio(oscMix);
  const angle = normalizedMix * EQUAL_POWER_QUARTER_TURN_RAD;

  return {
    primaryWeight: Math.cos(angle),
    secondaryWeight: Math.sin(angle),
  };
};

export const resolveSecondaryEnvelope = ({
  oscAdsrSync,
  primaryEnvelope,
  secondaryEnvelope,
}) => (oscAdsrSync ? primaryEnvelope : secondaryEnvelope);

export const calculatePrimaryDetuneCents = (
  baseDetune,
  osc1Octave = DEFAULT_OSC2_OCTAVE_OFFSET,
) =>
  calculateDetuneWithOctave(
    baseDetune,
    AUDIO_DEFAULT_DETUNE,
    osc1Octave,
    CENTS_PER_OCTAVE,
  );

export const calculateDrumPrimaryDetune = (
  baseDetune,
  osc1Octave = DEFAULT_OSC2_OCTAVE_OFFSET,
) =>
  calculateDetuneWithOctave(
    baseDetune,
    AUDIO_DEFAULT_DETUNE,
    osc1Octave,
    DRUM_OCTAVE_DETUNE_UNIT,
  );

export const calculateCombinedDetuneCents = (
  baseDetune,
  osc2Detune,
  osc2Octave = DEFAULT_OSC2_OCTAVE_OFFSET,
) =>
  calculateDetuneWithOctave(
    baseDetune,
    osc2Detune,
    osc2Octave,
    CENTS_PER_OCTAVE,
  );

export const calculateDrumCombinedDetune = (
  baseDetune,
  osc2Detune,
  osc2Octave = DEFAULT_OSC2_OCTAVE_OFFSET,
) =>
  calculateDetuneWithOctave(
    baseDetune,
    osc2Detune,
    osc2Octave,
    DRUM_OCTAVE_DETUNE_UNIT,
  );

export const resolveLongestTailDuration = (
  primaryDuration,
  secondaryDuration,
) => Math.max(primaryDuration, secondaryDuration);
