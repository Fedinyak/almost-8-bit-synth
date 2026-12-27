import React, { useEffect, useRef } from 'react';
import { buildWaveformMirrorPoints } from './waveformMirrorMath';

const CANVAS_PADDING_PX = 10;
const CANVAS_WIDTH_PX = 200;
const CANVAS_HEIGHT_PX = 100;
const HALF_DIVISOR = 2;
const INITIAL_POINT_INDEX = 0;

export const WaveformMirror = ({
  synthName,
  activeParamGroup,
  instrumentSettings,
}) => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const width = canvas.width;
    const height = canvas.height;
    const renderWidth = width - CANVAS_PADDING_PX * HALF_DIVISOR;
    const renderHeight = height - CANVAS_PADDING_PX * HALF_DIVISOR;
    const centerY = height / HALF_DIVISOR;

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#1e1e1e';
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = '#2d2d2d';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, centerY);
    ctx.lineTo(width, centerY);
    ctx.stroke();

    const wavePoints = buildWaveformMirrorPoints(
      instrumentSettings,
      CANVAS_PADDING_PX,
      renderWidth,
    );

    ctx.strokeStyle = '#00ffaa';
    ctx.lineWidth = 2.5;
    ctx.shadowBlur = 5;
    ctx.shadowColor = '#00ffaa';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    wavePoints.forEach((point, index) => {
      const pixelY = centerY - (point.y * renderHeight) / HALF_DIVISOR;
      if (index === INITIAL_POINT_INDEX) ctx.moveTo(point.x, pixelY);
      else ctx.lineTo(point.x, pixelY);
    });
    ctx.stroke();

    ctx.shadowBlur = 0;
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

export default WaveformMirror;
