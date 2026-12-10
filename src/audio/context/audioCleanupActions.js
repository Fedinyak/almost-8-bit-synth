import {
  resetDrumLevels,
  resetSynthAnalysers,
} from '../timeline/sync/visualizerState';

const isMissing = (target) => !target;

const isResourceDisposable = (resource) =>
  Boolean(
    resource && !resource.disposed && typeof resource.dispose === 'function',
  );

const hasRefCurrentStructure = (ref) =>
  Boolean(ref && ref.current !== undefined);

const hasActiveRefValue = (ref) => Boolean(ref && ref.current);

const extractTargetRegistry = (refOrObj) => {
  if (isMissing(refOrObj)) return null;
  return hasRefCurrentStructure(refOrObj) ? refOrObj.current : refOrObj;
};

const resetRefContainer = (ref, emptyValue) => {
  if (hasActiveRefValue(ref)) {
    ref.current = emptyValue;
  }
};

const disposeSingleResource = (resource) => {
  if (isResourceDisposable(resource)) {
    resource.dispose();
  }
};

const disposeCollectionValues = (collection) => {
  if (isMissing(collection)) return;
  Object.values(collection).forEach(disposeSingleResource);
};

const disposeRefRegistry = (registryRef) => {
  const registry = extractTargetRegistry(registryRef);
  disposeCollectionValues(registry);

  if (hasRefCurrentStructure(registryRef)) {
    registryRef.current = {};
  }
};

export const cleanupAudioResources = ({
  parts,
  drumPart,
  analysersRef,
  channelsRef,
}) => {
  disposeRefRegistry(analysersRef);
  disposeRefRegistry(channelsRef);
  resetSynthAnalysers();

  disposeCollectionValues(parts);
  disposeSingleResource(drumPart);
};

export const stopAllAudio = (refs) => {
  cleanupAudioResources({
    synths: refs.synths?.current,
    parts: refs.parts?.current,
    drumEngine: refs.drumsEngine?.current,
    drumPart: refs.drumsPart?.current,
    analysersRef: refs.synthAnalysersRef,
    channelsRef: refs.synthChannelsRef,
  });

  resetRefContainer(refs.synths, {});
  resetRefContainer(refs.parts, {});
  resetRefContainer(refs.drumsEngine, null);
  resetRefContainer(refs.drumsPart, null);

  resetDrumLevels();
};
