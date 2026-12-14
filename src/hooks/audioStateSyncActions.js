import { SYNTH_LIST, DRUM_KIT_LIST } from '../constants/constants';
import noteAndKeyMap from '../constants/noteAndKeyMap';
import { syncPatternsToAudioTracks } from '../audio/bridge/audioPlaybackActions';
import {
  syncAllVolumes,
  syncAllPans,
} from '../audio/bridge/audioModulationActions';
import { syncAllEnvelopes } from '../audio/bridge/instrumentEnvelopeActions';

const DRUM_NOTE_MAP = noteAndKeyMap.drumNoteMap;

const buildEngineSyncPayload = ({
  synthEnginesRef,
  drumsEngineRef,
  soundSettings,
  smoothedValuesRef,
}) => ({
  synthEngines: synthEnginesRef.current,
  drumsEngine: drumsEngineRef.current,
  soundSettings,
  SYNTH_LIST,
  DRUM_KIT_LIST,
  cache: smoothedValuesRef.current,
});

export const syncTrackMatrices = ({
  synthPartRef,
  drumsPartRef,
  synthData,
  drumsList,
}) => {
  syncPatternsToAudioTracks({
    synthPart: synthPartRef.current,
    drumsPart: drumsPartRef.current,
    synthData,
    drumsList,
    SYNTH_LIST,
    drumNoteMap: DRUM_NOTE_MAP,
  });
};

export const flushSoundSettingsToEngines = (syncContext) => {
  const syncPayload = buildEngineSyncPayload(syncContext);

  syncAllVolumes(syncPayload);
  syncAllPans(syncPayload);
  syncAllEnvelopes(syncPayload);
};
