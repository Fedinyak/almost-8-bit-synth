import { TIME_FALLBACK_SECONDS_VALUE } from '../../../constants/audioEngineConfig';
import {
  calculateMeasureIndex,
  calculateStepIndexInMeasure,
} from '../../../utils/math/audioMathUtils';
import { writeEventToMatrix, readEventFromMatrix } from './playbackTrackModel';

const INITIAL_CELL_INDEX = 0;

const isPolyphonicStepCell = (cellData) => Array.isArray(cellData);
const isStepCellEmpty = (cellData) => !cellData;

const triggerSingleNoteEvent = (noteCell, exactAudioTime, onStepAction) => {
  onStepAction(exactAudioTime + noteCell.phaseOffset, noteCell.data);
};

const executeStepActions = (cellData, exactAudioTime, onStepAction) => {
  if (isPolyphonicStepCell(cellData)) {
    const cellSize = cellData.length;
    for (let i = INITIAL_CELL_INDEX; i < cellSize; i++) {
      triggerSingleNoteEvent(cellData[i], exactAudioTime, onStepAction);
    }
    return;
  }

  triggerSingleNoteEvent(cellData, exactAudioTime, onStepAction);
};

export function PlaybackTrack(onStepAction) {
  const track = {
    patternsMap: {},

    clear() {
      track.patternsMap = {};
    },

    addNoteToTick(
      absoluteTick,
      noteData,
      phaseOffset = TIME_FALLBACK_SECONDS_VALUE,
    ) {
      const measureIndex = calculateMeasureIndex(absoluteTick);
      const stepIndexInMeasure = calculateStepIndexInMeasure(absoluteTick);
      const eventPayload = { data: noteData, phaseOffset };

      writeEventToMatrix(
        track.patternsMap,
        measureIndex,
        stepIndexInMeasure,
        eventPayload,
      );
    },

    processAudioStep(
      exactAudioTime,
      stepIndexInPattern,
      currentHardwarePattern,
    ) {
      const cellData = readEventFromMatrix(
        track.patternsMap,
        currentHardwarePattern,
        stepIndexInPattern,
      );
      if (isStepCellEmpty(cellData)) return;

      executeStepActions(cellData, exactAudioTime, onStepAction);
    },

    setLoopDuration(_numberOfMeasures) {},
    applyHardwareLoopEnd(_count) {},
    processSchedule() {},

    dispose() {
      track.clear();
    },
  };

  return track;
}
