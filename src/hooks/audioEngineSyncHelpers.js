import {
  DEFAULT_DRUM_RELEASE,
  SYNTH_LIST,
  DRUM_KIT_LIST,
} from '../constants/constants';
import { SEQUENCER_CONFIG } from '../constants/sequencerConfig';
import noteAndKeyMap from '../constants/noteAndKeyMap';
import {
  initializeDrums,
  initializeSynths,
  stopAllAudio,
} from '../audio/context/audioLifecycleActions';
import {
  setupDrumsPlayback,
  setupSynthPlayback,
  syncPatternsToAudioTracks,
} from '../audio/bridge/audioPlaybackActions';
import {
  initializeAudioRouting,
  syncAllVolumes,
  syncAllPans,
} from '../audio/bridge/audioModulationActions';
import { syncAllEnvelopes } from '../audio/bridge/instrumentEnvelopeActions';
import { synthEnginesRegistry } from '../audio/timeline/sync/visualizerState';

const DRUM_NOTE_MAP = noteAndKeyMap.drumNoteMap;

export const mountAudioGraphEngines = ({
  synthEnginesRef,
  drumsEngineRef,
  synthChannelsRef,
  synthAnalysersRef,
}) => {
  initializeSynths(SYNTH_LIST, synthEnginesRef.current);
  initializeDrums(drumsEngineRef);
  synthEnginesRegistry.current = synthEnginesRef.current;

  initializeAudioRouting(
    SYNTH_LIST,
    synthEnginesRef,
    synthChannelsRef,
    synthAnalysersRef,
  );
};

export const mountPlaybackTracks = ({
  synthEnginesRef,
  synthPartRef,
  drumsEngineRef,
  drumsPartRef,
}) => {
  const synthListTotal = SYNTH_LIST.length;

  for (let i = SEQUENCER_CONFIG.TRACK_START_POSITION; i < synthListTotal; i++) {
    setupSynthPlayback(
      SYNTH_LIST[i],
      synthEnginesRef.current,
      synthPartRef.current,
    );
  }

  setupDrumsPlayback(
    drumsEngineRef,
    drumsPartRef,
    DRUM_NOTE_MAP,
    DEFAULT_DRUM_RELEASE,
  );
};

export const unmountAudioResources = ({
  synthEnginesRef,
  synthPartRef,
  drumsEngineRef,
  drumsPartRef,
  synthAnalysersRef,
  synthChannelsRef,
}) => {
  stopAllAudio({
    synths: synthEnginesRef,
    parts: synthPartRef,
    drumsEngine: drumsEngineRef,
    drumsPart: drumsPartRef,
    synthAnalysersRef,
    synthChannelsRef,
  });
};

export const syncTrackMatrices = ({
  synthPart,
  drumsPart,
  synthData,
  drumsList,
}) => {
  syncPatternsToAudioTracks({
    synthPart,
    drumsPart,
    synthData,
    drumsList,
    SYNTH_LIST,
    drumNoteMap: DRUM_NOTE_MAP,
  });
};

export const flushSoundSettingsToEngines = ({
  synthEngines,
  drumsEngine,
  soundSettings,
  cache,
}) => {
  const syncPayload = {
    synthEngines,
    drumsEngine,
    soundSettings,
    SYNTH_LIST,
    DRUM_KIT_LIST,
    cache,
  };

  syncAllVolumes(syncPayload);
  syncAllPans(syncPayload);
  syncAllEnvelopes(syncPayload);
};
