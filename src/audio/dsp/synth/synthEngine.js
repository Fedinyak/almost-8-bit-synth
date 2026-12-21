import {
  DRUM_EFFECTS_CHAIN,
  EFFECT_DEVICES,
  SYNTH_PRESETS,
} from '../../../constants/soundParamsConfig';
import { wrapInstrumentWithEffects } from '../../graph/effects/effectsRack';
import { createNativeMonoSynthAdapter } from './synthSynthCore';
import {
  injectSynthMethodsToRackFacade,
  injectRoutingMethodsToRackFacade,
} from './synthEngineFacade';
import { updateHardwareSynthVolume } from './synthEngineModel';
import { logSynthInstantiationTrace } from './synthDiagnostics';

const EMPTY_PRESET_CONFIG = Object.freeze({});

const resolveSynthPresetConfig = (synthName) =>
  SYNTH_PRESETS[synthName] ?? EMPTY_PRESET_CONFIG;

const bindPostFxOutputGain = (state, rack) => {
  state.rackOutputNode = rack.output;
  updateHardwareSynthVolume(state, state.volumeValue);
};

const bindSynthFacades = (rack, adapter, state) => {
  injectSynthMethodsToRackFacade(rack, adapter, state);
  injectRoutingMethodsToRackFacade(rack, adapter, state);
};

const createSynth = (synthName) => {
  const presetConfig = resolveSynthPresetConfig(synthName);

  logSynthInstantiationTrace(synthName, presetConfig);

  const { adapter, state } = createNativeMonoSynthAdapter(presetConfig);

  const rack = wrapInstrumentWithEffects(
    adapter,
    presetConfig,
    DRUM_EFFECTS_CHAIN,
    EFFECT_DEVICES,
  );

  adapter.connectInternal(rack.panner);
  bindPostFxOutputGain(state, rack);
  bindSynthFacades(rack, adapter, state);

  return rack;
};

export default createSynth;
