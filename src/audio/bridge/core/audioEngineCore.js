import { LOOKAHEAD_OFFSET_SEC } from '../../../constants/constants';
import { drumLevels } from '../../timeline/sync/visualizerState';

// Импортируем декомпозированные чистые подсистемы
import { transport } from '../../timeline/clock/transport';
import { scheduler } from '../../timeline/scheduler/scheduler';
import { draw } from '../../timeline/playhead/draw';
import { musicalTime } from '../../timeline/clock/musicalTime';

// Реэкспортируем конвейер сборки эффектов для фабрик синтов и драм-машины
import { wrapInstrumentWithEffects } from '../../graph/effects/effectsRack';

// --- КОНСТАНТЫ ЛОКАЛЬНОГО МОДУЛЯ ---
const TIMELINE_START_THRESHOLD_SEC = 0;
const RADIX_BASE_36 = 36;
const STRING_SUBSTRING_START = 2;
const STRING_SUBSTRING_END = 9;

// --- САМОДОКУМЕНТИРОВАННЫЕ ВНУТРЕННИЕ ПРЕДИКАТЫ И ВЫЧИСЛИТЕЛИ ---
const calculateQuantizedJumpTime = (patternStartTimeInSeconds) => {
  return Math.max(
    TIMELINE_START_THRESHOLD_SEC,
    patternStartTimeInSeconds - LOOKAHEAD_OFFSET_SEC,
  );
};

const generateLoopId = () => {
  return Math.random()
    .toString(RADIX_BASE_36)
    .substring(STRING_SUBSTRING_START, STRING_SUBSTRING_END);
};

// Источник правды живого темпа для утилит тайминга
export const getCurrentEngineBpm = () => transport.bpm;

// ============================================================================
// ЦЕНТРАЛЬНЫЙ ПУЛЬТ УПРАВЛЕНИЯ ПЛЕЕРОМ (ГЛОБАЛЬНЫЙ ТРАНСПОРТ)
// ============================================================================

export const setEngineBpm = (bpmValue) => {
  transport.bpm = bpmValue;
};

export const setPlayState = (state) => {
  // 1. Декларативно отдаем команду модулю времени
  transport.setPlayState(state);

  // 2. Декларативно переключаем внутреннее состояние планировщика
  scheduler.updateState(state);
};

export const setEnginePosition = (patternIndex) => {
  const patternStartTimeInSeconds = musicalTime.measuresToSeconds(patternIndex);
  const quantizedJumpTime = calculateQuantizedJumpTime(
    patternStartTimeInSeconds,
  );
  setGlobalTransportTime(quantizedJumpTime);
};

export const setGlobalTransportTime = (seconds) => {
  transport.seconds = seconds;

  // Planer знает, как сдвинуть таймлайн у себя и у всех своих треков
  scheduler.jumpToTimeline(seconds);
};

// --- СИНХРОНИЗАЦИЯ СДВИГА И ОПЕРЕЖЕНИЯ ГРАФИКИ ---
export const scheduleFrame = (time, drawFunction) => {
  draw.schedule(time, drawFunction);
};

export const triggerDrumVisualLevel = (drumIndex, time) => {
  scheduleFrame(time, () => {
    drumLevels[drumIndex] = 1.0;
  });
};

// --- СОВМЕСТИМОСТЬ: Официальные прокси-методы для внешнего хука useSequencerScheduler ---
export const startDrawingLoop = (callback, rate) => {
  const id = generateLoopId();
  const intervalInSeconds = musicalTime.noteToSeconds(rate);

  scheduler.registerDrawingLoop(id, callback, intervalInSeconds);
  return id;
};

export const stopDrawingLoop = (id) => {
  scheduler.unregisterDrawingLoop(id);
};

// Заглушки оригинального API для обратной совместимости, если где-то вызываются в конфигах
export const enableEngineLoop = (patternIndex) => {};
export const disableEngineLoop = () => {};
export const enableGlobalTransportLoop = (numberOfMeasures) => {};
