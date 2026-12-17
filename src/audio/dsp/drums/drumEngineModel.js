import {
  MEMBRANE_SYNTH_TYPE,
  FILTER_TYPE_LOWPASS,
  FILTER_TYPE_HIGHPASS,
  FILTER_Q_RESONANCE_MULTIPLIER,
} from '../../../constants/audioEngineConfig';
import { mapLinearSliderToLogFrequency } from '../../../utils/math/audioMathUtils';
import { dbToLinearGain, isNodeMissing } from './drumHardware';
import { synthesisMembraneDrum, synthesisNoiseDrum } from './drumSynthesis';

export {
  hasDisposeMethod,
  executeHardwareDisconnect,
  updateHardwareVolume as updateHardwareDrumVolume,
} from '../shared/audioNodeLifecycle';

const isMembraneSynth = (typeString) => typeString === MEMBRANE_SYNTH_TYPE;

const hasActiveFilterContext = (state) =>
  Boolean(state && state.nativeBiquad && state.ctx);

const hasActiveHighpassContext = (state) =>
  Boolean(state && state.nativeHighpassBiquad && state.ctx);

const scaleDrumFilterResonanceQ = (qValue) =>
  qValue * FILTER_Q_RESONANCE_MULTIPLIER;

export const updateHardwareDrumCutoff = (state, frequencyValue) => {
  if (hasActiveFilterContext(state)) {
    const logFrequency = mapLinearSliderToLogFrequency(frequencyValue);
    state.nativeBiquad.frequency.setValueAtTime(
      logFrequency,
      state.ctx.currentTime,
    );
  }
};

export const updateHardwareDrumHighpassCutoff = (state, frequencyValue) => {
  if (hasActiveHighpassContext(state)) {
    const logFrequency = mapLinearSliderToLogFrequency(frequencyValue);
    state.nativeHighpassBiquad.frequency.setValueAtTime(
      logFrequency,
      state.ctx.currentTime,
    );
  }
};

export const updateHardwareDrumFilterQ = (state, qValue) => {
  if (hasActiveFilterContext(state)) {
    const scaledQ = scaleDrumFilterResonanceQ(qValue);
    const currentTime = state.ctx.currentTime;

    state.nativeBiquad.Q.setValueAtTime(scaledQ, currentTime);

    if (hasActiveHighpassContext(state)) {
      state.nativeHighpassBiquad.Q.setValueAtTime(scaledQ, currentTime);
    }
  }
};

export const assembleNativeDrumGraph = (state) => {
  const scaledQ = scaleDrumFilterResonanceQ(state.filterQValue);

  const nativeBiquad = state.ctx.createBiquadFilter();
  nativeBiquad.type = FILTER_TYPE_LOWPASS;
  nativeBiquad.frequency.value = mapLinearSliderToLogFrequency(
    state.filterCutoffValue,
  );
  nativeBiquad.Q.value = scaledQ;

  const nativeHighpassBiquad = state.ctx.createBiquadFilter();
  nativeHighpassBiquad.type = FILTER_TYPE_HIGHPASS;
  nativeHighpassBiquad.frequency.value = mapLinearSliderToLogFrequency(
    state.filterHighpassCutoffValue,
  );
  nativeHighpassBiquad.Q.value = scaledQ;

  const outputNode = state.ctx.createGain();
  outputNode.gain.value = dbToLinearGain(state.volumeValue);

  nativeBiquad.connect(nativeHighpassBiquad);
  nativeHighpassBiquad.connect(outputNode);

  return { nativeBiquad, nativeHighpassBiquad, outputNode };
};

export const executeDrumFilterDisconnect = ({
  nativeBiquad,
  nativeHighpassBiquad,
}) => {
  if (!isNodeMissing(nativeBiquad)) {
    try {
      nativeBiquad.disconnect();
    } catch (e) {}
  }

  if (!isNodeMissing(nativeHighpassBiquad)) {
    try {
      nativeHighpassBiquad.disconnect();
    } catch (e) {}
  }
};

export const dispatchDrumSynthesis = (
  typeString,
  ctx,
  drumGain,
  drumName,
  ctxTime,
  totalDrumDuration,
  detuneValue,
) => {
  if (isMembraneSynth(typeString)) {
    synthesisMembraneDrum(
      ctx,
      drumGain,
      ctxTime,
      totalDrumDuration,
      detuneValue,
    );
    return;
  }

  synthesisNoiseDrum(
    ctx,
    drumGain,
    drumName,
    ctxTime,
    totalDrumDuration,
    detuneValue,
  );
};
