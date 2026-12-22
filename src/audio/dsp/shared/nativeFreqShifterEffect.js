import {
  LFO_DEFAULT_WAVEFORM,
  PARAM_SMOOTHING_RAMP_SEC,
  SIGNAL_MAX_AMPLITUDE,
  ZERO_AUDIO_AMPLITUDE,
} from '../../../constants/audioEngineConfig';
import { nativeRampTo } from './audioGraphUtils';
import {
  createDryWetEffectWrapper,
  safelyDisconnectAudioNode,
} from './nativeEffectWrapper';

const DEFAULT_SHIFT_FREQUENCY_HZ = 0;
const MIN_SHIFT_FREQUENCY_HZ = -1000;
const MAX_SHIFT_FREQUENCY_HZ = 1000;

const isFiniteNumber = (val) =>
  typeof val === 'number' && !Number.isNaN(val) && Number.isFinite(val);

const isFrequencyParamPresent = (params) => isFiniteNumber(params?.frequency);
const isShiftBypassedAtZero = (shiftHz) => shiftHz === ZERO_AUDIO_AMPLITUDE;

const clampShiftFrequencyHz = (frequencyHz) =>
  Math.min(
    MAX_SHIFT_FREQUENCY_HZ,
    Math.max(MIN_SHIFT_FREQUENCY_HZ, frequencyHz),
  );

const safelyStopOscillator = (oscNode) => {
  try {
    oscNode.stop();
  } catch (e) {}
  safelyDisconnectAudioNode(oscNode);
};

export const createNativeFreqShifterDevice = (ctx, deviceConfig) => {
  const defaultParams = deviceConfig?.defaultParams ?? {};
  const initialShiftHz = clampShiftFrequencyHz(
    defaultParams.frequency ?? DEFAULT_SHIFT_FREQUENCY_HZ,
  );
  const startsAtZero = isShiftBypassedAtZero(initialShiftHz);

  const ringModGain = ctx.createGain();
  ringModGain.gain.value = startsAtZero
    ? SIGNAL_MAX_AMPLITUDE
    : ZERO_AUDIO_AMPLITUDE;

  const carrierOscillator = ctx.createOscillator();
  carrierOscillator.type = LFO_DEFAULT_WAVEFORM;
  carrierOscillator.frequency.value = Math.abs(initialShiftHz);

  const carrierDepthGain = ctx.createGain();
  carrierDepthGain.gain.value = startsAtZero
    ? ZERO_AUDIO_AMPLITUDE
    : SIGNAL_MAX_AMPLITUDE;

  carrierOscillator.connect(carrierDepthGain);
  carrierDepthGain.connect(ringModGain.gain);
  carrierOscillator.start(ctx.currentTime);

  const applyFreqShifterParams = (params) => {
    if (!isFrequencyParamPresent(params)) return;

    const shiftHz = clampShiftFrequencyHz(params.frequency);
    const isZero = isShiftBypassedAtZero(shiftHz);

    nativeRampTo(
      carrierOscillator.frequency,
      Math.abs(shiftHz),
      PARAM_SMOOTHING_RAMP_SEC,
    );
    nativeRampTo(
      ringModGain.gain,
      isZero ? SIGNAL_MAX_AMPLITUDE : ZERO_AUDIO_AMPLITUDE,
      PARAM_SMOOTHING_RAMP_SEC,
    );
    nativeRampTo(
      carrierDepthGain.gain,
      isZero ? ZERO_AUDIO_AMPLITUDE : SIGNAL_MAX_AMPLITUDE,
      PARAM_SMOOTHING_RAMP_SEC,
    );
  };

  const cleanupFreqShifterNodes = () => {
    safelyStopOscillator(carrierOscillator);
    safelyDisconnectAudioNode(carrierDepthGain);
  };

  return createDryWetEffectWrapper({
    ctx,
    nodeKey: deviceConfig.nodeKey,
    label: deviceConfig.label,
    effectInputNode: ringModGain,
    effectOutputNode: ringModGain,
    onParamUpdate: applyFreqShifterParams,
    onDispose: cleanupFreqShifterNodes,
  });
};
