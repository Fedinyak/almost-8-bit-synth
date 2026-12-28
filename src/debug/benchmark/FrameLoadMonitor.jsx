import React, { useEffect, useRef, useState } from 'react';
import {
  FRAME_MONITOR_CONFIG,
  METRIC_HEALTH_LEVELS,
  FRAME_HEALTH_THRESHOLDS,
  createInitialFrameAccumulator,
  advanceFrameAccumulator,
  resolveFrameHealthLevel,
  resolveJitterHealthLevel,
  formatFrameMetricMs,
} from './frameMetricsMath';

const INITIAL_DISPLAY_METRICS = Object.freeze({
  frameMs: FRAME_MONITOR_CONFIG.INITIAL_METRIC_VALUE,
  jitterMs: FRAME_MONITOR_CONFIG.INITIAL_METRIC_VALUE,
});

const HEALTH_STATUS_COLORS = Object.freeze({
  [METRIC_HEALTH_LEVELS.OK]: '#16a34a',
  [METRIC_HEALTH_LEVELS.LOAD]: '#ea580c',
  [METRIC_HEALTH_LEVELS.BAD]: '#dc2626',
});

const CELL_PADDING_STYLE = Object.freeze({
  padding: '2px 8px',
  textAlign: 'left',
});

const hasPublishedMetrics = (metrics) => metrics !== null;

const resolveHealthColor = (level) =>
  HEALTH_STATUS_COLORS[level] ?? HEALTH_STATUS_COLORS[METRIC_HEALTH_LEVELS.OK];

export const FrameLoadMonitor = () => {
  const [metrics, setMetrics] = useState(INITIAL_DISPLAY_METRICS);
  const accumulatorRef = useRef(createInitialFrameAccumulator());

  useEffect(() => {
    let rafId = null;

    const tick = (nowMs) => {
      const { nextAccumulator, publishedMetrics } = advanceFrameAccumulator(
        accumulatorRef.current,
        nowMs,
      );
      accumulatorRef.current = nextAccumulator;

      if (hasPublishedMetrics(publishedMetrics)) {
        setMetrics(publishedMetrics);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
    };
  }, []);

  const rows = [
    {
      id: 'frame',
      label: 'FRAME',
      valueMs: metrics.frameMs,
      level: resolveFrameHealthLevel(metrics.frameMs),
      thresholds: `≤ ${FRAME_HEALTH_THRESHOLDS.FRAME_OK_MAX_MS} ms / ${FRAME_HEALTH_THRESHOLDS.FRAME_OK_MAX_MS}–${FRAME_HEALTH_THRESHOLDS.FRAME_LOAD_MAX_MS} ms / > ${FRAME_HEALTH_THRESHOLDS.FRAME_LOAD_MAX_MS} ms`,
    },
    {
      id: 'jitter',
      label: 'JITTER',
      valueMs: metrics.jitterMs,
      level: resolveJitterHealthLevel(metrics.jitterMs),
      thresholds: `≤ ${FRAME_HEALTH_THRESHOLDS.JITTER_OK_MAX_MS} ms / ${FRAME_HEALTH_THRESHOLDS.JITTER_OK_MAX_MS}–${FRAME_HEALTH_THRESHOLDS.JITTER_LOAD_MAX_MS} ms / > ${FRAME_HEALTH_THRESHOLDS.JITTER_LOAD_MAX_MS} ms`,
    },
  ];

  return (
    <table
      className="frame-load-monitor"
      style={{ borderCollapse: 'collapse', fontSize: '12px' }}
    >
      <thead>
        <tr>
          <th style={CELL_PADDING_STYLE}>METRIC</th>
          <th style={CELL_PADDING_STYLE}>NOW</th>
          <th style={CELL_PADDING_STYLE}>OK / LOAD / BAD</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id}>
            <td style={CELL_PADDING_STYLE}>{row.label}</td>
            <td
              style={{
                ...CELL_PADDING_STYLE,
                color: resolveHealthColor(row.level),
                fontWeight: 600,
              }}
            >
              {formatFrameMetricMs(row.valueMs)} ms
            </td>
            <td style={CELL_PADDING_STYLE}>{row.thresholds}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};

export default FrameLoadMonitor;
