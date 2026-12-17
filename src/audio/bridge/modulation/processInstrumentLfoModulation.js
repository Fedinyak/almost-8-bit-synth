import {
  applyDynamicBypass,
  applySynthEnvelope,
} from './audioModulationActions';

const isPresent = (target) => Boolean(target);

const hasNativeLfoController = (instance) =>
  Boolean(
    instance &&
    instance.lfoController &&
    typeof instance.lfoController.applySettings === 'function',
  );

const applyChannelOutflow = (name, instance, settings) => {
  applySynthEnvelope(instance, settings);
  applyDynamicBypass(name, instance, settings);
};

export const processInstrumentLfoModulation = ({
  name,
  instance,
  settings,
}) => {
  if (!isPresent(instance) || !isPresent(settings)) return;

  if (hasNativeLfoController(instance)) {
    instance.lfoController.applySettings(settings);
  }

  applyChannelOutflow(name, instance, settings);
};
