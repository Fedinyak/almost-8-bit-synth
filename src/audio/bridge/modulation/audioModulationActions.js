import {
  AUDIO_DEFAULT_VOLUME,
  AUDIO_DEFAULT_DETUNE,
  INITIAL_PANNER_CENTER_VALUE,
  MIXER_CACHE_PREFIX,
} from '../../../constants/audioEngineConfig';
import {
  updateInstrumentVolume,
  updateInstrumentPan,
  updateInstrumentDetune,
  applyVolumeTrack,
  applyPanTrack,
  applyDetuneTrack,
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

const VOLUME_CACHE_MAP = {
  volume: MIXER_CACHE_PREFIX.VOLUME,
};

const PAN_CACHE_MAP = {
  pan: MIXER_CACHE_PREFIX.PAN,
};

const DETUNE_CACHE_MAP = {
  detune: MIXER_CACHE_PREFIX.DETUNE,
};

const extractVolumeSnapshot = (settings) => ({
  volume: settings?.volume ?? AUDIO_DEFAULT_VOLUME,
});

const extractPanSnapshot = (settings) => ({
  pan: settings?.pan ?? INITIAL_PANNER_CENTER_VALUE,
});

const extractDetuneSnapshot = (settings) => ({
  detune: settings?.detune ?? AUDIO_DEFAULT_DETUNE,
});

export const syncAllVolumes = ({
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
    extractSnapshot: extractVolumeSnapshot,
    cacheKeyMap: VOLUME_CACHE_MAP,
    applyToInstance: applyVolumeTrack,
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

export const syncAllPans = ({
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
    extractSnapshot: extractPanSnapshot,
    cacheKeyMap: PAN_CACHE_MAP,
    applyToInstance: applyPanTrack,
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

export const syncAllDetunes = ({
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
    extractSnapshot: extractDetuneSnapshot,
    cacheKeyMap: DETUNE_CACHE_MAP,
    applyToInstance: applyDetuneTrack,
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
