import { SYNTH_FACADE_ROUTING } from '../../../constants/soundParamsConfig';
import { executeCoreAccessorsInjection } from '../../../utils/system/audioFacadeMetaprogramming';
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

  executeCoreAccessorsInjection(
    rack,
    adapter,
    SYNTH_FACADE_ROUTING.coreAccessors,
  );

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
