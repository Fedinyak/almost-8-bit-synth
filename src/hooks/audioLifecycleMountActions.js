import { DEFAULT_DRUM_RELEASE, SYNTH_LIST } from '../constants/constants';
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
} from '../audio/bridge/audioPlaybackActions';
import { initializeAudioRouting } from '../audio/bridge/audioModulationActions';
import { synthEnginesRegistry } from '../audio/timeline/sync/visualizerState';

const DRUM_NOTE_MAP = noteAndKeyMap.drumNoteMap;

const registerAllSynthTracks = (synthEngines, synthParts) => {
  const synthListTotal = SYNTH_LIST.length;

  for (let i = SEQUENCER_CONFIG.TRACK_START_POSITION; i < synthListTotal; i++) {
    setupSynthPlayback(SYNTH_LIST[i], synthEngines, synthParts);
  }
};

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
  registerAllSynthTracks(synthEnginesRef.current, synthPartRef.current);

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
