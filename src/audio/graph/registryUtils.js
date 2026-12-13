export const isMissing = (target) => !target;

export const hasRefStructure = (ref) =>
  Boolean(ref && ref.current !== undefined);

export const extractTargetRegistry = (refOrObj) => {
  if (isMissing(refOrObj)) return null;
  return hasRefStructure(refOrObj) ? refOrObj.current : refOrObj;
};

export const writeToRegistry = (registry, name, audioNode) => {
  if (isMissing(registry)) return;
  registry[name] = audioNode;
};
