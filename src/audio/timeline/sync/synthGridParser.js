import { parseSynthTimeToAbsoluteTick } from '../../../utils/math/audioMathUtils';
import { appendNoteToTimeline } from './audioTrackTimeline';

const INITIAL_LOOP_INDEX = 0;

const isGridInvalid = (grid) => !Array.isArray(grid);
const hasValidNote = (item) => Boolean(item && item.note);

export const processMeasureSynthGroup = (
  patternsMap,
  patternGrid,
  measureIndex,
) => {
  if (isGridInvalid(patternGrid)) return;

  const totalItems = patternGrid.length;

  for (let i = INITIAL_LOOP_INDEX; i < totalItems; i++) {
    const item = patternGrid[i];

    if (hasValidNote(item)) {
      const absoluteTick = parseSynthTimeToAbsoluteTick(
        item.time,
        measureIndex,
      );
      appendNoteToTimeline(patternsMap, absoluteTick, item);
    }
  }
};
