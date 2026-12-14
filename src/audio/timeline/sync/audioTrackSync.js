import {
  processMeasureSynthGroup,
  processMeasureDrumsGroup,
} from './audioTrackGridParser';

export { setupSynthPlayback, setupDrumsPlayback } from './audioTrackLifecycle';

const INITIAL_MEASURE_INDEX = 0;

const isMissing = (target) => !target;
const isPatternDataInvalid = (data) => !data || !Array.isArray(data.patterns);
const hasMeasureData = (measureData) => Boolean(measureData);

const buildPatternsMap = (patterns, processMeasureFn) => {
  const nextPatternsMap = {};
  const totalMeasures = patterns.length;

  for (
    let measureIndex = INITIAL_MEASURE_INDEX;
    measureIndex < totalMeasures;
    measureIndex++
  ) {
    processMeasureFn(nextPatternsMap, patterns[measureIndex], measureIndex);
  }

  return nextPatternsMap;
};

export const syncInstrumentPatternsToTrack = (track, instrumentData) => {
  if (isMissing(track) || isPatternDataInvalid(instrumentData)) return;

  track.patternsMap = buildPatternsMap(
    instrumentData.patterns,
    processMeasureSynthGroup,
  );
};

export const syncDrumPatternsToTrack = (track, drumsData, drumNoteMap) => {
  if (isMissing(track) || isPatternDataInvalid(drumsData)) return;

  track.patternsMap = buildPatternsMap(
    drumsData.patterns,
    (nextPatternsMap, drumsInMeasure, measureIndex) => {
      if (hasMeasureData(drumsInMeasure)) {
        processMeasureDrumsGroup(
          nextPatternsMap,
          drumsInMeasure,
          measureIndex,
          drumNoteMap,
        );
      }
    },
  );
};

export const syncPatternsToAudioTracks = ({
  synthPart,
  drumsPart,
  synthData,
  drumsList,
  SYNTH_LIST,
  drumNoteMap,
}) => {
  SYNTH_LIST.forEach((synthName) => {
    syncInstrumentPatternsToTrack(synthPart[synthName], synthData[synthName]);
  });

  syncDrumPatternsToTrack(drumsPart, drumsList, drumNoteMap);
};
