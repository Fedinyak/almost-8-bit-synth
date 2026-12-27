import React, { useEffect, useRef } from 'react';
import {
  WAVEFORM_SQUARE,
  WAVEFORM_SINE,
} from '../../constants/audioEngineConfig';
import { DRUM_EFFECTS_CHAIN } from '../../constants/soundParamsConfig';
import { calculateDualOscillatorWeights } from '../../audio/dsp/shared/dualOscillatorMath';

const WAVEFORM_PREVIEW_POINTS = 200;

const EFFECT_TRANSFORMERS = {
  crusher: (points, settings) => {
    const isActive = settings?.bitcrusherActive ?? true;
    const wet = settings?.bitcrusherWet ?? 0;
    if (!isActive || wet <= 0) return points;

    const bits = settings?.bitcrusherBits ?? 4;
    const steps = Math.max(2, Math.round(Math.pow(2, bits)));

    return points.map((p) => {
      const steppedY = Math.round(p.y * steps) / steps;
      return {
        ...p,
        y: p.y * (1 - wet) + steppedY * wet,
      };
    });
  },

  distortion: (points, settings) => {
    const isActive = settings?.distortionActive ?? true;
    const wet = settings?.distortionWet ?? 0;
    if (!isActive || wet <= 0) return points;

    const drive = settings?.distortionDrive ?? 1.5;
    const limit = Math.max(0.1, 1 / (1 + drive * 2));

    return points.map((p) => {
      const boostedY = p.y * (1 + drive * 3);
      const clippedY = Math.min(limit, Math.max(-limit, boostedY));
      const finalY = clippedY * (1 / limit);

      return {
        ...p,
        y: p.y * (1 - wet) + finalY * wet,
      };
    });
  },

  filter: (points, settings) => {
    const cutoffHz = settings?.filterLowpassCutoff ?? 10000;
    const filterQ = settings?.filterQ ?? 1;

    if (cutoffHz >= 9500 && filterQ <= 1) return points;

    const smoothness = Math.max(1, Math.round((10000 - cutoffHz) / 400));
    const qBoost = (filterQ - 1) * 0.15;

    const smoothedPoints = [];
    for (let i = 0; i < points.length; i++) {
      let sumY = 0;
      let count = 0;
      for (let j = -smoothness; j <= smoothness; j++) {
        if (points[i + j]) {
          sumY += points[i + j].y;
          count++;
        }
      }
      let targetY = sumY / count;
      if (filterQ > 1) {
        targetY += (points[i].y - targetY) * qBoost;
      }
      smoothedPoints.push({ ...points[i], y: targetY });
    }
    return smoothedPoints;
  },

  filterHigh: (points) => points,

  delay: (points, settings) => {
    const isActive = settings?.delayActive ?? true;
    const wet = settings?.delayWet ?? 0;
    if (!isActive || wet <= 0) return points;

    const feedback = settings?.delayFeedback ?? 0.4;
    const timeIndex = settings?.delayTime ?? 2;
    const shiftSamples = Math.max(4, (5 - timeIndex) * 8);

    return points.map((p, i) => {
      const pastPoint = points[i - shiftSamples];
      const echoY = pastPoint ? pastPoint.y * feedback : 0;

      return {
        ...p,
        y: p.y * (1 - wet) + (p.y + echoY) * wet,
      };
    });
  },

  pingpong: (points, settings) => {
    const isActive = settings?.pingpongActive ?? true;
    const wet = settings?.pingpongWet ?? 0;
    if (!isActive || wet <= 0) return points;

    const feedback = settings?.pingpongFeedback ?? 0.3;
    const timeIndex = settings?.pingpongTime ?? 2;
    const shiftSamples = Math.max(6, (5 - timeIndex) * 11);

    return points.map((p, i) => {
      const pastPoint = points[i - shiftSamples];
      const echoY = pastPoint ? pastPoint.y * feedback : 0;

      return {
        ...p,
        y: p.y * (1 - wet) + (p.y + echoY) * wet,
      };
    });
  },
};

