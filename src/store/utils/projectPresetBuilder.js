import {
  INITIAL_SYNTH_DATA,
  INITIAL_DRUM_KIT_LIST,
  INITIAL_DRUMS_DATA,
  DRUM_STEP_ON,
} from '../../constants/defaultPatternsConfig';
import {
  SOUND_PARAMS,
  EFFECT_DEVICES,
  DRUM_PRESETS,
  SYNTH_PRESETS,
} from '../../constants/soundParamsConfig';
import {
  DEFAULT_OSC2_ACTIVE,
  DEFAULT_NOISE_LEVEL,
  LFO_DEFAULT_ACTIVE_STATE,
  ZERO_AUDIO_AMPLITUDE,
} from '../../constants/audioEngineConfig';
import { createEmptyPattern } from './patternHelpers';

const FIRST_STEP_INDEX = 0;
const KICK_DRUM_KEY = 'kick';
const EMPTY_PROJECT_PATTERN_COUNT = 1;
const ENVELOPE_MIN_PARAM_KEYS = Object.freeze([
  'attack',
  'decay',
  'sustain',
  'release',
  'osc2Attack',
  'osc2Decay',
  'osc2Sustain',
  'osc2Release',
]);

export const DEFAULT_MASTER_GAIN = 1;

export const PROJECT_PRESET_MODES = Object.freeze({
  DEMO: 'demo',
  EMPTY: 'empty',
});

const deepClone = (data) => JSON.parse(JSON.stringify(data));
const hasDrumTrack = (drumsMap, drumKey) => Array.isArray(drumsMap?.[drumKey]);
const hasActiveKey = (device) => Boolean(device?.activeKey);

const buildBypassedEffectsMap = () =>
  Object.values(EFFECT_DEVICES).reduce((acc, device) => {
    if (hasActiveKey(device)) {
      acc[device.activeKey] = false;
    }
    return acc;
  }, {});

const buildMinimalEnvelopeMap = () =>
  ENVELOPE_MIN_PARAM_KEYS.reduce((acc, paramKey) => {
    const paramConfig = SOUND_PARAMS[paramKey];
    if (typeof paramConfig?.min === 'number') {
      acc[paramKey] = paramConfig.min;
    }
    return acc;
  }, {});

export const buildEmptyProjectPatterns = (synthKeys, drumKitList) => {
  const safeDrumList = Array.isArray(drumKitList)
    ? drumKitList
    : INITIAL_DRUM_KIT_LIST;
  const emptyPattern = createEmptyPattern(synthKeys, safeDrumList);

  if (hasDrumTrack(emptyPattern.drums, KICK_DRUM_KEY)) {
    emptyPattern.drums[KICK_DRUM_KEY][FIRST_STEP_INDEX] = DRUM_STEP_ON;
  }

  const synthData = Object.fromEntries(
    synthKeys.map((key) => [key, { patterns: [emptyPattern.synths[key]] }]),
  );

  return {
    synthData,
    drumsData: {
      patterns: [emptyPattern.drums],
    },
    patternCount: EMPTY_PROJECT_PATTERN_COUNT,
  };
};

export const buildDemoProjectPatterns = () => ({
  synthData: deepClone(INITIAL_SYNTH_DATA),
  drumsData: deepClone(INITIAL_DRUMS_DATA),
  patternCount: INITIAL_DRUMS_DATA.patterns.length,
});

export const buildMinimalInstrumentSettingsMap = (baseSynthsMap) => {
  const bypassedEffects = buildBypassedEffectsMap();
  const minimalEnvelope = buildMinimalEnvelopeMap();
  const sourceMap = baseSynthsMap ?? { ...DRUM_PRESETS, ...SYNTH_PRESETS };

  return Object.fromEntries(
    Object.entries(sourceMap).map(([name, settings]) => [
      name,
      {
        ...settings,
        ...minimalEnvelope,
        ...bypassedEffects,
        osc2Active: DEFAULT_OSC2_ACTIVE,
        lfoActive: LFO_DEFAULT_ACTIVE_STATE,
        noiseLevel: DEFAULT_NOISE_LEVEL ?? ZERO_AUDIO_AMPLITUDE,
      },
    ]),
  );
};
