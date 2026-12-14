import { useSelector } from 'react-redux';
import {
  selectPendingPatternIndex,
  selectIsLooping,
  selectPendingDeleteLast,
  selectCurrentPlayPatternIndex,
  selectPatternCount,
  selectSequencerPlayState,
  selectSelectedPatternIndex,
} from '../store/audioSyncSelectors';

export const useSequencerPlayerState = () => ({
  pendingPatternIndex: useSelector(selectPendingPatternIndex),
  isLooping: useSelector(selectIsLooping),
  pendingDeleteLast: useSelector(selectPendingDeleteLast),
  currentPlayPatternIndex: useSelector(selectCurrentPlayPatternIndex),
  patternCount: useSelector(selectPatternCount),
  sequencerPlayState: useSelector(selectSequencerPlayState),
  selectedPatternIndex: useSelector(selectSelectedPatternIndex),
});
