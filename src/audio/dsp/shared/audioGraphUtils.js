import {
  BYPASS_WET_VALUE,
  PARAM_SMOOTHING_RAMP_SEC,
  MINIMUM_AUDIO_CHAIN_NODES,
  AUDIO_CHAIN_LOOP_OFFSET,
  PARAM_EXPONENTIAL_TIME_CONSTANT_SEC,
} from '../../../constants/audioEngineConfig';
import { getNativeContext } from '../../context/nativeContext';

// --- САМОДОКУМЕНТИРОВАННЫЕ ПРЕДИКАТЫ ---
const isNodePresent = (node) => Boolean(node);
const isNodeMissing = (node) => !node;
const isNativeAudioParam = (param) => param !== null;

const hasSetValueAtTime = (candidate) =>
  Boolean(candidate && typeof candidate.setValueAtTime === 'function');

const hasConnectMethod = (node) =>
  Boolean(node && typeof node.connect === 'function');

const hasDestinationMethod = (node) =>
  Boolean(node && typeof node.toDestination === 'function');

const hasBatchSetter = (node) =>
  Boolean(node && typeof node.set === 'function');

const hasWetProperty = (node) => Boolean(node && node.wet !== undefined);

const isValidAudioChain = (nodes) =>
  Array.isArray(nodes) && nodes.length >= MINIMUM_AUDIO_CHAIN_NODES;

const hasPropertyValueChanged = (paramNode, targetValue) =>
  paramNode.value !== targetValue;

/**
 * Чистая функция извлечения низкоуровневого AudioParam из полиморфных узлов графа
 */
const extractNativeAudioParam = (paramNode) => {
  if (isNodeMissing(paramNode)) return null;

  const candidate = paramNode._param || paramNode.input || paramNode;
  return hasSetValueAtTime(candidate) ? candidate : null;
};

/**
 * Абстракция над экспоненциальным сглаживанием Web Audio API.
 * Плавно подхватывает значение с текущей физической точки ноды без изломов траектории.
 */
const scheduleExponentialRamp = (nativeParam, targetValue, now) => {
  nativeParam.cancelScheduledValues(now);
  nativeParam.setTargetAtTime(
    targetValue,
    now,
    PARAM_EXPONENTIAL_TIME_CONSTANT_SEC,
  );
};

/**
 * Изолированная утилита безопасной записи значений в полиморфные примитивы
 * Декларативно скрывает каскадные try/catch блоки для снижения когнитивной нагрузки
 */
const safelyMutatePrimitiveValue = (paramNode, targetValue) => {
  try {
    if (hasPropertyValueChanged(paramNode, targetValue)) {
      paramNode.value = targetValue;
    }
  } catch (error) {
    try {
      paramNode.value = targetValue;
    } catch (fallbackError) {
      // Фоллоубек на случай, если узел является чистым примитивом, переданным по ссылке
      paramNode = targetValue;
    }
  }
};

/**
 * Последовательно соединяет соседние аудио-ноды в массиве (протягивает провода)
 */
const linkAdjacentNodes = (nodes) => {
  const limit = nodes.length - AUDIO_CHAIN_LOOP_OFFSET;

  for (let i = 0; i < limit; i++) {
    if (hasConnectMethod(nodes[i])) {
      nodes[i].connect(nodes[i + 1]);
    }
  }
};

/**
 * Отправляет финальный узел цепочки на колонки (главный аудио-выход)
 */
const routeToMainOutput = (lastNode) => {
  if (hasDestinationMethod(lastNode)) {
    lastNode.toDestination();
  }
};

/**
 * Утилита последовательного соединения аудио-узлов (нативных или Tone.js)
 */
export const connectAudioChain = (nodes) => {
  if (!isValidAudioChain(nodes)) return;

  linkAdjacentNodes(nodes);
  routeToMainOutput(nodes[nodes.length - AUDIO_CHAIN_LOOP_OFFSET]);
};

/**
 * Декларативный сброс уровня подмешивания эффекта в ноль
 */
export const resetEffectMix = (node) => {
  if (hasBatchSetter(node)) {
    node.set({ wet: BYPASS_WET_VALUE });
    return;
  }

  if (hasWetProperty(node)) {
    node.wet = BYPASS_WET_VALUE;
  }
};

/**
 * Переводит аудио-узел в режим аппаратного обхода (Bypass)
 */
export const bypassAudioNode = (node) => {
  if (isNodePresent(node)) {
    node.bypassed = true;
  }
};

/**
 * Фабрика создания спящих эффектов с нулевым начальным миксом
 */
export const createSleeperNode = (EffectClass, constructorParams) => {
  const node = new EffectClass(constructorParams);
  resetEffectMix(node);
  bypassAudioNode(node);
  return node;
};

/**
 * Декларативная утилита для плавного изменения любого AudioParam (Замена .rampTo)
 * Избавлена от смешения абстракций и переведена на экспоненциальные про-аудио стандарты.
 */
export const nativeRampTo = (
  paramNode,
  targetValue,
  duration = PARAM_SMOOTHING_RAMP_SEC, // Оставляем аргумент для обратной совместимости сигнатур
) => {
  if (isNodeMissing(paramNode)) return;

  const nativeParam = extractNativeAudioParam(paramNode);
  const now = getNativeContext().currentTime;

  if (isNativeAudioParam(nativeParam)) {
    scheduleExponentialRamp(nativeParam, targetValue, now);
    return;
  }

  safelyMutatePrimitiveValue(paramNode, targetValue);
};
