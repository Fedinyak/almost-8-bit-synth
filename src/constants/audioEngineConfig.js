export const ANALYSER_TYPE = 'waveform';
export const ANALYSER_SIZE = 32;

// --- СТАТИЧЕСКИЕ ПЕРЕЧИСЛЕНИЯ ТРАНСПОРТА И ПЛЕЙХЕДА ---
export const PLAYBACK_STATES = {
  START: 'start',
  STOP: 'stop',
  PAUSE: 'pause',
};

export const PATTERN_ACTION_TYPES = {
  PLAY: 'PLAY',
  LOOP: 'LOOP',
  SELECT: 'SELECT',
  TOGGLE_FOLLOW: 'TOGGLE_FOLLOW',
};

// --- НАСТРОЙКИ ПАРАМЕТРОВ АВТОМАТИЗАЦИИ И ЭФФЕКТОВ ---
export const WET_PARAM_KEY = 'wet';
export const NATIVE_VALUE_KEY = 'value';
export const EFFECT_STARTED_STATE = 'started';
export const BYPASS_WET_VALUE = 0;

// --- СТАНДАРТНЫЕ ФОРМЫ ВОЛН (OSCILLATOR TYPES) ---
export const WAVEFORM_SQUARE = 'square';
export const WAVEFORM_SAWTOOTH = 'sawtooth';
export const WAVEFORM_TRIANGLE = 'triangle';

export const WAVEFORM_SINE = 'sine';
export const WAVEFORM_OPTIONS = Object.freeze([
  WAVEFORM_SINE,
  WAVEFORM_SQUARE,
  WAVEFORM_SAWTOOTH,
  WAVEFORM_TRIANGLE,
]);
export const NOISE_COLOR_WHITE = 'white';
export const NOISE_COLOR_PINK = 'pink';
export const NOISE_COLOR_BROWN = 'brown';
export const NOISE_COLOR_OPTIONS = Object.freeze([
  NOISE_COLOR_WHITE,
  NOISE_COLOR_PINK,
  NOISE_COLOR_BROWN,
]);
export const DEFAULT_NOISE_LEVEL = 0.0;
export const DEFAULT_NOISE_COLOR = NOISE_COLOR_PINK;

export const DEFAULT_OSC2_ACTIVE = false;
export const DEFAULT_OSC2_WAVEFORM = WAVEFORM_SINE;
export const DEFAULT_OSC_MIX_RATIO = 0.5;
export const EQUAL_POWER_QUARTER_TURN_RAD = Math.PI / 2;
export const OSC2_ACTIVE_PARAM_KEY = 'osc2Active';
export const OSC_ADSR_SYNC_PARAM_KEY = 'oscAdsrSync';
export const OSC2_ENVELOPE_PARAM_KEYS = Object.freeze([
  'osc2Attack',
  'osc2Decay',
  'osc2Sustain',
  'osc2Release',
]);
export const PITCHED_OSCILLATOR_ENGINES = Object.freeze([
  'monoSynth',
  'membraneSynth',
]);
export const WAVEFORM_INDEX_MIN = 0;
export const WAVEFORM_INDEX_STEP = 1;
export const RANGE_OSC2_ATTACK = Object.freeze({
  min: 0.005,
  max: 2.0,
  step: 0.005,
});

export const DEFAULT_OSC2_DETUNE_CENTS = 0;
export const DEFAULT_OSC2_OCTAVE_OFFSET = 0;
export const RANGE_OSC2_OCTAVES = { min: -2, max: 2, step: 1 };
export const CENTS_PER_OCTAVE = 1200;
export const PARAM_GROUP_OSC2 = 'osc2';

// --- ДЕФОЛТНЫЕ СТУДИЙНЫЕ ЗНАЧЕНИЯ ---
export const AUDIO_DEFAULT_ATTACK = 0.005;
export const AUDIO_DEFAULT_DECAY = 0.1;
export const AUDIO_DEFAULT_SUSTAIN = 0.3;
export const AUDIO_DEFAULT_RELEASE = 0.3;
export const AUDIO_DEFAULT_VOLUME = -12;
export const AUDIO_DEFAULT_CUTOFF = 10000;
export const AUDIO_DEFAULT_HIGHPASS_CUTOFF = 20;

