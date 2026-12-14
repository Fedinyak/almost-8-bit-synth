import {
  isPlayingState,
  isPlaybackActive,
  isLoopDisabled,
  isPatternNotPlaying,
  isCurrentPatternPlaying,
  isPatternPendingTransition,
  isNoPendingOrTargetingSelf,
  isPatternSelectedOrFallbackFirst,
} from './patternStatePredicates';

const buildVisualContext = ({
  index,
  sequencerPlayState,
  pendingPatternIndex,
  currentPlayPatternIndex,
  isLooping,
  selectedPatternIndex,
}) => ({
  index,
  isLooping,
  pendingPatternIndex,
  selectedPatternIndex,
  isPlaying: isPlayingState(sequencerPlayState),
  isActivePlayback: isCurrentPatternPlaying(currentPlayPatternIndex, index),
  isTargetPending: isPatternPendingTransition(pendingPatternIndex, index),
});

// --- 1. РАСЧЕТ ИНДИКАЦИИ КНОПКИ PLAY (▶) ---
// Мигает строго тогда, когда идет обычный квантованный переход, и луп выключен
const calculatePlayWaitingStatus = ({
  isPlaying,
  isTargetPending,
  isLooping,
}) => isPlaying && isTargetPending && isLoopDisabled(isLooping);

// --- 2. РАСЧЕТ МИГАНИЯ КНОПКИ LOOP (Ожидание квантования) ---
// ЖЕСТКИЙ ЗАПРЕТ: Кнопка лупа мигает ТОЛЬКО тогда, когда музыка играет,
// включен режим петли, этот паттерн СЕЙЧАС НЕ воспроизводится,
// но именно в него забит отложенный буфер прыжка (pendingPatternIndex === index).
// Ни один играющий или соседний паттерн физически не сможет перехватить этот статус!
const calculateLoopWaitingStatus = ({
  isPlaying,
  isLooping,
  isActivePlayback,
  isTargetPending,
}) =>
  isPlaying &&
  isLooping &&
  isPatternNotPlaying(isActivePlayback) &&
  isTargetPending;

// --- 3. РАСЧЕТ СПЛОШНОГО ГОРЕНИЯ КНОПКИ LOOP (Луп активен) ---
// ЖЕСТКИЙ ЗАПРЕТ: Во время игры кнопка горит синим цветом ТОЛЬКО на том паттерне,
// который реально звучит из колонок (isActivePlayback). И только если в очереди
// квантования не висит чужой отложенный прыжок (pendingPatternIndex === null || pendingPatternIndex === index).
// Это полностью блокирует ложное загорание синей кнопки на 1-м или 2-м паттерне во время ожидания 3-го!
const calculateLoopActiveStatus = ({
  isPlaying,
  isLooping,
  isActivePlayback,
  pendingPatternIndex,
  selectedPatternIndex,
  index,
}) => {
  if (isLoopDisabled(isLooping)) return false;

  if (isPlaybackActive(isPlaying)) {
    return (
      isActivePlayback && isNoPendingOrTargetingSelf(pendingPatternIndex, index)
    );
  }

  return isPatternSelectedOrFallbackFirst(selectedPatternIndex, index);
};

/**
 * КРИСТАЛЬНАЯ МАТРИЦА ИНДИКАЦИИ НА ОСНОВЕ ФИЗИЧЕСКИХ КООРДИНАТ ПЛЕЕРА
 *
 * Мы считаем флаги кнопок, опираясь только на реальный звук и маркер клика,
 * полностью исключая ложные вспышки от перемещения экрана редактирования (selectedPatternIndex).
 */
export const getPatternVisualFlags = ({
  index,
  sequencerPlayState,
  pendingPatternIndex,
  currentPlayPatternIndex,
  isLooping,
  selectedPatternIndex,
  isFollowMode: _isFollowMode,
}) => {
  const visualContext = buildVisualContext({
    index,
    sequencerPlayState,
    pendingPatternIndex,
    currentPlayPatternIndex,
    isLooping,
    selectedPatternIndex,
  });

  return {
    isPlayWaiting: calculatePlayWaitingStatus(visualContext),
    isLoopWaiting: calculateLoopWaitingStatus(visualContext),
    isLoopActive: calculateLoopActiveStatus(visualContext),
    isActivePlayback: visualContext.isActivePlayback,
  };
};
