import {
  AUDIO_DEFAULT_ATTACK,
  AUDIO_DEFAULT_DECAY,
  AUDIO_DEFAULT_SUSTAIN,
  AUDIO_DEFAULT_RELEASE,
  AUDIO_DEFAULT_VOLUME,
  AUDIO_DEFAULT_CUTOFF,
  AUDIO_DEFAULT_DETUNE,
  RANGE_VOLUME_DB,
  RANGE_TIME_ADR,
  RANGE_MIX_WET,
  RANGE_FILTER_HZ,
  RANGE_DETUNE_CENTS,
  ALL_ENGINES,
  AUDIO_DEFAULT_HIGHPASS_CUTOFF,
  WAVEFORM_OPTIONS,
  NOISE_COLOR_OPTIONS,
  DEFAULT_NOISE_LEVEL,
  DEFAULT_NOISE_COLOR,
  DEFAULT_OSC2_ACTIVE,
  DEFAULT_OSC2_WAVEFORM,
  DEFAULT_OSC_MIX_RATIO,
  DEFAULT_OSC2_OCTAVE_OFFSET,
  RANGE_OSC2_OCTAVES,
  DEFAULT_OSC2_DETUNE_CENTS,
  PITCHED_OSCILLATOR_ENGINES,
  WAVEFORM_INDEX_MIN,
  WAVEFORM_INDEX_STEP,
  RANGE_OSC2_ATTACK,
  STRATEGY_TYPE_OSCILLATOR,
  STRATEGY_TYPE_NESTED,
  STRATEGY_TYPE_VALUE,
} from './audioEngineConfig';
import { EFFECT_SOUND_PARAMS } from './effectParamsConfig';

export {
  EFFECT_DEVICES,
  DRUM_EFFECTS_CHAIN,
  UI_EFFECTS_LIST,
} from './effectDevicesConfig';

export {
  SYNTH_PRESETS,
  DRUM_PRESETS,
  DRUM_TYPE_MAP,
} from './instrumentPresetsConfig';

const WAVEFORM_INDEX_MAX = WAVEFORM_OPTIONS.length - WAVEFORM_INDEX_STEP;
const NOISE_COLOR_INDEX_MAX = NOISE_COLOR_OPTIONS.length - WAVEFORM_INDEX_STEP;

export const TEXT_PARAM_DICTIONARIES = {
  NOTE_VALUES: {
    options: ['1/2', '1/4', '1/8', '1/16', '1/32'],
    audioValues: ['2n', '4n', '8n', '16n', '32n'],
  },
  WAVEFORM_TYPES: {
    options: [...WAVEFORM_OPTIONS],
    audioValues: [...WAVEFORM_OPTIONS],
  },
  NOISE_COLORS: {
    options: [...NOISE_COLOR_OPTIONS],
    audioValues: [...NOISE_COLOR_OPTIONS],
  },
};

export const SOUND_PARAM_GROUPS = [
  { key: 'envelope', label: 'OSC 1:' },
  { key: 'osc2', label: 'OSC 2:' },
  { key: 'filter', label: 'FILTER:' },
];