// --- ДИАПАЗОНЫ ОРГАНОВ УПРАВЛЕНИЯ UI ---
export const RANGE_VOLUME_DB = { min: -60, max: 0, step: 1 };
export const RANGE_TIME_ADR = { min: 0.01, max: 3.0, step: 0.01 };
export const RANGE_MIX_WET = { min: 0.0, max: 1.0, step: 0.05 };
export const RANGE_FILTER_HZ = { min: 20, max: 10000, step: 10 };
export const FILTER_MIN_FREQUENCY_HZ = 20;
export const FILTER_MAX_FREQUENCY_HZ = 10000;
export const FILTER_ENV_MAX_SWEEP_HZ = 18000;

// --- ДЕФОЛТНЫЕ ПАРАМЕТРЫ СИСТЕМЫ МОДУЛЯЦИИ LFO ---
export const LFO_DEFAULT_PAN_VALUE = 0.0;
export const LFO_DEFAULT_SYNC_NOTE_INDEX = 2;
export const LFO_DEFAULT_SYNC_STATE = false;
export const LFO_DEFAULT_ACTIVE_STATE = false;
export const LFO_DEFAULT_RATE_HZ = 5.0;
export const LFO_DEFAULT_DEPTH_MULTIPLIER = 0.5;
export const LFO_DEFAULT_WAVEFORM = 'sine';
export const LFO_DEFAULT_TARGET_PARAM = 'filterLowpassCutoff';

export const ALL_ENGINES = [
  'monoSynth',
  'membraneSynth',
  'noiseSynth',
  'metalSynth',
];

/**
 * ОПТИМИЗИРОВАННЫЕ ПРЕСЕТЫ ГРОМКОСТИ УДАРНЫХ (STUDIO BALANCED)
 * Значения подняты для обеспечения пробивного панча и правильного RMS-баланса микса.
 */
export const RAW_DRUM_PRESETS = {
  kick: {
    engineType: 'membraneSynth',
    volume: -6, // Буст для плотного кача внизу
    attack: 0.005,
    decay: 0.12,
    release: 0.3,
  },
  snare: {
    engineType: 'noiseSynth',
    volume: -8, // Поднято, чтобы пробивал сквозь плотные лиды синтов
    attack: 0.005,
    decay: 0.1,
    release: 0.3,
  },
  hiHat: {
    engineType: 'metalSynth',
    volume: -10,
    attack: 0.005,
    decay: 0.05,
    release: 0.3,
  },
  hiHatClose: {
    engineType: 'metalSynth',
    volume: -9, // Оптимизированный баланс закрытого хэта
    attack: 0.005,
    decay: 0.04,
    release: 0.3,
  },
  hiHatOpen: {
    engineType: 'metalSynth',
    volume: -7, // Поднято для яркого хвоста открытого хэта
    attack: 0.005,
    decay: 0.3,
    release: 0.3,
  },
  crash: {
    engineType: 'metalSynth',
    volume: -6, // Выверенный пиковый уровень для акцентов краша
    attack: 0.01,
    decay: 1.5,
    release: 0.3,
  },
  ride: {
    engineType: 'metalSynth',
    volume: -8,
    attack: 0.001,
    decay: 0.8,
    release: 0.3,
  },
  tom: {
    engineType: 'membraneSynth',
    volume: -8, // Буст для плотного тона томов
    pitchDecay: 0.08,
    octaves: 4,
    attack: 0.005,
    decay: 0.4,
    release: 0.3,
  },
};

export const STATIC_DRUM_TYPE_MAP = {
  kick: 'MembraneSynth',
  snare: 'NoiseSynth',
  hiHat: 'MetalSynth',
  hiHatClose: 'MetalSynth',
  hiHatOpen: 'MetalSynth',
  crash: 'MetalSynth',
  ride: 'MetalSynth',
  tom: 'MembraneSynth',
};

