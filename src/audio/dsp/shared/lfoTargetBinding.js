import { SOUND_PARAMS } from '../../../constants/soundParamsConfig';
import { isDelayTimeModulationTarget } from './lfoModulationMath';

const ENVELOPE_FIELD_TARGETS = Object.freeze({
  attack: Object.freeze(['attack', 'attackTime']),
  decay: Object.freeze(['decay', 'decayTime']),
  sustain: Object.freeze(['sustain', 'sustainLevel']),
  release: Object.freeze(['release', 'releaseTime']),
  osc2Attack: Object.freeze(['osc2AttackTime']),
  osc2Decay: Object.freeze(['osc2DecayTime']),
  osc2Sustain: Object.freeze(['osc2SustainLevel']),
  osc2Release: Object.freeze(['osc2ReleaseTime']),
  synthGlide: Object.freeze(['portamentoTime']),
  osc1Octave: Object.freeze(['osc1Octave']),
  osc2Octave: Object.freeze(['osc2Octave']),
  oscMix: Object.freeze(['oscMix']),
  osc2Detune: Object.freeze(['osc2Detune']),
});

const AUDIO_PARAM_RESOLVERS = Object.freeze({
  pan: (rack) => rack?.panner?.pan ?? null,
  volume: (rack) => rack?.output?.gain ?? null,
  filterLowpassCutoff: (rack, nodes) => nodes?.nativeBiquad?.frequency ?? null,
  filterHighpassCutoff: (rack, nodes) =>
    nodes?.nativeHighpassBiquad?.frequency ?? null,
  filterQ: (rack, nodes) => nodes?.nativeBiquad?.Q ?? null,
  filterEnvOctaves: (rack, nodes) => nodes?.filterEnvModParam ?? null,
  detune: (rack, nodes) => nodes?.nativeOsc?.detune ?? null,
  osc2Detune: (rack, nodes) => nodes?.nativeOsc2?.detune ?? null,
  noiseLevel: (rack, nodes) => nodes?.noiseLevelGain?.gain ?? null,
  noiseTone: (rack, nodes) => nodes?.noiseFilter?.frequency ?? null,
});

const isPresent = (target) => Boolean(target);
const hasFunction = (candidate) => typeof candidate === 'function';
const hasEnvelopeField = (envelope, fieldName) => fieldName in envelope;
const isEffectParamConfig = (paramConfig) =>
  Boolean(
    paramConfig?.isEffect && paramConfig?.nodeKey && paramConfig?.targetParam,
  );
const isDelayEffectTarget = (targetKey, paramConfig) =>
  isDelayTimeModulationTarget(targetKey) && Boolean(paramConfig?.nodeKey);

const readInstrument = (rack) => rack?.instrument ?? null;

const readModulationNodes = (rack) => {
  const instrument = readInstrument(rack);
  return hasFunction(instrument?.getModulationNodes)
    ? instrument.getModulationNodes()
    : null;
};

const readEffectNode = (rack, nodeKey) => rack?.[nodeKey] ?? null;

export const isDrumRackInstrument = (rack) =>
  typeof readInstrument(rack)?.drumName === 'string';

export const resolveDestinationAudioParam = (rack, targetKey) => {
  const resolver = AUDIO_PARAM_RESOLVERS[targetKey];
  if (!isPresent(resolver)) return null;

  return resolver(rack, readModulationNodes(rack));
};

const writeEnvelopeFields = (instrument, targetKey, value) => {
  const targetFields = ENVELOPE_FIELD_TARGETS[targetKey];
  const envelope = instrument?.envelope;
  if (!isPresent(targetFields) || !isPresent(envelope)) return;

  targetFields.forEach((fieldName) => {
    if (hasEnvelopeField(envelope, fieldName)) {
      envelope[fieldName] = value;
    }
  });
};

const applyDelayPayload = (rack, nodeKey, payload) => {
  const effectNode = readEffectNode(rack, nodeKey);
  if (hasFunction(effectNode?.set)) {
    effectNode.set(payload);
  }
};

const applyEffectParam = (rack, paramConfig, value) => {
  const effectNode = readEffectNode(rack, paramConfig.nodeKey);
  if (hasFunction(effectNode?.set)) {
    effectNode.set({ [paramConfig.targetParam]: value });
  }
};

const applyInstrumentParam = (rack, targetKey, value, settings) => {
  const instrument = readInstrument(rack);
  writeEnvelopeFields(instrument, targetKey, value);

  if (hasFunction(instrument?.applyOscillatorParam)) {
    instrument.applyOscillatorParam(targetKey, value, {
      ...settings,
      [targetKey]: value,
    });
  }
};

export const applyControlRateTargetValue = (
  rack,
  targetKey,
  value,
  settings,
) => {
  const paramConfig = SOUND_PARAMS[targetKey];
  if (!isPresent(paramConfig)) return;

  if (isDelayEffectTarget(targetKey, paramConfig)) {
    applyDelayPayload(rack, paramConfig.nodeKey, value);
    return;
  }

  if (isEffectParamConfig(paramConfig)) {
    applyEffectParam(rack, paramConfig, value);
    return;
  }

  applyInstrumentParam(rack, targetKey, value, settings);
};
