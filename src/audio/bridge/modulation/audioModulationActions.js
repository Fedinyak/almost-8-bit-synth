import {
  CHANNEL_PARAM_ROUTES,
  SYNTH_ATOMIC_PARAM_KEYS,
} from '../../../constants/audioEngineConfig';
import {
  updateInstrumentVolume,
  updateInstrumentPan,
  updateInstrumentDetune,
  applyVolumeTrack,
  applyPanTrack,
  applyDetuneTrack,
  applyChannelParamRoute,
} from '../sync/instrumentChannelActions';
import { syncInstrumentGroup } from '../sync/mixerCacheSync';

export {
  updateInstrumentEnvelope,
  applySynthEnvelope,
} from '../envelope/synthEnvelopeActions';
export {
  updateEffectParam,
  logBypassTransition,
  toggleNodeBypass,
  applyDynamicBypass,
} from './effectModulationActions';

export { initializeAudioRouting } from '../../context/audioLifecycleActions';
export { updateInstrumentVolume, updateInstrumentPan, updateInstrumentDetune };

const isRouteMissing = (route) => !route;

const buildRouteCacheMap = (route) => ({
  [route.paramKey]: route.cachePrefix,
});

const buildRouteSnapshotExtractor = (route) => (settings) => ({
  [route.paramKey]: settings?.[route.paramKey] ?? route.defaultValue,
});

const syncSingleChannelRoute = (syncPayload, route) => {
  if (isRouteMissing(route)) return;

  const {
    synthEngines,
    drumsEngine,
    soundSettings,
    SYNTH_LIST,
    DRUM_KIT_LIST,
    cache,
  } = syncPayload;

  const sharedConfig = {
    soundSettings,
    cache,
    extractSnapshot: buildRouteSnapshotExtractor(route),
    cacheKeyMap: buildRouteCacheMap(route),
    applyToInstance: (instance, settings) =>
      applyChannelParamRoute(instance, settings, route),
  };

  syncInstrumentGroup({
    ...sharedConfig,
    enginesMap: synthEngines,
    instrumentNames: SYNTH_LIST,
  });

  syncInstrumentGroup({
    ...sharedConfig,
    enginesMap: drumsEngine,
    instrumentNames: DRUM_KIT_LIST,
  });
};

const syncChannelParamByKey = (syncPayload, paramKey) => {
  const targetRoute = CHANNEL_PARAM_ROUTES.find(
    (route) => route.paramKey === paramKey,
  );
  syncSingleChannelRoute(syncPayload, targetRoute);
};

export const syncAllChannelParams = (
  syncPayload,
  routes = CHANNEL_PARAM_ROUTES,
) => {
  const totalRoutes = routes.length;

  for (let i = 0; i < totalRoutes; i++) {
    syncSingleChannelRoute(syncPayload, routes[i]);
  }
};

export const syncAllVolumes = (syncPayload) => {
  syncChannelParamByKey(syncPayload, SYNTH_ATOMIC_PARAM_KEYS.VOLUME);
};

export const syncAllPans = (syncPayload) => {
  syncChannelParamByKey(syncPayload, SYNTH_ATOMIC_PARAM_KEYS.PAN);
};

export const syncAllDetunes = (syncPayload) => {
  syncChannelParamByKey(syncPayload, SYNTH_ATOMIC_PARAM_KEYS.DETUNE);
};
