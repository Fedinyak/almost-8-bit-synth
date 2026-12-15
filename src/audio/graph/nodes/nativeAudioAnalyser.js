import { ANALYSER_SIZE } from '../../../constants/audioEngineConfig';
import { getNativeContext } from '../../context/nativeContext';

export const createAudioAnalyser = () => {
  const ctx = getNativeContext();
  const analyser = ctx.createAnalyser();
  analyser.fftSize = ANALYSER_SIZE;

  analyser.toDestination = () => analyser;

  return analyser;
};