export const SYNTH_FACADE_ROUTING = {
  coreAccessors: {
    volume: { get: 'getVolume', set: 'setVolume' },
    detune: { get: 'getDetune', set: 'setDetune' },
    cutoff: { get: 'getCutoff', set: 'setCutoff' },
    highpassCutoff: { get: 'getHighpassCutoff', set: 'setHighpassCutoff' },
    filterQ: { get: 'getFilterQ', set: 'setFilterQ' },
    filterEnvOctaves: {
      get: 'getFilterEnvOctaves',
      set: 'setFilterEnvOctaves',
    },
    glide: { get: 'getGlide', set: 'setGlide' },
  },
  envelopeAccessors: {
    getAttack: 'attackTime',
    setAttack: 'attackTime',
    getDecay: 'decayTime',
    setDecay: 'decayTime',
    getSustain: 'sustainLevel',
    setSustain: 'sustainLevel',
    getRelease: 'releaseTime',
    setRelease: 'releaseTime',
  },
  toneJsProxies: {
    volume: { sourceMethod: 'getVolume', targetMethod: 'setVolume' },
    detune: { sourceMethod: 'getDetune', targetMethod: 'setDetune' },
  },
  compositeObjects: {
    envelope: {
      attack: { get: 'getAttack', set: 'setAttack' },
      decay: { get: 'getDecay', set: 'setDecay' },
      sustain: { get: 'getSustain', set: 'setSustain' },
      release: { get: 'getRelease', set: 'setRelease' },
    },
    filter: {
      frequency: { get: 'getCutoff', set: 'setCutoff' },
      Q: { get: 'getFilterQ', set: 'setFilterQ' },
    },
  },
  presetStrategies: {
    oscillatorType: { type: STRATEGY_TYPE_OSCILLATOR },
    portamento: {
      type: STRATEGY_TYPE_VALUE,
      configKey: 'synthGlide',
      fallback: 0.0,
    },
    filterEnvelope: {
      type: STRATEGY_TYPE_NESTED,
      configKey: 'filterEnvOctaves',
      fallback: 0.0,
    },
  },
};

export const SYNTH_PARAM_STATE_MAP = {
  volume: { stateKey: 'volumeValue', defaultKey: 'DEFAULT_LOG_GAIN_DECIBELS' },
  detune: { stateKey: 'detuneValue', defaultFallback: 0 },
  osc1Octave: {
    stateKey: 'osc1Octave',
    defaultFallback: DEFAULT_OSC2_OCTAVE_OFFSET,
  },
  noiseLevel: {
    stateKey: 'noiseLevel',
    defaultFallback: DEFAULT_NOISE_LEVEL,
  },
  noiseTone: {
    stateKey: 'noiseTone',
    defaultFallback: AUDIO_DEFAULT_CUTOFF,
  },
  oscMix: {
    stateKey: 'oscMix',
    defaultFallback: DEFAULT_OSC_MIX_RATIO,
  },
  osc2Octave: {
    stateKey: 'osc2Octave',
    defaultFallback: DEFAULT_OSC2_OCTAVE_OFFSET,
  },
  osc2Detune: {
    stateKey: 'osc2Detune',
    defaultFallback: DEFAULT_OSC2_DETUNE_CENTS,
  },
  osc2Attack: {
    stateKey: 'osc2AttackTime',
    defaultKey: 'DEFAULT_ATTACK_RAMP_TIME_SEC',
  },
  osc2Decay: {
    stateKey: 'osc2DecayTime',
    defaultKey: 'DEFAULT_DECAY_RAMP_TIME_SEC',
  },
  osc2Sustain: {
    stateKey: 'osc2SustainLevel',
    defaultKey: 'DEFAULT_SUSTAIN_GAIN_MULTIPLIER',
  },
  osc2Release: {
    stateKey: 'osc2ReleaseTime',
    defaultKey: 'DEFAULT_RELEASE_RAMP_TIME_SEC',
  },
  filterLowpassCutoff: {
    stateKey: 'filterCutoffValue',
    defaultKey: 'DEFAULT_FILTER_CUTOFF_HZ',
  },
  filterHighpassCutoff: {
    stateKey: 'filterHighpassCutoffValue',
    defaultFallback: AUDIO_DEFAULT_HIGHPASS_CUTOFF,
  },
  filterQ: { stateKey: 'filterQValue', defaultKey: 'DEFAULT_FILTER_Q_VALUE' },
  filterEnvOctaves: {
    stateKey: 'filterEnvOctavesValue',
    defaultKey: 'DEFAULT_FILTER_ENV_OCTAVES',
  },
  attack: {
    stateKey: 'attackTime',
    defaultKey: 'DEFAULT_ATTACK_RAMP_TIME_SEC',
  },
  decay: { stateKey: 'decayTime', defaultKey: 'DEFAULT_DECAY_RAMP_TIME_SEC' },
  sustain: {
    stateKey: 'sustainLevel',
    defaultKey: 'DEFAULT_SUSTAIN_GAIN_MULTIPLIER',
  },
  release: {
    stateKey: 'releaseTime',
    defaultKey: 'DEFAULT_RELEASE_RAMP_TIME_SEC',
  },
  synthGlide: {
    stateKey: 'portamentoTime',
    defaultKey: 'DEFAULT_PORTAMENTO_SEC',
  },
};

