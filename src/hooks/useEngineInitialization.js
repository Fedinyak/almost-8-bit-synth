import { useAudioEngineSync } from './useAudioEngineSync';
import { useAudioPlaybackControl } from './useAudioPlaybackControl';
import { useSequencerScheduler } from './useSequencerScheduler';

const createStaticRefContainer = (initialValue = null) => ({
  current: initialValue,
});

const globalSynthEnginesRef = createStaticRefContainer({});
const globalSynthPartRef = createStaticRefContainer({});
const globalDrumsEngineRef = createStaticRefContainer();
const globalDrumsPartRef = createStaticRefContainer();

const useGlobalAudioEngineSync = () => {
  useAudioEngineSync(
    globalSynthEnginesRef,
    globalSynthPartRef,
    globalDrumsEngineRef,
    globalDrumsPartRef,
  );
};

export const useEngineInitialization = () => {
  useGlobalAudioEngineSync();
  useAudioPlaybackControl();
  useSequencerScheduler();

  return null;
};

export default useEngineInitialization;
