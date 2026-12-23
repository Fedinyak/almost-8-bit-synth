import { useEffect, useRef } from 'react';
import { useSelector } from 'react-redux';
import {
  selectSynthData,
  selectDrumsData,
  selectSynthSoundSettings,
  selectBpm,
} from '../store/selectors/audioSyncSelectors';
import {
  mountAudioGraphEngines,
  mountPlaybackTracks,
  unmountAudioResources,
} from '../audio/bridge/core/audioLifecycleMountActions';
import {
  syncTrackMatrices,
  flushSoundSettingsToEngines,
} from '../audio/bridge/sync/audioStateSyncActions';
import { syncLfoAutomationRuntimeSnapshot } from '../audio/timeline/scheduler/lfoAutomationDispatcher';

const selectLfoAutomationInstruments = (state) =>
  state.lfoAutomation?.instruments;

export const useAudioEngineSync = (
  synthEnginesRef,
  synthPartRef,
  drumsEngineRef,
  drumsPartRef,
) => {
  const synthData = useSelector(selectSynthData);
  const drumsList = useSelector(selectDrumsData);
  const soundSettings = useSelector(selectSynthSoundSettings);
  const bpm = useSelector(selectBpm);
  const lfoAutomationInstruments = useSelector(selectLfoAutomationInstruments);

  const synthAnalysersRef = useRef({});
  const synthChannelsRef = useRef({});
  const smoothedValuesRef = useRef({});

  useEffect(() => {
    mountAudioGraphEngines({
      synthEnginesRef,
      drumsEngineRef,
      synthChannelsRef,
      synthAnalysersRef,
    });
  }, []);

  useEffect(() => {
    flushSoundSettingsToEngines({
      synthEnginesRef,
      drumsEngineRef,
      soundSettings,
      smoothedValuesRef,
    });
  }, [synthEnginesRef, drumsEngineRef]);

  useEffect(() => {
    mountPlaybackTracks({
      synthEnginesRef,
      synthPartRef,
      drumsEngineRef,
      drumsPartRef,
    });

    return () => {
      unmountAudioResources({
        synthEnginesRef,
        synthPartRef,
        drumsEngineRef,
        drumsPartRef,
        synthAnalysersRef,
        synthChannelsRef,
      });
    };
  }, []);

  useEffect(() => {
    syncTrackMatrices({
      synthPartRef,
      drumsPartRef,
      synthData,
      drumsList,
    });

    flushSoundSettingsToEngines({
      synthEnginesRef,
      drumsEngineRef,
      soundSettings,
      smoothedValuesRef,
    });
  }, [synthData, drumsList, drumsPartRef, synthPartRef, bpm, soundSettings]);

  useEffect(() => {
    syncLfoAutomationRuntimeSnapshot({
      instruments: lfoAutomationInstruments,
      soundSettings,
    });
  }, [lfoAutomationInstruments, soundSettings]);
};