// --- СИСТЕМНЫЕ МАРКЕРЫ ДЛЯ ДИНАМИЧЕСКОГО МАППИНГА ФАСАДОВ ---
export const STRATEGY_TYPE_OSCILLATOR = 'oscillator';
export const STRATEGY_TYPE_NESTED = 'nested';
export const STRATEGY_TYPE_VALUE = 'value';
export const METHOD_NAME_SET_RELEASE = 'setRelease';

// --- ДЕКЛАРАТИВНЫЕ СТРАТЕГИИ КОММУТАЦИИ АУДИОГРАФА В РЭКЕ ---
export const ROUTING_STRATEGY_NATIVE = 'native_node';
export const ROUTING_STRATEGY_ADAPTER = 'adapter_internal';

// --- ИНФРАСТРУКТУРНЫЕ И ФИЗИЧЕСКИЕ НАСТРОЙКИ ДВИЖКОВ ---
export const INFRA_PARAM_MUTATION_EPSILON = 0.0001;
export const INFRA_SCHEDULING_LOOKAHEAD_SEC = 0.01;
export const INFRA_DRUM_PHASE_OFFSET = 0.001;

export const SCHEDULER_TICK_INTERVAL_MS = 25;
export const SCHEDULER_LOOKAHEAD_WINDOW_SEC = 0.1;

export const DRUM_ABSOLUTE_MIN_RAMP_TIME_SEC = 0.002;
export const DRUM_DEBUG_DESTINATION_GAIN = 0.05;

export const DSP_NOISE_BUFFER_DURATION_SEC = 2.0;
export const DSP_KICK_START_FREQ_HZ = 180;
export const DSP_KICK_END_FREQ_HZ = 45;
export const DSP_KICK_PITCH_DECAY_SEC = 0.08;
export const DSP_SNARE_FILTER_FREQ_HZ = 1000;
export const DSP_SNARE_FILTER_Q_VALUE = 1.0;
export const DSP_HATHAT_FILTER_FREQ_HZ = 3000;
export const DRUM_DETUNE_SCALE_MULTIPLIER = 12;
export const DRUM_OCTAVE_DETUNE_UNIT =
  CENTS_PER_OCTAVE / DRUM_DETUNE_SCALE_MULTIPLIER;

export const SYNTH_DEFAULT_FILTER_Q_VALUE = 1.0;
export const SYNTH_DEFAULT_PLAYBACK_DURATION_SEC = 0.2;

// --- КОНСТАНТЫ СИСТЕМЫ МУЗЫКАЛЬНОГО ВРЕМЕНИ И ТРЕКЕРНОГО ПАРСИНГА ---
export const TIME_VALID_COORDINATES_COUNT = 3;
export const TIME_BEATS_INDEX = 1;
export const TIME_SIXTEENTHS_INDEX = 2;
export const TIME_FALLBACK_SECONDS_VALUE = 0;
export const TIME_STRING_SPLIT_CHAR = ':';

export const SIGNAL_MAX_AMPLITUDE = 1.0;
export const INITIAL_PANNER_CENTER_VALUE = 0.0;

export const PARAM_SMOOTHING_RAMP_SEC = 0.05;
export const DEFAULT_SYNTH_ENGINE_TYPE = 'monoSynth';

export const MIXER_CACHE_PREFIX = {
  VOLUME: 'vol_',
  PAN: 'pan_',
  DETUNE: 'detune_',
  FILTER_CUTOFF: 'cutoff_',
  FILTER_HIGHPASS_CUTOFF: 'hp_cutoff_',
  FILTER_Q: 'filter_q_',
  FILTER_ENV_OCTAVES: 'filter_env_',
  GLIDE: 'glide_',
  LFO_ACTIVE: 'lfo_act_',
  LFO_RATE: 'lfo_rate_',
  LFO_DEPTH: 'lfo_depth_',
  LFO_WAVEFORM: 'lfo_wave_',
  LFO_TARGET: 'lfo_target_',
  LFO_SYNC: 'lfoSync',
  LFO_SYNC_NOTE: 'lfoSyncNote',
  ENVELOPE_ATTACK: 'env_atk_',
  ENVELOPE_DECAY: 'env_dec_',
  ENVELOPE_SUSTAIN: 'env_sus_',
  ENVELOPE_RELEASE: 'env_rel_',
  ENVELOPE_TYPE: 'env_type_',
};

