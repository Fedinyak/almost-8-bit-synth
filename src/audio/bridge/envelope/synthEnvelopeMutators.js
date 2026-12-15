import {
  ENVELOPE_ADSR_PROPERTIES,
  ENVELOPE_ASR_PROPERTIES,
  ENVELOPE_METAL_PROPERTIES,
} from '../../../constants/audioEngineConfig';
import { isPropertyDifferent } from './synthEnvelopeGuards';

const hasBatchSetter = (target) =>
  Boolean(target && typeof target.set === 'function');

const hasEnvelopeNode = (instrument) =>
  Boolean(instrument && instrument.envelope);

const isDefinedValue = (value) => value !== undefined;

const buildEnvelopePatch = (propertyList, valuesMap) => {
  const patch = {};
  const total = propertyList.length;

  for (let i = 0; i < total; i++) {
    const property = propertyList[i];
    if (isDefinedValue(valuesMap[property])) {
      patch[property] = valuesMap[property];
    }
  }

  return patch;
};

export const updateNodeProperty = (node, key, targetValue) => {
  if (node && isPropertyDifferent(node[key], targetValue)) {
    node[key] = targetValue;
  }
};

const applyEnvelopeProperties = (envelope, propertyList, valuesMap) => {
  const total = propertyList.length;

  for (let i = 0; i < total; i++) {
    const property = propertyList[i];
    const targetValue = valuesMap[property];
    if (isDefinedValue(targetValue)) {
      updateNodeProperty(envelope, property, targetValue);
    }
  }
};

const applyEnvelopeWithSetter = (envelope, propertyList, valuesMap) => {
  if (hasBatchSetter(envelope)) {
    envelope.set(buildEnvelopePatch(propertyList, valuesMap));
    return;
  }

  applyEnvelopeProperties(envelope, propertyList, valuesMap);
};

export const updateMetalSynthEnvelope = (instrument, valuesMap) => {
  if (hasBatchSetter(instrument)) {
    instrument.set({
      envelope: buildEnvelopePatch(ENVELOPE_METAL_PROPERTIES, valuesMap),
    });
    return;
  }

  if (hasEnvelopeNode(instrument)) {
    applyEnvelopeProperties(
      instrument.envelope,
      ENVELOPE_METAL_PROPERTIES,
      valuesMap,
    );
  }
};

export const updateStandardSynthEnvelope = (instrument, valuesMap) => {
  if (hasEnvelopeNode(instrument)) {
    applyEnvelopeWithSetter(
      instrument.envelope,
      ENVELOPE_ADSR_PROPERTIES,
      valuesMap,
    );
  }
};

export const updatePercussiveSynthEnvelope = (instrument, valuesMap) => {
  if (hasEnvelopeNode(instrument)) {
    applyEnvelopeWithSetter(
      instrument.envelope,
      ENVELOPE_ASR_PROPERTIES,
      valuesMap,
    );
  }
};
