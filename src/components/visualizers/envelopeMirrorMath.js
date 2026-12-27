import {
  ZERO_AUDIO_AMPLITUDE,
  SIGNAL_MAX_AMPLITUDE,
  AUDIO_DEFAULT_ATTACK,
  AUDIO_DEFAULT_DECAY,
  AUDIO_DEFAULT_SUSTAIN,
  AUDIO_DEFAULT_RELEASE,
  ENGINE_TYPE_MONO_SYNTH,
} from '../../constants/audioEngineConfig';
import { resolveSecondaryEnvelope } from '../../audio/dsp/shared/dualOscillatorMath';

const MIN_SEGMENT_DURATION_SEC = 0.005;
const SUSTAIN_HOLD_PREVIEW_SEC = 0.25;
const MIN_TOTAL_DURATION_SEC = 0.05;

const isMonoSynthEngine = (instrumentSettings) =>
  (instrumentSettings?.engineType || ENGINE_TYPE_MONO_SYNTH) ===
  ENGINE_TYPE_MONO_SYNTH;

const isSecondaryLayerActive = (instrumentSettings) =>
  Boolean(instrumentSettings?.osc2Active);

const isSecondaryEnvelopeSynced = (instrumentSettings) =>
  Boolean(instrumentSettings?.oscAdsrSync);

const clampDuration = (value, fallback) =>
  Math.max(MIN_SEGMENT_DURATION_SEC, value ?? fallback);

const clampSustainLevel = (value) =>
  Math.min(
    SIGNAL_MAX_AMPLITUDE,
    Math.max(ZERO_AUDIO_AMPLITUDE, value ?? AUDIO_DEFAULT_SUSTAIN),
  );

const resolvePrimaryEnvelopeConfig = (instrumentSettings) => ({
  attack: clampDuration(instrumentSettings?.attack, AUDIO_DEFAULT_ATTACK),
  decay: clampDuration(instrumentSettings?.decay, AUDIO_DEFAULT_DECAY),
  sustain: clampSustainLevel(instrumentSettings?.sustain),
  release: clampDuration(instrumentSettings?.release, AUDIO_DEFAULT_RELEASE),
});

const resolveSecondaryEnvelopeConfig = (instrumentSettings, primaryEnvelope) =>
  resolveSecondaryEnvelope({
    oscAdsrSync: isSecondaryEnvelopeSynced(instrumentSettings),
    primaryEnvelope,
    secondaryEnvelope: {
      attack: clampDuration(
        instrumentSettings?.osc2Attack,
        primaryEnvelope.attack,
      ),
      decay: clampDuration(
        instrumentSettings?.osc2Decay,
        primaryEnvelope.decay,
      ),
      sustain: clampSustainLevel(
        instrumentSettings?.osc2Sustain ?? primaryEnvelope.sustain,
      ),
      release: clampDuration(
        instrumentSettings?.osc2Release,
        primaryEnvelope.release,
      ),
    },
  });

const calculateEnvelopeTotalTime = (envelope, isMonoSynth) =>
  isMonoSynth
    ? envelope.attack +
      envelope.decay +
      SUSTAIN_HOLD_PREVIEW_SEC +
      envelope.release
    : envelope.attack + envelope.decay;

const buildEnvelopeTimeNodes = (envelope, isMonoSynth) => {
  const attackEnd = envelope.attack;
  const decayEnd = attackEnd + envelope.decay;

  if (!isMonoSynth) {
    return [
      { time: ZERO_AUDIO_AMPLITUDE, level: ZERO_AUDIO_AMPLITUDE },
      { time: attackEnd, level: SIGNAL_MAX_AMPLITUDE },
      { time: decayEnd, level: ZERO_AUDIO_AMPLITUDE },
    ];
  }

  const sustainEnd = decayEnd + SUSTAIN_HOLD_PREVIEW_SEC;
  const releaseEnd = sustainEnd + envelope.release;

  return [
    { time: ZERO_AUDIO_AMPLITUDE, level: ZERO_AUDIO_AMPLITUDE },
    { time: attackEnd, level: SIGNAL_MAX_AMPLITUDE },
    { time: decayEnd, level: envelope.sustain },
    { time: sustainEnd, level: envelope.sustain },
    { time: releaseEnd, level: ZERO_AUDIO_AMPLITUDE },
  ];
};

const projectNodesToCanvas = ({
  nodes,
  totalDuration,
  padding,
  renderWidth,
  renderHeight,
}) =>
  nodes.map((node) => ({
    x: padding + (node.time / totalDuration) * renderWidth,
    y: padding + (SIGNAL_MAX_AMPLITUDE - node.level) * renderHeight,
  }));

export const buildEnvelopeMirrorModel = ({
  instrumentSettings,
  padding,
  renderWidth,
  renderHeight,
}) => {
  const isMonoSynth = isMonoSynthEngine(instrumentSettings);
  const primaryEnvelope = resolvePrimaryEnvelopeConfig(instrumentSettings);
  const primaryNodes = buildEnvelopeTimeNodes(primaryEnvelope, isMonoSynth);
  const primaryDuration = calculateEnvelopeTotalTime(
    primaryEnvelope,
    isMonoSynth,
  );

  const hasSecondary = isSecondaryLayerActive(instrumentSettings);
  const isSynced = isSecondaryEnvelopeSynced(instrumentSettings);
  const secondaryEnvelope = hasSecondary
    ? resolveSecondaryEnvelopeConfig(instrumentSettings, primaryEnvelope)
    : null;
  const secondaryNodes = secondaryEnvelope
    ? buildEnvelopeTimeNodes(secondaryEnvelope, isMonoSynth)
    : null;
  const secondaryDuration = secondaryEnvelope
    ? calculateEnvelopeTotalTime(secondaryEnvelope, isMonoSynth)
    : ZERO_AUDIO_AMPLITUDE;

  const sharedTotalDuration = Math.max(
    MIN_TOTAL_DURATION_SEC,
    primaryDuration,
    secondaryDuration,
  );

  return {
    primaryPoints: projectNodesToCanvas({
      nodes: primaryNodes,
      totalDuration: sharedTotalDuration,
      padding,
      renderWidth,
      renderHeight,
    }),
    secondaryPoints: secondaryNodes
      ? projectNodesToCanvas({
          nodes: secondaryNodes,
          totalDuration: sharedTotalDuration,
          padding,
          renderWidth,
          renderHeight,
        })
      : null,
    isSecondarySynced: isSynced,
  };
};
