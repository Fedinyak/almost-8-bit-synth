import { SEQUENCER_CONFIG } from '../../constants/sequencerConfig';

export const BENCHMARK_MODE_ID = 'benchmark';

export const BENCHMARK_AUDIO_LEVELS = Object.freeze({
  MASTER_GAIN: 0.15,
  INSTRUMENT_VOLUME_DB: -18,
  LFO_DEPTH: 0.5,
  NOISE_LEVEL: 0.25,
  SAFE_FEEDBACK: 0.35,
});

export const BENCHMARK_GRID_CONFIG = Object.freeze({
  PATTERN_COUNT: SEQUENCER_CONFIG.PATTERN_MAX_COUNT,
  STEPS_PER_PATTERN: SEQUENCER_CONFIG.SEQUENCER_STEP,
  STEPS_PER_BEAT: 4,
  NOTES: Object.freeze(['C3', 'E3', 'G3', 'B3']),
});

export const BENCHMARK_LFO_LADDERS = Object.freeze({
  RATE_HZ: Object.freeze([0.5, 1.5, 3, 6, 10]),
  SYNC_NOTE_INDICES: Object.freeze([0, 1, 2, 3, 4]),
  DEPTH_VALUES: Object.freeze([0.15, 0.35, 0.55, 0.75, 0.9]),
});

export const BENCHMARK_LABELS = Object.freeze({
  IDLE: 'Full benchmark',
  ACTIVE: 'Exit benchmark',
  QUEUED: 'Queued: Benchmark (cancel)',
});
