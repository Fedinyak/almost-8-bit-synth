import {
  MEMBRANE_SYNTH_TYPE,
  DSP_KICK_OSCILLATOR_TYPE,
} from '../../../constants/audioEngineConfig';
import {
  buildDualBiquadFilterChain,
  updateBiquadFilterFrequency,
  updateDualBiquadResonanceQ,
  disconnectDualBiquadChain,
} from '../shared/biquadFilterUtils';
import { dbToLinearGain } from './drumHardware';
import { synthesisMembraneDrum, synthesisNoiseDrum } from './drumSynthesis';

export {
  hasDisposeMethod,
  executeHardwareDisconnect,
  updateHardwareVolume as updateHardwareDrumVolume,
} from '../shared/audioNodeLifecycle';

const isMembraneSynth = (typeString) => typeString === MEMBRANE_SYNTH_TYPE;

export const updateHardwareDrumCutoff = (state, frequencyValue) => {
  updateBiquadFilterFrequency(state.nativeBiquad, state.ctx, frequencyValue);
};

export const updateHardwareDrumHighpassCutoff = (state, frequencyValue) => {
  updateBiquadFilterFrequency(
    state.nativeHighpassBiquad,
    state.ctx,
    frequencyValue,
  );
};

export const updateHardwareDrumFilterQ = (state, qValue) => {
  updateDualBiquadResonanceQ(
    state.nativeBiquad,
    state.nativeHighpassBiquad,
    state.ctx,
    qValue,
  );
};

export const assembleNativeDrumGraph = (state) => {
  const { nativeBiquad, nativeHighpassBiquad } = buildDualBiquadFilterChain(
    state.ctx,
    state.filterCutoffValue,
    state.filterHighpassCutoffValue,
    state.filterQValue,
  );

  const outputNode = state.ctx.createGain();
  outputNode.gain.value = dbToLinearGain(state.volumeValue);

  nativeHighpassBiquad.connect(outputNode);

  return { nativeBiquad, nativeHighpassBiquad, outputNode };
};

export const executeDrumFilterDisconnect = ({
  nativeBiquad,
  nativeHighpassBiquad,
}) => {
  disconnectDualBiquadChain(nativeBiquad, nativeHighpassBiquad);
};

export const dispatchDrumSynthesis = (
  typeString,
  ctx,
  drumGain,
  drumName,
  ctxTime,
  totalDrumDuration,
  detuneValue,
  oscillatorType = DSP_KICK_OSCILLATOR_TYPE,
) => {
  if (isMembraneSynth(typeString)) {
    synthesisMembraneDrum(
      ctx,
      drumGain,
      ctxTime,
      totalDrumDuration,
      detuneValue,
      oscillatorType,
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
