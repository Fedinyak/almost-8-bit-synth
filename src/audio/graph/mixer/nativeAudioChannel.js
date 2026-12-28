import {
  dbToLinearGain,
  linearGainToDb,
  isParamChangeSignificant,
} from '../../../utils/math/audioMathUtils';
import { getNativeContext } from '../../context/nativeContext';

const MASTER_BUS_CACHE = new WeakMap();

const isNodeMissing = (node) => !node;

const hasCachedMasterBus = (masterBus) => Boolean(masterBus);

const canConnect = (destination) =>
  Boolean(destination && typeof destination.connect === 'function');

const extractDestinationNode = (target) => {
  if (isNodeMissing(target)) return null;
  return target.input || target._gainNode || target;
};

const readGainValue = (gainNode) => gainNode.gain.value;

const scheduleGainValue = (gainNode, linearGain, time) => {
  gainNode.gain.setValueAtTime(linearGain, time);
};

export const getMasterBusNode = (targetContext = null) => {
  const ctx = targetContext ?? getNativeContext();
  if (isNodeMissing(ctx)) return null;

  const existingBus = MASTER_BUS_CACHE.get(ctx);
  if (hasCachedMasterBus(existingBus)) {
    return existingBus;
  }

  const masterBus = ctx.createGain();
  masterBus.connect(ctx.destination);
  MASTER_BUS_CACHE.set(ctx, masterBus);

  return masterBus;
};

export const createAudioChannel = () => {
  const ctx = getNativeContext();
  const nativeGain = ctx.createGain();

  const getVolume = () => linearGainToDb(readGainValue(nativeGain));

  const setVolume = (dbValue) => {
    const linearGain = dbToLinearGain(dbValue);
    const currentGain = readGainValue(nativeGain);

    if (!isParamChangeSignificant(currentGain, linearGain)) return;

    scheduleGainValue(nativeGain, linearGain, ctx.currentTime);
  };

  const toDestination = () => {
    const masterBus = getMasterBusNode(ctx);
    nativeGain.connect(masterBus ?? ctx.destination);
    return channelFacade;
  };

  const connect = (target) => {
    const destination = extractDestinationNode(target);
    if (canConnect(destination)) {
      nativeGain.connect(destination);
    }
    return target;
  };

  const disconnect = () => {
    nativeGain.disconnect();
    return channelFacade;
  };

  const dispose = () => {
    disconnect();
  };

  const channelFacade = {
    input: nativeGain,
    output: nativeGain,
    getVolume,
    setVolume,
    toDestination,
    connect,
    disconnect,
    dispose,
  };

  return channelFacade;
};
