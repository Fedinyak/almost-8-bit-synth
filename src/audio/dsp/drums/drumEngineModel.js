import { MEMBRANE_SYNTH_TYPE } from '../../../constants/audioEngineConfig';
import { synthesisMembraneDrum, synthesisNoiseDrum } from './drumSynthesis';

export {
  hasDisposeMethod,
  executeHardwareDisconnect,
  updateHardwareVolume as updateHardwareDrumVolume,
} from '../shared/audioNodeLifecycle';

const isMembraneSynth = (typeString) => typeString === MEMBRANE_SYNTH_TYPE;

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
