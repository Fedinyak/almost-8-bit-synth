import { executeHardwareDisconnect, hasDisposeMethod } from './drumEngineModel';
import { canDisconnectFromHardware } from '../dsp/drumHardware';

const isConnectableNode = (node) =>
  Boolean(node && typeof node.connect === 'function');

const hasRackOutput = (rack) => Boolean(rack && rack.output);

const canConnectRackToNode = (rack, targetNode) =>
  hasRackOutput(rack) && isConnectableNode(targetNode);

const safelyDisconnectRackOutput = (rack) => {
  if (!hasRackOutput(rack)) return;

  try {
    rack.output.disconnect();
  } catch (e) {}
};

/**
 * Проксирует методы управления звуком с внутреннего синтезатора на уровень рэка эффектов
 */
export const injectSynthMethodsToRackFacade = (rack, adapter) => {
  rack.drumName = adapter.drumName;
  rack.typeString = adapter.typeString;
  rack.envelope = adapter.envelope;
  rack.getVolume = () => adapter.getVolume();
  rack.setVolume = (val) => adapter.setVolume(val);
  rack.triggerAttackRelease = (note, dur, time) =>
    adapter.triggerAttackRelease(note, dur, time);
};

/**
 * Декларативно собирает внешние методы нативной коммутации для рэка канала
 */
export const injectRoutingMethodsToRackFacade = (rack, adapter, state) => {
  rack.connect = (toneNode) => {
    if (canConnectRackToNode(rack, toneNode)) {
      rack.output.connect(toneNode);
    }
    return rack;
  };

  rack.disconnect = () => {
    if (canDisconnectFromHardware(state)) {
      executeHardwareDisconnect(state);
    }
    safelyDisconnectRackOutput(rack);
    return rack;
  };

  rack.dispose = () => {
    rack.disconnect();
    if (hasDisposeMethod(adapter)) {
      adapter.dispose();
    }
  };
};