export const METAL_SYNTH_TYPE = 'MetalSynth';

export const ENVELOPE_ADSR_PROPERTIES = [
  'attack',
  'decay',
  'sustain',
  'release',
];
export const ENVELOPE_ASR_PROPERTIES = ['attack', 'decay', 'release'];
export const ENVELOPE_METAL_PROPERTIES = ['attack', 'decay'];

export const PARAM_GROUP_ENVELOPE = 'envelope';

export const SYNTH_ATOMIC_PARAM_KEYS = Object.freeze({
  VOLUME: 'volume',
  PAN: 'pan',
  DETUNE: 'detune',
  FILTER_CUTOFF: 'filterLowpassCutoff',
  FILTER_HIGHPASS_CUTOFF: 'filterHighpassCutoff',
  FILTER_Q: 'filterQ',
  FILTER_ENV_OCTAVES: 'filterEnvOctaves',
  GLIDE: 'synthGlide',
});

export const ENVELOPE_PARAM_TO_FACADE_FIELD_MAP = Object.freeze({
  oscillatorType: 'oscillatorType',
  attack: 'attackTime',
  decay: 'decayTime',
  sustain: 'sustainLevel',
  release: 'releaseTime',
  osc2Active: 'osc2Active',
  osc2Type: 'osc2Type',
  oscMix: 'oscMix',
  osc2Detune: 'osc2Detune',
  oscAdsrSync: 'oscAdsrSync',
  osc2Attack: 'osc2AttackTime',
  osc2Decay: 'osc2DecayTime',
  osc2Sustain: 'osc2SustainLevel',
  osc2Release: 'osc2ReleaseTime',
  osc2Octave: 'osc2Octave',
  osc1Octave: 'osc1Octave',
  noiseLevel: 'noiseLevel',
  noiseColor: 'noiseColor',
  noiseTone: 'noiseTone',
});
// --- КОНСТАНТЫ ЗВУКОВОГО ГРАФА И ЭКСПОНЕНЦИАЛЬНОГО СГЛАЖИВАНИЯ ---
export const MINIMUM_AUDIO_CHAIN_NODES = 2;
export const AUDIO_CHAIN_LOOP_OFFSET = 1;
export const PARAM_EXPONENTIAL_TIME_CONSTANT_SEC = 0.015;
export const MEMBRANE_SYNTH_TYPE = 'MembraneSynth';

// --- БАЗОВЫЕ УРОВНИ АМПЛИТУДЫ СИГНАЛА ---
export const ZERO_AUDIO_AMPLITUDE = 0;

export const DSP_KICK_OSCILLATOR_TYPE = 'sine';
export const DSP_SNARE_FILTER_TYPE = 'bandpass';
export const DSP_HIHAT_FILTER_TYPE = 'highpass';
export const DSP_SNARE_IDENTIFIER_SUBSTRING = 'snare';
export const DSP_MONO_CHANNEL_COUNT = 1;
export const DSP_PRIMARY_CHANNEL_INDEX = 0;

export const DSP_BIPOLAR_RANGE_MULTIPLIER = 2;

export const DSP_SILENT_INITIAL_FREQUENCY_HZ = 0;
export const DSP_PITCH_SMOOTHING_DURATION_SEC = 0.002;
export const DSP_IMMEDIATE_START_TIME_SEC = 0;
export const AUDIO_CONTEXT_RUNNING_STATE = 'running';

// --- КОНСТАНТЫ ФИЛЬТРОВ, ПРЕФИКСОВ И ДЕФОЛТОВ СИНТЕЗАТОРА ---
export const FILTER_TYPE_LOWPASS = 'lowpass';
export const FILTER_TYPE_HIGHPASS = 'highpass';
export const FILTER_Q_RESONANCE_MULTIPLIER = 1.8;
export const GETTER_METHOD_PREFIX = 'get';
export const DEFAULT_PORTAMENTO_SEC = 0.0;
export const DEFAULT_FILTER_ENV_OCTAVES = 0.0;

