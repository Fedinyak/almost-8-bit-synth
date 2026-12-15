const defineConfigurableGetter = (target, propertyName, getterFn) => {
  Object.defineProperty(target, propertyName, {
    get: getterFn,
    configurable: true,
  });
};

const defineConfigurableAccessor = (
  target,
  propertyName,
  getterFn,
  setterFn,
) => {
  Object.defineProperty(target, propertyName, {
    get: getterFn,
    set: setterFn,
    configurable: true,
  });
};

const createValueProxyWrapper = (sourceObj, getMethod, setMethod) => ({
  get value() {
    return sourceObj[getMethod]();
  },
  set value(val) {
    sourceObj[setMethod](val);
  },
});

/**
 * Создает неизменяемое свойство только для чтения на целевом объекте
 */
export const defineReadOnlyProperty = (target, propertyName, getterFn) => {
  defineConfigurableGetter(target, propertyName, getterFn);
};

/**
 * Создает совместимое с Tone.js value-прокси свойство (.value)
 */
export const defineProxyValueProperty = (
  target,
  propertyName,
  sourceObj,
  getMethod,
  setMethod,
) => {
  const valueWrapper = createValueProxyWrapper(sourceObj, getMethod, setMethod);
  defineConfigurableGetter(target, propertyName, () => valueWrapper);
};

/**
 * Строит вложенную proxy-структуру на основе переданной конфигурационной карты
 */
export const buildNestedProxyNode = (rack, definitionMap) => {
  const node = {};

  Object.entries(definitionMap).forEach(([subProperty, accessors]) => {
    defineConfigurableAccessor(
      node,
      subProperty,
      () => rack[accessors.get](),
      (val) => {
        rack[accessors.set](val);
      },
    );
  });

  return node;
};

/**
 * Переводит плоский словарь методов в рантайм-акцессоры на объекте
 */
export const executeCoreAccessorsInjection = (
  rack,
  sourceObj,
  accessorsMap,
) => {
  Object.values(accessorsMap).forEach((config) => {
    rack[config.get] = () => sourceObj[config.get]();
    rack[config.set] = (val) => {
      sourceObj[config.set](val);
    };
  });
};
