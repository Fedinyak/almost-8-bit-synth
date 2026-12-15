import { METAL_SYNTH_TYPE } from '../../../constants/audioEngineConfig';

const isSettingDefined = (value) => value !== undefined;
const hasPresentTarget = (target) => Boolean(target);

export const isMetalSynth = (instrument) =>
  instrument?.name === METAL_SYNTH_TYPE;

export const hasSustainStage = (envelope) =>
  hasPresentTarget(envelope) && isSettingDefined(envelope.sustain);

export const isPropertyDifferent = (current, target) => current !== target;

export const canApplyPortamento = (instrument, glideSetting) =>
  isSettingDefined(glideSetting) && !isMetalSynth(instrument);

export const canApplyDetune = (instrument, detuneSetting) =>
  isSettingDefined(detuneSetting) && hasPresentTarget(instrument?.detune);

export const canApplyFilterQ = (instrument, qSetting) =>
  isSettingDefined(qSetting) && hasPresentTarget(instrument?.filter);

export const canApplyFilterOctaves = (instrument, octavesSetting) =>
  isSettingDefined(octavesSetting) &&
  hasPresentTarget(instrument?.filterEnvelope);

export const canApplyPan = (synthInstance, panSetting) =>
  isSettingDefined(panSetting) && hasPresentTarget(synthInstance?.panner?.pan);

export const canApplyFilterCutoff = (synthInstance, cutoffSetting) =>
  isSettingDefined(cutoffSetting) &&
  hasPresentTarget(synthInstance?.fxFilter?.frequency);

export const canApplyRackFilterQ = (synthInstance, qSetting) =>
  isSettingDefined(qSetting) && hasPresentTarget(synthInstance?.fxFilter?.Q);
