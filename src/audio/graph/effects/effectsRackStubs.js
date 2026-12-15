import { EFFECT_DEVICES } from '../../../constants/soundParamsConfig';
import {
  ZERO_AUDIO_AMPLITUDE,
  LFO_DEFAULT_RATE_HZ,
  SIGNAL_MAX_AMPLITUDE,
  BYPASS_WET_VALUE,
} from '../../../constants/audioEngineConfig';

const INITIAL_LOOP_INDEX = 0;

const hasHardwareNodeKey = (deviceConfig) => Boolean(deviceConfig?.nodeKey);

const createParamStub = () => ({
  bypassed: true,
  wet: BYPASS_WET_VALUE,
  set() {
    return this;
  },
  dispose() {},
});

const createFakeLfoNode = () => ({
  _param: { value: ZERO_AUDIO_AMPLITUDE },
  frequency: { value: LFO_DEFAULT_RATE_HZ },
  amplitude: { value: SIGNAL_MAX_AMPLITUDE },
  get value() {
    return ZERO_AUDIO_AMPLITUDE;
  },
  set value(val) {},
  start() {},
  stop() {},
  connect() {},
  disconnect() {},
  dispose() {},
});

const createFakeLfoMeter = () => ({
  getValue: () => ZERO_AUDIO_AMPLITUDE,
  dispose() {},
});

export const buildVirtualHardwareRegistry = () => {
  const fxRegistry = {};
  const deviceConfigs = Object.values(EFFECT_DEVICES);
  const totalDevices = deviceConfigs.length;

  for (let i = INITIAL_LOOP_INDEX; i < totalDevices; i++) {
    const deviceConfig = deviceConfigs[i];
    if (hasHardwareNodeKey(deviceConfig)) {
      fxRegistry[deviceConfig.nodeKey] = createParamStub();
    }
  }

  return fxRegistry;
};

export const buildVirtualModulationStubs = () => ({
  masterLfo: createFakeLfoNode(),
  masterLfoMeter: createFakeLfoMeter(),
});