const generateBaseOscillatorPoints = (
  oscillatorType,
  filterEnvOctaves,
  pointsCount,
  padding,
  renderWidth,
) => {
  const wavePoints = [];
  const envPhaseMod = 1 + filterEnvOctaves * 0.5;

  for (let i = 0; i < pointsCount; i++) {
    const x = padding + (i / pointsCount) * renderWidth;
    const progress = (i / pointsCount) * envPhaseMod;
    let y = 0;

    if (oscillatorType === 'sine' || oscillatorType === 'MembraneSynth') {
      y = Math.sin(progress * Math.PI * 4);
    } else if (oscillatorType === 'square') {
      y = Math.sin(progress * Math.PI * 4) >= 0 ? 1 : -1;
    } else if (oscillatorType === 'sawtooth') {
      y = 1 - ((progress * 4) % 2);
    } else if (oscillatorType === 'triangle') {
      y = Math.abs(1 - ((progress * 4) % 2)) * 2 - 1;
    } else if (
      oscillatorType === 'NoiseSynth' ||
      oscillatorType === 'MetalSynth'
    ) {
      y = Math.random() * 2 - 1;
    }

    wavePoints.push({ x, y });
  }
  return wavePoints;
};

const isSecondaryWaveformEnabled = (instrumentSettings) =>
  Boolean(instrumentSettings?.osc2Active);

const buildBlendedOscillatorPoints = (
  instrumentSettings,
  filterEnvOctaves,
  padding,
  renderWidth,
) => {
  const primaryType = instrumentSettings?.oscillatorType || WAVEFORM_SQUARE;
  const primaryPoints = generateBaseOscillatorPoints(
    primaryType,
    filterEnvOctaves,
    WAVEFORM_PREVIEW_POINTS,
    padding,
    renderWidth,
  );

  const basePoints = isSecondaryWaveformEnabled(instrumentSettings)
    ? (() => {
        const secondaryType = instrumentSettings?.osc2Type || WAVEFORM_SINE;
        const { primaryWeight, secondaryWeight } =
          calculateDualOscillatorWeights(true, instrumentSettings?.oscMix);
        const secondaryPoints = generateBaseOscillatorPoints(
          secondaryType,
          filterEnvOctaves,
          WAVEFORM_PREVIEW_POINTS,
          padding,
          renderWidth,
        );

        return primaryPoints.map((point, index) => ({
          x: point.x,
          y:
            point.y * primaryWeight +
            secondaryPoints[index].y * secondaryWeight,
        }));
      })()
    : primaryPoints;

  const noiseLevel = instrumentSettings?.noiseLevel ?? 0;
  if (noiseLevel <= 0) {
    return basePoints;
  }

  return basePoints.map((point) => ({
    x: point.x,
    y: point.y + (Math.random() * 2 - 1) * noiseLevel,
  }));
};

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
    const padding = 10;
    const renderWidth = width - padding * 2;
    const renderHeight = height - padding * 2;
    const centerY = height / 2;

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#1e1e1e';
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = '#2d2d2d';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, centerY);
    ctx.lineTo(width, centerY);
    ctx.stroke();

    const filterEnvOctaves = instrumentSettings?.filterEnvOctaves ?? 0;

    let wavePoints = buildBlendedOscillatorPoints(
      instrumentSettings,
      filterEnvOctaves,
      padding,
      renderWidth,
    );

    wavePoints = DRUM_EFFECTS_CHAIN.reduce((currentPoints, effectKey) => {
      const transformer = EFFECT_TRANSFORMERS[effectKey];
      return transformer
        ? transformer(currentPoints, instrumentSettings)
        : currentPoints;
    }, wavePoints);

    ctx.strokeStyle = '#00ffaa';
    ctx.lineWidth = 2.5;
    ctx.shadowBlur = 5;
    ctx.shadowColor = '#00ffaa';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    wavePoints.forEach((p, idx) => {
      const pixelY = centerY - (p.y * renderHeight) / 2;
      if (idx === 0) ctx.moveTo(p.x, pixelY);
      else ctx.lineTo(p.x, pixelY);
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
        width={200}
        height={100}
        style={{ display: 'block', borderRadius: '4px' }}
      />
    </div>
  );
};

export default WaveformMirror;
