import {
  INITIAL_DRUM_KIT_LIST,
  DEFAULT_SYNTH_NOTE_DURATION,
  DRUM_STEP_ON,
} from '../../constants/defaultPatternsConfig';
import {
  EFFECT_DEVICES,
  DRUM_PRESETS,
  SYNTH_PRESETS,
} from '../../constants/soundParamsConfig';
import {
  LFO_AUTOMATION_PARAM_KEYS,
  LFO_AUTOMATION_RATE_FIELD_KEYS,
} from '../../constants/lfoAutomationConfig';
import { buildInitialLfoAutomationState } from '../../utils/math/lfoAutomationUtils';
import {
  BENCHMARK_MODE_ID,
  BENCHMARK_AUDIO_LEVELS,
  BENCHMARK_GRID_CONFIG,
  BENCHMARK_LFO_LADDERS,
} from './benchmarkConfig';

const FIRST_BAR_INDEX = 0;

const isPresent = (target) => Boolean(target);
const hasActiveKey = (device) => Boolean(device?.activeKey);
const isRateAutomationParam = (paramKey) =>
  paramKey === LFO_AUTOMATION_PARAM_KEYS.RATE;
const resolveDrumList = (drumKitList) =>
  Array.isArray(drumKitList) ? drumKitList : INITIAL_DRUM_KIT_LIST;

const pickCyclicItem = (list, index) => list[index % list.length];

const formatStepTime = (stepIndex) => {
  const beat = Math.floor(stepIndex / BENCHMARK_GRID_CONFIG.STEPS_PER_BEAT);
  const subdivision = stepIndex % BENCHMARK_GRID_CONFIG.STEPS_PER_BEAT;
  return `${FIRST_BAR_INDEX}:${beat}:${subdivision}`;
};

const buildEnabledEffectsMap = () =>
  Object.values(EFFECT_DEVICES).reduce((acc, device) => {
    if (hasActiveKey(device)) {
      acc[device.activeKey] = true;
    }
    return acc;
  }, {});

const buildBenchmarkSynthData = (synthKeys) =>
  Object.fromEntries(
    synthKeys.map((key, synthIdx) => [
      key,
      {
        patterns: Array.from(
          { length: BENCHMARK_GRID_CONFIG.PATTERN_COUNT },
          (_, patternIdx) =>
            Array.from(
              { length: BENCHMARK_GRID_CONFIG.STEPS_PER_PATTERN },
              (_, stepIdx) => ({
                time: formatStepTime(stepIdx),
                note: pickCyclicItem(
                  BENCHMARK_GRID_CONFIG.NOTES,
                  stepIdx + patternIdx + synthIdx,
                ),
                duration: DEFAULT_SYNTH_NOTE_DURATION,
              }),
            ),
        ),
      },
    ]),
  );

const buildBenchmarkDrumsData = (drumList) => ({
  patterns: Array.from({ length: BENCHMARK_GRID_CONFIG.PATTERN_COUNT }, () =>
    Object.fromEntries(
      drumList.map((drumKey) => [
        drumKey,
        Array.from(
          { length: BENCHMARK_GRID_CONFIG.STEPS_PER_PATTERN },
          () => DRUM_STEP_ON,
        ),
      ]),
    ),
  ),
});

const buildBenchmarkSoundSettings = (baseSynthsMap) => {
  const enabledEffects = buildEnabledEffectsMap();
  const sourceMap = baseSynthsMap ?? { ...DRUM_PRESETS, ...SYNTH_PRESETS };

  return Object.fromEntries(
    Object.entries(sourceMap).map(([name, settings]) => [
      name,
      {
        ...settings,
        ...enabledEffects,
        volume: BENCHMARK_AUDIO_LEVELS.INSTRUMENT_VOLUME_DB,
        osc2Active: true,
        noiseLevel: BENCHMARK_AUDIO_LEVELS.NOISE_LEVEL,
        lfoActive: true,
        lfoDepth: BENCHMARK_AUDIO_LEVELS.LFO_DEPTH,
        delayFeedback: BENCHMARK_AUDIO_LEVELS.SAFE_FEEDBACK,
        pingpongFeedback: BENCHMARK_AUDIO_LEVELS.SAFE_FEEDBACK,
      },
    ]),
  );
};

const createRateAutomationCell = (phase) => ({
  [LFO_AUTOMATION_RATE_FIELD_KEYS.HZ]: pickCyclicItem(
    BENCHMARK_LFO_LADDERS.RATE_HZ,
    phase,
  ),
  [LFO_AUTOMATION_RATE_FIELD_KEYS.SYNC_NOTE]: pickCyclicItem(
    BENCHMARK_LFO_LADDERS.SYNC_NOTE_INDICES,
    phase,
  ),
});

const buildBenchmarkLanePatterns = (paramKey, instrumentIdx) =>
  Array.from({ length: BENCHMARK_GRID_CONFIG.PATTERN_COUNT }, (_, patternIdx) =>
    Array.from(
      { length: BENCHMARK_GRID_CONFIG.STEPS_PER_PATTERN },
      (_, stepIdx) => {
        const phase = stepIdx + patternIdx + instrumentIdx;
        return isRateAutomationParam(paramKey)
          ? createRateAutomationCell(phase)
          : pickCyclicItem(BENCHMARK_LFO_LADDERS.DEPTH_VALUES, phase);
      },
    ),
  );

const buildBenchmarkLfoAutomation = (instrumentNames) => {
  const nextState = buildInitialLfoAutomationState(instrumentNames);

  instrumentNames.forEach((instrumentName, instrumentIdx) => {
    const track = nextState.instruments?.[instrumentName];
    if (!isPresent(track)) return;

    Object.entries(track).forEach(([paramKey, lane]) => {
      if (!isPresent(lane)) return;
      lane.patterns = buildBenchmarkLanePatterns(paramKey, instrumentIdx);
      lane.hasInitialized = true;
      lane.enabled = true;
      lane.isEditing = false;
    });
  });

  return nextState;
};

export const buildBenchmarkProjectSnapshot = ({
  synthKeys,
  drumKitList,
  baseSynthsMap,
}) => {
  const safeDrumList = resolveDrumList(drumKitList);
  const synthsSettings = buildBenchmarkSoundSettings(baseSynthsMap);
  const instrumentNames = Object.keys(synthsSettings);

  return {
    modeId: BENCHMARK_MODE_ID,
    synthData: buildBenchmarkSynthData(synthKeys),
    drumsData: buildBenchmarkDrumsData(safeDrumList),
    patternCount: BENCHMARK_GRID_CONFIG.PATTERN_COUNT,
    synthsSettings,
    lfoAutomation: buildBenchmarkLfoAutomation(instrumentNames),
    masterGain: BENCHMARK_AUDIO_LEVELS.MASTER_GAIN,
  };
};
