import {
  dbToLinearGain,
  linearGainToDb,
  isParamChangeSignificant,
} from '../../../utils/math/audioMathUtils';
import { getNativeContext } from '../../context/nativeContext';

const isNodeMissing = (node) => !node;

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
    nativeGain.connect(ctx.destination);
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
