import {
  CHANNEL_PARAM_ROUTES,
  SYNTH_ATOMIC_PARAM_KEYS,
  MIXER_CACHE_PREFIX,
  LFO_DEFAULT_ACTIVE_STATE,
  LFO_DEFAULT_RATE_HZ,
  LFO_DEFAULT_SYNC_STATE,
  LFO_DEFAULT_SYNC_NOTE_INDEX,
  LFO_DEFAULT_DEPTH_MULTIPLIER,
  LFO_DEFAULT_WAVEFORM,
  LFO_DEFAULT_TARGET_PARAM,
} from '../../../constants/audioEngineConfig';
import {
  updateInstrumentVolume,
  updateInstrumentPan,
  updateInstrumentDetune,
  applyChannelParamRoute,
} from '../sync/instrumentChannelActions';
import { applyDynamicBypass } from './effectModulationActions';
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

const LFO_CACHE_MAP = {
  lfoActive: MIXER_CACHE_PREFIX.LFO_ACTIVE,
  lfoRate: MIXER_CACHE_PREFIX.LFO_RATE,
  lfoSync: MIXER_CACHE_PREFIX.LFO_SYNC,
  lfoSyncNote: MIXER_CACHE_PREFIX.LFO_SYNC_NOTE,
  lfoDepth: MIXER_CACHE_PREFIX.LFO_DEPTH,
  lfoWaveform: MIXER_CACHE_PREFIX.LFO_WAVEFORM,
  lfoTarget: MIXER_CACHE_PREFIX.LFO_TARGET,
};

const isPresent = (target) => Boolean(target);
const isRouteMissing = (route) => !route;

const hasNativeLfoController = (instance) =>
  Boolean(
    instance &&
    instance.lfoController &&
    typeof instance.lfoController.applySettings === 'function',
  );

const extractLfoSnapshot = (settings) => ({
  lfoActive: settings?.lfoActive ?? LFO_DEFAULT_ACTIVE_STATE,
  lfoRate: settings?.lfoRate ?? LFO_DEFAULT_RATE_HZ,
  lfoSync: settings?.lfoSync ?? LFO_DEFAULT_SYNC_STATE,
  lfoSyncNote: settings?.lfoSyncNote ?? LFO_DEFAULT_SYNC_NOTE_INDEX,
  lfoDepth: settings?.lfoDepth ?? LFO_DEFAULT_DEPTH_MULTIPLIER,
  lfoWaveform: settings?.lfoWaveform ?? LFO_DEFAULT_WAVEFORM,
  lfoTarget: settings?.lfoTarget ?? LFO_DEFAULT_TARGET_PARAM,
});

const applyLfoTrack = (instance, settings) => {
  if (hasNativeLfoController(instance)) {
    instance.lfoController.applySettings(settings);
  }
};

const syncGroupEffects = (enginesMap, instrumentNames, soundSettings) => {
  if (!isPresent(enginesMap) || !isPresent(soundSettings)) return;

  const totalNames = instrumentNames.length;
  for (let i = 0; i < totalNames; i++) {
    const name = instrumentNames[i];
    const instance = enginesMap[name];
    const settings = soundSettings[name];

    if (isPresent(instance) && isPresent(settings)) {
      applyDynamicBypass(name, instance, settings);
    }
  }
};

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

export const syncAllLfos = ({
  synthEngines,
  drumsEngine,
  soundSettings,
  SYNTH_LIST,
  DRUM_KIT_LIST,
  cache,
}) => {
  const sharedConfig = {
    soundSettings,
    cache,
    extractSnapshot: extractLfoSnapshot,
    cacheKeyMap: LFO_CACHE_MAP,
    applyToInstance: applyLfoTrack,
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

export const syncAllEffects = ({
  synthEngines,
  drumsEngine,
  soundSettings,
  SYNTH_LIST,
  DRUM_KIT_LIST,
}) => {
  syncGroupEffects(synthEngines, SYNTH_LIST, soundSettings);
  syncGroupEffects(drumsEngine, DRUM_KIT_LIST, soundSettings);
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
