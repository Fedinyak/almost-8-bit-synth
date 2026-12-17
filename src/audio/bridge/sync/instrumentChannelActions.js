import {
  AUDIO_DEFAULT_VOLUME,
  AUDIO_DEFAULT_DETUNE,
  INITIAL_PANNER_CENTER_VALUE,
  PARAM_SMOOTHING_RAMP_SEC,
  CHANNEL_PARAM_BINDING_TYPES,
  CHANNEL_PARAM_ROUTES,
  SYNTH_ATOMIC_PARAM_KEYS,
} from '../../../constants/audioEngineConfig';
import { nativeRampTo } from '../../dsp/shared/audioGraphUtils';

const isPresent = (target) => Boolean(target);

const hasAudioParamVolume = (instrument) =>
  Boolean(instrument && instrument.volume);

const hasNamedSetterMethod = (instrument, setterName) =>
  Boolean(
    instrument && setterName && typeof instrument[setterName] === 'function',
  );

const hasAudioInstrument = (instance) =>
  Boolean(instance && instance.instrument);

const hasPannerNode = (instance) => Boolean(instance && instance.panner);

const hasDefinedParam = (settings, paramKey) =>
  Boolean(settings && settings[paramKey] !== undefined);

const isAudioParamOrSetterBinding = (bindingType) =>
  bindingType === CHANNEL_PARAM_BINDING_TYPES.AUDIO_PARAM_OR_SETTER;

const isPannerAudioParamBinding = (bindingType) =>
  bindingType === CHANNEL_PARAM_BINDING_TYPES.PANNER_AUDIO_PARAM;

const isSetterMethodBinding = (bindingType) =>
  bindingType === CHANNEL_PARAM_BINDING_TYPES.SETTER_METHOD;

const resolvePannerAudioParam = (pannerNode) => pannerNode.pan || pannerNode;

const findRouteByParamKey = (paramKey) =>
  CHANNEL_PARAM_ROUTES.find((route) => route.paramKey === paramKey);

export const updateInstrumentVolume = (instrument, volumeValue) => {
  if (!isPresent(instrument)) return;

  const targetVolume = volumeValue ?? AUDIO_DEFAULT_VOLUME;

  if (hasAudioParamVolume(instrument)) {
    nativeRampTo(instrument.volume, targetVolume, PARAM_SMOOTHING_RAMP_SEC);
    return;
  }

  if (hasNamedSetterMethod(instrument, 'setVolume')) {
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

  if (hasNamedSetterMethod(instrument, 'setDetune')) {
    instrument.setDetune(targetDetune);
  }
};

export const applyChannelParamRoute = (instance, settings, route) => {
  if (
    !isPresent(route) ||
    !isPresent(instance) ||
    !hasDefinedParam(settings, route.paramKey)
  ) {
    return;
  }

  const targetValue = settings[route.paramKey] ?? route.defaultValue;

  if (isPannerAudioParamBinding(route.bindingType) && hasPannerNode(instance)) {
    updateInstrumentPan(instance.panner, targetValue);
    return;
  }

  if (!hasAudioInstrument(instance)) return;

  if (isAudioParamOrSetterBinding(route.bindingType)) {
    updateInstrumentVolume(instance.instrument, targetValue);
    return;
  }

  if (
    isSetterMethodBinding(route.bindingType) &&
    hasNamedSetterMethod(instance.instrument, route.setterName)
  ) {
    instance.instrument[route.setterName](targetValue);
  }
};

export const applyAllChannelParamRoutes = (
  instance,
  settings,
  routes = CHANNEL_PARAM_ROUTES,
) => {
  const totalRoutes = routes.length;

  for (let i = 0; i < totalRoutes; i++) {
    applyChannelParamRoute(instance, settings, routes[i]);
  }
};

const applyChannelParamByKey = (instance, settings, paramKey) => {
  const route = findRouteByParamKey(paramKey);
  applyChannelParamRoute(instance, settings, route);
};

export const applyVolumeTrack = (instance, settings) => {
  applyChannelParamByKey(instance, settings, SYNTH_ATOMIC_PARAM_KEYS.VOLUME);
};

export const applyPanTrack = (instance, settings) => {
  applyChannelParamByKey(instance, settings, SYNTH_ATOMIC_PARAM_KEYS.PAN);
};

export const applyDetuneTrack = (instance, settings) => {
  applyChannelParamByKey(instance, settings, SYNTH_ATOMIC_PARAM_KEYS.DETUNE);
};
