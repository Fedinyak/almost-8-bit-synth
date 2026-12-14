import { STEP_DURATION_NOTATION } from '../constants/constants';
import { PLAYBACK_STATES } from '../constants/audioEngineConfig';
import { startDrawingLoop, stopDrawingLoop } from '../audio/timeline/draw';
import { handleStepSync } from '../audio/timeline/schedulerUtils';

export const isPlaybackInactive = (state) => state !== PLAYBACK_STATES.START;

export const bindSequencerDrawingLoop = ({
  dispatch,
  pendingPatternRef,
  pendingDeleteLastRef,
  patternCountRef,
}) => {
  const drawingProcessId = startDrawingLoop(
    (time, hardwareStep, hardwarePattern) =>
      handleStepSync(
        time,
        hardwareStep,
        hardwarePattern,
        pendingPatternRef,
        dispatch,
        pendingDeleteLastRef,
        patternCountRef,
      ),
    STEP_DURATION_NOTATION,
  );

  return () => stopDrawingLoop(drawingProcessId);
};
