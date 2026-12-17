import {
  AUDIO_DEFAULT_VOLUME,
  AUDIO_DEFAULT_DETUNE,
  INITIAL_PANNER_CENTER_VALUE,
  PARAM_SMOOTHING_RAMP_SEC,
} from '../../../constants/audioEngineConfig';
import { nativeRampTo } from '../../dsp/shared/audioGraphUtils';

const isPresent = (target) => Boolean(target);

const hasAudioParamVolume = (instrument) =>
  Boolean(instrument && instrument.volume);

const hasNativeVolumeSetter = (instrument) =>
  Boolean(instrument && typeof instrument.setVolume === 'function');

const hasNativeDetuneSetter = (instrument) =>
  Boolean(instrument && typeof instrument.setDetune === 'function');

const hasAudioInstrument = (instance) =>
  Boolean(instance && instance.instrument);

const hasDefinedVolume = (settings) =>
  Boolean(settings && settings.volume !== undefined);

const hasDefinedDetune = (settings) =>
  Boolean(settings && settings.detune !== undefined);

const hasPannerNode = (instance) => Boolean(instance && instance.panner);

const hasDefinedPan = (settings) =>
  Boolean(settings && settings.pan !== undefined);

const canUpdateVolumeTrack = (instance, settings) =>
  hasAudioInstrument(instance) && hasDefinedVolume(settings);

const canUpdatePanTrack = (instance, settings) =>
  hasPannerNode(instance) && hasDefinedPan(settings);

const canUpdateDetuneTrack = (instance, settings) =>
  hasAudioInstrument(instance) && hasDefinedDetune(settings);

const resolvePannerAudioParam = (pannerNode) => pannerNode.pan || pannerNode;

export const updateInstrumentVolume = (instrument, volumeValue) => {
  if (!isPresent(instrument)) return;

  const targetVolume = volumeValue ?? AUDIO_DEFAULT_VOLUME;

  if (hasAudioParamVolume(instrument)) {
    nativeRampTo(instrument.volume, targetVolume, PARAM_SMOOTHING_RAMP_SEC);
    return;
  }

  if (hasNativeVolumeSetter(instrument)) {
    instrument.setVolume(targetVolume);
  }
};

export const updateInstrumentPan = (pannerNode, panValue) => {
  if (!isPresent(pannerNode)) return;

  const targetPan = panValue ?? INITIAL_PANNER_CENTER_VALUE;
  const targetParam = resolvePannerAudioParam(pannerNode);
  nativeRampTo(targetParam, targetPan, PARAM_SMOOTHING_RAMP_SEC);
};

export const updateInstrumentDetune = (instrument, detuneValue) => {
  if (!isPresent(instrument)) return;

  const targetDetune = detuneValue ?? AUDIO_DEFAULT_DETUNE;

  if (hasNativeDetuneSetter(instrument)) {
    instrument.setDetune(targetDetune);
  }
};

export const applyVolumeTrack = (instance, settings) => {
  if (canUpdateVolumeTrack(instance, settings)) {
    updateInstrumentVolume(instance.instrument, settings.volume);
  }
};

export const applyPanTrack = (instance, settings) => {
  if (canUpdatePanTrack(instance, settings)) {
    updateInstrumentPan(instance.panner, settings.pan);
  }
};

export const applyDetuneTrack = (instance, settings) => {
  if (canUpdateDetuneTrack(instance, settings)) {
    updateInstrumentDetune(instance.instrument, settings.detune);
  }
};
