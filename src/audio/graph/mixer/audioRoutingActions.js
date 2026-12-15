import { synthAnalysers } from '../../timeline/sync/visualizerState';
import { createAudioChannel, createAudioAnalyser } from './nativeChannels';
import { connectSynthToMixer } from '../../bridge/core/audioPlaybackActions';
import { DRUM_KIT_LIST } from '../../../constants/constants';
import {
  isMissing,
  extractTargetRegistry,
  writeToRegistry,
} from '../nodes/registryUtils';

export { writeToRegistry };

const needsChannelSetup = (instance, analyser) =>
  !isMissing(instance) && isMissing(analyser);

export const buildAndConnectInstrumentChannel = (
  instrumentInstance,
  instrumentName,
  channelsRegistry,
  analysersRegistry,
) => {
  const channel = createAudioChannel();
  const analyser = createAudioAnalyser();

  connectSynthToMixer(instrumentInstance, channel, analyser);

  const targets = [
    [extractTargetRegistry(channelsRegistry), channel],
    [extractTargetRegistry(analysersRegistry), analyser],
    [synthAnalysers, analyser],
  ];

  targets.forEach(([registry, node]) =>
    writeToRegistry(registry, instrumentName, node),
  );
};

const connectInstrumentGroup = (instrumentList, enginesMap, registries) => {
  const { channels, analysers } = registries;
  const analysersMap = extractTargetRegistry(analysers);

  instrumentList
    .filter((name) =>
      needsChannelSetup(enginesMap?.[name], analysersMap?.[name]),
    )
    .forEach((name) =>
      buildAndConnectInstrumentChannel(
        enginesMap[name],
        name,
        channels,
        analysers,
      ),
    );
};

export const initializeAudioRouting = (
  synthList,
  enginesRef,
  channelsRef,
  analysersRef,
  drumsEngineRef,
) => {
  const engines = extractTargetRegistry(enginesRef);
  const drumsEngine = extractTargetRegistry(drumsEngineRef) || engines;
  const registries = { channels: channelsRef, analysers: analysersRef };

  connectInstrumentGroup(synthList, engines, registries);
  connectInstrumentGroup(DRUM_KIT_LIST, drumsEngine, registries);
};
