export const FRAME_MONITOR_CONFIG = Object.freeze({
  PUBLISH_INTERVAL_MS: 350,
  MAX_VALID_FRAME_DELTA_MS: 250,
  MIN_VALID_FRAME_DELTA_MS: 0,
  SMOOTHING_PREVIOUS_WEIGHT: 0.7,
  SMOOTHING_CURRENT_WEIGHT: 0.3,
  INITIAL_METRIC_VALUE: 0,
  DECIMAL_PLACES: 1,
});

export const METRIC_HEALTH_LEVELS = Object.freeze({
  OK: 'ok',
  LOAD: 'load',
  BAD: 'bad',
});

export const FRAME_HEALTH_THRESHOLDS = Object.freeze({
  FRAME_OK_MAX_MS: 17,
  FRAME_LOAD_MAX_MS: 33,
  JITTER_OK_MAX_MS: 4,
  JITTER_LOAD_MAX_MS: 12,
});

const hasPreviousTimestamp = (timestamp) => timestamp !== null;
const hasPreviousDelta = (deltaMs) => deltaMs !== null;

const isValidFrameDelta = (deltaMs) =>
  deltaMs > FRAME_MONITOR_CONFIG.MIN_VALID_FRAME_DELTA_MS &&
  deltaMs <= FRAME_MONITOR_CONFIG.MAX_VALID_FRAME_DELTA_MS;

const isPublishWindowElapsed = (elapsedMs) =>
  elapsedMs >= FRAME_MONITOR_CONFIG.PUBLISH_INTERVAL_MS;

const isWithinLimit = (valueMs, maxLimitMs) => valueMs <= maxLimitMs;

export const resolveMetricHealthLevel = (valueMs, okMaxMs, loadMaxMs) => {
  if (isWithinLimit(valueMs, okMaxMs)) {
    return METRIC_HEALTH_LEVELS.OK;
  }
  if (isWithinLimit(valueMs, loadMaxMs)) {
    return METRIC_HEALTH_LEVELS.LOAD;
  }
  return METRIC_HEALTH_LEVELS.BAD;
};

export const resolveFrameHealthLevel = (frameMs) =>
  resolveMetricHealthLevel(
    frameMs,
    FRAME_HEALTH_THRESHOLDS.FRAME_OK_MAX_MS,
    FRAME_HEALTH_THRESHOLDS.FRAME_LOAD_MAX_MS,
  );

export const resolveJitterHealthLevel = (jitterMs) =>
  resolveMetricHealthLevel(
    jitterMs,
    FRAME_HEALTH_THRESHOLDS.JITTER_OK_MAX_MS,
    FRAME_HEALTH_THRESHOLDS.JITTER_LOAD_MAX_MS,
  );

export const createInitialFrameAccumulator = () => ({
  lastTimestampMs: null,
  lastDeltaMs: null,
  windowStartMs: null,
  smoothedFrameMs: FRAME_MONITOR_CONFIG.INITIAL_METRIC_VALUE,
  peakJitterMs: FRAME_MONITOR_CONFIG.INITIAL_METRIC_VALUE,
});

export const advanceFrameAccumulator = (accumulator, nowMs) => {
  if (!hasPreviousTimestamp(accumulator.lastTimestampMs)) {
    return {
      nextAccumulator: {
        ...accumulator,
        lastTimestampMs: nowMs,
        windowStartMs: nowMs,
      },
      publishedMetrics: null,
    };
  }

  const deltaMs = nowMs - accumulator.lastTimestampMs;
  if (!isValidFrameDelta(deltaMs)) {
    return {
      nextAccumulator: {
        ...createInitialFrameAccumulator(),
        lastTimestampMs: nowMs,
        windowStartMs: nowMs,
        smoothedFrameMs: accumulator.smoothedFrameMs,
      },
      publishedMetrics: null,
    };
  }

  const smoothedFrameMs = hasPreviousDelta(accumulator.lastDeltaMs)
    ? accumulator.smoothedFrameMs *
        FRAME_MONITOR_CONFIG.SMOOTHING_PREVIOUS_WEIGHT +
      deltaMs * FRAME_MONITOR_CONFIG.SMOOTHING_CURRENT_WEIGHT
    : deltaMs;

  const sampleJitterMs = hasPreviousDelta(accumulator.lastDeltaMs)
    ? Math.abs(deltaMs - accumulator.lastDeltaMs)
    : FRAME_MONITOR_CONFIG.INITIAL_METRIC_VALUE;

  const peakJitterMs = Math.max(accumulator.peakJitterMs, sampleJitterMs);
  const windowElapsedMs = nowMs - (accumulator.windowStartMs ?? nowMs);

  if (isPublishWindowElapsed(windowElapsedMs)) {
    return {
      nextAccumulator: {
        lastTimestampMs: nowMs,
        lastDeltaMs: deltaMs,
        windowStartMs: nowMs,
        smoothedFrameMs,
        peakJitterMs: FRAME_MONITOR_CONFIG.INITIAL_METRIC_VALUE,
      },
      publishedMetrics: {
        frameMs: smoothedFrameMs,
        jitterMs: peakJitterMs,
      },
    };
  }

  return {
    nextAccumulator: {
      ...accumulator,
      lastTimestampMs: nowMs,
      lastDeltaMs: deltaMs,
      smoothedFrameMs,
      peakJitterMs,
    },
    publishedMetrics: null,
  };
};

export const formatFrameMetricMs = (valueMs) =>
  valueMs.toFixed(FRAME_MONITOR_CONFIG.DECIMAL_PLACES);
