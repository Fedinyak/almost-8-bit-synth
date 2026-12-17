import { executeHardwareDisconnect } from './drumEngineModel';
import { canDisconnectFromHardware } from './drumHardware';
import { createRackRoutingMethods } from '../shared/rackRoutingFacade';

/**
 * Проксирует методы управления звуком с внутреннего синтезатора на уровень рэка эффектов
 */
export const injectSynthMethodsToRackFacade = (rack, adapter) => {
  rack.drumName = adapter.drumName;
  rack.typeString = adapter.typeString;
  rack.envelope = adapter.envelope;
  rack.getVolume = () => adapter.getVolume();
  rack.setVolume = (val) => adapter.setVolume(val);
  rack.getDetune = () => adapter.getDetune();
  rack.setDetune = (val) => adapter.setDetune(val);
  rack.getCutoff = () => adapter.getCutoff();
  rack.setCutoff = (val) => adapter.setCutoff(val);
  rack.getHighpassCutoff = () => adapter.getHighpassCutoff();
  rack.setHighpassCutoff = (val) => adapter.setHighpassCutoff(val);
  rack.getFilterQ = () => adapter.getFilterQ();
  rack.setFilterQ = (val) => adapter.setFilterQ(val);
  rack.triggerAttackRelease = (note, dur, time) =>
    adapter.triggerAttackRelease(note, dur, time);
};

/**
 * Собирает внешние методы нативной коммутации для рэка канала ударных
 */
export const injectRoutingMethodsToRackFacade = (rack, adapter, state) => {
  createRackRoutingMethods({
    rack,
    adapter,
    state,
    canDisconnectFromHardware,
    executeHardwareDisconnect,
  });
};
