const CONSOLE_ALARM_STYLE = 'color: red; font-weight: bold;';
const CONSOLE_TRACE_STYLE = 'color: #999; font-style: italic;';

const hasPresetVolume = (presetConfig) =>
  typeof presetConfig?.volume === 'number';

const formatPresetVolumeLabel = (presetConfig) =>
  hasPresetVolume(presetConfig) ? `${presetConfig.volume} дБ` : 'не задана';

export const logSynthInstantiationTrace = (synthName, presetConfig) => {
  console.group(
    `%c[АЛАРМ — КРАШ СИГНАЛЬНОГО ТРАКТА]: ПЕРЕПИСЫВАНИЕ ЧИПА "${synthName}"`,
    CONSOLE_ALARM_STYLE,
  );
  console.warn(
    `[КОРЕНЬ ЛАГА]: Звуковой движок ФИЗИЧЕСКИ ВЫЗВАЛ createSynth для инструмента: "${synthName}"!`,
  );
  console.log(
    `[ДАННЫЕ]: Текущий пресет громкости инструмента: ${formatPresetVolumeLabel(presetConfig)}`,
  );
  console.log(
    '%c[СТЭК ВЫЗОВОВ]: Смотри ниже, какой именно React-компонент или хук уничтожил старый синт и вызвал эту сборку:',
    CONSOLE_TRACE_STYLE,
  );
  console.trace();
  console.groupEnd();
};
