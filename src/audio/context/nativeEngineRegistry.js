import createSynth from '../dsp/synth/synthEngine';
import createDrums from '../dsp/drums/drumEngine';
import { SYNTH_LIST } from '../../constants/constants';

let synthsRegistry = {};
let drumsRegistry = null;
let isInitialized = false;

const INITIAL_INDEX = 0;

const hasDisposeMethod = (node) =>
  Boolean(node && typeof node.dispose === 'function');

const buildSynthsMap = (synthNamesList) => {
  const synthsMap = {};
  const totalSynths = synthNamesList.length;

  for (let i = INITIAL_INDEX; i < totalSynths; i++) {
    const synthName = synthNamesList[i];
    synthsMap[synthName] = createSynth(synthName);
  }

  return synthsMap;
};

const safelyDisposeNode = (node) => {
  if (hasDisposeMethod(node)) {
    node.dispose();
  }
};

const disposeAllSynthsInRegistry = (registry) => {
  const synthInstances = Object.values(registry);
  const totalSynths = synthInstances.length;

  for (let i = INITIAL_INDEX; i < totalSynths; i++) {
    safelyDisposeNode(synthInstances[i]);
  }
};

const ensureInitialized = () => {
  if (isInitialized) return;

  synthsRegistry = buildSynthsMap(SYNTH_LIST);
  drumsRegistry = createDrums();
  isInitialized = true;
};

export const audioCore = {
  get synths() {
    ensureInitialized();
    return synthsRegistry;
  },

  get drums() {
    ensureInitialized();
    return drumsRegistry;
  },

  forceDisposeAll() {
    disposeAllSynthsInRegistry(synthsRegistry);
    safelyDisposeNode(drumsRegistry);

    synthsRegistry = {};
    drumsRegistry = null;
    isInitialized = false;
  },
};