export const MIN_NON_NEGATIVE_PARAM_VALUE = 0;

// --- КОНСТАНТЫ МУЗЫКАЛЬНОЙ МАТЕМАТИКИ И MIDI ---
export const DEFAULT_A4_FREQUENCY_HZ = 440;
export const SEMITONES_PER_OCTAVE = 12;
export const MIDI_OCTAVE_OFFSET = 1;
export const MIDI_A4_NOTE_NUMBER = 69;
export const EQUAL_TEMPERAMENT_RATIO_BASE = 2;

export const NOTE_SHARP_SYMBOL = '#';
export const NOTE_ROOT_START_INDEX = 0;
export const NOTE_SHARP_CHAR_INDEX = 1;
export const NOTE_SHARP_END_INDEX = 2;
export const NOTE_DECIMAL_RADIX = 10;
export const NOTE_NOT_FOUND_INDEX = -1;

export const CHROMATIC_SCALE_NOTES = Object.freeze([
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
]);

export const ENGINE_TYPE_MONO_SYNTH = 'monoSynth';
export const MIN_POSITIVE_DURATION_SEC = 0;

// --- КОНСТАНТЫ ADSR-ОГИБАЮЩЕЙ И ДЕКЛИКИНГА ---
export const EPSILON_GAIN_FLOOR = 0.0001;
export const DECLICK_TIME_CONSTANT_SEC = 0.001;
export const DECLICK_SAFETY_GAP_SEC = 0.003;
export const ABSOLUTE_SILENCE_DELAY_SEC = 0.001;
export const ENVELOPE_MIN_SEGMENT_SEC = 0.004;
export const ENVELOPE_ZERO_TAIL_FADE_SEC = 0.005;

export const ENVELOPE_STATE_KEYS = Object.freeze({
  ATTACK: 'attackTime',
  DECAY: 'decayTime',
  SUSTAIN: 'sustainLevel',
  RELEASE: 'releaseTime',
  OSC2_ATTACK: 'osc2AttackTime',
  OSC2_DECAY: 'osc2DecayTime',
  OSC2_SUSTAIN: 'osc2SustainLevel',
  OSC2_RELEASE: 'osc2ReleaseTime',
});

export const BEATS_PER_MEASURE = 4;
export const TIME_MEASURES_INDEX = 0;
export const TIME_FALLBACK_COORDINATE_VALUE = 0;

export const DB_CONVERSION_BASE = 10;
export const DB_CONVERSION_DIVISOR = 20;
export const ABSOLUTE_SILENCE_THRESHOLD_DB = -59.9;
export const LINEAR_ZERO_AMPLITUDE = 0.0;
export const CONTEXT_SUSPENDED_STATE = 'suspended';

export const AUDIO_DEFAULT_DETUNE = 0;
export const RANGE_DETUNE_CENTS = { min: -100, max: 100, step: 1 };

export const CHANNEL_PARAM_BINDING_TYPES = Object.freeze({
  AUDIO_PARAM_OR_SETTER: 'audioParamOrSetter',
  PANNER_AUDIO_PARAM: 'pannerAudioParam',
  SETTER_METHOD: 'setterMethod',
});

