import React, { useEffect, useRef } from 'react';
import { buildEnvelopeMirrorModel } from './envelopeMirrorMath';

const CANVAS_PADDING_PX = 10;
const CANVAS_WIDTH_PX = 200;
const CANVAS_HEIGHT_PX = 100;
const DOUBLE_FACTOR = 2;
const INITIAL_POINT_INDEX = 0;
const PRIMARY_STROKE_COLOR = '#00ffaa';
const PRIMARY_FILL_COLOR = 'rgba(0, 255, 170, 0.14)';
const SECONDARY_STROKE_COLOR = '#ffaa00';
const SYNCED_SECONDARY_COLOR = 'rgba(255, 170, 0, 0.75)';
const SYNCED_DASH_PATTERN = Object.freeze([5, 4]);
const SOLID_DASH_PATTERN = Object.freeze([]);

const hasDrawablePoints = (points) =>
  Array.isArray(points) && points.length > INITIAL_POINT_INDEX;

const tracePolyline = (ctx, points) => {
  ctx.beginPath();
  points.forEach((point, index) => {
    if (index === INITIAL_POINT_INDEX) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  });
};

const drawPrimaryCurve = (ctx, points, bottomY) => {
  tracePolyline(ctx, points);
  ctx.strokeStyle = PRIMARY_STROKE_COLOR;
  ctx.lineWidth = 2;
  ctx.setLineDash(SOLID_DASH_PATTERN);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();

  const lastPoint = points[points.length - 1];
  const firstPoint = points[INITIAL_POINT_INDEX];
  ctx.lineTo(lastPoint.x, bottomY);
  ctx.lineTo(firstPoint.x, bottomY);
  ctx.closePath();
  ctx.fillStyle = PRIMARY_FILL_COLOR;
  ctx.fill();
};

const drawSecondaryCurve = (ctx, points, isSecondarySynced) => {
  tracePolyline(ctx, points);
  ctx.strokeStyle = isSecondarySynced
    ? SYNCED_SECONDARY_COLOR
    : SECONDARY_STROKE_COLOR;
  ctx.lineWidth = 2;
  ctx.setLineDash(isSecondarySynced ? SYNCED_DASH_PATTERN : SOLID_DASH_PATTERN);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.setLineDash(SOLID_DASH_PATTERN);
};

export const EnvelopeMirror = ({ synthName, instrumentSettings }) => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const width = canvas.width;
    const height = canvas.height;
    const renderWidth = width - CANVAS_PADDING_PX * DOUBLE_FACTOR;
    const renderHeight = height - CANVAS_PADDING_PX * DOUBLE_FACTOR;
    const bottomY = CANVAS_PADDING_PX + renderHeight;

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#1e1e1e';
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = '#2d2d2d';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(CANVAS_PADDING_PX, bottomY);
    ctx.lineTo(width - CANVAS_PADDING_PX, bottomY);
    ctx.stroke();

    const { primaryPoints, secondaryPoints, isSecondarySynced } =
      buildEnvelopeMirrorModel({
        instrumentSettings,
        padding: CANVAS_PADDING_PX,
        renderWidth,
        renderHeight,
      });

    if (hasDrawablePoints(primaryPoints)) {
      drawPrimaryCurve(ctx, primaryPoints, bottomY);
    }

    if (hasDrawablePoints(secondaryPoints)) {
      drawSecondaryCurve(ctx, secondaryPoints, isSecondarySynced);
    }
  }, [synthName, instrumentSettings]);

  return (
    <div
      style={{
        display: 'inline-block',
        background: '#111',
        padding: '4px',
        borderRadius: '6px',
      }}
    >
      <canvas
        ref={canvasRef}
        width={CANVAS_WIDTH_PX}
        height={CANVAS_HEIGHT_PX}
        style={{ display: 'block', borderRadius: '4px' }}
      />
    </div>
  );
};

export default EnvelopeMirror;