export const SOUND_PARAMS = {
  oscillatorType: {
    min: WAVEFORM_INDEX_MIN,
    max: WAVEFORM_INDEX_MAX,
    step: WAVEFORM_INDEX_STEP,
    default: DEFAULT_OSC2_WAVEFORM,
    label: 'WAVEFORM',
    group: 'envelope',
    isTextParam: true,
    storesDictionaryAudioValue: true,
    dictionaryKey: 'WAVEFORM_TYPES',
    supportedEngines: PITCHED_OSCILLATOR_ENGINES,
  },
  osc1Octave: {
    ...RANGE_OSC2_OCTAVES,
    default: DEFAULT_OSC2_OCTAVE_OFFSET,
    label: 'OCTAVE (OSC 1)',
    group: 'envelope',
    supportedEngines: PITCHED_OSCILLATOR_ENGINES,
  },
  attack: {
    min: 0.005,
    max: 2.0,
    step: 0.005,
    default: AUDIO_DEFAULT_ATTACK,
    label: 'ATTACK',
    group: 'envelope',
    supportedEngines: ALL_ENGINES,
  },
  decay: {
    ...RANGE_TIME_ADR,
    default: AUDIO_DEFAULT_DECAY,
    label: 'DECAY',
    group: 'envelope',
    supportedEngines: ALL_ENGINES,
  },
  sustain: {
    ...RANGE_MIX_WET,
    default: AUDIO_DEFAULT_SUSTAIN,
    label: 'SUSTAIN',
    group: 'envelope',
    supportedEngines: ['monoSynth'],
  },
  release: {
    ...RANGE_TIME_ADR,
    default: AUDIO_DEFAULT_RELEASE,
    label: 'RELEASE',
    group: 'envelope',
    supportedEngines: ['monoSynth', 'membraneSynth'],
  },
  volume: {
    ...RANGE_VOLUME_DB,
    default: AUDIO_DEFAULT_VOLUME,
    label: 'VOLUME',
    group: 'envelope',
    supportedEngines: ALL_ENGINES,
  },
  pan: {
    min: -1.0,
    max: 1.0,
    step: 0.1,
    default: 0.0,
    label: 'PAN (LEFT / RIGHT)',
    group: 'envelope',
    targetParam: 'pan',
    supportedEngines: ALL_ENGINES,
    hasLFO: true,
  },
  detune: {
    ...RANGE_DETUNE_CENTS,
    default: AUDIO_DEFAULT_DETUNE,
    label: 'DETUNE (OSC CENT)',
    group: 'envelope',
    supportedEngines: ALL_ENGINES,
  },
  synthGlide: {
    min: 0.0,
    max: 0.5,
    step: 0.01,
    default: 0.0,
    label: 'GLIDE (GLIDE/PORTAMENTO)',
    group: 'envelope',
    supportedEngines: ['monoSynth'],
  },
  noiseLevel: {
    ...RANGE_MIX_WET,
    default: DEFAULT_NOISE_LEVEL,
    label: 'NOISE LEVEL',
    group: 'envelope',
    supportedEngines: ALL_ENGINES,
  },
  noiseColor: {
    min: WAVEFORM_INDEX_MIN,
    max: NOISE_COLOR_INDEX_MAX,
    step: WAVEFORM_INDEX_STEP,
    default: DEFAULT_NOISE_COLOR,
    label: 'NOISE COLOR',
    group: 'envelope',
    isTextParam: true,
    storesDictionaryAudioValue: true,
    dictionaryKey: 'NOISE_COLORS',
    supportedEngines: ALL_ENGINES,
  },
  noiseTone: {
    ...RANGE_FILTER_HZ,
    default: AUDIO_DEFAULT_CUTOFF,
    label: 'NOISE TONE HZ',
    group: 'envelope',
    supportedEngines: ALL_ENGINES,
  },
  osc2Active: {
    default: DEFAULT_OSC2_ACTIVE,
    label: 'OSC 2 ACTIVE',
    group: 'osc2',
    isBooleanParam: true,
    supportedEngines: ALL_ENGINES,
  },
  osc2Type: {
    min: WAVEFORM_INDEX_MIN,
    max: WAVEFORM_INDEX_MAX,
    step: WAVEFORM_INDEX_STEP,
    default: DEFAULT_OSC2_WAVEFORM,
    label: 'WAVEFORM',
    group: 'osc2',
    isTextParam: true,
    storesDictionaryAudioValue: true,
    dictionaryKey: 'WAVEFORM_TYPES',
    supportedEngines: ALL_ENGINES,
  },
  oscMix: {
    ...RANGE_MIX_WET,
    default: DEFAULT_OSC_MIX_RATIO,
    label: 'OSC MIX (1 / 2)',
    group: 'osc2',
    supportedEngines: ALL_ENGINES,
  },
  osc2Octave: {
    ...RANGE_OSC2_OCTAVES,
    default: DEFAULT_OSC2_OCTAVE_OFFSET,
    label: 'OCTAVE (OSC 2)',
    group: 'osc2',
    supportedEngines: ALL_ENGINES,
  },
  osc2Detune: {
    ...RANGE_DETUNE_CENTS,
    default: DEFAULT_OSC2_DETUNE_CENTS,
    label: 'DETUNE (OSC 2 CENT)',
    group: 'osc2',
    supportedEngines: ALL_ENGINES,
  },
  oscAdsrSync: {
    default: true,
    label: 'ADSR SYNC',
    group: 'osc2',
    isBooleanParam: true,
    supportedEngines: ALL_ENGINES,
  },
  osc2Attack: {
    ...RANGE_OSC2_ATTACK,
    default: AUDIO_DEFAULT_ATTACK,
    label: 'ATTACK',
    group: 'osc2',
    supportedEngines: ALL_ENGINES,
  },
  osc2Decay: {
    ...RANGE_TIME_ADR,
    default: AUDIO_DEFAULT_DECAY,
    label: 'DECAY',
    group: 'osc2',
    supportedEngines: ALL_ENGINES,
  },
  osc2Sustain: {
    ...RANGE_MIX_WET,
    default: AUDIO_DEFAULT_SUSTAIN,
    label: 'SUSTAIN',
    group: 'osc2',
    supportedEngines: ['monoSynth'],
  },
  osc2Release: {
    ...RANGE_TIME_ADR,
    default: AUDIO_DEFAULT_RELEASE,
    label: 'RELEASE',
    group: 'osc2',
    supportedEngines: PITCHED_OSCILLATOR_ENGINES,
  },
  filterLowpassCutoff: {
    ...RANGE_FILTER_HZ,
    default: AUDIO_DEFAULT_CUTOFF,
    label: 'LOWPASS CUTOFF HZ',
    group: 'filter',
    supportedEngines: ALL_ENGINES,
  },
  filterHighpassCutoff: {
    ...RANGE_FILTER_HZ,
    default: 20,
    label: 'HIGHPASS CUTOFF HZ',
    group: 'filter',
    supportedEngines: ALL_ENGINES,
  },
  filterQ: {
    min: 1.0,
    max: 15.0,
    step: 0.5,
    default: 1.0,
    label: 'RESONANCE (Q)',
    group: 'filter',
    targetParam: 'Q',
    supportedEngines: ALL_ENGINES,
  },
  filterEnvOctaves: {
    min: 0.0,
    max: 6.0,
    step: 0.5,
    default: 0.0,
    label: 'ENV MOD (OCTAVES)',
    group: 'filter',
    supportedEngines: ['monoSynth'],
  },
  ...EFFECT_SOUND_PARAMS,
};