export const CHANNEL_PARAM_ROUTES = Object.freeze([
  Object.freeze({
    paramKey: 'volume',
    cachePrefix: MIXER_CACHE_PREFIX.VOLUME,
    defaultValue: AUDIO_DEFAULT_VOLUME,
    bindingType: CHANNEL_PARAM_BINDING_TYPES.AUDIO_PARAM_OR_SETTER,
    setterName: 'setVolume',
  }),
  Object.freeze({
    paramKey: 'pan',
    cachePrefix: MIXER_CACHE_PREFIX.PAN,
    defaultValue: INITIAL_PANNER_CENTER_VALUE,
    bindingType: CHANNEL_PARAM_BINDING_TYPES.PANNER_AUDIO_PARAM,
  }),
  Object.freeze({
    paramKey: 'detune',
    cachePrefix: MIXER_CACHE_PREFIX.DETUNE,
    defaultValue: AUDIO_DEFAULT_DETUNE,
    bindingType: CHANNEL_PARAM_BINDING_TYPES.SETTER_METHOD,
    setterName: 'setDetune',
  }),
  Object.freeze({
    paramKey: 'filterLowpassCutoff',
    cachePrefix: MIXER_CACHE_PREFIX.FILTER_CUTOFF,
    defaultValue: AUDIO_DEFAULT_CUTOFF,
    bindingType: CHANNEL_PARAM_BINDING_TYPES.SETTER_METHOD,
    setterName: 'setCutoff',
  }),
  Object.freeze({
    paramKey: 'filterQ',
    cachePrefix: MIXER_CACHE_PREFIX.FILTER_Q,
    defaultValue: SYNTH_DEFAULT_FILTER_Q_VALUE,
    bindingType: CHANNEL_PARAM_BINDING_TYPES.SETTER_METHOD,
    setterName: 'setFilterQ',
  }),
  Object.freeze({
    paramKey: 'filterHighpassCutoff',
    cachePrefix: MIXER_CACHE_PREFIX.FILTER_HIGHPASS_CUTOFF,
    defaultValue: AUDIO_DEFAULT_HIGHPASS_CUTOFF,
    bindingType: CHANNEL_PARAM_BINDING_TYPES.SETTER_METHOD,
    setterName: 'setHighpassCutoff',
  }),
  Object.freeze({
    paramKey: 'synthGlide',
    cachePrefix: MIXER_CACHE_PREFIX.GLIDE,
    defaultValue: DEFAULT_PORTAMENTO_SEC,
    bindingType: CHANNEL_PARAM_BINDING_TYPES.SETTER_METHOD,
    setterName: 'setGlide',
  }),
  Object.freeze({
    paramKey: 'filterEnvOctaves',
    cachePrefix: MIXER_CACHE_PREFIX.FILTER_ENV_OCTAVES,
    defaultValue: DEFAULT_FILTER_ENV_OCTAVES,
    bindingType: CHANNEL_PARAM_BINDING_TYPES.SETTER_METHOD,
    setterName: 'setFilterEnvOctaves',
  }),
]);

export const LFO_MODULATION_SPAN_RATIO = 0.5;
export const LFO_VOLUME_MAX_GAIN_OFFSET = 0.4;
export const LFO_SMOOTHING_CUTOFF_HZ = 45;
export const LFO_MIN_SAFE_Q_FLOOR = 0.5;

export const LFO_PARAM_KEYS = Object.freeze({
  ACTIVE: 'lfoActive',
  RATE: 'lfoRate',
  DEPTH: 'lfoDepth',
  WAVEFORM: 'lfoWaveform',
  TARGET: 'lfoTarget',
  SYNC: 'lfoSync',
  SYNC_NOTE: 'lfoSyncNote',
});

export const SUPPORTED_LFO_TARGETS = Object.freeze([
  'filterLowpassCutoff',
  'filterHighpassCutoff',
  'filterQ',
  'filterEnvOctaves',
  'detune',
  'pan',
  'volume',
]);

export const PINK_NOISE_COEFFICIENTS = Object.freeze({
  B0_DECAY: 0.99886,
  B0_WHITE: 0.0555179,
  B1_DECAY: 0.99332,
  B1_WHITE: 0.0750759,
  B2_DECAY: 0.969,
  B2_WHITE: 0.153852,
  B3_DECAY: 0.8665,
  B3_WHITE: 0.3104856,
  B4_DECAY: 0.55,
  B4_WHITE: 0.5329522,
  B5_DECAY: -0.7616,
  B5_WHITE: -0.016898,
  B6_WHITE: 0.115926,
  SUM_WHITE: 0.5362,
  OUTPUT_SCALE: 0.11,
});

export const BROWN_NOISE_COEFFICIENTS = Object.freeze({
  INTEGRATION_WEIGHT: 0.02,
  LEAK_DIVISOR: 1.02,
  OUTPUT_SCALE: 3.5,
});

export const DRUM_DECAY_KNEE_GAIN_RATIO = 0.35;
